"""Runtime settings, read once from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Fake-probability cut-off used since the first release. It is the
# equal-error-rate point of the original test split, so the published
# accuracy at this threshold is optimistic (see README, "Evaluation").
DEFAULT_THRESHOLD = 0.03487666696310043


def _float(name: str, default: float) -> float:
    raw = os.getenv(name)
    return float(raw) if raw not in (None, "") else default


def _list(name: str) -> list[str]:
    raw = os.getenv(name, "")
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    model_path: Path = field(
        default_factory=lambda: Path(os.getenv("AUDIOSHIELD_MODEL_PATH", ROOT / "deployment_model.pt"))
    )
    static_dir: Path = field(
        default_factory=lambda: Path(os.getenv("AUDIOSHIELD_STATIC_DIR", ROOT / "static"))
    )
    samples_dir: Path = field(
        default_factory=lambda: Path(os.getenv("AUDIOSHIELD_SAMPLES_DIR", ROOT / "samples"))
    )
    threshold: float = field(default_factory=lambda: _float("AUDIOSHIELD_THRESHOLD", DEFAULT_THRESHOLD))
    max_upload_mb: float = field(default_factory=lambda: _float("AUDIOSHIELD_MAX_UPLOAD_MB", 15.0))
    max_analysis_seconds: float = field(
        default_factory=lambda: _float("AUDIOSHIELD_MAX_ANALYSIS_SECONDS", 30.0)
    )
    cors_origins: list[str] = field(default_factory=lambda: _list("AUDIOSHIELD_CORS_ORIGINS"))

    @property
    def max_upload_bytes(self) -> int:
        return int(self.max_upload_mb * 1024 * 1024)

    def __post_init__(self) -> None:
        if not 0.0 < self.threshold < 1.0:
            raise ValueError("AUDIOSHIELD_THRESHOLD must be between 0 and 1")
        if self.max_upload_mb <= 0 or self.max_analysis_seconds < 1:
            raise ValueError("Upload and analysis limits must be positive")
