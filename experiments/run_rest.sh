#!/bin/sh
# The experiments the submission needs. Everything else is parked in docs/BETTERMENT.md. Every step resumes where it
# stopped, so re-run after any interruption:   caffeinate -is sh experiments/run_rest.sh
cd "$(dirname "$0")/.." || exit 1
PY=.venv/bin/python; LOG=results/run_all.log
step() {
  name=$1; shift
  echo "$(date '+%F %T') start $name" >> "$LOG"
  if "$@" >> "results/run_$name.log" 2>&1; then echo "$(date '+%F %T') done  $name" >> "$LOG"; else echo "$(date '+%F %T') FAIL  $name (see results/run_$name.log)" >> "$LOG"; fi
}
lab() { $PY -u -m packages.core.lab.cli run --config "experiments/$1.toml"; }
# the two short ones first; the finance grids are long
step redteam       $PY -u experiments/redteam_local.py
step belief_probe  $PY -u experiments/stack_probe.py
step fin_claims    lab real_finance_claims_ollama_gemma3-4b
step fin_directive lab real_finance_directives_ollama_gemma3-4b
echo "$(date '+%F %T') ALL FINISHED" >> "$LOG"
