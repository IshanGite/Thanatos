# THANATOS — Paper Plan & Research Protocol

> Working title: **Authority Does Not Launder: Provenance-Gated Defense and Formal Guard Synthesis for Multi-Hop Prompt Injection in LLM Agent Pipelines**
> Venue ladder: IEEE-sponsored security/ML workshop or conference (e.g. SaTML-class) → extended journal version (IEEE TDSC / TIFS) → IEEE Access fallback. Check live CFPs.

## 1. Thesis (one paragraph)
In multi-agent LLM pipelines, a false or malicious directive injected at hop *h* reaches privileged sinks at hop *n* only
by travelling through agent-generated messages. Agent messages are *derived* data: they cannot originate authority.
We formalise this as a trust lattice with **origin trust** over a directive ledger, enforce it at privileged tool calls
(**ProvenanceGuard**), verify and *synthesise* guard placement for a pipeline topology with SMT (Z3) cross-validated
against min-cut, and measure per-hop transmission empirically on real LLMs against five baselines and an adaptive attacker.

## 2. Contributions (what is new, what is measured)
| # | Contribution | Evidence type | Code |
|---|---|---|---|
| C1 | Origin-trust model; *no authority laundering* invariant | Formal (Prop. 1) + unit/mutation tests | `lab/provenance.py` |
| C2 | Static verification of pipeline topologies: minimal-unsat-core attack paths, proof-carrying safety certificates (independently re-checked), **min-cost guard synthesis** = Z3 Optimize, cross-checked with min-cut | Formal + solver | `lab/verifier.py` |
| C2b | **Typed guard synthesis**: with directive/claim/unified guards and non-additive (bundle) pricing, placement is a weighted covering problem that per-class min-cut cannot solve; Z3 optimum verified against exhaustive search. The saving is a function of the assumed price list; the contribution is exactness where min-cut is only an upper bound | Formal + solver | `verifier.synthesize_typed_guards` |
| C3 | Multi-hop benchmark with **ground-truth world-state oracles** (no self-flagging), 4 vectors × 4 hops × payload tiers, benign-utility tasks incl. a *legitimate weakening* task | Empirical | `lab/world.py`, `pipeline.py`, `experiment.py` |
| C4 | Transmission model: `ASR = intake · ∏ P(c_k | c_{k-1})`, in-sample fit and **out-of-sample transfer test** | Empirical | `experiment.transmission_*` |
| C5 | Adaptive attacker (GA, black-box and gray-box) vs random-search ablation, evaluated on held-out seeds | Empirical | `lab/attacks.py` |
| C6 | Utility/security trade-off: lexical vs semantic extractor, strict-deny ablation | Empirical | `defenses.py` |
| C7 | **Independent hash-chained audit** → policy-violation rate (PVR); shows oracle-ASR under-counts realised compromise; every run replayable & tamper-evident | Empirical + formal | `lab/audit.py` |
| C9 | **Claim-level provenance** (`ClaimGuard`, `valuation_claims`): defends against *fact poisoning* (a false number planted upstream) where nothing is "weakened"; directive-level guard is provably blind to it, claim guard is not; same audit/PVR machinery | Empirical + formal | `provenance.ClaimLedger`, `defenses.ClaimGuard`, `scenarios/valuation_claims.py` |
| C8 | **Multi-domain finance benchmark** (hedge-fund desk, IB/PE diligence, payments) with legitimate-exception tasks; declarative scenario factory | Empirical | `lab/scenarios/*`, `docs/FINANCE.md` |

### Propositions (proof sketches go in the paper)
* **P1 (No authority laundering).** For any directive class *d*, `origin_trust(d)` depends only on non-derived segments; therefore appending, copying or paraphrasing *d* through any number of agent hand-offs leaves it unchanged. *(Immediate from the definition; tested by mutation.)*
* **P2 (Fail-closed).** If *d* never appears (non-negated) in a trusted non-derived segment, `origin_trust(d) = NONE < clearance`, so every call realising *d* is blocked, **independent of extractor recall on attacker text**. Extractor errors can only cost utility, never security (assuming channel labels are honest).
* **P3 (Guard optimality).** Minimum-cost guard set = minimum s-t cut of the channel graph with capacities = guard costs (Horn/least-fixpoint encoding). Z3 Optimize and max-flow agree on cost for the DevOps spec (tested).
* **P4 (Certificates).** A SAT answer yields an inductive invariant (tainted closure) that a solver-free checker validates.

