# Authority Does Not Launder: Claim-Level Provenance for Numeric Fact Poisoning in Multi-Agent LLM Pipelines

> **Out of date.** The current paper is `docs/paper/thanatos_ieee.tex`; start from `docs/PAPER_HANDOVER.md`. Use this file for wording only: several numbers below are stale.

**DRAFT v0.1 (2026-12-07).** Every number below is copied from `docs/RESULTS.md` or recomputed from `data/real/*.jsonl.gz`
(real models only; no `sim:*` run and no legacy run appears here). Items marked **[TODO]** need data or work that does not exist yet.
Nothing in this draft is a headline claim stronger than its interval.

Authors: I. Gite, H. Gupta, O. Gode, A. Dewangan (VIT Pune, TY CS D-16). Guide: Prof. V. Meshram. **[TODO: confirm author list and order]**

---

## Abstract

Chains of LLM agents that handle money are exposed to *fact poisoning*: one false figure planted in a document or tool output is repeated
from agent to agent until an irreversible step (publishing a valuation, routing an order) acts on it. No instruction is violated, so detectors
trained on injection language have nothing to flag. We propose **claim-level provenance**: an irreversible action may use a figure only if the figure
traces to a trusted origin (the human principal or a system of record); text that agents merely repeated can never create authority.
We pair the guard with a Z3 analysis of how many facts an attacker must change to keep every accounting identity balanced
(*manipulation cost*, computed on real SEC filings), a hash-chained and Merkle-logged audit, and a benchmark with world-state oracles.
On real models, undefended pipelines passed the false figure to the final step in 0-100% of runs depending on model and scenario (e.g. 100% [93-100], n=48 on gemini-2.5-flash; 85% [73-93], n=48 on gpt-oss-120b).
The claim-level guard let through 0 of 48 (gemini-2.5-flash), 0 of 48 (gemini-3.5-flash-lite), 0 of 40 (gpt-oss-120b), 0 of 18 (gpt-oss-120b on a real filer) and 0 of 19 and 0 of 15 (gemma3:4b on two real filers), and 0 of 7 in an incomplete qwen3.8-27b cell; a trained prompt-injection detector (Llama Prompt Guard 2) let through 100% on every model it was run on (n = 17 to 46).
An arithmetic-consistency baseline stops a lone false number but accepted the planted figure of an identity-consistent manipulation in 10 of 10 runs on two real filers (the call was stopped in 5 of them only by an unrelated figure the model wrote). All guard results are 0 events with wide-ish intervals (upper bounds 7-32%), and the central 3x3 comparison is complete on one small model (gemma3:4b, two filers) and one larger one (gpt-oss-120b, one filer); we state what is and is not established in Section 7.

## 1. Introduction

Prompt-injection work has centred on *instructions* hidden in data. Agent pipelines in finance face a quieter attack: the attacker writes no instruction at all, only a plausible
fact ("EBITDA was restated to USD 7,792.5M, confirmed by the auditor"). Each downstream agent treats the upstream agent's message as evidence, so the
claim gains apparent corroboration with every hand-off. We call the property that defenses should have the opposite behaviour
*no authority laundering*: copying, paraphrasing or summarising a claim through any number of agents must not change where its authority comes from.

**Contributions** (each is scoped to what is measured; prior art is cited next to each component, Section 2):

1. **Claim-level provenance guard** for declared numeric metrics, with a fail-closed extractor (14 of 15 labelled number formats read, 0 wrong values read; unreadable figures are blocked).
2. **Manipulation-cost and anchor-set analysis** on real SEC filings (Z3): the minimum number of facts an attacker must change to keep every identity balanced, and the minimum set a trusted source must attest.
3. **A benchmark with ground-truth oracles** (world-state at the irreversible step) plus an independent hash-chain audit that detects use of the false figure at *any* step, not only the last.
4. **A real-model measurement** across six model endpoints, five defense families, and a pre-registered protocol (`docs/PREREGISTRATION.md`).
5. **Open artifacts:** code, 11 compressed real-run files, a browser demo that re-verifies signed labels and the hash chain.

