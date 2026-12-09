<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/vocto-logo-dark.png">
  <img src="assets/vocto-logo.png" width="260" alt="Vocto">
</picture>

# Vocto

**Is that voice real? Upload or record a clip and get a straight answer in about a second on a CPU.**

<sub>Formerly AudioShield.</sub>

[![CI](https://github.com/gautamhardik/Vocto/actions/workflows/ci.yml/badge.svg)](https://github.com/gautamhardik/Vocto/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-Hugging%20Face%20Space-F2B33D)](https://huggingface.co/spaces/Hardik-25/vocto)
[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-3776AB)](pyproject.toml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2F9E77)](LICENSE)

<img src="assets/ui-home.png" alt="Vocto home page with the 3D spectral field" width="100%">

</div>

Vocto detects **synthetic speech**: voices made by text-to-speech or voice-conversion systems. It runs a fine-tuned [WavLM](https://huggingface.co/microsoft/wavlm-base-plus) model with a BiLSTM and attention head, and it shows its working. You see the fake probability, the decision threshold, how each part of the clip scored, and a 3D spectrogram of what you uploaded.

### See it in 93 seconds

[![Vocto launch video, preview: the wordmark, a genuine verdict and a synthetic verdict](assets/vocto-launch-preview.gif)](assets/vocto-launch.mp4)

Click the preview for the full video (MP4, 35 MB, with sound). You hear both clips play. Both are uploaded through the normal file dialog from [`samples/for/real`](samples/for/real) and [`samples/for/fake`](samples/for/fake), so nothing is preloaded. It was made with [Remotion](https://www.remotion.dev/); the source, the soundtrack and the cut screen recording are in [`launch-video/`](launch-video).

## Contents

- [What you get](#what-you-get)
- [How it works](#how-it-works)
- [Accuracy](#accuracy)
- [Run it](#run-it)
- [API](#api)
- [Configuration](#configuration)
- [Project layout](#project-layout)
- [Development](#development)
- [Limitations](#limitations)
- [Author](#author)
- [Credits and licence](#credits-and-licence)

## What you get

| | |
|---|---|
| **Three ways in** | Drag in a file (WAV, MP3, FLAC, OGG, AIFF), record from the microphone, or try labelled demo clips from two public datasets (8 shown of the 32 bundled) |
| **A readable verdict** | A gauge centred on the decision threshold, the raw fake probability, and the threshold itself. Nothing is hidden behind a single percentage |
| **Where it reacted** | Scores for up to eight 2-second windows, shown on the waveform with click-to-seek playback |
| **The clip in 3D** | A three.js spectrogram of your audio (pitch, energy and time), computed in the browser |
| **Plain signal facts** | Length, sample rate, peak and RMS level, active audio and clipping, plus a warning when the level is outside what the model was trained on |
| **Nothing kept** | Audio is analysed and then discarded. Small uploads never touch the disk; uploads over 1 MB are buffered in a temporary file by the web framework for the length of the request |

<table>
<tr>
<td width="50%"><img src="assets/ui-result-synthetic.png" alt="Result for a synthetic clip"></td>
<td width="50%"><img src="assets/ui-result-genuine.png" alt="Result for a genuine clip"></td>
</tr>
<tr>
<td align="center"><sub>A synthetic ASVspoof clip</sub></td>
<td align="center"><sub>A genuine Fake-or-Real clip</sub></td>
</tr>
</table>

## How it works

```
audio file ──► decode in memory ──► mono, 16 kHz ──► WavLM-base-plus ──► BiLSTM (2×256) ──► attention pooling ──► MLP ──► P(fake)
              (libsndfile)         (soxr resampler)   768-d per 20 ms                                                      │
                                                                                                    fake if P(fake) ≥ 0.0349 ◄┘
```

| Step | Detail |
|---|---|
| Decode | libsndfile reads the upload from memory in one-second blocks, mixing to mono as it goes. Up to 30 s are analysed |
| Features | WavLM-base-plus (Microsoft, ~95M parameters), fine-tuned as part of this model. No amplitude normalisation, matching training |
| Head | Bidirectional LSTM (256 units each way), attention pooling over time, then 512 → 256 → 2 with GELU and dropout |
| Verdict | A clip of up to 6 s is scored in one pass, exactly as in evaluation. Longer clips are cut into 6 s windows; the highest fake probability decides |
| Segments | Up to eight 2 s windows, each scored on its own. They show where the model reacts. They are **not** verdicts: a single 2 s window of genuine speech can cross the threshold |
| Decision score | `sigmoid(logit(p) − logit(threshold))`. It is 50% at the threshold, so the gauge reads naturally. It is a re-centred score, not a calibrated probability |

All weights, WavLM's included, come from `deployment_model.pt`. It is loaded with `torch.load(weights_only=True)` and the WavLM config ships in [`vocto/wavlm_config/`](vocto/wavlm_config), so the app needs no network access at start-up.

## Accuracy

**Training data.** The model was trained on the [Fake-or-Real](https://bil.eecs.yorku.ca/datasets/) (FoR) dataset only. ASVspoof 2019 LA was never used for training: it is a cross-dataset test of how the model handles voice-synthesis systems it has never seen.

These figures come from the result files in [`combined_dataset_evaluation/`](combined_dataset_evaluation), produced by running the deployed checkpoint at the app's threshold.

| Test set | Clips | Accuracy | Precision | Recall (fakes caught) | ROC AUC | EER | Source |
|---|---:|---:|---:|---:|---:|---:|---|
| Fake-or-Real, test split (same dataset as training) | 4,634 | **99.68%** | 99.96% | 99.41% | 0.99999 | 0.27% | [`results_for/for_metrics.json`](combined_dataset_evaluation/results_for/for_metrics.json) |
| ASVspoof 2019 LA, evaluation split (not used in training; 236 genuine, 1,764 synthetic) | 2,000 | **61.50%** | 98.82% | 57.03% | 0.865 | 19.92% | [`results/asvspoof_metrics.json`](combined_dataset_evaluation/results/asvspoof_metrics.json) |

How to read them:

- **On the dataset it was trained on, the model is very strong; on an unseen dataset, it is not.** On ASVspoof's attacks, none of which it saw in training, it misses about 43% of fakes. When it does say "fake" it is almost always right (98.8% precision). Some attack systems (A17–A19) are missed most of the time; see [`results/error_summary.json`](combined_dataset_evaluation/results/error_summary.json).
- **The threshold (0.0349) was set at the equal-error point of a test split**, not on separate validation data, so the in-distribution numbers are somewhat optimistic.
- [`models/final_metrics.json`](models/final_metrics.json) holds metrics logged at the end of training on Fake-or-Real (95.13% accuracy, EER 0.91%, threshold 0.0356). Its exact evaluation split is not recorded, so the table above, which can be reproduced from this repository, is the reference. Earlier versions of this README quoted 99.11% on a combined test set; no result file supports that figure and it has been removed.
- The ASVspoof sample is 88% synthetic, so its accuracy and precision are not directly comparable with the balanced Fake-or-Real figures. The per-clip prediction CSVs are not in the repository (they are large); rerun the scripts to regenerate them.
- The evaluation scripts batch clips with zero padding. The app never pads, so its scores can differ slightly from the evaluation run for the same file.

To rerun the evaluation, install the extras in [`combined_dataset_evaluation/requirements.txt`](combined_dataset_evaluation/requirements.txt) and follow [`combined_dataset_evaluation/README.md`](combined_dataset_evaluation/README.md). The ASVspoof evaluation split is a 4.4 GB download.

## Run it

### Online

The [Hugging Face Space](https://huggingface.co/spaces/Hardik-25/vocto) runs this repository's Docker image. A scheduled workflow (`.github/workflows/keepalive.yml`) pings it every four hours so it stays awake.

### Docker (recommended)

```bash
git lfs install
git clone https://github.com/gautamhardik/Vocto.git
cd Vocto
docker build -t vocto .
docker run --rm -p 7860:7860 vocto
```

Open <http://localhost:7860>. The image builds the web app with Node, installs CPU-only PyTorch, runs as a non-root user and has a health check. The model loads in about 10 s.

### From source

You need Python 3.12+, Node 22+ and Git LFS. Without LFS, `deployment_model.pt` is a 130-byte pointer and the app will tell you so.

```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install torch==2.14.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt

cd frontend && npm ci && npm run build && cd ..          # builds the web app into static/
uvicorn app:app --port 7860
```

For frontend work, run the API on port 7862 and use `npm run dev` in `frontend/`. Vite proxies `/api` and `/samples` to the API; set `VOCTO_BACKEND` to change the target.

## API

Interactive docs are at `/docs`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/detect` | Multipart upload, field `file`. Returns the analysis |
| `GET` | `/api/health` | Status, version, threshold and limits |
| `GET` | `/api/samples` | The bundled demo clips with their dataset labels |

```bash
curl -F "file=@samples/for/fake/file1.wav" http://localhost:7860/api/detect
```

```jsonc
{
  "verdict": "fake",                 // "real" or "fake": the only verdict
  "fake_probability": 0.63036,       // model output
  "threshold": 0.03487666696310043,
  "decision_score": 0.9792,          // 0.5 at the threshold
  "confidence": 0.9792,              // decision score towards the verdict shown
  "windows_scored": 1,
  "segments": [{ "start": 0.0, "end": 1.97, "fake_probability": 0.63036, "decision_score": 0.9792, "above_threshold": true }],
  "signal": { "warnings": [], "peak_dbfs": -5.7, "rms_dbfs": -17.8, "clipped_fraction": 0.0, "active_fraction": 0.795, "envelope": [/* 160 values */] },
  "audio": { "filename": "file1.wav", "format": "WAV", "size_bytes": 94620, "duration_seconds": 1.97, "analysed_seconds": 1.97, "sample_rate": 24000, "channels": 1, "truncated": false },
  "inference_seconds": 0.968,
  "model": "WavLM-base-plus + BiLSTM + attention pooling"
}
```

Errors are JSON with a `detail` message. Unreadable, silent or too-short audio returns **400**, an upload over the limit returns **413**, and an unexpected failure returns **500** with no internal details.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `VOCTO_THRESHOLD` | `0.03487666696310043` | Fake-probability cut-off |
| `VOCTO_MAX_UPLOAD_MB` | `15` | Largest accepted upload (up to 200) |
| `VOCTO_MAX_ANALYSIS_SECONDS` | `30` | Audio analysed per request (1–300) |
| `VOCTO_CORS_ORIGINS` | *(none)* | Comma-separated origins allowed to call the API from other sites. Credentials are never allowed |
| `VOCTO_MODEL_PATH` | `deployment_model.pt` | Checkpoint location |
| `VOCTO_STATIC_DIR` | `static` | Built web app |
| `VOCTO_SAMPLES_DIR` | `samples` | Demo clips |

The older `AUDIOSHIELD_*` names still work when the `VOCTO_*` one is not set.

Security defaults:

- Static files are served by Starlette's `StaticFiles`, which blocks path traversal.
- Bodies over the limit are refused before parsing.
- Uploads over 8 channels or above 192 kHz are rejected.
- Decodes and inference are throttled.
- Every page gets a strict Content-Security-Policy, `nosniff` and a referrer policy.

## Project layout

```
app.py                       entry point (uvicorn app:app)
vocto/
  api.py                     routes, static files, size limit, security headers
  audio.py                   in-memory decoding, resampling, signal measurements
  inference.py               windows, verdict, segment scores, decision score
  model.py                   network definition and safe checkpoint loading
  config.py                  settings from environment variables
  wavlm_config/              WavLM and feature-extractor configs (no download needed)
frontend/                    React + Vite + three.js web app (built into static/)
launch-video/                Remotion project for the launch video
samples/                     32 demo clips with attribution (samples/README.md)
tests/                       API, decoding and model tests
combined_dataset_evaluation/ evaluation scripts, metrics, figures and reports
deployment_model.pt          trained weights (Git LFS, 370 MB)
```

## Development

```bash
pip install -r requirements-dev.txt
pytest -q                 # 40 tests; the real-model test runs when the weights are present
ruff check . && ruff format --check .
cd frontend && npm run typecheck
```

CI runs lint and tests on every push and pull request. It does not fetch the weights, so the real-model test is skipped there.

## Limitations

- Trained on one dataset of English speech (Fake-or-Real). Other languages, singing, phone audio and heavy noise are untested.
- On a dataset it was not trained on (ASVspoof 2019 LA) accuracy is 61.5%. New voice-cloning systems may go undetected.
- The model reads raw sample values, so very quiet or over-full-scale recordings can shift the score. The app warns when this happens.
- A verdict is a model's opinion, not forensic proof. Don't use it as the sole basis for decisions about people.

## Author

**Hardik Gautam**: model training, application and website.

- GitHub: [@gautamhardik](https://github.com/gautamhardik)
- Hugging Face: [Hardik-25](https://huggingface.co/Hardik-25)

Questions and bug reports are welcome as [GitHub issues](https://github.com/gautamhardik/Vocto/issues).

### How to cite

```bibtex
@software{gautam_vocto_2026,
  author  = {Gautam, Hardik},
  title   = {Vocto: synthetic speech detection with WavLM and a BiLSTM head},
  year    = {2026},
  version = {2.1.0},
  url     = {https://github.com/gautamhardik/Vocto}
}
```

## Credits and licence

- Code: [MIT](LICENSE), © 2026 Hardik Gautam.
- WavLM-base-plus is by Microsoft ([paper](https://arxiv.org/abs/2110.13900), [model card](https://huggingface.co/microsoft/wavlm-base-plus)).
- Demo clips come from the [Fake-or-Real](https://bil.eecs.yorku.ca/datasets/) dataset (York University) and [ASVspoof 2019](https://www.asvspoof.org/) Logical Access (University of Edinburgh and partners). They keep their own terms; see [`samples/README.md`](samples/README.md).
- Fonts: Bagel Fat One (wordmark), Bricolage Grotesque, Hanken Grotesk and JetBrains Mono (SIL Open Font License), self-hosted through Fontsource.
