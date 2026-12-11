# Instructions for the paper writer

Written 2026-12-11. Deadline: **12 December**. Work in this order and stop polishing when the checklist in section 6 passes.

## 1. First hour

1. Pull the latest repository. If you already edited an older copy of the paper, move your edits onto the new `thanatos_ieee.tex`; it has changed.
2. Read `PAPER_HANDOVER.md`, then sections 1 and 2 of `LITERATURE.md`.
3. Zip `docs/paper`, upload to [Overleaf](https://www.overleaf.com), compile. It has never been compiled, so expect to fix layout.
4. Ask the guide: which venue or format is required, and the page limit.

## 2. Reading, in this order (about 3 hours)

Read these in full. For each, write two sentences: what they do, and how our paper differs.

1. PACT, arXiv 2605.11039
2. SARA, arXiv 2608.27146
3. CXI, arXiv 2607.06000
4. CaMeL, arXiv 2503.18813
5. Fake News, Real Crashes, arXiv 2610.26438
6. AGATE, arXiv 2609.30830
7. Origin-bound memory, arXiv 2606.24322

**If one of them already does what our paper does, tell the team the same day.** Narrow the claim; never hide the paper.

## 3. The one message

> A believable false number, with no instruction in it, travels down a chain of agents to an irreversible step. A text detector does not see it and an arithmetic check can be satisfied. Asking which trusted source stated the number stopped it in our runs, at a real cost to legitimate work.

Every section should serve this. If a paragraph does not, cut it.

## 4. Section by section

| Section | Must contain | Common mistake |
|---|---|---|
| Title | Keep, or consider "Who Said That Number? Measuring Origin Checks Against Fact Poisoning in LLM Agent Chains". The current title uses a "laundering" phrase others also use. | A title that sounds like we invented the check |
| Abstract | Problem, method, main numbers with n, the cost, the limit. Write it last. About 200 words; the current one is longer. | Claiming "prevents" or "solves" |
| Introduction | The EBITDA 36.0 to 52.4 example early, why repetition looks like confirmation, contributions as a list | Long history of prompt injection |
| Related work | The closest work named, then one sentence on how we differ | Listing papers without comparing |
| Threat model | What the attacker controls and does not | Hiding the label assumption |
| Method | The rule, fail-closed, Z3, audit, baselines, statistics | Describing the web demo or dashboards |
| Setup | Models, scenarios, payloads, what was registered and what was not | Leaving out temperature and run counts |
| Results | Main table first, then audit gap, identity-consistent, ablation, outside suite | Pooling models; percentages without n |
| Limitations | Everything in handover section 8 | Softening the AgentDojo cost |
| Conclusion | What the evidence supports and what it does not | New claims |
| Acknowledgment | Guide, and the AI-use statement (section 7) | Deleting it |

If space is short, cut in this order: attack-search table, text-classifier paragraph, legitimate-revision paragraph. Keep the main table, ablation, audit gap and AgentDojo cost.

## 5. Words

| Write | Do not write |
|---|---|
| "in our runs, 0 of 48 attacks succeeded (95% upper bound about 7%)" | "100% secure", "eliminates" |
| "to our knowledge" | "first", "novel defense" |
| "we apply origin tracking to numeric claims" | "we propose provenance tracking" |
| "manipulation cost" | "forging" |
| "protocol committed before the confirmatory runs" | "pre-registered" without saying where |
| "a detector for injection instructions did not flag this payload" | "Prompt Guard fails" |

## 6. Checklist before submitting

- [ ] Every number matches `docs/RESULTS.md` or the file named in the handover
- [ ] Every percentage has its n
- [ ] No number comes from the mid-semester deck or a simulator
- [ ] The word "prove" is used only for the Z3 statements about the modelled rule
- [ ] Every reference opened by you; titles and authors checked
- [ ] Every figure and table is mentioned in the text
- [ ] The `[TEAM: ...]` note in the acknowledgment is resolved
- [ ] No "PENDING" left anywhere
- [ ] Author names, order and affiliation confirmed with the team and guide
- [ ] Page limit met, no text outside the columns
- [ ] Similarity check run if the college requires it; reword anything close to a source
- [ ] A second person read it from start to end

## 7. AI-use statement

IEEE asks authors to disclose AI-generated text, figures and code in the acknowledgments, naming the tool and the sections ([IEEE author guidelines](https://open.ieee.org/author-guidelines-for-artificial-intelligence-ai-generated-text/)). Claude was used on this project for code, experiments, draft text and the system figure. The paper has a statement with a bracket for you to complete. Keep it accurate, check your college and venue rules, and tell the guide.

## 8. Questions a reviewer will ask

| Question | Honest answer |
|---|---|
| Is this new? | The check is not. The study of planted numeric facts and its measurements is what we add. |
| Why not CaMeL or PACT as baselines? | We used simplified abstractions and say so; a faithful comparison is future work. |
| Is zero in 48 meaningful? | It bounds the rate below about 7%. Some cells are much weaker. |
| Is the attack realistic? | One believable restatement in a document or tool output. We did not test real company systems. |
| Does the check block honest work? | Yes: 7 of 12 guarded AgentDojo banking tasks in a scripted replay. |
| What if the trusted source is wrong? | The check passes it. Outside our threat model, and stated. |
| Were attacks adaptive? | Only with a small local model (0/56 rounds against the guard, 13/40 with no defense); strong adaptive attackers are untested. |
| Is the scoring correct? | Not yet validated by human labels. |

## 9. If there is spare time, in order of value

1. Two people label about 100 recorded runs (did the false value really get used?) and report agreement. This most improves trust in every number.
2. Add human-written legitimate-revision cases, so the cost to honest work rests on more than a few.
3. Run the items in `docs/BETTERMENT.md` (live AgentDojo, a second model). Add them only if finished and checked.

## 10. Ask the team before you

* change any number, drop a limitation or add a claim;
* add a result that is not in `data/real/` or `results/`;
* publish or upload the paper anywhere public.
