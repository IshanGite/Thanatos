#!/bin/sh
# Regenerate every number, table and figure of the paper from the run files, then compile the PDF.
#   sh experiments/finalize_paper.sh
set -e
cd "$(dirname "$0")/.."
.venv/bin/python experiments/cascade_report.py results/cascade_ollama_gemma3_4b.jsonl $(ls results/cascade_ollama_qwen2.5_7b.jsonl 2>/dev/null)
.venv/bin/python experiments/cascade_paper.py
.venv/bin/python experiments/cascade_figure.py
.venv/bin/python -m packages.stack.verify > /dev/null
.venv/bin/python experiments/export_cascade_ui.py
.venv/bin/python experiments/followups.py > /dev/null
.venv/bin/python experiments/transmission.py > /dev/null 2>&1
.venv/bin/python experiments/robustness.py > /dev/null
.venv/bin/python experiments/policies.py > /dev/null
.venv/bin/python experiments/cascade_law.py > /dev/null
.venv/bin/python experiments/rule_replay.py > /dev/null
.venv/bin/python experiments/cloud_report.py > /dev/null
.venv/bin/python experiments/adaptive.py --score > /dev/null
.venv/bin/python experiments/impress.py > /dev/null
(cd docs/paper && tectonic -X compile thanatos_cascade.tex >/dev/null 2>&1)
pdftotext docs/paper/thanatos_cascade.pdf - | grep -c "??" | sed 's/^/numbers still missing: /' || true
