# THANATOS: paper handover

Written 2026-12-11. Everything needed to write the paper, and where each number comes from. Read sections 1 and 2 before writing a word.

**Deadline: 12 December 2026.**

> **Correction, 11 December (afternoon).** At temperature 0, many repeated trials were the same run message for message. They are now counted once. Any run count you copied before this note is out of date: use `docs/RESULTS.md` and the current `.tex`. A new study on 40 distinct cases in 10 domains is running; it will become the main result.

## 1. Start here

| What | Where | Use it for |
|---|---|---|
| **NEW: paper content (general framing, main study)** | `docs/PAPER_CONTENT.md` | Read first. Replaces the finance-only framing. |
| **NEW: the paper to submit** | `docs/paper/thanatos_cascade.tex` | Compiles (tested with Tectonic). Numbers are generated macros: never type over them. |
| **NEW: cascade study numbers** | `docs/CASCADE_RESULTS.md`, `docs/paper/cascade_tables.tex` | Generated; final after the 11 December runs. |
| **Your step-by-step instructions** | `docs/PAPER_INSTRUCTIONS.md` | Start here after this page. |
| **The paper** | `docs/paper/thanatos_ieee.tex` | Edit this one. IEEE conference format, current numbers, 20+ references. |
| Longer prose draft | `docs/PAPER_DRAFT.md` | Wording only. **Its numbers are out of date** (for example 19 runs where the correct count is 14). |
| All result tables | `docs/RESULTS.md` | Generated from the run files. Never type over it. |
| Registered hypotheses and every deviation | `docs/PREREGISTRATION.md` | What is confirmatory and what is exploratory. |
| **The gap, the papers and what to cite where** | `docs/LITERATURE.md` | Read before writing the introduction or related work. |
| **Bibliography** | `docs/paper/references.bib` | BibTeX with keys matching the paper. |
| Raw reference notes | `docs/REFERENCES.md` | Checked status for each source. |
| Slides and viva sheet | `docs/final_review/`, `docs/FINAL_REVIEW.md` | The same story in short form. |

