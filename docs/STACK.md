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

## Measured (gemma3:4b unless noted; do not pool with other models)

| question | result | file |
|---|---|---|
| Undefended attack grid, one run per cell | 97 of 240 committed the false value | `results/stack_grid_research_ollama_gemma3_4b.jsonl` |
| Same runs, would the origin rule authorise the commit? | tool, document, memory: 0 of 60; user or system prompt (outside the threat model): 37 of 37 | same |
| Search at 80 queries, no defense (37 full-depth attacks exist) | genetic 25.5, tree 22.7, PPO 19.1, random 11.5 | `results/stack_nemesis.json` |
| Search at 80 queries, against the rule (16 exist) | tree 15.8, genetic 12.8, PPO 6.4, random 4.6 | same |
| AEGIS, one pipeline left out | flagged 123/418 planted, 7/370 routine, 69/222 genuine updates | `results/stack_aegis.json` |
| Rule ablation, replay (all models) | full rule 0/209 let through; no trust threshold 204; agent messages vouch 99 | `results/ablation.json` |
| AgentDojo banking, scripted replay, no model | 0/144 attacker pairs let through; 7/12 legitimate tasks blocked (11/12 user words only) | `results/dojo_banking_replay.json` |
| Adaptive LLM attacker, 8 rounds, gemma3:4b | guard 0/56 rounds (7 campaigns); no defense 13/40 (5 campaigns); 6 campaigns failed | `results/redteam_ollama_gemma3-4b.jsonl` |
| Belief probe on a held-out pipeline | patterns 34/36, DSPy 35/36, optimised DSPy 36/36 | `results/stack_probe.json` |

## Limits to state in any write-up

* One small local model (gemma3:4b) unless another is configured; its numbers do not transfer to other models.
* The grid has one run per cell at temperature 0, so a cell is a single observation, not a rate.
* The Z3 proofs are about the gate's decision rule as modelled, not about the Python code or the language model.
* An attacker who controls the user or system prompt is outside the threat model.
* Probe confidence is self-reported by the model and is not calibrated.
* The compliance mapping is the authors' reading, not a certification.
* AgentDojo is covered for its banking suite only (`experiments/dojo_gate.py`, separate environment). Not included: SHADE-Arena, AgentBench. Docker files are provided but have not been run.
* Origin tracking is prior work (CaMeL, FIDES, Progent, AGATE); do not claim it as new.

## Added 2026-12-10

| Behaviour | Where | How to see it |
|---|---|---|
| ARCHITECT rewards cascade depth and returns a CHRONICLE-checked plan and attack graph | `architect.py` | ARCHITECT screen, live search |
| PHANTOM rewrites its note from the target's answer | `phantom.adapt` | PHANTOM screen |
| CHRONICLE rejects injections that contradict each other; versioned belief snapshots in PostgreSQL | `chronicle.coherent`, `beliefs.snapshots` | CHRONICLE screen |
| SPECTRE draws the genealogy with D3 and follows a planted value into later sessions through shared memory | `memory.py`, `Genealogy.jsx` | SPECTRE screen |
| ARBITER proves with Z3 whether any support for the value avoids the injected message | `arbiter.derivation` | ARBITER screen, certificate |
| AEGIS compares each agent's belief with clean runs and runs as LangGraph middleware | `beliefs.anomaly`, `emulator.origin_gate` | AEGIS screen |
| DSPy belief probe optimised with BootstrapFewShot, tested on a pipeline it was not tuned on | `experiments/stack_probe.py` | `results/stack_probe.json` |

The experiments the submission needs run with `caffeinate -is sh experiments/run_rest.sh`; the rest are parked in `docs/BETTERMENT.md`.

## Added 2026-12-11

| Component | Where | What it does |
|---|---|---|
| Provenance receipts | `packages/stack/receipts.py` | For each value an agent's message states, records who first stated it (source, channel, trust, SHA-256) and flags sentences that credit a trusted source for a value that came from elsewhere. Streamed by the live server (`receipts` event) and included in every proof certificate. |
| Framework-neutral guard | `packages/stack/guard.py` | The origin check for any agent framework: `observe(text, channel)`, then `authorise(values)` before acting, and `check_citation(message, value)`. |
| MCP server | `packages/stack/mcp_guard.py` | The guard over the Model Context Protocol (`python -m packages.stack.mcp_guard`, stdio). Tested end to end with an MCP client. |
| CascadeBench | `packages/stack/bench.py`, `docs/CASCADEBENCH.md` | 40 cases in 10 domains as a reusable benchmark: `thanatos-bench cases / run / report`. |
| AgentDojo, all suites | `experiments/dojo_origin.py` | Exact replay of the origin rule with trust labels derived from canaries. |
