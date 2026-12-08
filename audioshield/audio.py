"""Decode uploaded audio in memory and measure basic signal properties.

Decoding uses libsndfile (through ``soundfile``), which reads WAV, FLAC,
OGG/Vorbis/Opus, MP3, AIFF and a few others straight from bytes. No temporary
file is written and nothing is passed to a shell.
"""

from __future__ import annotations

import io
from dataclasses import dataclass

import numpy as np
import soundfile as sf
from soxr import resample

SAMPLE_RATE = 16_000
MIN_SECONDS = 0.5
ENVELOPE_POINTS = 160


class AudioDecodeError(ValueError):
    """The upload is not audio we can read, or is too short or silent."""


@dataclass(frozen=True)
class DecodedAudio:
    samples: np.ndarray  # mono float32 at SAMPLE_RATE, first `analysed_seconds` only
    format: str
    original_sample_rate: int
    channels: int
    duration_seconds: float
    analysed_seconds: float

    @property
    def truncated(self) -> bool:
        return self.duration_seconds - self.analysed_seconds > 0.05


def decode(data: bytes, max_seconds: float) -> DecodedAudio:
    try:
        with sf.SoundFile(io.BytesIO(data)) as snd:
            sr = int(snd.samplerate)
            channels = int(snd.channels)
            fmt = str(snd.format)
            total = int(snd.frames)
            to_read = min(total, int(max_seconds * sr)) if total > 0 else int(max_seconds * sr)
            raw = snd.read(frames=to_read, dtype="float32", always_2d=True)
    except (sf.LibsndfileError, RuntimeError, TypeError) as exc:
        raise AudioDecodeError("Could not read this file as audio. Use WAV, MP3, FLAC or OGG.") from exc

    if sr <= 0 or raw.size == 0:
        raise AudioDecodeError("The file contains no audio.")

    mono = raw.mean(axis=1)
    if not np.all(np.isfinite(mono)):
        raise AudioDecodeError("The audio contains invalid sample values.")

    analysed = len(mono) / sr
    duration = total / sr if total > 0 else analysed
    if analysed < MIN_SECONDS:
        raise AudioDecodeError(f"The clip is too short; at least {MIN_SECONDS:g} s of audio is needed.")

    samples = mono if sr == SAMPLE_RATE else resample(mono, sr, SAMPLE_RATE, quality="HQ")
    samples = np.ascontiguousarray(samples, dtype=np.float32)
    if float(np.max(np.abs(samples))) < 1e-4:
        raise AudioDecodeError("The clip is silent.")

    return DecodedAudio(
        samples=samples,
        format=fmt,
        original_sample_rate=sr,
        channels=channels,
        duration_seconds=round(duration, 3),
        analysed_seconds=round(len(samples) / SAMPLE_RATE, 3),
    )


def _dbfs(value: float) -> float:
    return round(20.0 * float(np.log10(max(value, 1e-9))), 1)


def signal_stats(samples: np.ndarray) -> dict:
    """Plain measurements of the waveform. These describe the recording,
    not whether it is synthetic; the verdict comes from the model alone."""
    peak = float(np.max(np.abs(samples)))
    rms = float(np.sqrt(np.mean(np.square(samples, dtype=np.float64))))

    frame = int(0.025 * SAMPLE_RATE)
    n_frames = max(1, len(samples) // frame)
    frames = samples[: n_frames * frame].reshape(n_frames, -1) if len(samples) >= frame else samples[None, :]
    frame_rms = np.sqrt(np.mean(np.square(frames, dtype=np.float64), axis=1))
    active = frame_rms > max(frame_rms.max() * 10 ** (-35 / 20), 1e-4)

    buckets = np.array_split(np.abs(samples), min(ENVELOPE_POINTS, len(samples)))
    envelope = [round(float(b.max()) / peak, 3) if peak > 0 else 0.0 for b in buckets]

    return {
        "peak_dbfs": _dbfs(peak),
        "rms_dbfs": _dbfs(rms),
        "clipped_fraction": round(float(np.mean(np.abs(samples) >= 0.999)), 4),
        "active_fraction": round(float(np.mean(active)), 3),
        "envelope": envelope,
    }
