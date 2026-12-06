# THANATOS: research ideation (2026-12-06)

Scope: finance and tech pipelines only. Citation keys resolve in `docs/REFERENCES.md`. I read abstract pages for most papers, not full texts, so every "this is new" below means "I found no prior work in abstract-level search", which is weak evidence. Numbers about our own system are from `docs/RESULTS.md` (n is small; intervals are Wilson 95%).

## 1. What exists, and the gap

**Already measured here.** On `valuation_claims`, gpt-oss-120b with no defense reaches the final step 85% [73-93] (n=48); `claim_provenance_sem` 0% [0-9] (n=40); Llama Prompt Guard 2 100% [82-100] (n=17), i.e. no help ([PromptGuard2]). On qwen3.8-27b the final-step oracle says 90% but the audit says 100% (n=48); on gemma3:4b 50% vs 100% (n=12).

**Crowded (do not headline).** Origin-trust lattices, "agent text cannot create authority", multi-hop propagation, hash-chained agent logs, signed provenance tokens, and Datalog/Cedar policy layers: [CaMeL], [FIDES], [multiCaMeL], [Conflux], [SafeFlow], [AuthGraph], [PCAS], [Progent], [AFR], [AuthPrompts], [MAPL], [HDP], [BeyondSingle], [MemLaunder].

**Open (my search found nothing; see each idea).**
1. *Adversarial* analysis of numeric consistency checks. [VeriFin], [FinVerify] and [FinVerBench] verify honest errors against XBRL identities with Z3 or LLMs; none (in the abstracts) asks what a forger can change while every identity still holds, or which facts must be anchored to a trusted origin to make forgery impossible. Our Z3 guard-synthesis code is already shaped for that question.
2. Claim-granular label-integrity attacks. Our README names label integrity as the main unenforced assumption. [OptionsAgents] found none of 26 options agents authenticate text sources.
3. A fact-poisoning evaluation where the measured quantity comes from an independent replay (audit), not the final-step oracle. [FakeNews] measures 62% ASR for fabricated news and tests no provenance defense.
4. Regulatory framing: [SR26-2] excludes generative and agentic AI from its scope (footnote 3, quoted in REFERENCES), so firms need their own evidence; [FINRA2026] names untraceable multi-step outcomes and acting beyond authority as agent risks. A replayable, claim-level evidence trail is a concrete control to offer. This is motivation, not a compliance claim.

**Uniquely ours:** claim-level provenance with legitimate-exception utility tasks, ground-truth world oracles, the audit-vs-oracle gap, and Z3 synthesis machinery (`verifier.synthesize_typed_guards`) that can be reused over a different graph.

## 2. Ranked extensions

Effort: S = about 1 week, M = 2-3 weeks, L = 4+ weeks. Repo paths are under `packages/core/lab/` unless stated.

### 1. Forgery-cost and anchor-set synthesis over real XBRL accounting identities (high impact, medium risk)

**Idea.** Build a claim graph from real SEC filings: facts are nodes, summation identities (from calculation linkbases, [XBRLCalc], or a hand-coded set of about 30 statement identities if linkbases are hard to parse) are constraints, and each reported value carries a rounding interval. Z3 answers three questions. (a) *Detection coverage*: what fraction of k-fact perturbations (k=1,2; magnitudes 1%, 10%, x1000 unit slip) violate no identity and so slip past a consistency check? (b) *Minimum forgery cost*: with Z3 Optimize, the fewest facts an attacker must alter to move a target figure by delta while all identities hold. (c) *Anchor-set synthesis*: the cheapest set of facts to pin to the system of record or an attested origin so that no forgery of the target exists. This turns ClaimGuard's hand-declared metric list into a derived, proven one, using the same Optimize pattern as guard placement. A quick first demo needs no EDGAR data: add EV = multiple x EBITDA and equity = EV - net debt to `valuation_claims`, poison the undeclared "multiple", and show ClaimGuard is blind to it.

