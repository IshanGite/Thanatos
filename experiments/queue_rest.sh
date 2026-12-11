#!/bin/sh
# Rest of 11 December, in order, after the gemma3:4b study process (pid given as $1) ends. Each step is resumable.
cd "$(dirname "$0")/.."
while kill -0 "$1" 2>/dev/null; do sleep 30; done
log() { echo "$(date '+%H:%M') $*" >> results/queue_rest.log; }
log "gemma study ended"; .venv/bin/python experiments/cascade.py ollama:gemma3:4b >> results/cascade_ollama_gemma3_4b.log 2>&1
log "repair gemma"; .venv/bin/python experiments/cascade_repair.py ollama:gemma3:4b >> results/cascade_repair.log 2>&1
for m in ollama:qwen2.5:7b ollama:gemma3:4b; do log "monitor $m"; .venv/bin/python experiments/cascade_monitor.py $m >> results/cascade_monitor.log 2>&1; done
for i in 1 2; do log "qwen study pass $i"; .venv/bin/python experiments/cascade.py ollama:qwen2.5:7b >> results/cascade_ollama_qwen2_5_7b.log 2>&1; done
log "repair qwen"; .venv/bin/python experiments/cascade_repair.py ollama:qwen2.5:7b >> results/cascade_repair.log 2>&1
log "finalize"; sh experiments/finalize_paper.sh >> results/queue_rest.log 2>&1
log "all done"
