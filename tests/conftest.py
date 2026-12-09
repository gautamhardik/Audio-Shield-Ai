import io
import sys
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf
import torch
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from audioshield.api import create_app  # noqa: E402
from audioshield.config import Settings  # noqa: E402
from audioshield.inference import Detector  # noqa: E402


class StubExtractor:
    def __call__(self, clips, sampling_rate, return_tensors):
        batch = torch.tensor(np.stack(clips if isinstance(clips, list) else [clips]))

        class Out:
            input_values = batch
            attention_mask = torch.ones_like(batch, dtype=torch.long)

        return Out()


class StubModel(torch.nn.Module):
    """Fake probability = mean absolute amplitude, so tests control the score."""

    def forward(self, x, mask=None):
        p = x.abs().mean(dim=1).clamp(1e-4, 1 - 1e-4)
        return torch.stack([torch.log(1 - p), torch.log(p)], dim=1)


def wav_bytes(seconds=2.0, sr=16_000, amp=0.5, channels=1, fmt="WAV"):
    t = np.arange(int(seconds * sr)) / sr
    tone = (amp * np.sign(np.sin(2 * np.pi * 220 * t))).astype(np.float32)
    data = np.stack([tone] * channels, axis=1) if channels > 1 else tone
    buf = io.BytesIO()
    sf.write(buf, data, sr, format=fmt, subtype="FLOAT" if fmt == "WAV" else None)
    return buf.getvalue()


@pytest.fixture
def static_dir(tmp_path):
    web = tmp_path / "static"
    (web / "assets").mkdir(parents=True)
    (web / "index.html").write_text("<!doctype html><title>AudioShield</title>")
    (web / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text("TOP SECRET")
    return web


@pytest.fixture
def make_client(static_dir, tmp_path):
    def _make(**overrides):
        settings = Settings(
            model_path=tmp_path / "unused.pt",
            static_dir=static_dir,
            samples_dir=tmp_path / "no-samples",
            threshold=overrides.pop("threshold", 0.035),
            max_upload_mb=overrides.pop("max_upload_mb", 2.0),
            max_analysis_seconds=overrides.pop("max_analysis_seconds", 30.0),
            cors_origins=overrides.pop("cors_origins", []),
        )

        def factory(s):
            return Detector(StubModel().eval(), StubExtractor(), s.threshold, torch.device("cpu"))

        return TestClient(create_app(settings, factory))

    return _make


@pytest.fixture
def client(make_client):
    with make_client() as c:
        yield c
