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
Tracking origin is not new, and we say so. They control instructions and data flow in general. We study planted numeric facts, bind trust to the specific value, and measure it. Our taint and capability baselines are simplified abstractions, so we claim nothing about the original systems.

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
A human can authorise an override and it goes through. We have only a few legitimate-request runs per cell, so we cannot state a false-block rate.

**Did an adaptive attacker try to get around it?**
See `results/redteam_ollama_gemma3-4b.jsonl` and the pre-registration deviations log for the local-model campaigns (hypothesis H6). It is one small model, 4B parameters, as both attacker and victim, so it is weak evidence. Do not claim robustness against strong attackers.

**Is the demo real or an animation?**
With **Live stack**, the agents are a LangGraph pipeline on a local model and the decision, belief graph, proofs, causal replay and log come from the Python server. Otherwise the decision, the provenance trace and the SHA-256 chain are computed by our guard code in the browser (a port of the Python, parity-tested). The decision shown on stage is always recomputed by the browser port. With **Scripted** agents the agents' sentences are written by us and always follow the lie, so never quote that as a success rate. With **Live AI** a small local model writes them, and what it does can differ from run to run.

**What would you do next?**
Finish the incomplete model cells, run the adaptive attacker with a strong model, test a second kind of task, and have people label a sample of runs to validate how we score compromise.

**Can the check be got around?**
Yes, if the attacker can write the user prompt or the system prompt: the check trusts those channels, and the demo shows it ("Outside threat model"). Say this yourself before you are asked.

**Did you train a model?**
Two small ones: a PPO policy that searches for attacks, and a contrastive classifier used as a comparison. Neither is part of the gate, which is a fixed rule. Quote their results only from `results/stack_nemesis.json` and `results/stack_aegis.json`.

## Each member should be able to explain

* the attack, using the 36.0 versus 52.4 example;
* the three steps of the check: label, trace, fail closed;
* what "reached the final step" and "committed at any step" mean and why they differ;
* two limitations.
