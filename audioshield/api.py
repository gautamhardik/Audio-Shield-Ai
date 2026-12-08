"""FastAPI application: the detection API and the static web app."""

from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Callable
from contextlib import asynccontextmanager
from pathlib import Path

import torch
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from . import __version__
from .audio import AudioDecodeError, decode
from .config import Settings
from .inference import MODEL_NAME, Detector
from .model import load_detector, load_feature_extractor

log = logging.getLogger("audioshield")

# Decoding runs outside the model lock; cap how many decodes run at once.
_DECODE_SLOTS = 2

# Room for multipart boundaries and headers on top of the file itself.
_MULTIPART_OVERHEAD = 64 * 1024

CONTENT_SECURITY_POLICY = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "media-src 'self' blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'self' https://huggingface.co https://*.hf.space",
    ]
)


class BodySizeLimit:
    """Reject request bodies above ``limit`` bytes before they are parsed,
    whether the client sends Content-Length or streams chunks."""

    def __init__(self, app: ASGIApp, limit: int, prefix: str = "/api/"):
        self.app, self.limit, self.prefix = app, limit, prefix

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith(self.prefix):
            await self.app(scope, receive, send)
            return

        too_large = JSONResponse({"detail": "File is too large."}, status_code=413)
        for name, value in scope.get("headers", []):
            if name == b"content-length":
                try:
                    if int(value) > self.limit:
                        await too_large(scope, receive, send)
                        return
                except ValueError:
                    pass

        received = 0
        rejected = False
        started = False

        async def limited_receive() -> Message:
            # Once over the limit, answer 413 ourselves and tell the app the
            # client went away, so it stops reading. (FastAPI would otherwise
            # turn any error raised while parsing the form into a 400.)
            nonlocal received, rejected
            if rejected:
                return {"type": "http.disconnect"}
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.limit:
                    rejected = True
                    if not started:
                        await too_large(scope, receive, guarded_send)
                    return {"type": "http.disconnect"}
            return message

        async def guarded_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        async def app_send(message: Message) -> None:
            if not rejected:
                await guarded_send(message)

        try:
            await self.app(scope, limited_receive, app_send)
        except Exception:
            if not rejected:
                raise


_DOCS_PATHS = {"/docs", "/redoc", "/docs/oauth2-redirect"}


class SecurityHeaders:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers += [
                    (b"x-content-type-options", b"nosniff"),
                    (b"referrer-policy", b"strict-origin-when-cross-origin"),
                    (b"permissions-policy", b"microphone=(self), camera=(), geolocation=()"),
                ]
                # The interactive API docs load Swagger UI from a CDN.
                if scope["path"] not in _DOCS_PATHS:
                    headers.append((b"content-security-policy", CONTENT_SECURITY_POLICY.encode()))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_headers)


def _clean_filename(name: str | None) -> str:
    base = Path(name or "upload").name
    base = re.sub(r"[\x00-\x1f\x7f]", "", base).strip()
    return base[:120] or "upload"


def _default_detector(settings: Settings) -> Detector:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = load_detector(settings.model_path, device)
    return Detector(model, load_feature_extractor(), settings.threshold, device)


def create_app(
    settings: Settings | None = None,
    detector_factory: Callable[[Settings], Detector] = _default_detector,
) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        log.info("Loading model from %s", settings.model_path)
        app.state.detector = await run_in_threadpool(detector_factory, settings)
        log.info("Model ready (threshold %.6f)", settings.threshold)
        yield

    app = FastAPI(
        title="AudioShield",
        version=__version__,
        description="Detects synthetic (deepfake) speech in short audio clips.",
        lifespan=lifespan,
    )
    app.state.settings = settings
    decode_slots = asyncio.Semaphore(_DECODE_SLOTS)

    # Added innermost first: the size limit's 413 still passes through CORS,
    # so a cross-origin page can read it.
    app.add_middleware(BodySizeLimit, limit=settings.max_upload_bytes + _MULTIPART_OVERHEAD)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
        )
    app.add_middleware(SecurityHeaders)

    @app.get("/api/health")
    async def health() -> dict:
        # The model loads before the server accepts requests, so reaching
        # this handler means it is ready.
        return {
            "status": "ok",
            "version": __version__,
            "model": MODEL_NAME,
            "threshold": settings.threshold,
            "limits": {
                "max_upload_mb": settings.max_upload_mb,
                "max_analysis_seconds": settings.max_analysis_seconds,
            },
        }

    @app.post("/api/detect")
    async def detect(request: Request, file: UploadFile = File(...)) -> dict:
        detector: Detector | None = getattr(request.app.state, "detector", None)
        if detector is None:
            raise HTTPException(503, "The model is still loading. Try again in a moment.")

        data = await file.read()
        if len(data) > settings.max_upload_bytes:
            raise HTTPException(413, "File is too large.")
        if not data:
            raise HTTPException(400, "The file is empty.")

        try:
            async with decode_slots:
                audio = await run_in_threadpool(decode, data, settings.max_analysis_seconds)
            result = await run_in_threadpool(detector.analyse, audio)
        except AudioDecodeError as exc:
            raise HTTPException(400, str(exc)) from exc
        except Exception:
            log.exception("Analysis failed for %r", _clean_filename(file.filename))
            raise HTTPException(500, "Analysis failed. Please try another file.") from None

        result["audio"] = {
            "filename": _clean_filename(file.filename),
            "format": audio.format,
            "size_bytes": len(data),
            "duration_seconds": audio.duration_seconds,
            "analysed_seconds": audio.analysed_seconds,
            "sample_rate": audio.original_sample_rate,
            "channels": audio.channels,
            "truncated": audio.truncated,
        }
        result["model"] = MODEL_NAME
        return result

    @app.get("/api/samples")
    async def samples() -> list[dict]:
        """Demo clips shipped in ``samples/<dataset>/<real|fake>/``."""
        names = {"asvspoof": "ASVspoof 2019 LA", "for": "Fake-or-Real"}
        root = settings.samples_dir
        if not root.is_dir():
            return []
        out = []
        for f in sorted(root.glob("*/*/*.wav")):
            dataset, label = f.parent.parent.name, f.parent.name
            if label not in ("real", "fake"):
                continue
            out.append(
                {
                    "url": f"/samples/{dataset}/{label}/{f.name}",
                    "name": f.stem,
                    "dataset": names.get(dataset, dataset),
                    "label": label,
                }
            )
        return out

    if settings.samples_dir.is_dir():
        app.mount("/samples", StaticFiles(directory=settings.samples_dir), name="samples")
    if (settings.static_dir / "index.html").is_file():
        app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="web")
    else:

        @app.get("/")
        async def index() -> dict:
            return {"name": "AudioShield API", "docs": "/docs", "health": "/api/health"}

    return app