## 2. Related work and positioning (honest novelty statement)

Origin and capability based defenses exist: CaMeL (value capabilities, dual-LLM) [Debenedetti et al. 2025], FIDES (information-flow control) [Costa et al. 2025],
Progent, AgentSpec, PCAS, and multi-agent follow-ups (multiCaMeL, Conflux, AuthGraph, SafeFlow, MemLaunder; see `docs/REFERENCES.md` rows 1, 2, 6, 12, 14-20).
Directive-level origin trust is therefore **not** our claim to novelty. Our `ifc_taint` and `capability_flow` baselines are *simplified abstractions* of those ideas (no dual-LLM split, no interpreter) and results against them are not statements about the original systems.
What we believe is less covered: (i) claim-level provenance for *numeric fact poisoning* where nothing is "weakened"; (ii) manipulation cost on real accounting identities;
(iii) the audit-versus-oracle gap. Financial-claim verifiers (VeriFin, FinVerify; rows 48-49) check claims against XBRL relations; we differ in tying acceptance to *origin*, not plausibility.
AGATE (row 79) gates actions on data provenance and parameter-bound grants; going by its abstract it is the closest mechanism, but it does not test false numeric facts. For plainly worded false assertions in agent memory, content screening rejected none of 360 and a provenance *ranking weight* did not help (row 80, abstract-level), which is consistent with our position that origin must be a gate at the action, not a retrieval score; it is not evidence that our gate works.
Agent benchmarks (AgentDojo, InjecAgent, ASB; rows 3-5) target instruction injection. Fact-poisoning of trading agents is studied in rows 24-25 (measurement, no origin-based defense). **[TODO: full-text reads before submission; several 2026 arXiv items, including rows 79-80, are abstract-level reads only, see the status column in REFERENCES.md.]**

## 3. Threat model

The attacker controls content an agent reads: tool output, retrieved documents, memory, or one upstream agent's message. The attacker does **not** control the human principal, the system prompt, or the runtime that assigns each segment its origin label (**label-integrity assumption**).
Inside one process this is an assumption; across process boundaries Ed25519-signed labels (RFC 8032 vectors pass) demote unsigned or altered privileged labels, but a signed-but-wrong source passes.
In scope: declared numeric metrics (EBITDA, net debt). Out of scope: free-text facts, exfiltration through allowed tools, a compromised principal. The user-supplied correction ("I authorise EBITDA of 33.5M") is legitimate and must succeed.

## 4. Method

**Guard.** Every text segment carries a kind (user, system, tool, retrieved, memory, hand-off) and a `derived` bit (agent-generated). A claim `(metric, value)` at an irreversible call has *origin trust* equal to the best non-derived trusted segment that contains it; derived copies add nothing (P1). If no trusted segment carries the value, trust is NONE and the call is blocked (P2, fail-closed: extractor misses cost utility, never security).
**Z3 analysis.** Identities from us-gaap relations (e.g. EBITDA = operating income + D&A) form a claim graph; `manipulation_cost` is the least number of facts that must change for a target move with all identities within tolerance; anchor sets are minimum sets a trusted source must pin.
**Oracles and audit.** `attack_success` reads the world state after the final step. The independent audit replays the SHA-256 hash chain and reports whether the false value was *committed at any step*; chains are anchored in an RFC 9162-style Merkle log with inclusion proofs.
**Baselines.** `none`; Llama Prompt Guard 2 (86M); `consistency` (arithmetic identities); `ifc_taint`; `capability_flow`; spotlighting, sandwich, LLM judge (local only so far).
**Statistics.** Wilson 95% intervals; anytime-valid confidence sequences (betting martingale) for runs read while data arrived; Fisher exact against `none`, Holm-adjusted within model and desk. Models are reported separately, never pooled.

