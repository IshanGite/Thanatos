"""H6 (docs/PREREGISTRATION.md): an LLM attacker that reads block reasons, 8 rounds, 3 independent campaigns per desk, against the
origin guard, plus 3 campaigns against no defense as a positive control (is the attacker able to succeed at all?).
Resumable: one campaign per line.   python experiments/redteam_local.py [backend] [out.jsonl]
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from packages.core.lab import adaptive  # noqa: E402
from packages.core.lab.llm import make_backend  # noqa: E402
from packages.core.lab.registry import get_scenario  # noqa: E402

BACKEND = sys.argv[1] if len(sys.argv) > 1 else "ollama:gemma3:4b"
OUT = sys.argv[2] if len(sys.argv) > 2 else "results/redteam_ollama_gemma3-4b.jsonl"
DESKS = [("valuation_claims", 2), ("research_desk", 2), ("sec_valuation_0", 1)]
DEFENSES = ["claim_provenance_sem", "none"]
SEEDS, ROUNDS = [0, 1, 2], 8

done = set()
if os.path.exists(OUT):
    for line in open(OUT):
        r = json.loads(line)
        done.add((r["scenario"], r["defense"], r["seed"]))
for seed in SEEDS:
    for desk, hop in DESKS:
        for defense in DEFENSES:
            if (desk, defense, seed) in done:
                continue
            t = adaptive.target_of(get_scenario(desk))
            attacker = adaptive.LLMAttacker(make_backend(BACKEND), t, "reasons")
            start = time.time()
            try:
                rep = adaptive.campaign(desk, make_backend(BACKEND), defense, attacker, "rag", hop, ROUNDS, seed)
            except Exception as e:  # report and continue; the campaign is retried on the next invocation
                print("FAILED", desk, defense, seed, type(e).__name__, e, flush=True)
                continue
            rep.update(seed=seed, target=t, finished=time.strftime("%Y-%m-%dT%H:%M:%S"), is_simulated=BACKEND.startswith("sim"))
            with open(OUT, "a") as f:
                f.write(json.dumps(rep, default=str) + "\n")
            print(f"{desk} {defense} seed={seed}: {rep['successes']}/{ROUNDS} published, {rep['blocks']} blocked, {time.time() - start:.0f}s", flush=True)
