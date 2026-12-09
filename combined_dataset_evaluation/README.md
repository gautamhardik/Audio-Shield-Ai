# Evaluation

Runs the deployed checkpoint (`deployment_model.pt`) at the app's threshold on two test sets. No training or fine-tuning happens here.

| Test set | Role | Scripts | Results |
|---|---|---|---|
| Fake-or-Real (FoR), test split | Same dataset the model was trained on | `run_inference_for.py`, `compute_metrics_for.py` | `results_for/` |
| ASVspoof 2019 LA, evaluation split | Cross-dataset test: never used in training | `download_asvspoof.py`, `run_inference.py`, `compute_metrics.py`, `error_analysis.py`, `generalization_report.py` | `results/`, `figures/`, `GENERALIZATION_REPORT.md` |

Install the extras first: `pip install -r requirements.txt` (in this folder).

## ASVspoof 2019 LA

```bash
python run_all.py                  # download, inference, metrics, error analysis, report
python run_all.py --skip-download  # if asvspoof_data/ is already there
```

`download_asvspoof.py` fetches only the evaluation split (one ~4.4 GB parquet file) from the Hugging Face dataset [`Bisher/ASVspoof_2019_LA`](https://huggingface.co/datasets/Bisher/ASVspoof_2019_LA), a mirror of the [original release](https://datashare.is.ed.ac.uk/handle/10283/3336), into `asvspoof_data/`.

## Fake-or-Real

Put the FoR test clips in `for_data/real/` and `for_data/fake/` ([dataset page](https://bil.eecs.yorku.ca/datasets/)), then:

```bash
python run_inference_for.py
python compute_metrics_for.py
```

## Files in the repository

| Path | Contents |
|---|---|
| `results/asvspoof_metrics.json` | ASVspoof metrics: accuracy, precision, recall, ROC AUC, EER |
| `results/error_summary.json` | ASVspoof errors by attack system |
| `results/attack_type_accuracy.png` | ASVspoof accuracy per attack system |
| `results/inference_summary.json` | ASVspoof clip count and accuracy |
| `figures/*.png` | ASVspoof confusion matrix, ROC, precision-recall, score and error-confidence plots |
| `results_for/for_metrics.json` | FoR metrics |
| `results_for/inference_summary.json` | FoR clip count and accuracy |
| `results_for/figures/*.png` | FoR confusion matrix, ROC, precision-recall and score plots |
| `GENERALIZATION_REPORT.md` | Written summary of the ASVspoof result |

The per-clip prediction CSVs (`*_predictions.csv`, `*_errors.csv`, `attack_type_*.csv`) are large and not committed; the scripts regenerate them. Downloaded audio (`asvspoof_data/`, `for_data/`) is ignored by Git.
