"""Turn decoded audio into a verdict, segment scores and signal measurements.

How a clip is scored
--------------------
* **Verdict.** The model was trained and evaluated on clips of up to 6 s.
  A clip of 6 s or less is scored in one pass, exactly as in evaluation.
  A longer clip is cut into consecutive 6 s windows (a final piece shorter
  than 2 s is dropped) and the highest fake probability counts: a recording
  is flagged if any part of it looks synthetic.
* **Segments.** Up to 8 evenly spaced 2 s windows across the analysed audio,
  each scored on its own. They show where in the clip the model reacts most.
  They are not verdicts: 2 s is shorter than most training clips, and in
  testing some 2 s windows of genuine speech crossed the threshold while the
  whole clip was correctly scored as genuine. ``above_threshold`` says so
  per window; the clip verdict is the only verdict.
* **Decision score.** ``sigmoid(logit(p) - logit(threshold))``: 0.5 at the
  threshold, towards 1 for fake, towards 0 for real. It re-centres the raw
  probability on the decision threshold; it is not a calibrated probability.
"""

from __future__ import annotations

import math
import threading
import time
import warnings
from dataclasses import dataclass

import numpy as np
import torch

from .audio import SAMPLE_RATE, DecodedAudio, signal_stats

VERDICT_WINDOW_S = 6.0
MIN_TAIL_S = 2.0
SEGMENT_WINDOW_S = 2.0
MAX_SEGMENTS = 8

MODEL_NAME = "WavLM-base-plus + BiLSTM + attention pooling"

# Raised inside WavLM by PyTorch on every call; harmless for this model.
warnings.filterwarnings("ignore", message="Support for mismatched key_padding_mask")


def decision_score(prob: float, threshold: float) -> float:
    p = min(max(prob, 1e-7), 1 - 1e-7)
    z = math.log(p / (1 - p)) - math.log(threshold / (1 - threshold))
    return 1.0 / (1.0 + math.exp(-z))


def verdict_windows(n: int) -> list[tuple[int, int]]:
    win = int(VERDICT_WINDOW_S * SAMPLE_RATE)
    if n <= win:
        return [(0, n)]
    spans = [(s, s + win) for s in range(0, n - win + 1, win)]
    tail_start = spans[-1][1]
    if n - tail_start >= MIN_TAIL_S * SAMPLE_RATE:
        spans.append((tail_start, n))
    return spans


def segment_windows(n: int) -> list[tuple[int, int]]:
    win = int(SEGMENT_WINDOW_S * SAMPLE_RATE)
    if n <= win:
        return [(0, n)]
    count = min(MAX_SEGMENTS, math.ceil((n - win) / SAMPLE_RATE) + 1)
    starts = np.linspace(0, n - win, count).round().astype(int)
    return [(int(s), int(s) + win) for s in starts]


@dataclass
class Detector:
    model: torch.nn.Module
    feature_extractor: object
    threshold: float
    device: torch.device

    def __post_init__(self) -> None:
        # One inference at a time: on CPU, parallel requests only fight over cores.
        self._lock = threading.Lock()

    @torch.inference_mode()
    def fake_probabilities(self, clips: list[np.ndarray]) -> list[float]:
        """Fake probability for each clip. Equal-length clips share a batch;
        nothing is ever zero-padded, so scores match single-clip scoring."""
        out: dict[int, float] = {}
        by_len: dict[int, list[int]] = {}
        for i, clip in enumerate(clips):
            by_len.setdefault(len(clip), []).append(i)
        with self._lock:
            for idx in by_len.values():
                feats = self.feature_extractor(
                    [clips[i] for i in idx], sampling_rate=SAMPLE_RATE, return_tensors="pt"
                )
                mask = getattr(feats, "attention_mask", None)
                logits = self.model(
                    feats.input_values.to(self.device),
                    mask.to(self.device) if mask is not None else None,
                )
                probs = torch.softmax(logits.float(), dim=1)[:, 1].tolist()
                out.update(zip(idx, probs, strict=True))
        return [out[i] for i in range(len(clips))]

    def analyse(self, audio: DecodedAudio) -> dict:
        started = time.perf_counter()
        x = audio.samples
        n = len(x)

        v_spans = verdict_windows(n)
        s_spans = segment_windows(n)
        spans = list(dict.fromkeys(v_spans + s_spans))  # dedupe, keep order
        probs = dict(zip(spans, self.fake_probabilities([x[a:b] for a, b in spans]), strict=True))

        fake_prob = max(probs[s] for s in v_spans)
        score = decision_score(fake_prob, self.threshold)
        is_fake = fake_prob >= self.threshold

        segments = []
        for a, b in s_spans:
            p = probs[(a, b)]
            segments.append(
                {
                    "start": round(a / SAMPLE_RATE, 2),
                    "end": round(b / SAMPLE_RATE, 2),
                    "fake_probability": round(p, 5),
                    "decision_score": round(decision_score(p, self.threshold), 4),
                    "above_threshold": p >= self.threshold,
                }
            )

        return {
            "verdict": "fake" if is_fake else "real",
            "fake_probability": round(fake_prob, 5),
            "decision_score": round(score, 4),
            "confidence": round(score if is_fake else 1.0 - score, 4),
            "threshold": self.threshold,
            "windows_scored": len(v_spans),
            "segments": segments,
            "signal": signal_stats(x),
            "inference_seconds": round(time.perf_counter() - started, 3),
        }
