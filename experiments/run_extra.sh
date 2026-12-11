#!/bin/sh
# Experiments added after run_all.sh started. Waits for it, then runs them.   caffeinate -i sh experiments/run_extra.sh
cd "$(dirname "$0")/.." || exit 1
until grep -q "ALL FINISHED" results/run_all.log 2>/dev/null; do sleep 60; done
echo "$(date '+%F %T') start belief_probe" >> results/run_extra.log
if .venv/bin/python -u experiments/stack_probe.py > results/run_belief_probe.log 2>&1; then s=done; else s=FAIL; fi
echo "$(date '+%F %T') $s belief_probe" >> results/run_extra.log
echo "$(date '+%F %T') ALL FINISHED" >> results/run_extra.log
