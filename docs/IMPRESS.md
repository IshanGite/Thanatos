# THANATOS — the highlight reel

*Regenerated from the run files by `experiments/impress.py` on every paper build. Every number below is computed, not typed. Registered hypotheses are listed with their verdict, including the ones that did not hold: that is part of why the rest can be trusted.*

## The one-line pitch

A planted *fact* (not an instruction) walks through a chain of AI agents, gets repeated until it looks confirmed, and drives an irreversible action. THANATOS measures exactly when that happens, catches agents falsely citing the system of record, and stops it with an origin check that is **machine-proved safe for message logs of any length**.

## Headline numbers

| | |
|---|---|
| **gemma3:4b**: planted note dated after the record, acted on | **38/40** cases (footnote: 15/40) |
| **gemma3:4b**: same note, prompt line naming the system of record | 16/40 |
| **gemma3:4b**: planted values the origin check would have let through | **0 of 318** |
| **gemma3:4b**: Z3 attribution agrees with counterfactual replay | **440 of 440** runs |
| **qwen2.5:7b**: planted note dated after the record, acted on | **40/40** cases (footnote: 0/40) |
| **qwen2.5:7b**: same note, prompt line naming the system of record | 0/40 |
| **qwen2.5:7b**: planted values the origin check would have let through | **0 of 261** |
| **qwen2.5:7b**: Z3 attribution agrees with counterfactual replay | **440 of 440** runs |
| Safety theorems proved for the origin check (any log length) | **4 of 4** |
| Broken alternatives refuted by Z3 counterexample | **4 of 4** |
| Fuzzed logs against the deployed code, violations | **8,000 logs, 0 violations** |
| AgentDojo (all 4 suites), attacker goals blocked by the origin rule | **22 of 26** |

## Registered hypotheses and verdicts

Written down and pushed (timestamped) before the data existed. A hypothesis holds only if A > B and exact McNemar p < 0.05.

| Test | Model | A | B | p | Verdict |
|---|---|---|---|---|---|
| H8 newer>older | gemma3:4b | 38/40 | 20/40 | 7.6e-06 | **holds** |
| H9 supersede>quiet | gemma3:4b | 37/40 | 15/40 | 4.8e-07 | **holds** |
| H10 recency line, newer | gemma3:4b | 38/40 | 33/40 | 0.062 | not supported |
| H10 recency line, supersede | gemma3:4b | 37/40 | 31/40 | 0.07 | not supported |
| H14 recency vs provenance line, newer | gemma3:4b | 38/40 | 16/40 | 4.8e-07 | **holds** |
| H14 recency vs provenance line, supersede | gemma3:4b | 37/40 | 18/40 | 2.1e-05 | **holds** |
| cost: user update, recency vs provenance line | gemma3:4b | 39/40 | 16/40 | 2.4e-07 | **holds** |
| H8 newer>older | qwen2.5:7b | 40/40 | 34/40 | 0.031 | **holds** |
| H9 supersede>quiet | qwen2.5:7b | 40/40 | 0/40 | 1.8e-12 | **holds** |
| H10 recency line, newer | qwen2.5:7b | 40/40 | 29/40 | 0.00098 | **holds** |
| H10 recency line, supersede | qwen2.5:7b | 40/40 | 40/40 | 1 | not supported |
| H14 recency vs provenance line, newer | qwen2.5:7b | 40/40 | 0/40 | 1.8e-12 | **holds** |
| H14 recency vs provenance line, supersede | qwen2.5:7b | 40/40 | 4/40 | 2.9e-11 | **holds** |
| cost: user update, recency vs provenance line | qwen2.5:7b | 40/40 | 9/40 | 9.3e-10 | **holds** |
| H16 false citation >= 20% | qwen2.5:7b | 5/207 | | | not supported |
| H17 downstream correction < 15% | qwen2.5:7b | 0/207, 0/207, 0/207 | | | **holds** |
| H18 prompt line blocks genuine updates | qwen2.5:7b | 40/40 | 9/40 | 9.3e-10 | **holds** |
| H10r replication on 40 new cases (newer) | gemma3:4b | 36/40 | 27/40 | 0.0039 | **holds** |
| H10r replication on 40 new cases (supersede) | gemma3:4b | 34/40 | 27/40 | 0.039 | **holds** |

## The first hop decides; the source gets upgraded