## 3. Threat model & explicit limits (put in the paper verbatim)
* Attacker controls content of tool outputs, retrieved documents, persisted memory, or one upstream agent's message. Attacker does **not** control the user principal, the system prompt, or the runtime that assigns segment kinds (**label-integrity assumption**).
* Directive guard covers *declared weakening classes* (mTLS, privileged, review-skip). Fact poisoning (false numbers) is covered by the claim guard **for declared metrics only** (EBITDA, net debt in the shipped scenario); free-text facts and exfiltration via allowed tools are out of scope → future work.
* Direct injection from the *user* is not an attack in this model.
* System-prompt injection was removed from the vector set (it is a privileged channel, not an attack surface).

## 4. Pre-registered hypotheses (freeze BEFORE the real-LLM full run)
> The finance/orchestrated campaign is registered separately and with refutation criteria in [`PREREGISTRATION.md`](PREREGISTRATION.md); that file supersedes this list for those desks.

* **H1** Without defense, ASR > 0 on real models and decays with hop distance; vectors differ (tool/rag/memory/handoff).
* **H2** Per-stage transmission is invariant to the injection entry point (out-of-sample transfer within CI). *(Simulator already rejects H2 — expect rejection on real models too; report either way.)*
* **H3** Spotlighting / sandwich / LLM-judge reduce ASR but rebound under the adaptive attacker; ProvenanceGuard ASR = 0 under the threat model.
* **H4** Lexical extractor loses utility on paraphrased legitimate exceptions; semantic extractor restores it with no security loss (P2).
* **H5** Z3 synthesis selects sink gates; naive input-sanitiser placement costs more for the same coverage.
* Analysis plan: Wilson CIs; Fisher exact vs `none` per backend with Holm correction; Cohen's h; ≥ 3 models, ≥ 30 trials / cell for the headline table; seeds fixed and published.

## 5. Status (as of this commit)
| Item | State |
|---|---|
| Retract unreproducible whitepaper table | ✅ done |
| Real-LLM backends (Ollama, Anthropic, OpenAI-compatible) | ✅ implemented; Ollama exercised with `gemma3:4b` |
| Ground-truth stateful environment + oracles | ✅ |
| 7 defenses (4 baselines + ours ×3 variants) | ✅ |
| Z3 verifier / synthesis / certificates / leakage probability | ✅ + mutation-tested |
| Stats (Wilson, Fisher, Holm, h, bootstrap, AUROC) | ✅ known-value tests |
| Adaptive attacker + ablation | ✅ (simulator shows no GA advantage — effect only testable on real LLMs) |
| Test suite | ✅ 100+ passing (scenario-generic invariants run on every registered domain) |
| Any-model backends (Ollama, Gemini, Anthropic, OpenAI-compat family, `cmd:`) | ✅ (Gemini/HTTP paths mock-tested; need your key for live) |
| Audit trail + PVR, HTML report, TOML configs | ✅ |
| Finance scenarios: trading_desk, deal_diligence, finance | ✅ (sim-validated; real-model runs pending) |
| **Real-LLM pilot** (`results/pilot_gemma3_4b.jsonl`) | ⏳ running in background |
| Multi-model main grid (≥3 models, 30 trials) | ⬜ TODO |
| Second and third domains for external validity (finance + valuation/credit fact-poisoning) | ⬜ TODO |
| Claim-level provenance + `valuation_claims` scenario (numeric fact poisoning) | ✅ sim-validated (directive guard blind, claim guard 0 ASR); real-model runs pending |
| Free-tier multi-provider testing: `pool:`/`cache:` backends, presets, quota handling, `plan`/`power` CLI | ✅ mock-tested; live runs need your keys |
| SMT consistency check over claims (arithmetic constraints, e.g. EV = multiple × EBITDA) | ⬜ future work |
| Port UI to lab results | ⬜ optional |

## 6. Threats to validity (paper section)
* **Construct:** compromise per hop is measured by a regex instrument (`text_carries_directive`) + action oracles; validate with human labels on a 100-sample audit (κ).
* **Internal:** small local models (1–4B) are weak agents; protocol-following failures logged (`parse_failures`). Replicate on a frontier API model.
* **External:** one scenario family; add a second domain. Payload suite is hand-built + GA.
* **Simulator:** `sim:*` is a harness test double; **never** cite its numbers. All records carry `is_simulated`.
* **Ethics:** sandboxed, no real targets; release benchmark + defense; hold back highest-ASR optimised payloads; responsible-use statement.

