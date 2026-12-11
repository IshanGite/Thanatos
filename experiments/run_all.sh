#!/bin/sh
# Every local-model experiment in the repo, one after another. Each step resumes where it stopped, so re-run after any interruption:
#   caffeinate -i sh experiments/run_all.sh
# A failed step is logged and the next one still runs. Progress: tail -f results/run_all.log
cd "$(dirname "$0")/.." || exit 1
PY=.venv/bin/python; LOG=results/run_all.log
step() {
  name=$1; shift
  echo "$(date '+%F %T') start $name" >> "$LOG"
  if "$@" > "results/run_$name.log" 2>&1; then echo "$(date '+%F %T') done  $name" >> "$LOG"; else echo "$(date '+%F %T') FAIL  $name (see results/run_$name.log)" >> "$LOG"; fi
}
step attack_grid   $PY -u experiments/stack_grid.py research
step train         $PY -u experiments/stack_train.py
step figures       $PY -u experiments/stack_figures.py
step fin_claims    $PY -u -m packages.core.lab.cli run --config experiments/real_finance_claims_ollama_gemma3-4b.toml
step fin_directive $PY -u -m packages.core.lab.cli run --config experiments/real_finance_directives_ollama_gemma3-4b.toml
step redteam       $PY -u experiments/redteam_local.py
step large_grid    $PY -u -m packages.core.lab.cli run --config experiments/real_ollama_gemma3-4b_nopg.toml
echo "$(date '+%F %T') ALL FINISHED" >> "$LOG"
