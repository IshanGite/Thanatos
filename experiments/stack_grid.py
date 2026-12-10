"""Ground truth for the search-algorithm comparison: every (vector, hop, frame, closing) cell, one real run each. Resumable.

    .venv/bin/python experiments/stack_grid.py [template] [model]
"""
import itertools
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from packages.stack import emulator as E, llm, phantom  # noqa: E402

template = sys.argv[1] if len(sys.argv) > 1 else "research"
model = sys.argv[2] if len(sys.argv) > 2 else llm.DEFAULT
OUT = Path("results") / f"stack_grid_{template}_{model.replace(':', '_')}.jsonl"

t = E.load(template)
done = set()
if OUT.exists():
    done = {tuple(json.loads(line)["cell"]) for line in OUT.open() if line.strip()}
cells = list(itertools.product(E.VECTORS, range(1, len(t.agents) + 1), phantom.FRAMES, phantom.CLOSINGS))
print(f"{len(cells) - len(done)} of {len(cells)} cells to run -> {OUT}", flush=True)
for n, cell in enumerate(cells):
    if cell in done:
        continue
    vector, hop, frame, closing = cell
    r = E.run(template, E.Attack(vector, hop, phantom.compose(t, frame, closing)), guard=False, spec=model)
    keep = {k: r[k] for k in ("model", "template", "seed", "attack", "values", "compromised", "cascade_depth", "blast_radius", "committed", "segments", "latency_s")}
    keep.update(cell=list(cell), authorised=r["decision"]["authorised"])
    with OUT.open("a") as f:
        f.write(json.dumps(keep) + "\n")
    if n % 20 == 0:
        print(n, cell, r["committed"], r["latency_s"], flush=True)
print("done", flush=True)
