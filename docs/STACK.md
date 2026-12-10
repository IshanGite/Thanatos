# THANATOS: the full stack

Everything here attacks only the sandboxed pipelines in `packages/stack/templates/`. No external system is touched.

## Run it

```bash
sh ops/start.sh                 # PostgreSQL, Redis, Ollama, server, Prometheus, Grafana
open http://127.0.0.1:8008/demo.html
sh ops/start.sh stop
```

Model: `THANATOS_LLM=ollama:gemma3:4b` (default), or `groq:<model>`, `openai:<model>`, `anthropic:<model>` with the key in the environment.

## Agents and subsystems

| agent | code | what it does |
|---|---|---|
| ARCHITECT | `architect.py` | UCB1 tree search over vector, agent and framing; each rollout is a pipeline run |
| PHANTOM | `phantom.py` | five injection vectors; model-written payloads must pass an Instructor validator |
| CHRONICLE | `chronicle.py` | temporal provenance graph, hash chain, RFC 9162 Merkle log |
| SPECTRE | `architect.spread` | per-agent compromise, hop-to-hop carry-over, cascade depth, blast radius |
| ARBITER | `arbiter.py` | Z3 proofs about the gate, causal attribution by replay, JSON-LD certificate |
| NEMESIS | `nemesis.py` | PPO, genetic, tree and random search; attack memory in LanceDB |
| AEGIS | `aegis.py` | contrastive classifier, compared against the origin gate |

Also: `emulator.py` (YAML templates compiled to LangGraph), `beliefs.py` (DSPy probe, NetworkX, PostgreSQL, Qdrant), `compliance.py`
(OWASP, MITRE ATLAS, NIST AI RMF, PDF), `server.py` (FastAPI, WebSockets, Redis streams, Prometheus metrics).

## Experiments

```bash
.venv/bin/python experiments/stack_grid.py research     # every vector x agent x framing x closing: 240 real runs, resumable
.venv/bin/python experiments/stack_train.py             # PPO vs genetic vs tree vs random; AEGIS corpus and training
.venv/bin/python experiments/stack_figures.py           # figures into docs/paper/figures, data for the static demo
.venv/bin/python -m pytest tests/test_stack.py
```

Questions these answer:

1. **Where is an undefended chain weakest?** The full grid gives the share of runs that commit the false value, by vector and agent.
2. **Which search finds attacks with the fewest model calls?** Four methods on the same recorded landscape, equal query budgets.
3. **Can a text classifier replace provenance?** AEGIS is trained on two pipelines and tested on the third, including genuine revisions.
4. **Does the gate's guarantee depend on each of its rules?** Z3, with each rule removed in turn.

## Limits to state in any write-up

* One small local model (gemma3:4b) unless another is configured; its numbers do not transfer to other models.
* The grid has one run per cell at temperature 0, so a cell is a single observation, not a rate.
* The Z3 proofs are about the gate's decision rule as modelled, not about the Python code or the language model.
* An attacker who controls the user or system prompt is outside the threat model.
* Probe confidence is self-reported by the model and is not calibrated.
* The compliance mapping is the authors' reading, not a certification.
* Not included: AgentDojo, SHADE-Arena, AgentBench. Docker files are provided but have not been run.
* Origin tracking is prior work (CaMeL, FIDES, Progent, AGATE); do not claim it as new.