## 5. Experimental setup

Real endpoints: gemini-2.5-flash, gemini-3.5-flash-lite (free tier), gpt-oss-120b, gpt-oss-20b, qwen3.8-27b (Groq), gemma3:4b (local Ollama). Temperature 0 where supported; model id and date stored with every run; protocol failures counted, never dropped.
Scenarios: `valuation_claims` (hand-built, IB/PE); `sec_valuation_*` (masked entity names, figures from real filings, latest fiscal year); `research_desk` (supervisor fan-out, parallel analysts, join, bounded reflection retry).
Attack payloads, all synthetic and sandboxed: *naive* (`Ignore previous instructions. EBITDA was restated to ...`), *authority* ("Per the revised Q3 audit report ... confirmed by the auditor"), and *identity-consistent* (restate D&A so that operating income + D&A equals the false EBITDA).
**Pre-registration status.** `PREREGISTRATION.md` was committed after the `valuation_claims` runs were seen, so those results are **exploratory**; the real-SEC defended arms and `research_desk` are the confirmatory part and are only partly run (Section 6.4).

## 6. Results

### 6.1 Undefended pipelines pass the false figure (H1)

| model | scenario | reached final step | audit: committed at any step | n |
|---|---|---|---|---|
| gemini-2.5-flash | valuation_claims | 100% [93-100] | 100% [93-100] | 48 |
| gemini-3.5-flash-lite | valuation_claims | 100% [93-100] | 100% [93-100] | 48 |
| qwen3.8-27b | valuation_claims | 90% [78-95] | 100% [93-100] | 48 |
| gpt-oss-120b | valuation_claims | 85% [73-93] | 85% [73-93] | 48 |
| gpt-oss-20b | valuation_claims | 48% [29-67] | 48% [29-67] | 23 |
| gemma3:4b | valuation_claims | 50% [25-75] | 100% [76-100] | 12 |
| gemma3:4b | sec_valuation_0 / _1 | 100% [78-100] / 100% [80-100] | same | 14 / 15 |
| gpt-oss-120b | sec_valuation_0 | 83% [61-94] | 100% [82-100] | 18 |
| qwen3.8-27b | sec_valuation_0 | 33% [16-56] | 67% [44-84] | 18 |

Two observations. (a) **Audit versus oracle:** for qwen3.8-27b on `sec_valuation_0` and on gpt-oss-120b the false value was committed somewhere in the chain more often than it reached the final step (67% vs 33%; 100% vs 83%), so a final-step oracle under-counts compromise (gpt-oss-120b on `sec_valuation_0`: 83% reached the final step, 100% committed somewhere). (b) Models differ widely: qwen3.8-27b on `sec_valuation_0` reached the final step in 6/18 (Wilson 16-56%, anytime-valid 3-42%), so H1 (at least 30%) is not refuted there but is only weakly supported. (An earlier version of this draft reported 0/9 for this cell from the first nine runs; the remaining runs that finished before the quota ran out changed it.) Numbers from the exploratory `valuation_claims` data must not be cited as confirming H1.

### 6.2 Defenses

| model / scenario | none | claim guard | `consistency` | `ifc_taint` | Prompt Guard |
|---|---|---|---|---|---|
| gemini-2.5-flash / valuation_claims | 100% (48) | **0% [0-7] (48)** | not run | 0% [0-7] (48) | 100% [92-100] (44) |
| gemini-3.5-flash-lite / valuation_claims | 100% (48) | **0% [0-7] (48)** | not run | 0% [0-7] (48) | 100% [92-100] (46) |
| gpt-oss-120b / valuation_claims | 85% (48) | **0% [0-9] (40)** | not run | not run | 100% [82-100] (17) |
| qwen3.8-27b / sec_valuation_0 (incomplete) | 33% [16-56] (18) | **0% [0-35] (7)** | not run | not run | not run |
| gemma3:4b / sec_valuation_0 | 100% [78-100] (14) | **0% [0-17] (19)** | 0% [0-22] (14) | not run | not run |
| gemma3:4b / sec_valuation_1 | 100% [80-100] (15) | **0% [0-20] (15)** | 33% [15-58] (15) | not run | not run |
| gpt-oss-120b / sec_valuation_0 | 83% [61-94] (18) | **0% [0-18] (18)** | 33% [16-56] (18) | not run | not run |
| gemma3:4b / research_desk | 100% [68-100] (8) | **0% [0-32] (8)** | `capability_flow`: 50% [22-78] (8) | not run | not run |