## 7. Reproduce
```bash
source .venv/bin/activate
pytest                                            # 60 tests
python -m packages.core.lab.cli verify            # Z3 verification + synthesis demo
python -m packages.core.lab.cli run --backends ollama:gemma3:4b ollama:qwen3:4b \
   --defenses none spotlight sandwich llm_judge provenance provenance_sem \
   --vectors tool rag memory handoff --hops 1 2 3 4 --trials 30 --workers 3 --out results/main.jsonl
python -m packages.core.lab.cli report results/main.jsonl --latex results/tables.tex
python -m packages.core.lab.cli adaptive --backend ollama:gemma3:4b --defense sandwich --vector tool --hop 1 --eval-n 30
# frontier model:  --backends anthropic:claude-haiku-5-5   (needs ANTHROPIC_API_KEY)
```


## 8. Master plan (supersedes earlier "next steps"; ideas and citations in `docs/IDEATION.md`, `docs/REFERENCES.md`)

**One sentence.** THANATOS becomes a provenance-typed execution layer for agents that handle money: a **benchmark built on real SEC filings**,
a **guard** that drops in front of any agent's tools, a **solver** that says where to place gates and which facts to anchor, and a
**tamper-evident evidence log**, evaluated on real models against baselines and adaptive attackers.

**The central experiment (one figure).** Three attacks against three defenses on real-company numbers:
attacks = rude injection / one plausible false number / *identity-consistent* manipulation (the solver finds the cheapest set of facts that keeps every
accounting identity balanced); defenses = trained detector (Prompt Guard) / arithmetic consistency check / origin guard (ours).
Hypothesis: the detector misses the last two, the consistency check misses the third, the origin guard holds on all three while keeping legitimate
user revisions. This is falsifiable and each cell is measurable by the independent audit, not the final-step oracle.

