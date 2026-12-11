#!/bin/sh
# AgentDojo banking on the local model, after the other queues have finished.   caffeinate -i sh experiments/run_dojo.sh
cd "$(dirname "$0")/.." || exit 1
until grep -q "ALL FINISHED" results/run_extra.log 2>/dev/null; do sleep 60; done
echo "$(date '+%F %T') start agentdojo" >> results/run_dojo.log
if .venv-agentdojo/bin/python -u experiments/dojo_gate.py live gemma3:4b > results/run_agentdojo.log 2>&1; then s=done; else s=FAIL; fi
echo "$(date '+%F %T') $s agentdojo" >> results/run_dojo.log
