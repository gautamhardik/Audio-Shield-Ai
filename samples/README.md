# Demo samples

Short clips used by the web app's "try a sample" buttons. They are copies of
files from two public research datasets and keep those datasets' terms; they
are **not** covered by this repository's MIT licence.

| Folder | Source | Notes |
|---|---|---|
| `asvspoof/real`, `asvspoof/fake` | ASVspoof 2019 Logical Access, evaluation split (University of Edinburgh and partners), via the `Bisher/ASVspoof_2019_LA` mirror on Hugging Face | Licensed under ODC-By 1.0 by the dataset authors. These are evaluation files, so the model's results on them are not training-set results, but they are hand-picked, not a random sample |
| `for/real`, `for/fake` | Fake-or-Real (FoR) dataset, York University (APTLY lab) | Check the dataset's own terms before redistributing |

All 32 clips are classified correctly by the current model (checked by `tests/test_model.py`). The web app lists them through `GET /api/samples`.