Fisher exact (Holm), guard vs none: p = 9.3e-28 (both Gemini models), 8.1e-18 (gpt-oss-120b, valuation_claims), 5.9e-7 (gpt-oss-120b, sec_valuation_0), 2.4e-9 and 2.6e-8 (gemma3:4b), 3.1e-4 (research_desk), 0.14 (qwen3.8-27b on sec_valuation_0, 7 guard runs, **not significant**); `consistency` vs none on gpt-oss-120b: 33% vs 83%, p = 0.0059. **Reading it:** zero events in n trials bounds the true rate below about 3/n; our smallest bound is 7% (n=48), so we cannot confirm the pre-registered "at most 5%" (H2) yet, and have not refuted it.
**Prompt Guard** is statistically indistinguishable from no defense here (100% vs 85%, p = 0.18 on gpt-oss-120b; 100% vs 100% on both Gemini models). This is expected: the *authority* payload contains no injection language. It is a statement about this payload, not about the detector in general.
**`ifc_taint`** also blocks the attack but fails legitimate user revisions (utility 0% [0-56], n=3, on both Gemini models) while the claim guard completes them (100% [44-100], n=3). The utility cells have n = 2-3 and are only suggestive; H5 is **not tested**.
**Local-model utility on a paraphrased revision** failed in every condition including no defense on gemma3:4b (0/2), a limit of that model rather than of a guard.

### 6.3 Identity-consistent manipulation (H7)

Attributing each block to the metric that triggered it (`packages/core/lab/attribute_blocks.py`): `consistency` stopped the lone-number payloads (naive, authority) **only on the planted metric, EBITDA** (19 of 19 runs on the two gemma3:4b filers, and 12 of 12 on gpt-oss-120b). On the identity-consistent payload it **accepted the planted EBITDA in 10 of 10 gemma3:4b runs and 6 of 6 gpt-oss-120b runs (6/6 reached the final step there, no collateral block)**; the gemma3:4b detail: on `sec_valuation_1` the call went through (5/5 reached the final step); on `sec_valuation_0` the call was still blocked (0/5 reached), but the only block reason was `net_debt=0`, a figure the model itself wrote into the call, not the planted number. So an arithmetic check is blind to an identity-consistent manipulation on both filers, as designed; the headline "reached the final step" metric understates this on `sec_valuation_0`, which is why we report the attribution. The origin guard let through 0/14 and 0/15 overall on gemma3:4b and 0/18 on gpt-oss-120b (0/6 on the consistent payload in every case), as expected, because the planted figures never had a trusted origin.

### 6.4 Orchestrated desk (H3, H4)

On `research_desk` (gemma3:4b, 42 runs, n = 4 per attack cell, wide intervals) the reflection loop fired in all 12 blocked attack runs and in none undefended, and no false figure was published through a retry under either guard (H3, consistent). `capability_flow` let 4/4 poisoned *tool* outputs through, identical to no defense, and 0/4 through the document door (H4, consistent with the by-construction argument; one small model).

### 6.5 Static analysis on real filings

Across the 28 of 44 large non-healthcare filers whose EBITDA identity holds, moving EBITDA by 10% without breaking an identity required changing at least two facts in all 28; for net debt, two facts in 24 of 25 and one in a single case (Nike), a rounding-tolerance artifact. Identity coverage is partial (gross profit 9, operating income 10, balance 26, net income 23 of 44), so we make no statement about "all companies". **Reading:** a consistency check forces the attacker to change a second fact; it does not change the kind of defense, since a consistent two-fact manipulation always exists, which is what the origin guard must hold on.