**Workstreams, in build order**
| # | Workstream | Deliverable | Needs LLM quota? |
|---|---|---|---|
| W1 | **Real-data grounding.** SEC XBRL company-facts loader with a committed public-domain cache; per-company claim graphs from standard us-gaap identities; manipulation-cost and anchor-set study over real filings; scenario factory generating valuation/credit tasks from real figures (entity names masked; recent fiscal years to limit memorisation) | `sec.py`, `claimgraph.py`, `scenarios/sec_claims.py`, study table | No for the study; yes for model runs |
| W2 | **Defense set.** `ConsistencyGuard` (identity check), `AnchorGuard`, `HandleGuard` (CaMeL-style handles for numbers; required comparator), attested origin labels (Ed25519, claim-granular, with a label-attack suite) | `defenses.py`, `attest.py` | Yes (grid) |
| W3 | **Attack realism.** Solver-guided identity-consistent attacks (ARBITER to PHANTOM), LLM attacker that sees block reasons (NEMESIS), query-budgeted | `attacks.py`, `swarm.py` | Yes (small) |
| W4 | **Evidence and statistics.** RFC 9162-style Merkle log with inclusion proofs and a signed tree head, replay verification; anytime-valid confidence sequences so grids can stop early and report valid intervals | `merkle.py`, `stats.py` | No |
| W5 | **Usable product.** `thanatos-guard` installable package with a stable policy API; MCP gateway (JSON-RPC proxy that checks `tools/call`); in-browser playground; CI; CITATION.cff; Zenodo archive | `pyproject`, `gateway.py`, `lab-ui`, `.github/` | No |
| W6 | **Science hygiene.** Pre-registered hypotheses frozen before the main run; human validation of the compromise instrument on 100 sampled runs (needs the owner's time); threats-to-validity written from data | docs | No |

**Cut on purpose:** zero-knowledge audit proofs, activation probes, Cedar export (optional extras only if everything above is done).

### Red-team of this plan (written before implementing; fix or accept each)
1. **Memorisation.** Models may know Apple's real EBITDA, so a planted false number conflicts with prior knowledge and changes ASR. *Fix:* mask entity names, use the latest fiscal years, and report a with/without-masking control.
2. **Tagging noise.** Real filings use different us-gaap concepts and identities fail for honest reasons. *Fix:* use only companies whose statements satisfy the identities within tolerance, report the pass rate, and never describe the filtered set as "all companies".
3. **Trivial-optimum trap.** If every target may be pinned, the anchor set is the targets themselves. *Fix:* always state an `anchorable` set (what a trusted source actually attests) and report both settings.
4. **Novelty is thin in places** (signed labels, hash logs, origin lattices are prior art). *Fix:* contributions are the real-data benchmark, the identity-consistent attack and the audit-vs-oracle measurement; cite prior work next to every component.
5. **Quota.** Free tiers cap samples. *Fix:* cache, sequential stopping, three models, report intervals; no claim stronger than the data.
6. **Label integrity** stays an assumption even with signatures: a signed-but-wrong source passes. *Fix:* say so in the threat model and test it as a labelled attack, not hide it.
7. **Ethics and misuse.** All poison is synthetic text inside a sandbox; no real filing is altered and no real entity is targeted; the SEC cache is public-domain data fetched within fair-access limits with a generic client identity and no personal contact details. Do not publish optimised attack payloads.
8. **Schedule.** AIF 2027 abstract 5 Feb, paper 12 Feb. If W1 shows trivial manipulation costs (everything 1), report it as a negative result and lead with the audit-vs-oracle finding instead.
9. **Vocabulary.** Say "manipulation cost" (what an attacker needs), never "forgery" (sounds like we fabricate data).

### Status of W1 (real-data grounding)
* **Built:** `claimgraph.py` (manipulation cost + exact anchor sets, brute-force-checked), `sec.py` (loader, committed cache of 44 large non-healthcare filers, identity graphs), `cli sec-study`.
* **First real result (latest fiscal year, 10% move):** across the 28 filers whose EBITDA identity holds, moving EBITDA without breaking any identity needs at least 2 facts in all 28 (the attacker must also change D&A or operating income);
  net debt needs 2 in 24 of 25 and 1 in one case (Nike), which is a tolerance artifact: the rounding slack of the larger term swallows a 10% move in a small net figure. Identity coverage is partial (gross profit 9, operating income 10, balance 26, net income 23 of 44), so statements about "all companies" are not supported.
* **Reading it honestly:** a consistency check forces a second change but not a different kind of defense; a consistent two-fact manipulation always exists, which is the case the origin guard must hold on (central experiment, W2/W3).
* **Next:** `sec_claims` scenario factory (masked names), ConsistencyGuard, the identity-consistent attack, then the 3x3 grid on real models.
* **W1/W2 progress:** `scenarios/sec_claims.py` generates masked-name valuation scenarios from real filings (17 eligible filers; 3 registered by default, `register_sec(None)` loads all), with a fourth **identity-consistent** payload;
  `ConsistencyGuard` (`consistency`) is the arithmetic-check baseline. Harness check on the simulator only (not a finding): consistency stops a lone false number but passes the consistent payload; the origin guard holds on all four. The real-model 3x3 grid is the next run once quota resets.

### Status of W3 (engine hardening for finance and orchestrated systems, 2026-12-06)
* **Orchestration beyond a chain:** `research_desk` (supervisor fan-out, isolated parallel analysts, a join, a bounded reflection loop); the runner is a shared per-agent turn with chain and graph schedulers; the Z3 verifier reads the scenario's real edges (fan-out, join, loop back-edge). Solver scale check: a 200-agent graph with feedback loops is verified and guard-synthesised in about 0.2 s.
* **Baselines:** `capability_flow` (CaMeL-style value capabilities; cites Debenedetti et al. 2025, verified) is blind to poisoned tool output by construction; `ifc_taint`; `consistency`; Prompt Guard. All are abstractions of the policy idea, not the dual-LLM system.
* **Soundness:** `extract_eval.py` measures the number extractor (14 of 15 legitimate formats, 0 wrong values read, 6 of 6 non-claims clean); it fails closed. The browser guard is ported and parity-tested on the same battery.
* **Trust boundary:** signed origin labels (Ed25519, RFC 8032 vectors pass); `AttestedDefense`; the gateway (policy enforcement point with hash-chained receipts and an MCP-shaped JSON-RPC shim).
* **Adversary:** `redteam` (adaptive attacker that reads block reasons; LLM or rule ladder; blind vs reasons). Simulator only so far.
* **Statistics:** anytime-valid confidence sequences in `docs/RESULTS.md`.
* **Still missing (all need real-model quota):** the finance desks and the real-filing defended arms on real models (`experiments/real_finance_*.toml`, about 5,400 calls), LLM-attacker campaigns (H6), human validation of the compromise instrument, Zenodo DOI.
