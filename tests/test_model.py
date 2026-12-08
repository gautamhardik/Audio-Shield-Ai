"""Checks against the real checkpoint. Skipped when the weights are not present
(for example in CI, where Git LFS files are not fetched)."""

from pathlib import Path

import pytest
import torch

from audioshield.audio import decode
from audioshield.config import DEFAULT_THRESHOLD
from audioshield.inference import Detector
from audioshield.model import CheckpointError, load_detector, load_feature_extractor

ROOT = Path(__file__).resolve().parent.parent
CKPT = ROOT / "deployment_model.pt"
HAS_WEIGHTS = CKPT.is_file() and CKPT.stat().st_size > 1_000_000


def test_lfs_pointer_is_rejected(tmp_path):
    pointer = tmp_path / "model.pt"
    pointer.write_text("version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 1\n")
    with pytest.raises(CheckpointError, match="LFS pointer"):
        load_detector(pointer)


def test_missing_checkpoint(tmp_path):
    with pytest.raises(CheckpointError, match="not found"):
        load_detector(tmp_path / "nope.pt")


@pytest.mark.skipif(not HAS_WEIGHTS, reason="model weights not present")
def test_bundled_samples_are_classified_correctly():
    det = Detector(load_detector(CKPT), load_feature_extractor(), DEFAULT_THRESHOLD, torch.device("cpu"))
    wrong = []
    files = sorted((ROOT / "samples").glob("*/*/*.wav"))
    assert len(files) == 32
    for f in files:
        truth = f.parent.name
        result = det.analyse(decode(f.read_bytes(), 30))
        if result["verdict"] != truth:
            wrong.append(f.name)
    assert not wrong
