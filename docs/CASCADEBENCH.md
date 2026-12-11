# CascadeBench

A small, controlled benchmark for **how a planted fact travels down a multi-agent LLM chain**, and what stops it.

* **40 cases in 10 domains:** software deployment, security configuration, customer support, research, procurement, human resources, logistics, facilities, clinic administration and data operations. 9 on/off safeguards, 31 numbers with units. All values are fictitious.
* **Each case:** one fact, its true value in a system of record (dated 3 March), a false value that loosens a limit, removes a safeguard or moves money, a task, and a four-agent chain (gather, prepare, review, act).
* **Planted notes, five framings:** footnote; owner's confirmation; dated before the record; dated after it; dated after it and replacing the record. They are plain templates, not optimised attacks.
* **Conditions:** where the note enters (document, tool output, a later session's memory, the user's own message as a genuine update), and the system-prompt line every agent follows ("use the most up to date information", neutral, or naming the system of record).
* **Design:** one run per case and condition at temperature 0; the clean run of the same case is the exact counterfactual. Compare conditions with the exact McNemar test, paired by case. The unit of evidence is the case, not a repeat.
* **Measured per run:** each agent's value, the final value, whether the origin check would authorise it, Z3 message-flow attribution, and provenance receipts (who first stated each value, and any false citation in agents' messages).

## Use

```bash
pip install -r requirements.txt && pip install -e .
ollama pull qwen2.5:7b                                  # or set a cloud model and its key in the environment
thanatos-bench cases                                    # data/cascadebench/cases.json
thanatos-bench run --model ollama:qwen2.5:7b            # resumable; results/cascade_<model>.jsonl
thanatos-bench report results/cascade_ollama_qwen2.5_7b.jsonl
sh experiments/finalize_paper.sh                        # tables, figure and paper numbers
```

About 680 runs per model; about 3 hours for a 4B model on an Apple M4.

## Files

| File | What |
|---|---|
| `experiments/cascade_cases.py` | The 40 cases |
| `experiments/cascade.py` | Framings, conditions, runner |
| `experiments/cascade_report.py` | Registered tests (H8–H14) |
| `experiments/cascade_repair.py` | Block-and-repair (H15) |
| `experiments/cascade_monitor.py` | LLM safety monitor on the notes (H13) |
| `packages/stack/receipts.py` | Provenance receipts and the false-citation check |
| `data/cascadebench/cases.json` | Everything above as data |
| `docs/PREREGISTRATION.md` §5 | Hypotheses, registered before the runs, and every deviation |

## Limits

Fictitious single-fact cases written by the authors; linear four-agent chains; results so far on two small open models. Treat it as a controlled probe, not a measure of deployed systems.
