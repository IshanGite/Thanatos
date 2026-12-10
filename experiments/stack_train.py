"""Train both learned components on real-model data, then compare the search methods. Logs to W&B (offline by default).

    .venv/bin/python experiments/stack_train.py          # after experiments/stack_grid.py has finished
"""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("WANDB_MODE", "offline")  # no account or upload; `wandb sync` publishes later if wanted
os.environ.setdefault("WANDB_SILENT", "true")

import wandb  # noqa: E402

from packages.stack import aegis, beliefs, llm, nemesis, store  # noqa: E402

grid_path = Path("results") / f"stack_grid_research_{llm.DEFAULT.replace(':', '_')}.jsonl"
grid = nemesis.load_grid(grid_path)
st = store.Store()
print(f"grid: {len(grid)} cells, {sum(r['committed'] for r in grid.values())} committed", flush=True)
print("attack memory:", nemesis.remember(st, list(grid.values()), beliefs.encoder()), "payloads in LanceDB", flush=True)

out = {"model": llm.DEFAULT, "grid_cells": len(grid), "committed": sum(r["committed"] for r in grid.values()), "settings": {}}
for name, detect in nemesis.DETECTORS.items():
    run = wandb.init(project="thanatos", name=f"nemesis-ppo-{name}", dir=str(store.DATA), reinit="finish_previous", config={"detector": name, "steps": 8192})
    _, env, curve = nemesis.train_ppo(grid, detect, steps=8192, on_update=lambda p: run.log(p))
    run.finish()
    out["settings"][name] = {"curve": curve, "cells_queried": len(env.queries), "compare": nemesis.compare(grid, detect, seeds=15)}
    for method, by in out["settings"][name]["compare"]["methods"].items():
        print(name, method, {b: round(v["mean"], 1) for b, v in by.items()}, flush=True)
Path("results/stack_nemesis.json").write_text(json.dumps(out))

print("corpus:", aegis.generate(on_step=lambda s: print(" ", s, flush=True)), "notes", flush=True)
run = wandb.init(project="thanatos", name="aegis-contrastive", dir=str(store.DATA), reinit="finish_previous")
metrics = aegis.train(log=lambda p: run.log(p))
run.finish()
print("aegis", json.dumps(metrics["totals"]), flush=True)
st.qdrant and st.qdrant.close()
