# Review log: `thanatos_cascade.tex` (11 December 2026)

Before handover, five independent reviewers checked the paper, each with one job. Every finding below was fixed, or is left
to the team as noted. Each number in the paper is generated from the run files by `sh experiments/finalize_paper.sh`.
**Never type a number over a `\cs{...}` macro.**

## 1. Numbers auditor
* **Method.** Recomputed about 330 numbers from the raw run files with independent code: every table cell, every count,
  p-value and interval, the Holm-adjusted values, beta/alpha/D, the rule replay, repair, monitors, H23 and the AgentDojo numbers.
* **Result.** All matched except five.
* **Fixed:**
  * "kept the true value in 0/40" said the opposite of the data.
  * The conclusion quoted final-agent counts as first-agent counts.
  * "The supported effects survive the correction" was false for H8 on qwen.
  * A stale H25 count.
  * "p =< 0.001" artefacts.
  * The Newcombe interval now uses the continuity-corrected phi (gemma intervals 1-2 points wider; no verdict changes).
* **Removed:** the filings study's "0 of 48, 48 and 39" could not be verified, so that section is cut.

## 2. Pre-registration auditor
* **Method.** Checked each hypothesis (H8-H26, H10r) against its git commit time and the run logs.
* **Result.** Every hypothesis was committed before its data existed, and every logged verdict follows its registered rule.
* **Fixed:**
  * The Holm family was called "fixed in advance"; it is now labelled as chosen after the data.
  * Source upgrading was stated generally; it is now gemma-only and exploratory, since H16 and H20 failed on qwen.
  * H10r no longer reads as rescuing H10.
  * Unlabelled exploratory results are labelled: AgentDojo, rule replay, spread, the two-state model and monitor extras.
  * Overclaims were qualified per model.
  * The filings study, which pooled models across H1-H7, is cut.
  * Scoring corrections are disclosed in the paper.
  * The 120B smoke run is disclosed, with H23 also reported without that case (35 vs 35 of 39).
  * H11, H12 and H15 are named.
  * A note was added that commit times are authoritative.
* **Added:** Table "Registered Hypotheses and Outcomes".

## 3. Literature checker
* **Method.** Verified all 45 cited works against arXiv and venue pages.
* **Fixed:**
  * The FORGE figure: 62.5% utility, not 14.4%.
  * "Authority laundering" is now "laundering of origin, verification status or citations".
  * The direction of the reproducibility citation was reversed.
  * Descriptions of untrustedmem, AUDITA, Progent/AgentSpec and AuthGraph.
  * Novelty narrowed. The content-only impossibility is credited to origin-bound memory [originbound]. Laundering-resistance
    and the recency bound are credited to prior work. Single-agent cue measurement is credited to memorytrust and fakenews.
  * Venues updated (flooding, nasr).
  * Duplicate keys removed, and a stray note removed from promptguard.

## 4. Methods and formal reviewer
* **Fixed:**
  * **T5 was vacuous.** The Z3 encoding asserted G and not G. It now uses a linked encoding: the rule is applied to each log's
    own content, and the contents are asserted equal. A mutation test shows that dropping the equal-content premise makes it
    satisfiable. The text now calls it a one-line indistinguishability argument.
  * T1-T4 are stated to follow almost directly from the rule's definition; the solver's value is in refuting the alternatives.
  * T2 now covers appending any attacker message.
  * Safety is stated to be relative to the shared value extractor.
  * **The rule replay was true by construction**, because it included the acting agent's own message. It now excludes that
    message, and judges newest-claim-wins by claimed dates, as in Z3. Result: 241/327 and 208/280 planted actions allowed.
  * Origin-blindness is tested at the first agent only, since agents 2-4 never see the original message. qwen partly
    separates the two under the source-naming line (38 vs 28, p = 0.002), and the paper says so.
  * Keep rates now compare matched "replaces" sentences.
  * H12 and "four agents agree" use number-aware matching.
  * p1 per system line is reported, and the H19 thresholds are stated.
  * Results without the two cases seen before registration are reported: only qwen H8 changes (p = 0.125).

## 5. Hostile IEEE reviewer (initial score: weak reject)
* **Fixed:**
  * The defence result is stated as true by construction, with its real cost in the abstract (14 of 56 legitimate AgentDojo
    tasks blocked, 12 of them irreducible), and how the 56 were chosen.
  * Six contributions are now three.
  * The source-upgrading heading and caption were demoted.
  * Hypotheses are named in the text, with a registration link (footnote).
  * Populations are defined.
  * Acronyms are defined (MCP, DSSE, proximal policy optimisation).
  * Z3, McNemar, Newcombe, Holm and Wilson are cited.
  * Acronym capitals are protected in bib titles.
  * Overfull tables fixed.
  * Figure text enlarged and labels de-overlapped.
  * The figure that duplicated Table II is removed.
  * Section III condensed.
  * Deadline wording neutralised.
* **Status.** 8 pages including references, abstract 250 words.

## Left for the team (cannot be done by a tool)
* [ ] **Acknowledgment:** name the sections where AI assistance was used and delete the bracket. A placeholder left in will
      get the paper desk-rejected.
* [ ] **Author block:** e-mails and a corresponding author. For a double-blind venue, remove the GitHub URL and names.
* [ ] **Fig. 1** (`figures/system.pdf`) shows an EBITDA example, while the text uses mTLS. Redraw it if time allows.
* [ ] **Citation detector validation:** label `docs/annotation/citation_sample.csv` (20 min), run
      `experiments/citation_sample.py score`, and add precision and recall to Limitations.
* [ ] **Page limit:** check the target venue's limit. The paper is 8 pages with references. For a 6+refs venue, cut in
      this order: the two-state model, block and repair, monitors, the robustness table.
* [ ] Read the whole paper once more as authors: you are responsible for every sentence.

## 6. Adaptive-attacker auditor (21:10, after the last runs)
* **Method.** Independently recounted H21-H22 from the raw run files. Confirmed that section 9 was committed (15:25) before
  the first run (18:42), that the selection and held-out cases are disjoint, and that the winner was chosen on selection data only.
* **Result.** All numbers matched, with no overclaims.
* **Wording fixes applied:**
  * The list of wordings now includes the qwen winner's kind.
  * "H22 supported on both models".
  * A sentence saying that H22 holds by construction.

## Final state (21:10)
* Every registered hypothesis has a logged outcome. H24-H26 are not run: the API quota allowed 10, 9 and 0 of 40 cases by
  the 21:00 cutoff.
* The paper is 8 pages, with no missing numbers. All tests pass.

## 7. Final double-check (21:40)
* **Repository checks.** No keys or tokens in any tracked file or in history. No run files tracked. The pushed head matches the
  local head. A rebuild from scratch reproduces every committed number; only timing noise differs (the overhead figures).
* **Recomputed.** The filings counting claim (96 attack runs = 18 distinct) recomputes exactly.
* **Fixed:**
  * Table IV rounded 12.5 and 57.5 differently; it now rounds half up everywhere.
  * The H16 and Fig. 2b denominators now name their population (runs under the recency line).
  * Z3 is cited to its TACAS paper.
  * Six reference titles now keep their capitals.
  * The 120B sentence is rewritten to read cleanly.
* **Fonts.** All are embedded Times (IEEE PDF requirement).
