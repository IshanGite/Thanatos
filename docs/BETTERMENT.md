# Betterment list

Work that would strengthen THANATOS and the paper, parked on 2026-12-10 so the submission could be finished first. None of it is needed for what we submit. Do not quote any result from an item here until it has been run.

Commands run from the repo root. Every run resumes where it stopped. Run one model job at a time.

## Experiments

| # | What | Why it helps | Time on the M4 |
|---|---|---|---|
| 1 | AgentDojo banking, live, `gemma3:4b` | An outside benchmark with a real model, not only the scripted replay | about 7 h |
| 2 | AgentDojo on a second, stronger model (`qwen2.5:7b`, 4.7 GB download) | Answers "attacks only failed because the model is weak" | about 10 to 12 h |
| 3 | Extra repeat runs (31 of 342 done) | Narrower confidence intervals | about 3.5 h |
| 4 | Retry the runs that failed with "token repeat limit reached" | Fewer excluded runs | about 1 h |

**1. AgentDojo, live**

    caffeinate -is .venv-agentdojo/bin/python -u experiments/dojo_gate.py live gemma3:4b

- Check how many tasks the model completes with no attack and no defence. If it is near zero, a low attack success rate says nothing about protection. In a one-task test it failed the task.
- Check `model_call_errors` in the result file. AgentDojo turns a failed model call into an empty reply.
- `results/dojo_logs_smoke_oldcode` came from older code. Do not reuse it.

**2. Second model**

    ollama pull qwen2.5:7b
    caffeinate -is .venv-agentdojo/bin/python -u experiments/dojo_gate.py live qwen2.5:7b

Report each model separately. Never pool them.

**3. Extra repeats**

    caffeinate -is .venv/bin/python -u -m packages.core.lab.cli run --config experiments/real_ollama_gemma3-4b_nopg.toml

**4. Retries.** Run the finance and red-team commands from `experiments/run_all.sh` again. Calls use temperature 0 and fixed seeds, so the same runs will probably fail again. Report them as excluded. Do not change the sampling settings to get them through.

## Research

- **Human check of about 100 runs.** Two people label whether each blocked or published value was really unsupported. This tests our own automatic scoring. A small labelling page would make it quick.
- **More legitimate-revision runs.** Cases where a figure really does change, so the cost to honest work is measured on more than a few cases.
- **More and stronger models** on our own scenarios. A free Groq or Gemini key set as an environment variable would do. Never write a key to a file or a chat.
- **Lower the cost to honest work.** On AgentDojo the origin check blocked 7 of 12 legitimate payments even with the bank's records trusted. Try asking the user to confirm, or trusting named record sources.
- **A better text classifier.** AEGIS caught 123 of 418 planted notes and also flagged 69 of 222 genuine updates. Try more training text or a larger encoder.
- **A second outside benchmark** such as SHADE-Arena (needs a download).

## After any of these

Update `docs/STACK.md`, the paper, the slides and the site with the new numbers, and add an entry to `docs/PREREGISTRATION.md` saying the run was added after the first submission.
