"""Runtime settings, read once from environment variables."""

from __future__ import annotations

import math
import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Fake-probability cut-off used since the first release. It is the
# equal-error-rate point of the original test split, so the published
# accuracy at this threshold is optimistic (see README, "Evaluation").
DEFAULT_THRESHOLD = 0.03487666696310043


def _env(name: str) -> str | None:
    """Reads VOCTO_<name>, falling back to the older AUDIOSHIELD_<name>."""
    for prefix in ("VOCTO_", "AUDIOSHIELD_"):
        raw = os.getenv(prefix + name)
        if raw not in (None, ""):
            return raw
    return None


def _float(name: str, default: float) -> float:
    raw = _env(name)
    return float(raw) if raw is not None else default


def _path(name: str, default: Path) -> Path:
    raw = _env(name)
    return Path(raw) if raw is not None else default


def _list(name: str) -> list[str]:
    raw = _env(name) or ""
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    model_path: Path = field(default_factory=lambda: _path("MODEL_PATH", ROOT / "deployment_model.pt"))
    static_dir: Path = field(default_factory=lambda: _path("STATIC_DIR", ROOT / "static"))
    samples_dir: Path = field(default_factory=lambda: _path("SAMPLES_DIR", ROOT / "samples"))
    threshold: float = field(default_factory=lambda: _float("THRESHOLD", DEFAULT_THRESHOLD))
    max_upload_mb: float = field(default_factory=lambda: _float("MAX_UPLOAD_MB", 15.0))
    max_analysis_seconds: float = field(default_factory=lambda: _float("MAX_ANALYSIS_SECONDS", 30.0))
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS"))

    @property
    def max_upload_bytes(self) -> int:
        return int(self.max_upload_mb * 1024 * 1024)

    def __post_init__(self) -> None:
        if not 0.0 < self.threshold < 1.0:
            raise ValueError("VOCTO_THRESHOLD must be between 0 and 1")
        if not (math.isfinite(self.max_upload_mb) and 0 < self.max_upload_mb <= 200):
            raise ValueError("VOCTO_MAX_UPLOAD_MB must be between 0 and 200")
        if not (math.isfinite(self.max_analysis_seconds) and 1 <= self.max_analysis_seconds <= 300):
            raise ValueError("VOCTO_MAX_ANALYSIS_SECONDS must be between 1 and 300")
