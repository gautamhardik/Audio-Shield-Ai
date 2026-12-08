"""Model architecture and safe checkpoint loading.

The network is WavLM-base-plus (Microsoft, pretrained) followed by this
project's head: a BiLSTM, attention pooling and a small MLP with two logits
(index 0 = real, index 1 = fake).

The WavLM config and feature-extractor config are bundled in
``audioshield/wavlm_config`` so the app never downloads anything at start-up:
every weight, WavLM included, comes from the project checkpoint.
"""

from __future__ import annotations

from pathlib import Path

import torch
import torch.nn as nn
from transformers import Wav2Vec2FeatureExtractor, WavLMConfig, WavLMModel

WAVLM_CONFIG_DIR = Path(__file__).parent / "wavlm_config"

# Git LFS pointer files start with this line; a pointer is ~130 bytes.
_LFS_POINTER_PREFIX = b"version https://git-lfs.github.com/spec/"


class AttentionPooling(nn.Module):
    def __init__(self, hidden_size: int):
        super().__init__()
        self.attention = nn.Sequential(
            nn.Linear(hidden_size, hidden_size),
            nn.Tanh(),
            nn.Linear(hidden_size, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        weights = torch.softmax(self.attention(x), dim=1)
        return torch.sum(weights * x, dim=1)


class DeepfakeDetector(nn.Module):
    def __init__(self, wavlm_config: WavLMConfig | None = None):
        super().__init__()
        config = wavlm_config or WavLMConfig.from_pretrained(WAVLM_CONFIG_DIR)
        # Built from the config only: the checkpoint supplies all weights.
        self.wavlm = WavLMModel(config)
        self.lstm = nn.LSTM(
            input_size=config.hidden_size,
            hidden_size=256,
            num_layers=1,
            batch_first=True,
            bidirectional=True,
        )
        self.pool = AttentionPooling(512)
        self.dropout1 = nn.Dropout(0.3)
        self.fc1 = nn.Linear(512, 256)
        self.act = nn.GELU()
        self.dropout2 = nn.Dropout(0.2)
        self.fc2 = nn.Linear(256, 2)

    def forward(self, input_values: torch.Tensor, attention_mask: torch.Tensor | None = None) -> torch.Tensor:
        x = self.wavlm(input_values=input_values, attention_mask=attention_mask).last_hidden_state
        x, _ = self.lstm(x)
        x = self.pool(x)
        x = self.dropout1(x)
        x = self.act(self.fc1(x))
        x = self.dropout2(x)
        return self.fc2(x)


class CheckpointError(RuntimeError):
    """The checkpoint is missing, a Git LFS pointer, or does not match the model."""


def load_feature_extractor() -> Wav2Vec2FeatureExtractor:
    return Wav2Vec2FeatureExtractor.from_pretrained(WAVLM_CONFIG_DIR)


def load_detector(checkpoint_path: str | Path, device: torch.device | str = "cpu") -> DeepfakeDetector:
    """Load the detector from a local checkpoint.

    ``weights_only=True`` means the file is read as tensors only; a tampered
    checkpoint cannot run code while it is being loaded.
    """
    path = Path(checkpoint_path)
    if not path.is_file():
        raise CheckpointError(f"Model checkpoint not found: {path}")
    with path.open("rb") as fh:
        head = fh.read(len(_LFS_POINTER_PREFIX))
    if head == _LFS_POINTER_PREFIX:
        raise CheckpointError(
            f"{path} is a Git LFS pointer, not the weights. Run `git lfs pull` to fetch it."
        )

    state = torch.load(path, map_location="cpu", weights_only=True)
    if isinstance(state, dict) and "model_state_dict" in state:
        state = state["model_state_dict"]

    model = DeepfakeDetector()
    missing, unexpected = model.load_state_dict(state, strict=False)
    # WavLM registers no persistent buffers outside the checkpoint, so any
    # mismatch means the wrong file.
    if missing or unexpected:
        raise CheckpointError(
            f"Checkpoint does not match the model: {len(missing)} missing, "
            f"{len(unexpected)} unexpected keys (e.g. {(missing or unexpected)[:3]})"
        )
    return model.to(device).eval()