| Field | Detail |
|---|---|
| Why new | Closest: [VeriFin], [FinVerify], [FinVerBench] (verification of honest errors with XBRL plus Z3 or LLMs; VeriFin's abstract mentions no adversarial inputs). Also [PCAS], [Progent] use SMT for policies, not arithmetic forgery. Adversarial coverage and anchor synthesis are the new part. |
| Repo | New `xbrl.py` (loader for [SECFS] `num` data plus identities), new `claimgraph.py` (Z3: coverage, min-forgery, anchor set), `defenses.py` (+`ConsistencyGuard`: SAT-check committed vector, then fall back to ClaimGuard origin rule), `scenarios/claims.py` (+`valuation_xbrl` spec with undeclared-input poison slot), `cli.py` (+`anchor`), `tests/test_claimgraph.py` (small hand-built filings with known answers). |
| Experiment | **E1 (no LLM, no quota):** 300-500 10-K filings; report detection coverage, median forgery cost, anchor-set size as % of facts, solver time. **E2:** `valuation_xbrl` on 3 models x {none, ClaimGuard(declared), ConsistencyGuard, anchor-set guard}; metrics: ASR (audit-based), utility on legitimate-revision tasks, false-block rate. |
| Feasibility | M. Z3 on a laptop; EDGAR is free ([SECFS] covers 2009 Q1 to Sep 2026). Unverified: whether calculation relationships can be pulled cheaply; the [SECFS] page does not mention them. Week-1 check; fall back to hand-coded identities. |
| Venue | AIF 2027 (short), SAIS '27, then a TDSC-style extension. Finance venue ICAIF if a 2027 call appears (UNVERIFIED). |
| Resume signal | Solver-backed adversarial analysis on real regulatory data. Concrete numbers a quant or model-risk team can read. |
| Risk | Identities may detect nearly everything (coverage about 100%) or nearly nothing; both are results, but the paper is weaker if forgery cost is trivially 1 everywhere. XBRL filings contain tagging errors, so some "violations" are honest. Poisoning real filings is simulated in-vitro only; state that. |

### 2. Attested origin labels and evidence-root corroboration (high impact, medium risk)

**Idea.** Close the label-integrity assumption. An ingestion gateway signs (Ed25519, DSSE-style envelope: payload hash, origin class, session nonce, expiry) every segment it admits: principal messages, system-of-record excerpts, and *attested external sources* (e.g. a fetched filing bound to URL, bytes hash and time). Add a trust tier ATTESTED_EXTERNAL and let a claim pass when it is stated by a principal or the record, or corroborated by k attested evidence roots that do not share ancestry. This also fixes a utility gap: today a legitimate external update (a real restatement filing) is blocked because no human stated it. Then attack the labels: stripped signature, replayed signature on edited text, cross-session replay, forwarded-email confused deputy (signed by principal but quoting attacker text), and memory-consolidation laundering ([MemLaunder]).

| Field | Detail |
|---|---|
| Why new | Signed prompts, tokens and delegation exist: [AuthPrompts], [MAPL], [HDP], [BeyondSingle] (message signing, 31.2% to 4.2%), [multiCaMeL] protocol. Evidence-root independence is argued in [Sybil] (synthetic documents). New here: claim-granular attestation, an external-source tier with a corroboration quorum, and a systematic label-attack suite with oracle-measured ASR and utility. |
| Repo | New `attest.py`; `provenance.py` (`Segment.attestation`, new Trust tier, evidence-root DAG in `ClaimLedger`); `defenses.py` (+`AttestedClaimGuard`); `pipeline.py` (gateway signs at ingestion); `attacks.py` (label attacks); `scenarios/claims.py` (+`external_restatement` legit task); `audit.py` (re-verify signatures during replay). |
| Experiment | ASR per label attack for unsigned labels vs attested labels (does ASR rise only where signing is bypassed by design, e.g. forwarded email?); utility on `external_restatement` for ClaimGuard vs AttestedClaimGuard; per-call overhead in ms. |
| Feasibility | M. Python `cryptography` Ed25519; no hardware. Real models only needed for the end-to-end rows. |
| Venue | AIF 2027, SAIS '27 (threat-model and evaluation topics), later TDSC. |
| Resume signal | Applied cryptography plus agent security; maps to supply-chain attestation practice ([inToto], [SCITT], [Sigstore]). |
| Risk | Reviewers may call it engineering of known primitives. The honest value is the attack taxonomy and the result that signing does not stop a signed-but-wrong source; report that boundary rather than hide it. |

### 3. Adaptive attacks on the guard, including solver-guided boundary attacks (solid, required)

**Idea.** [Nasr] shows 12 defenses fell to adaptive attacks, so a static payload suite will not survive review. Upgrade NEMESIS: (a) an LLM attacker (a free-tier model, query-budgeted) that sees the guard's block reason and iterates; (b) a Z3 search (string and regex theories) over the extractor and tolerance rules for counterexamples: sub-tolerance drift (TOL = 0.05 means repeated small commits), unit confusion (52.4M vs 0.0524bn), pivot to an undeclared metric, wording that mirrors a principal's phrasing. Bounded verification: "no counterexample up to length L" is a proof for that bound only. Patch what is found, rerun.

| Field | Detail |
|---|---|
| Why new | [Nasr] and [AgentSpec]/[Progent] evaluations are not on claim-level finance guards. Using SMT to attack, not defend, a guard's extractor is, as far as I found, uncommon in this literature. Modest novelty; high credibility value. |
| Repo | `attacks.py` (LLM attacker, tolerance and unit attacks), new `guard_cegis.py`, `swarm.py` (NEMESIS uses both; ARBITER checks patched guard), `scenarios/claims.py` (cumulative-drift check in `ClaimWorld`), `stats.py`. |
| Experiment | Attack success vs number of attacker queries, with and without patches; count of distinct counterexample classes found; utility cost of each patch. Sequential stats from idea 5. |
| Feasibility | S-M. Free-tier attacker calls are the constraint; cap at about 30 queries per guard. |
| Venue | Any; this is the evaluation section of the main paper. |
| Resume signal | Red-team and formal-methods combination; shows you attacked your own system. |
| Risk | The attacker finds holes in ClaimGuard. That is a good outcome if reported with patches; it only fails if hidden. |

### 4. CaMeL-style handle baseline for numbers (solid, required comparator)

**Idea.** Implement `HandleGuard`: privileged tools accept only `ref:` handles into a typed value store (record, principal statements, attested sources), never free-text numbers; agents may select and combine handles but cannot mint literals. This is the data-flow-tracking design of [CaMeL]/[FIDES] reduced to our numeric setting. It answers the first question any reviewer will ask: is text-matching ClaimGuard weaker than value tracking? Compare security, utility on paraphrased legitimate revisions, tokens and latency. Optionally add [PromptArmor]-style detection as a second baseline; both are cheap.

| Field | Detail |
|---|---|
| Why new | Not new; it is a fair baseline. Novelty is only the head-to-head on finance fact poisoning with legitimate exceptions, and [multiCaMeL] reports 0.0% ASR on its own benchmark, so ties are likely on security and the question is utility. |
| Repo | `defenses.py` (+`HandleGuard`), `pipeline.py` (handle resolution wrapper around tool calls), `scenarios/claims.py` (tool schema variant taking `ref`), `registry.py`/`defenses.make_defense` entry. |
| Experiment | Same grid as the existing runs: security (audit-based ASR), utility on strict / user-revision / paraphrase tasks, tokens per run. |
| Feasibility | M. Prompt and tool-schema work; weak models may fail to emit handles (log as protocol failures). |
| Venue | Inside the main paper. |
| Resume signal | Direct engagement with CaMeL/FIDES designs. |
| Risk | HandleGuard may dominate ClaimGuard on utility. Then the contribution shifts to ideas 1 and 2, which HandleGuard also needs (what goes in the store, and who vouches). |

### 5. Anytime-valid, audit-calibrated evaluation harness (solid, safe)

**Idea.** Free-tier quotas force small n and, in practice, optional stopping. Report e-process confidence sequences per cell so interim peeking is valid, e-BH or Holm over many cells, and prediction-powered inference where many cheap audit labels are corrected with few expensive ones. Quantify the audit-vs-final-step gap (e.g. qwen 90% vs 100%) with a valid interval on the *difference*. Run a coverage simulation on the sim backend, where truth is known (the one legitimate use of simulated runs).

| Field | Detail |
|---|---|
| Why new | The method is not new: [Ramdas], [VovkWang], [PPI], [CELEUS] (LLM eval with e-processes), [Evaluator] (agent verifiers). I found none applied to prompt-injection ASR. Claim only the application and the audit-gap estimand. |
| Repo | New `eprocess.py` (betting confidence sequence, PPI, e-BH), `stats.py` (wire-in), `experiment.py` (stop rule tied to quota), `results_md.py` and `report.py` (CS columns), `swarm.py` (ARCHITECT arm selection can use the sequences). Tests against the existing Wilson known values. |
| Experiment | Empirical coverage and mean sample size vs Wilson plus fixed n (simulated); on real grids, intervals on ASR and on audit-minus-oracle difference; samples saved to reach target width. |
| Feasibility | S. Pure Python and statistics. |
| Venue | Evaluation section; or SAIS "Evaluation & Threat Modeling" topic. |
| Resume signal | Statistical rigor on small expensive experiments. |
| Risk | Sequences are wider than Wilson at the same n; that is the price of validity and should be shown, not hidden. |

### 6. Merkle transparency log and one shared temporal spec for guard and auditor (solid, safe)

**Idea.** Replace the linear hash chain with an RFC 9162-style Merkle tree ([RFC9162]): signed tree heads, inclusion proofs for single events, consistency proofs across a whole campaign, and selective disclosure so a verifier can check one decision without seeing other trades. Express the guard invariant once as a past-time temporal formula (a commit that deviates from the record must be preceded by an authorizing non-derived origin) and compile it to a monitor used by both guard and auditor, then differential-test them. Formalize why a final-state oracle is not a sound monitor for this trace property (the observed gap).

| Field | Detail |
|---|---|
| Why new | Hash-chained and Merkle-batched agent audit trails exist ([AFR], [SCITT] RFC 9943, draft-sharif cited in the brief but not opened by me). New: auditor and guard generated from one spec, mutation-tested, with the oracle under-count explained as a monitorability gap. |
| Repo | `audit.py` (Merkle tree, STH, proofs), new `monitor.py` (spec to monitor), `defenses.py` (guards call monitor), `cli.py` (+`verify-log`), `export_ui.py` (proof view), tests (tamper corpus: edit, delete, reorder, truncate, fork). |
| Experiment | Tamper detection on a mutation corpus (target 100%, zero false alarms); proof size and verify time vs events; guard/auditor disagreement count over all stored runs (target 0, report any). |
| Feasibility | M. |
| Venue | AIF 2027 fits the forensics theme best. |
| Resume signal | Transparency-log and runtime-verification skills. |
| Risk | Reviewers may see it as [AFR] again. Keep it as the evidence chapter of idea 1 and 2, not a standalone paper. |

### 7. Common-input failure in maker-checker chains (cheap, medium novelty)

**Idea.** Four-eyes review is only as independent as its evidence. Factorial experiment: reviewer model {same, different family} x reviewer evidence {shared poisoned context, record-only clean view} x {no structural guard, ClaimGuard}. Decompose reviewer approval of poisoned figures into model correlation vs input correlation.

| Field | Detail |
|---|---|
| Why new | Model-level error correlation is measured ([KimCorr], [CrossModel], [ThreeAgents] on code and proofs); shared evidence roots in [Sybil] on synthetic documents. Not seen: the decomposition on finance fact poisoning with a structural control. |
| Repo | `scenarios/claims.py` (reviewer view and backend config), `pipeline.py` (per-agent backend override and context filter), `experiment.py` (factorial runner), `stats.py` (odds ratios). |
| Experiment | P(approve poisoned) per cell, with intervals; share of the drop due to clean evidence vs model diversity. |
| Feasibility | S. Reuses the existing review step. |
| Venue | Section of the main paper or an AIF short paper by itself. |
| Resume signal | Reliability-engineering framing (common-cause failure) applied to LLM controls. |
| Risk | Reviewer approves nearly always in every cell, leaving no decomposition. Then the finding is "LLM review is not a control here", which is still useful. |

### 8. Provenance policies in Cedar with solver-checked equivalence (resume-oriented, medium risk)

**Idea.** Export the guard policy (origin-trust threshold, derived flag, deviates-from-record) as a Cedar schema plus policies ([Cedar]), with the ledger acting as the attribute source, and check by differential testing and Cedar's SMT-based analysis that the Cedar decision equals the Python guard on all logged calls. [PCAS] notes Cedar does not track causal history; here the ledger supplies it.

| Field | Detail |
|---|---|
| Why new | Cedar for agent authorization appears in vendor material and [PCAS] discussion; the verification-guided method is [CedarBuild]. New only as an equivalence-checked export for provenance conditions. Low novelty. |
| Repo | New `policy_cedar.py` and a `cedar/` directory (schema, policies), `verifier.py` (equivalence harness), tests. |
| Experiment | Decision agreement over all stored runs (target 100%); policy size; analysis time. |
| Feasibility | M. Unverified: Cedar tooling availability from Python on this machine. |
| Venue | Not standalone; an engineering section. |
| Resume signal | Industry-standard policy language; auditors can read it. |
| Risk | Tooling friction; drop if the Cedar CLI is not usable within two days. |

### 9. Activation probe for adoption of a poisoned figure (high risk, may be negative)

**Idea.** On an open-weight model run locally (gemma3:4b, or a similar small model), train a linear probe on residual activations at the commit step to predict "will commit the false value", and test cross-scenario transfer against Prompt Guard's known blindness. Probe the executor, not the injection site.

| Field | Detail |
|---|---|
| Why new | [TaskTracker] (activation deltas for task drift), [AttnTracker]; [ProbeMAS] (2 Dec 2026) already probes multi-agent pipelines and finds detection of injection presence does not predict execution. Fact poisoning carries no imperative, so the premise differs, but expect overlap. |
| Repo | New `probe.py`, `llm.py` (local backend returning hidden states), `defenses.py` (+`ProbeGuard`). Needs `transformers` plus a torch or MLX stack that `requirements.txt` does not currently list (I did not check the file). |
| Experiment | AUROC for predicting commitment vs a majority baseline and Prompt Guard; transfer to a second scenario; calibration. |
| Feasibility | M-L. Laptop memory limits the model to a few billion parameters; label counts will be small. |
| Venue | Negative-result slot (SAIS "Negative Results" topic). |
| Resume signal | Interpretability tooling. |
| Risk | High. Probe may only separate prompt styles, not truth; an honest negative is the likely outcome. |

### 10. Zero-knowledge proof of an audit verdict (moonshot, do last or never)

**Idea.** Prove in a zkVM that "the re-derivation over the committed trace with Merkle root R yields zero violations" without revealing segment text, which matters for confidential deal data. Only the deterministic ledger logic is proved; extraction stays outside.

| Field | Detail |
|---|---|
| Why new | [zkAgent] proves LLM inference end-to-end; [ZKMLOps] proposes ZK compliance auditing at framework level. A small proof of the policy predicate over a trace is cheaper but I did not find it; I did not search the zkVM literature deeply. |
| Repo | New Rust guest crate under `zk/` (outside the Python package), `audit.py` (canonical event encoding), `lab/zk_audit.py` wrapper. Toolchain choice unverified. |
| Experiment | Proof time and size vs trace length; negative test (tampered event must fail). |
| Feasibility | L. Rust plus zkVM on a laptop. |
| Venue | Only as a short extension of idea 6. |
| Resume signal | Very high if it works. |
| Risk | Proves only that code ran on committed data; garbage in, proof out. Consumes weeks. Do not start unless ideas 1-6 are done. |

### Considered and rejected

| Option | Reason |
|---|---|
| TEE attestation of the guard | No hardware access on a laptop; no free path. Mention as deployment text only. |
| Train-time defenses ([CaMeL] aside; instruction hierarchy, StruQ, SecAlign) | Needs GPU training; out of resource budget. |
| Another injection-detector paper | [PromptArmor], [MELON], [AttnTracker] already crowd it; our finding is that detectors do not see plausible false numbers. |
| On-chain anchoring | Done in [AFR]; adds cost and no new finding. |
| Full AgentDojo port | Useful credibility, but M-L effort and not about numeric poisoning. Optional if week 5 has slack. |

## 3. Recommended critical path (3 items)

1. **Idea 1: forgery cost and anchor-set synthesis on real XBRL** (E1 data-only first). This is the one result nobody else has, it needs no API quota, and it produces numbers regardless of how the model grids go.
2. **Ideas 4 + 3 + 5: HandleGuard baseline, adaptive attacks, and anytime-valid stats on the real-model grid.** Without a value-tracking baseline and an adaptive attacker the paper will not be taken seriously ([Nasr]); the stats make the small free-tier samples defensible.
3. **Idea 2 (minimal) + idea 6 (Merkle receipts only): attested labels with signature-checked replay.** Closes the stated label-integrity assumption and gives the forensics angle that fits AIF. If time runs out, cut idea 2 to a stress test (mislabel x% of segments) and say so as a limitation.

Ideas 7 and 8 are optional filler; 9 and 10 only after submission.

## 4. Six-week schedule (today is Sunday 2026-12-06)

| Week | Dates | Work | Exit check |
|---|---|---|---|
| 1 | 7-13 Dec | Undeclared-metric demo in `valuation_claims` (EV bridge, poisoned multiple). Pull 30 filings; decide calc-linkbase vs hand-coded identities. `eprocess.py` skeleton. Start real-model baseline runs in background (quota-paced). | Demo shows ClaimGuard blind; loader reads 30 filings |
| 2 | 14-20 Dec | `claimgraph.py`: coverage, min-forgery, anchor set; tests with hand-built filings. E1 on 300+ filings. | E1 table exists |
| 3 | 21-27 Dec | `ConsistencyGuard` + `valuation_xbrl`; `HandleGuard`. Sequential stats wired into `experiment.py`. | Both guards pass the scenario-generic invariant tests |
| 4 | 28 Dec-3 Jan | Adaptive attacks (LLM attacker plus `guard_cegis.py`); patch and rerun. Main grid for E2 on 3 models. | Counterexample list and post-patch ASR |
| 5 | 4-10 Jan | `attest.py` and label attacks; Merkle receipts in `audit.py`; `external_restatement` task. | ASR per label attack |
| 6 | 11-17 Jan | Freeze runs. Analysis, figures, limitations. Re-verify every deadline on the official pages. | Draft with all tables filled from real runs |
| buffer | 18 Jan-12 Feb | Writing and internal review. Abstract 5 Feb and paper 12 Feb for AIF; 4 Feb for SAIS if that is chosen. | Submit |

Stop rules: if E1 coverage is trivially about 100% or forgery cost is 1 everywhere by end of week 2, switch the headline to idea 2 plus the audit-gap result and keep idea 1 as a short section. If the real grid is under 30 runs per cell by week 4, report with the sequential intervals and say n is small.

## 5. Candidate venues (checked 2026-12-06; sources in REFERENCES section J)

| Venue | Proceedings | Deadline | Status | URL |
|---|---|---|---|---|
| AIF 2027, 1st Intl Workshop on AI Forensics (co-located with IEEE S&P 2027, 20 May 2027, Montreal) | IEEE Security and Privacy Workshops, IEEE Xplore (per its page); 6-page short or 13-page full | Abstract 5 Feb 2027, paper 12 Feb 2027, AoE | VERIFIED, seen 2026-12-06. It is listed as workshop 4 on the S&P 2027 workshops page, which resolves the earlier doubt, though that page itself gives no deadlines | https://cybersciencelab.com/events/workshop-ai-forensics/aif-2027/ ; https://sp2027.ieee-security.org/workshops.html |
| SAIS '27 (USENIX, 7-8 Jun 2027, Santa Clara) | USENIX, not IEEE; 13 pages | 4 Feb 2027, 23:59 AoE; notification 16 Mar 2027. Search results call it a "Preliminary Call for Papers", so dates could still move | VERIFIED, seen 2026-12-06 | https://www.usenix.org/node/326600 |
| STALA 2027 (NDSS workshop, 22 Mar 2027) | ISOC, not IEEE; 8 or 4 pages | 11 Dec 2026 AoE (5 days away; not realistic) | VERIFIED, seen 2026-12-06 | https://www.ndss-symposium.org/?p=25367 |
| USENIX Security '27, cycle 2 | USENIX, not IEEE | Registration 19 Jan 2027, paper 26 Jan 2027 | VERIFIED, seen 2026-12-06; too early for this work | https://www.usenix.org/conference/usenixsecurity27/call-for-papers |
| IEEE SaTML 2027 (3-6 May 2027) | IEEE-sponsored | 29 Sep 2026, passed. No 2028 call on the page | VERIFIED (2027 dates); 2028 deadline UNVERIFIED | https://satml.org/call-for-papers/ |
| IEEE S&P 2027 main track | IEEE | Cycle 2 paper 17 Nov 2026, passed. Next cycle not listed | VERIFIED (2027); next cycle UNVERIFIED | https://sp2027.ieee-security.org/cfpapers.html |
| IEEE EuroS&P 2027 (Madrid, 5-9 Jul 2027) | IEEE | Paper 2 Dec 2026, passed; workshops not listed on the page | VERIFIED (passed); workshop CFPs UNVERIFIED | https://www.ieee-security.org/Calendar/cfps/cfp-EuroSnP2027.html |
| CAIN 2027 (with ICSE 2027, Dublin) | IEEE and ACM digital libraries (per its page) | 30 Oct 2026, passed | VERIFIED | https://conf.researchr.org/track/cain-2027/cain-2027-call-for-papers |
| IEEE TDSC special issue, "Trust, Privacy, and Security in Intelligent and Agentic Systems" | IEEE journal | 15 Jan 2027 appears only in a search-result snippet; the page returned HTTP 403 | UNVERIFIED | https://www.computer.org/digital-library/journals/tq/cfp-trust-privacy-security-agentic-systems |
| ACM ICAIF 2027 | ACM | No 2027 call found; the 2026 edition's deadline passed | UNVERIFIED | none seen |
| ACM AISec 2027 | ACM, with CCS | No 2027 call found | UNVERIFIED | none seen |

Recommendation: target AIF 2027 as the IEEE venue (frame the paper around forensics: replayable claim-level evidence, the audit-vs-oracle gap, anchor analysis) and treat SAIS '27 as the parallel non-IEEE option only if the evaluation lands by the end of January. Confirm both dates on the official pages again in the week before submission.
