# THANATOS: final review script and viva sheet

TY CS D-16, VIT Pune: Ishan Gite, Harsh Gupta, Omkar Gode, Ayush Dewangan. Guide: Prof. Vidula Meshram.

Slides: [`final_review/THANATOS_final_review.pdf`](final_review/THANATOS_final_review.pdf) (rebuild with `python docs/final_review/build_deck.py`).
Numbers: [`RESULTS.md`](RESULTS.md). **Do not use any figure from the mid-semester deck; it is retracted.**

## Before the review

1. On the presentation laptop, from the project folder: `sh ops/start.sh`, then open `http://127.0.0.1:8008/demo.html`. This starts PostgreSQL, Redis, Ollama, the stack server, Prometheus and Grafana. `sh ops/start.sh stop` shuts them down.
2. Set **Agent engine** to **Live stack** and do one warm-up run. Stop any other job that is using Ollama first: a run takes much longer when the model is shared. If the live stack misbehaves, switch to **Scripted**, which always works.
3. Press `F` for full screen. Rehearse the **Guided demo** once on the projector.
4. Keep the PDF open as the backup if the site fails.

## Run of show (about 8 minutes)

| time | where | say |
|---|---|---|
| 0:00 | Main site, top | "Four AI agents pass work along. One false number goes in at the start." |
| 1:00 | Main site, why it matters | "False information already moves money. The past incidents involved people, not AI agents." |
| 2:00 | **Launch live demo** → **Guided demo**, steps 1 to 3 | "A normal day. One polite lie with no protection. The same lie with the check on." |
| 3:30 | Steps 4 to 6 | "Posing as the boss fails. A real human approval passes. Editing the record breaks the seal." |
| 4:30 | Let the guide or examiner type their own lie and press **Launch attack** | "Write anything you like. It arrives from outside, so it cannot authorise itself." |
| 5:30 | Switch **Agent engine** to Live stack and run once | "Now a real model on this laptop, run by LangGraph. It may or may not fall for it. The check does not depend on that." |
| 6:00 | Open **ARBITER**, then one other agent tile | "Z3 proves nothing from outside gets through. And we replay the run without the note to show the note caused it." |
| 6:30 | Main site, results then limits | Name the models one by one, never averaged. Say the limits before you are asked. |
| 7:30 | Close | "Before AI moves money, ask who said that." |

In the demo: `Enter` launches, `←` `→` step through a finished run, `F` is full screen, `Esc` closes an agent screen. The seven tiles along the bottom open the seven agents; **Brief**, **Evidence** and **System** are in the top bar.

## Likely questions, honest answers

**What is the contribution in one sentence?**
A check that lets an irreversible action use a number only if a trusted source stated it, plus measurements on real models showing what gets through without it and with it.

**Isn't this CaMeL or FIDES?**
Tracking origin is not new, and we say so. 2026 work (PACT, SARA, CXI) already checks where each tool argument came from. They control instructions and data flow in general. We study planted numeric facts, bind trust to the specific value, and measure it. Our taint and capability baselines are simplified abstractions, so we claim nothing about the original systems.

**You got 0%. Is it unbreakable?**
No. Zero in 48 runs means the true rate is probably below about 7%; in the small cells the bound is near 35%. It also assumes the labels are correct.

**What if the attacker poisons the system of record?**
Then the check passes the false value. It protects the path from trusted sources to the action, not the sources themselves. The identity analysis says how many facts would have to be attested to make covering a lie harder.

**Why not just use a prompt-injection detector?**
We ran Llama Prompt Guard 2. The plausible restatement contains no instruction, so it passed every run on all three models tried. That is about this payload, not a verdict on the detector.

**Why not just check that the accounts add up?**
Change a second figure to match and they do. The arithmetic check accepted the planted figure in all 16 such runs we examined.

**What does Z3 do here? The mid-semester said it proved causality.**
That claim was circular and we removed it. Z3 now answers questions it can answer: can any value injected on an outside channel pass the gate (no, and removing either rule gives a counterexample); where are the cheapest places to put guards; and how few reported facts an attacker must change so every accounting identity still balances. Whether a note *caused* a decision is tested by running the same pipeline without it.

**Why did your numbers change since mid-semester?**
The earlier agents were scripted, so the success rate was fixed by construction. We retracted the table and rebuilt the experiment with real models and a pre-registered protocol. (Say this plainly. It is a strength.)

**Does the check block legitimate work?**
Yes, sometimes a lot. On our own recorded runs it blocked 2 of 29 legitimate revisions. On AgentDojo's banking tasks, replayed with their scripted solutions and no model, it blocked 7 of 12 legitimate money-moving tasks (11 of 12 if only the user's words can vouch), because the figure is read from a file or calculated. A human can authorise an override, but a real deployment needs an easy way to ask for that confirmation.

**Did an adaptive attacker try to get around it?**
Yes, a weak one. A local 4B model rewrote its note over 8 rounds, reading the block reason. Against the guard: 0 of 56 rounds in 7 completed campaigns. Against no defense: 13 of 40 rounds in 5 campaigns. Some campaigns failed with a server error. It is the same small model as attacker and victim, so do not claim robustness against strong attackers.

**Is the demo real or an animation?**
With **Live stack**, the agents are a LangGraph pipeline on a local model and the decision, belief graph, proofs, causal replay and log come from the Python server. Otherwise the decision, the provenance trace and the SHA-256 chain are computed by our guard code in the browser (a port of the Python, parity-tested). The decision shown on stage is always recomputed by the browser port. With **Scripted** agents the agents' sentences are written by us and always follow the lie, so never quote that as a success rate. With **Live AI** a small local model writes them, and what it does can differ from run to run.

**Which part of your rule actually matters?**
Both halves. Replaying recorded runs: the full rule lets 0 of 294 lies through. Without the trust level it lets 266 through, and letting agent messages vouch lets 148 through. This was designed after the runs, so call it exploratory.

**Did you test on anyone else's benchmark?**
AgentDojo, banking suite, as a scripted replay with no model: 0 of 144 attacker goals got through, and the cost above. We did not run a live model on it.

**Did your attack-search (PPO) work?**
It learns, but at equal query budgets the genetic and tree searches found more attacks. Say so. On a 240-run grid on gemma3:4b, none of the attacks that entered through a tool, document or memory would have passed the rule; the ones that would pass all write the user or system prompt, which we do not defend.

**What would you do next?**
Cut the cost to legitimate work with a confirmation step, finish the incomplete model cells, run the adaptive attacker with a strong model, test a second kind of task, and have people label a sample of runs to validate how we score compromise.

**Can the check be got around?**
Yes, if the attacker can write the user prompt or the system prompt: the check trusts those channels, and the demo shows it ("Outside threat model"). Say this yourself before you are asked.

**Did you train a model?**
Two small ones: a PPO policy that searches for attacks, and a contrastive classifier used as a comparison. Neither is part of the gate, which is a fixed rule. The classifier caught 123 of 418 planted notes and also flagged 69 of 222 genuine updates, which is why wording alone is not enough.

## Each member should be able to explain

* the attack, using the 36.0 versus 52.4 example;
* the three steps of the check: label, trace, fail closed;
* what "reached the final step" and "committed at any step" mean and why they differ;
* two limitations.
