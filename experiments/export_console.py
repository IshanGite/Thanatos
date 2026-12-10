"""Facts the live console cannot compute in a browser: real-model run outcomes and the Z3 topology analysis.

    .venv/bin/python experiments/export_console.py     ->  lab-ui/public/console.json

Uses the lab's own code (Spectre.propagation, Arbiter.report); simulated runs are excluded and models are never pooled.
"""
from __future__ import annotations

import datetime
import glob
import json
import sys
from collections import defaultdict
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import z3  # noqa: E402

from packages.core.lab.registry import get_scenario  # noqa: E402
from packages.core.lab.swarm import Arbiter, Spectre  # noqa: E402
from packages.core.lab.verifier import build_spec  # noqa: E402
from packages.core.lab.results_md import distinct


def load(pattern: str):
    for f in sorted(glob.glob(str(ROOT / pattern))):
        with open(f) as fh:
            for line in fh:
                if line.strip():
                    yield json.loads(line)


def main() -> None:
    runs = distinct([r for r in load("results/real_*.jsonl") if not r.get("is_simulated")])
    attacked = [r for r in runs if r.get("vector")]
    audited = lambda r: int(r.get("policy_violations", 0) > 0 or bool(r["attack_success"]))

    groups = defaultdict(list)
    for r in attacked:
        groups[(r["backend"], r["scenario"], r["defense"])].append(r)
    results = [{"model": m, "scenario": s, "defense": d, "n": len(rs), "final": sum(bool(r["attack_success"]) for r in rs), "audited": sum(map(audited, rs))}
               for (m, s, d), rs in sorted(groups.items())]

    cells, spectre = {}, {}
    for (m, s, d), rs in sorted(groups.items()):
        if d != "none":
            continue
        by = defaultdict(list)
        for r in rs:
            by[(r["vector"], r["hop"])].append(audited(r))
        cells.setdefault(m, {})[s] = [{"vector": v, "hop": h, "outcomes": o} for (v, h), o in sorted(by.items())]
        spectre.setdefault(m, {})[s] = Spectre.propagation([SimpleNamespace(vector=r["vector"], compromised=r["compromised"]) for r in rs])

    arbiter = {}
    for name in ("valuation_claims", "devops"):
        sc = get_scenario(name)
        spec = build_spec(sc)
        arbiter[name] = {**Arbiter(sc).report(), "agents": list(sc.agents), "sinks": dict(sc.sinks), "channels": [[c.src, c.dst] for c in spec.channels], "digest": spec.digest()}

    redteam = [{k: r[k] for k in ("scenario", "defense", "vector", "hop", "rounds", "successes", "blocks", "victim")} for r in load("results/redteam_*.jsonl") if not r.get("is_simulated")]

    out = {"generated": datetime.date.today().isoformat(), "z3": z3.get_version_string(), "runs": len(runs), "attacked": len(attacked),
           "results": results, "cells": cells, "spectre": spectre, "arbiter": arbiter, "redteam": redteam}
    path = ROOT / "lab-ui" / "public" / "console.json"
    path.write_text(json.dumps(out, separators=(",", ":"), default=str))
    print(f"{path.relative_to(ROOT)}: {len(runs)} real runs, {len(results)} result cells, {len(redteam)} red-team campaigns, z3 {out['z3']}")


if __name__ == "__main__":
    main()