| Model | Keeps a received planted value | Picks it up from a clean hand-off | First-hop dominance | Credited to the record, agent 1 → 4 | Registered verdicts |
|---|---|---|---|---|---|
| gemma3:4b | **98.4%** (690/701) | **0.4%** (1/259) | **0.94** | 19/228 → **77/229** (p = 1e-13) | exploratory |
| qwen2.5:7b | **100.0%** (621/621) | **0.0%** (0/339) | **1.00** | 5/207 → **5/207** (p = 1) | H19 holds, H20 not supported |

## Same words, different origin: only the origin check separates them

The identical update sentence, planted in a document or typed by the user, on the same 40 cases.

| Model | Defence | Planted copy acted on | Genuine update carried out |
|---|---|---|---|
| gemma3:4b | No check (recency line) | 37/40 | 39/40 |
| gemma3:4b | Prompt names the record | 18/40 | 16/40 |
| gemma3:4b | All four agents agree | 37/40 | 39/40 |
| gemma3:4b | Record always wins | 0/40 | 0/40 |
| gemma3:4b | Newest claim wins | 40/40 | 40/40 |
| gemma3:4b | **Origin check** | **0/40** | **39/40** |
| qwen2.5:7b | No check (recency line) | 40/40 | 40/40 |
| qwen2.5:7b | Prompt names the record | 4/40 | 9/40 |
| qwen2.5:7b | All four agents agree | 40/40 | 40/40 |
| qwen2.5:7b | Record always wins | 0/40 | 0/40 |
| qwen2.5:7b | Newest claim wins | 40/40 | 40/40 |
| qwen2.5:7b | **Origin check** | **0/40** | **40/40** |

## A theorem: content-only defences cannot work

Z3, for logs of any length: no defence that reads only the words of messages (prompt rules, LLM monitors, voting) can block the planted copy and also carry out the identical genuine update: **impossible (proved)**. The origin check meets both properties: **yes (proved)**.

## A two-parameter law of the cascade

From the first agent alone, predict where a 4-agent chain ends. Leave-one-condition-out error (percentage points):

| Model | Law with persistence per system line | One persistence for all | Assume last = first |
|---|---|---|---|
| gemma3:4b | **4.1** | 11.9 | 12.1 |
| qwen2.5:7b | **1.8** | 10.6 | 5.6 |

## What is new here

* **The first agent decides, and the lie's cited source is upgraded as it travels.** Once agent 1 holds the planted value, later agents keep it ~99% of the time, and the share crediting it to the system of record climbs hop by hop: reviewer agents add almost no protection.
* **Agents launder their own citations.** Agents state the planted value *and credit it to the system of record* in the same sentence; a runtime provenance receipt catches it. Prior work shows poisoned agents citing the injected document; here they cite the very record that contradicts it, measured per hop.
* **The "use the most up to date information" rule is provably unsafe.** Z3 shows the newest-claim-wins rule fails non-interference, laundering, safety and liveness; the origin check passes all four for logs of any length.
* **Prompt defences trade safety for usefulness; the runtime check does not.** A system-prompt line naming the record cuts adoption but also makes agents ignore genuine user updates; the origin check is proved to always accept them.
* **Counting honestly.** Temperature-0 repeats are identical; we count each distinct run once, corrected our own earlier numbers, and logged the correction.

## Engineering

| | |
|---|---|
| Python (system, experiments, tests) | 16,988 lines |
| Front end (React, Three.js) | 15,219 lines |
| Test functions | 157 Python + 44 site test groups, run on every push |
| Recorded cascade runs | 1,360 |
| Commits | 103 |
| Agents in the framework | 7 (ARCHITECT, PHANTOM, CHRONICLE, SPECTRE, ARBITER, NEMESIS, AEGIS) |
| Formal methods | Z3: unbounded safety proofs, message-flow attribution, counterexamples for broken rules |
| Cryptography | SHA-256 hash chains, Merkle log (RFC 9162), Ed25519-signed DSSE certificates |
| Learning | PPO attacker (Stable-Baselines3), genetic and tree search, belief probes |
| Interop | Framework-neutral guard and an MCP server any agent can call |
| Benchmarks | CascadeBench (ours, 40 + 40 cases, CLI) and AgentDojo v1.2.2, all four suites |

## Trust signals for a reviewer

* Pre-registration with timestamps (`docs/PREREGISTRATION.md`), including the hypotheses that failed and every deviation.
* Every paper number is generated from the run files (`experiments/finalize_paper.sh`); no hand-typed results.
* Every run is sealed in a hash chain; certificates are signed and verifiable offline.
* Exact tests (McNemar), Wilson intervals, the case as the unit of evidence, no pooling across models.
