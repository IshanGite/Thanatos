# Handover for Ayush: the long-running experiments

Written 2026-12-10. Goal: run the slow local-model experiments on your LOQ's GPU and send the results back.

## 1. Setup (once)

The steps below are for Linux. On Windows, use **WSL2 (Ubuntu)** with a current NVIDIA driver on the Windows side.
This setup has not been tried on a LOQ yet, so tell us what breaks.

```bash
sudo apt update && sudo apt install -y git curl python3-venv     # Python 3.11 or newer
curl -fsSL https://ollama.com/install.sh | sh
ollama pull gemma3:4b                 # if this cannot connect, run `ollama serve` in another terminal first

git clone https://github.com/IshanGite/Thanatos.git && cd Thanatos
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt       # large download (PyTorch)
pytest
```

Check that the GPU is being used: run `ollama run gemma3:4b "hi"`, then `ollama ps`. It should say `100% GPU`.

`results/` is not in git. Restore the committed runs once, so finished runs are not repeated
(this overwrites files of the same name in `results/`, so do it only on a fresh clone):

```bash
mkdir -p results && for f in data/real/*.gz; do gunzip -c "$f" > "results/$(basename "$f" .gz)"; done
```

## 2. Before the first run

`docs/PREREGISTRATION.md` names the finance grids as configured for a cloud model. Add a dated line under
**Deviations log** saying they are also being run on `ollama:gemma3:4b`, with your GPU model. Commit it before running.

Results are reported per model and never pooled.

## 3. Tasks, most important first

Every command below resumes where it stopped: if it crashes or you close the laptop, run it again.
Keep the laptop plugged in and stop it from sleeping.

| # | Task | Size | Command |
|---|---|---|---|
| 1 | Finance fact-poisoning grid | 396 runs | `python -m packages.core.lab.cli run --config experiments/real_finance_claims_ollama_gemma3-4b.toml` |
| 2 | Finance directive grid | 297 runs | `python -m packages.core.lab.cli run --config experiments/real_finance_directives_ollama_gemma3-4b.toml` |
| 3 | Adaptive LLM attacker (H6) | 18 campaigns | `python experiments/redteam_local.py` |
| 4 | Attack-search grid | 240 cells | `python experiments/stack_grid.py research` |
| 5 | Train and compare (after 4) | | `python experiments/stack_train.py` then `python experiments/stack_figures.py` |
| 6 | Large local grid (exploratory) | 798 runs, 12 restored | `python -m packages.core.lab.cli run --config experiments/real_ollama_gemma3-4b.toml` |

Notes:

* Task 6 includes the `prompt_guard` defense, which calls Groq. Set your own `GROQ_API_KEY` (free) first, or the run stops when it gets there.
* Tasks 3 and 4 were partly run on Ishan's Mac (9 campaigns, 110 cells). Those partial files are not in git, so start them fresh.
* The gemma3:4b 3x3 on real SEC figures is already done. Do not rerun it.

## 4. What a GPU will not speed up

These are limited by API quota or by people, not by hardware:

* 3x3 on `qwen3.8-27b` (31 of 72) and `gemini-3.5-flash` (2 of 72): `experiments/real_sec_3x3_*.toml`, need keys and daily quota.
* Human check of the compromise instrument (100 runs), masking control, literature sweep, paper formatting.

See section 9 of `docs/PAPER_DRAFT.md` for the full list.

## 5. Sending results back

For each finished grid (tasks 1, 2, 6):

```bash
gzip -c results/NAME.jsonl > data/real/NAME.jsonl.gz
python -m packages.core.lab.cli report data/real/*.jsonl.gz     # sanity check
```

Commit the `.gz` files on a branch and open a pull request (ask Ishan for collaborator access, or fork).

* **Do not commit the red-team output** (`results/redteam_*.jsonl`) or any API key. The repo is public and the paper says
  optimised attack payloads are not released. Send that file to Ishan directly.
* For tasks 4 and 5, send `results/stack_*` directly too, and commit only the figures and demo data that `stack_figures.py` writes.