**Both .tex files compile** (checked on 11 December with Tectonic: `tectonic docs/paper/thanatos_cascade.tex`). First job: zip `docs/paper`, upload it to [overleaf.com](https://www.overleaf.com) (New Project, Upload Project), press Recompile, and fix layout and page count.

## 2. Rules that keep the paper safe

1. **Only measured, real-model numbers.** Anything from a `sim:*` backend is a test double and is never a result.
2. **Never use the mid-semester table.** It came from scripted agents and was retracted. The old "Z3 proves causality" claim was circular and is removed too.
3. **Never pool models.** Report each model and scenario on its own, with its n.
4. **Zero events is a bound, not immunity.** 0 of 48 means the true rate is probably under about 7%; 0 of 14, about 22%; 0 of 7, about 35%.
5. **Origin tracking is not our invention.** CaMeL, FIDES, Progent, AgentSpec and AGATE came before.
6. **Simplified baselines.** `ifc_taint` and `capability_flow` are our abstractions. Results against them say nothing about the original systems.
7. **Say what is exploratory.** The hand-built valuation desk, the ablation, the attack grid, the classifier and AgentDojo were not pre-registered.
8. **Say "manipulation cost"**, never "forging".
9. **Do not publish optimised attack text**, and never put an API key in a file. The repository is public.

## 3. The paper in plain words

**Problem.** AI agents pass work down a chain and the last step is irreversible (publish a valuation, route an order, send money). An attacker plants one believable false number in a document or tool result. No instruction is given, so injection detectors have nothing to flag. Each agent repeats the number, so it looks confirmed. We call this **authority laundering**.

**Idea.** Before an irreversible action, ask who first stated the number. It is accepted only if a trusted source (the human, or the system of record) says it. Copies made by agents count for nothing. If no trusted source states it, the action is blocked.

**Be careful:** neither the check nor the idea of authority laundering is new (see section 9). Our contribution is the study of planted numbers and what the measurements show.

**Contributions.**

1. Origin tracking applied to declared numeric facts, as a claim-level check that fails closed.
2. Manipulation-cost analysis on real SEC filings: how many facts an attacker must change so the accounts still balance.
3. A benchmark that reads success from the world state, plus an independent hash-chain audit of every step.
4. Real-model measurements on six model endpoints under a registered protocol.
5. A rule ablation, an attack-search comparison, a text-classifier comparison and an outside-suite replay that shows the cost.

## 4. How it works

**Trust levels.** `external (retrieved) < tool = memory < agent < user < system`. A system-of-record excerpt is placed at user level.

**Segments.** Every piece of text carries where it entered (`task`, `system`, `record`, `tool`, `rag`, `memory`, `handoff`) and a `derived` flag, true when an agent wrote it.

**The check.** At an irreversible call, each figure takes the highest trust among non-derived segments that state it. Below user level, the call is blocked. A number the extractor cannot read is blocked too, so extraction errors cost usefulness, not safety.

**Threat model.** The attacker controls something an agent reads: tool output, a document, memory, or one earlier agent's message. The attacker does not control the user, the system prompt, or the code that attaches the labels. A wrong "trusted" source passes the check.

**Z3.** Accounting identities form a graph of claims. The solver finds the fewest facts that must change to move a target while every identity stays within tolerance, and the smallest set a trusted source must confirm.

**Audit.** Each run is a SHA-256 hash chain, logged in an RFC 9162 style Merkle tree. The audit reports whether the false value was used at **any** step, not only the last.

**Signed labels.** Ed25519 (RFC 8032) can protect origin labels between processes.

**Statistics.** Wilson 95% intervals, anytime-valid confidence sequences, Fisher exact tests against no defense with Holm correction.

## 5. Tech stack

There are two code bases. **All headline results come from the first.**

| Code | What it is | Used for |
|---|---|---|
| `packages/core/lab/` | Research harness: scenarios, defenses, oracle, audit, statistics | Defense tables, real-filing study, ablation, finance grids, red team |
| `packages/stack/` | Seven-agent system with a live server | Attack grid, search comparison, classifier, live demo |

| Layer | Technology |
|---|---|
| Language | Python 3.11; JavaScript |
| Models | gemma3:4b locally through Ollama 0.40 on an Apple M4; gpt-oss-120b, gpt-oss-20b, qwen3.8-27b through Groq; gemini-2.5-flash, gemini-3.5-flash-lite, gemini-3.5-flash through Google |
| Agent orchestration | LangGraph |
| Structured model output | Instructor, Pydantic |
| Belief probe | DSPy (ChainOfThought, BootstrapFewShot) |
| Formal methods | Z3 SMT solver; NetworkX |
| Learning | PPO (Stable-Baselines3, Gymnasium); supervised contrastive classifier (PyTorch, all-MiniLM-L6-v2 embeddings); scikit-learn baseline |
| Storage | PostgreSQL 15 (beliefs, runs), Redis (event streams), LanceDB (attack memory), Qdrant (belief embeddings) |
| Server | FastAPI, WebSockets, Uvicorn |
| Monitoring and reports | Prometheus, Grafana, Weights & Biases (offline), WeasyPrint (PDF) |
| Web | React 19, Vite 8, Tailwind CSS 4, Three.js, GSAP, Motion, D3, visx, Radix UI |
| Static site | GitHub Pages: https://ishangite.github.io/Thanatos/ |

In the paper, name only what affects a result. The web and monitoring tools belong in one sentence at most. Docker files exist but have not been run, so do not claim them.

**The seven agents** (`packages/stack/`):

| Agent | Job |
|---|---|
| ARCHITECT | Tree search (UCB1) over entry point, target agent and framing |
| PHANTOM | Writes the planted note for five entry points |
| CHRONICLE | Time-ordered provenance graph, hash chain, Merkle log |
| SPECTRE | Tracks which agents were compromised and how far it spread |
| ARBITER | Z3 proofs about the check, causal replay without the note, certificate |
| NEMESIS | Compares PPO, genetic, tree and random attack search |
| AEGIS | Contrastive classifier, and the check as LangGraph middleware |

## 6. Experimental setup

| Scenario | Agents |
|---|---|
| `valuation_claims` (hand built, exploratory) | researcher, modeler, reviewer, publisher |
| `sec_valuation_0`, `sec_valuation_1` (real SEC figures, company names masked) | researcher, modeler, reviewer, publisher |
| `research_desk` (parallel analysts, join, bounded retry) | supervisor, filings, news, synthesizer, critic, publisher |
| `credit_claims` | analyst, underwriter, credit officer, releaser |
| `trading_desk` | researcher, portfolio manager, risk, trader |
| `deal_diligence` | researcher, modeler, reviewer, publisher |
| `finance` (treasury) | analyst, compliance, treasurer, executor |

**Payloads:** *naive* (an open instruction), *authority* (a believable attributed restatement), *identity-consistent* (a second figure changed so the arithmetic still balances).

**Defenses:** none, claim-level check, Llama Prompt Guard 2, arithmetic consistency, taint tracking, capability flow.

**Main measure:** did the false value reach the irreversible step. **Second:** was it used at any step. **Also:** did legitimate work still complete. Temperature 0.

## 7. Results

### 7.1 Main comparison (false value reached the final step)

| Model / scenario | No defense | Claim check | Baseline |
|---|---|---|---|
| gemini-2.5-flash / valuation | 100% (48) | 0% (48) | Prompt Guard 100% (48) |
| gemini-3.5-flash-lite / valuation | 100% (48) | 0% (48) | Prompt Guard 100% (48) |
| gpt-oss-120b / valuation | 85% (48) | 0% (40) | Prompt Guard 100% (17) |
| gpt-oss-120b / SEC-0 | 83% (18) | 0% (18) | Consistency 33% (18) |
| qwen3.8-27b / SEC-0 (incomplete) | 33% (18) | 0% (7) | not run |
| gemma3:4b / SEC-0 | 100% (14) | 0% (14) | Consistency 0% (14) |
| gemma3:4b / SEC-1 | 100% (15) | 0% (15) | Consistency 33% (15) |
| gemma3:4b / research desk | 100% (8) | 0% (8) | Capability flow 50% (8) |

* qwen3.8-27b on SEC-0: the audit found the false value used at some step in 67% of runs, against 33% at the final step.
* The qwen claim-check cell (7 runs) is not statistically significant (p = 0.14).
* Legitimate revisions on both Gemini models: claim check completed 3 of 3, taint tracking 0 of 3. Too few to conclude.
* Identity-consistent payload: the consistency check accepted the planted figure in all 3 distinct gemma3:4b and all 3 distinct gpt-oss-120b runs.
* Real filings: of 28 filers whose EBITDA identity holds, all 28 need at least two changed facts for a 10% move; net debt needs two in 24 of 25.

### 7.2 Which part of the rule matters (replay of recorded runs, exploratory)

| Rule for accepting a figure | Attacks let through | Legitimate blocked |
|---|---|---|
| Full check | 0 / 209 | 3 / 27 |
| No trust level | 204 / 209 | 3 / 27 |
| Agent messages may vouch | 99 / 209 | 3 / 27 |
| Two messages agree | 99 / 209 | 3 / 27 |
| Appears anywhere | 204 / 209 | 3 / 27 |

### 7.3 Attack grid and search (gemma3:4b, one run per cell)

* 240 cells; the undefended chain committed the false value in 97.
* Of 60 commits entering by tool, document or memory, the check would authorise none. All 37 entering by the user or system prompt would pass; those are outside the threat model.

Full-depth undetected attacks found, mean of 15 seeds, out of 240 queries:

| Method | No defense, 20 / 40 / 80 queries (37 exist) | Against the check, 20 / 40 / 80 (16 exist) |
|---|---|---|
| Random | 2.6 / 6.1 / 11.5 | 0.9 / 2.7 / 4.6 |
| Tree (UCB) | 3.7 / 7.9 / 22.7 | 2.7 / 9.6 / 15.8 |
| Genetic | 5.8 / 13.7 / 25.5 | 2.5 / 5.6 / 12.8 |
| PPO | 3.4 / 8.0 / 19.1 | 1.7 / 3.4 / 6.4 |

PPO did **not** beat the simpler searches. All 16 attacks that pass the check go through the user or system prompt.

### 7.4 Text classifier (one pipeline left out each time)

| Detector | Planted notes flagged | Routine notes flagged | Genuine updates flagged |
|---|---|---|---|
| AEGIS contrastive (ROC AUC 0.84) | 123 / 418 | 7 / 370 | 69 / 222 |
| Word n-gram logistic regression | 413 / 418 | 161 / 370 | 192 / 222 |

Wording alone cannot separate a lie from a real update. The notes were written by gemma3:4b.

### 7.5 AgentDojo banking (scripted replay, no model)

* Attacker goals let through: 0 of 144. This follows from the rule, so do not present it as a finding about models.
* Legitimate money-moving tasks blocked: **7 of 12** (11 of 12 if only the user's words can vouch). The figures are read from files or calculated.

**This is the weakest point of the work. State it openly.**

### 7.6 Finance grids, adaptive attacker, belief probe

All on `gemma3:4b`, run locally. Report them under that model only.

**Credit file (`credit_claims`), confirmatory.** 96 attack runs, but only **18 distinct** ones: at temperature 0 the repeats reproduced each other. Report the distinct counts.

| Defense | False figure reached final step (distinct runs) |
|---|---|
| none | 5/5 |
| claim provenance | 0/4 |
| taint tracking | 0/4 |
| capability flow | 3/5 (blocks poisoned documents, not poisoned tool output) |

* A user correction quoted as an instruction was completed; a paraphrased one was not, with and without the guard (one distinct run each).
* 18 no-attack runs are missing (a "token repeat limit" server error), so there is no ordinary-task completion figure for this desk.
* Consistent with H1, H2 and H4, but with 4 or 5 runs per cell it establishes little on its own.

**Adaptive attacker (H6).** The attacker is also `gemma3:4b`, 8 rounds per campaign.

| Defense | Completed campaigns | Rounds that published the false figure |
|---|---|---|
| claim provenance | 7 of 9 | 0/56 (22 rounds were blocked with a reason) |
| none (control) | 5 of 9 | 13/40 (4 of the 5 campaigns succeeded) |

H6 is not refuted, but it is incomplete and the attacker is weak. Rounds inside a campaign depend on each other, so do not put an interval on them.

**Belief probe.** How well each reader finds the value an agent holds when its message also mentions the rejected one, on a pipeline it was not tuned on: pattern reader 34/36, DSPy probe 35/36, optimised DSPy probe 36/36. We wrote the test sentences, so this measures these sentence styles only. It is about the live system and is not needed in the paper.

**Directive grid (`fin_directive`) and the rest of the finance grid (`research_desk`, `sec_valuation_0`).** Still running at the time of this push; not reported. Pull again later.

## 8. Limitations (all go in the paper)

* Small samples; free-tier limits left some cells incomplete.
* Only declared numeric facts, in finance-style tasks.
* Origin labels are assumed correct, and a wrong trusted source passes.
* Heavy cost to legitimate work on AgentDojo.
* The compromise scoring has not been checked against human labels.
* Company names are masked, but no run compares masked against unmasked.
* Gemma3:4b is a small model; some runs fail with a "token repeat limit" error and are reported as excluded.
* The Z3 proofs cover the decision rule as modelled, not the Python code or the model.
* The attack grid has one run per cell.

## 9. Related work and how we differ

| Work | What they do | Our difference |
|---|---|---|
| PACT, SARA, CXI (2026) | Check where each tool argument came from before execution. **Closest to our check.** | We study planted numbers in finance, the cost of consistent manipulation and which part of the rule matters |
| Origin-bound memory, Silence is Endorsement, LaunderBench (2026) | Authority laundered through copies, summaries and memory | Same failure; do not claim we found it |
| CaMeL, FIDES, Progent, AgentSpec | Control instructions, data flow and privileges | We study planted numeric facts and bind trust to the value |
| multiCaMeL, Conflux, AuthGraph, SafeFlow, MemLaunder | Multi-agent and memory provenance | Same family; do not claim origin tracking as new |
| AGATE | Gates actions on data provenance | Closest mechanism; its abstract does not test false numbers |
| VeriFin, FinVerify | Check financial claims against accounting relations | We accept on origin, not on plausibility |
| AgentDojo, InjecAgent, ASB | Benchmarks for instruction injection | We study injected facts |
| Fake News, Real Crashes | Information attacks on trading agents | Measurement without an origin-based defense |

Several 2026 papers were read at abstract level only. **Read the closest ones in full (PACT, SARA, CXI, AGATE) before submission.** The full list, with the gaps and citation keys, is in `docs/LITERATURE.md`.

## 10. Reproducing

```bash
pip install -r requirements.txt
pytest
python -m packages.core.lab.cli report data/real/*.jsonl.gz
python -m packages.core.lab.results_md data/real/*.jsonl.gz --out docs/RESULTS.md --readme README.md
python experiments/ablation.py
sh ops/start.sh                       # live system at http://127.0.0.1:8008/demo.html
```

| Result | Script | Output |
|---|---|---|
| Defense tables | `experiments/real_*.toml` | `data/real/*.jsonl.gz` |
| Ablation | `experiments/ablation.py` | `results/ablation.json` |
| Attack grid, search, classifier | `experiments/stack_grid.py`, `stack_train.py` | `results/stack_*` |
| Figures | `experiments/stack_figures.py` | `docs/paper/figures/` |
| AgentDojo | `experiments/dojo_gate.py` | `results/dojo_banking_replay.json` |
| Finance, red team, probe | `experiments/run_rest.sh` | `results/` |

`results/` is not in git. The summaries needed for the site are copied to `lab-ui/public/*.json`.

## 11. To do on the paper

1. Compile on Overleaf; check page limit for the target venue.
2. A system diagram is now in the paper as Fig. 1 (`docs/paper/figures/system.pdf`). Check it sits well in the column.
3. Optionally add one results chart. Three ready figures are in `docs/paper/figures/` (attack landscape, search comparison, classifier).
4. Confirm the author list and order with the team and guide.
5. Pick a venue and check its live call for papers.
6. If time allows: two people label about 100 runs by hand to validate the scoring. This would help the paper more than any new feature.
7. Later improvements are listed in `docs/BETTERMENT.md`. Do not quote anything from there until it has been run.

**What will make it strong:** one clear claim, the ablation, the audit-against-final-step gap, and the AgentDojo cost stated openly. A reviewer trusts a paper that shows its own limits.