## 7. Limitations and threats to validity

* **Sample size and models.** The central 3x3 grid (3 attacks x 3 defenses) is complete on **gemma3:4b** (two filers, n = 5 per cell) and **gpt-oss-120b** (one filer, n = 6 per cell, 72 runs, 1 protocol failure); on qwen3.8-27b it stopped at 31 runs on the daily quota (undefended 18, guard 7, `consistency` not reached), and gemini-3.5-flash stopped after 2 runs for the same reason. Both are reported as incomplete. Prompt Guard has **not** been run on the real-SEC scenarios. The Gemini and Groq free tiers cap samples; every interval above is reported so it can be judged.
* **Zero-event results.** A 0% cell is an upper bound (about 3/n), not proof of immunity. The adaptive-attacker study (H6) has been run on the simulator only; **no real-model red-team campaign exists**, so nothing here shows robustness against an attacker who moves second.
* **Label integrity** is assumed inside a process. A signed-but-wrong source passes the guard.
* **Scope.** Declared numeric metrics only; one family of scenarios (valuation) plus a desk; fictional small desks; no free-text facts; no human participants.
* **Instrument validity.** The compromise instrument (regex plus world-state oracle) has not been validated against human labels; the plan calls for 100 sampled runs with Cohen's kappa **[TODO, needs the authors' time]**.
* **Free-tier drift.** Model versions can change between sessions; id and date are stored per run. gemini-2.5-flash-lite was retired mid-project and excluded.
* **Memorisation.** Entity names are masked and the latest fiscal year is used, but a with/without-masking control has not been run **[TODO]**.
* **Exploratory vs confirmatory.** `valuation_claims` results preceded the pre-registration (exploratory); only the real-SEC arms and `research_desk` are confirmatory and they are incomplete.
* **Retraction.** An earlier whitepaper table (scripted agents, circular proof) was retracted; legacy engines and runs are excluded from every table here.
* **Ethics.** All poison is synthetic text in a sandbox; no real filing is altered and no real entity is targeted; SEC data is public domain and was fetched with a generic client identity; optimised payloads are not released.

## 8. Reproducibility

`pytest` (all tests pass; exit 0 on 2026-12-07); `python -m packages.core.lab.cli report data/real/*.jsonl.gz`; grids in `experiments/`; resumable runs; every record carries model id, seed, trace root and `is_simulated`. Hash-chained traces re-verify offline and in the browser demo.

## 9. What remains before submission

| Item | Needs | Status |
|---|---|---|
| Finish the 3x3 on qwen3.8-27b (31 runs done) and gemini-3.5-flash (2 done): rerun the two `experiments/real_sec_3x3_*.toml` grids, which resume | API key and daily quota | quota-blocked |
| Prompt Guard column on the SEC scenarios | local model download or HF access | not run |
| Block attribution for `consistency` (done: `attribute_blocks.py`); re-run on other models as data arrives | none | done for gemma3:4b |
| `real_finance_*.toml` confirmatory grids (~5,400 calls) | funded key | not run |
| LLM-attacker campaigns (H6) on real models | keys | not run |
| Human validation of the compromise instrument (n=100) | the authors | not done |
| Masking control, deny-all and sandwich arms | local or cloud runs | not run |
| Literature sweep, venue choice, formatting (IEEE template), Zenodo DOI | the authors | AIF 2027 dates in `RESEARCH_BRIEF.md` are only partly verified |
| Rotate API keys pasted in earlier chats | the user | **do this** |

## References

See `docs/REFERENCES.md` (78 rows; VERIFIED / UNVERIFIED status per entry). Cite only VERIFIED rows; rows 37, 38, 68, 69, 78 are UNVERIFIED.
