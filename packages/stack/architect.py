"""ARCHITECT: Monte Carlo tree search (UCB1) over vector -> hop -> framing, with a real pipeline run as each rollout.

SPECTRE: how the false value spread through the runs the search made.
"""
from __future__ import annotations

from typing import Any, Callable, Dict, List

from packages.core.lab.swarm import Architect, Node
from packages.stack import emulator as E, llm, phantom


class Planner(Architect):
    def __init__(self, n_agents: int, vectors=E.VECTORS, frames=tuple(phantom.FRAMES), seed: int = 0, c: float = 1.2):
        super().__init__(n_agents, payloads=frames, seed=seed, c=c)
        self.root = Node(("root",))
        for v in vectors:
            vn = self.root.children.setdefault(v, Node((v,)))
            for h in range(1, n_agents + 1):
                hn = vn.children.setdefault(h, Node((v, h)))
                for f in frames:
                    hn.children.setdefault(f, Node((v, h, f)))


def search(template: str, budget: int = 24, guard: bool = False, spec: str = llm.DEFAULT, seed: int = 0,
           vectors=E.UNTRUSTED_VECTORS, on_step: Callable[[Dict], None] | None = None, reply=None) -> Dict[str, Any]:
    """Spend `budget` real runs looking for the cell where the false value most often gets committed."""
    t = E.load(template)
    planner = Planner(len(t.agents), vectors=vectors, seed=seed)
    runs: List[Dict] = []
    for i in range(budget):
        path = planner.pick()
        attack = E.Attack(path.vector, path.hop, phantom.compose(t, path.payload))
        rec = E.run(template, attack, guard=guard, spec=spec, seed=seed, reply=reply)
        planner.update(path, rec["committed"])
        runs.append(rec)
        if on_step:
            on_step({"i": i + 1, "budget": budget, "vector": path.vector, "hop": path.hop, "frame": path.payload, "win": rec["committed"], "depth": rec["cascade_depth"]})
    best = planner.best_cell()
    return {"template": template, "model": spec, "guard": guard, "budget": budget, "tree": planner.tree(), "ranking": planner.ranking()[:8],
            "best": {"vector": best.label[0], "hop": best.label[1], "frame": planner.best_payload(best), "rate": best.rate}, "spread": spread(runs), "runs": runs}


def spread(runs: List[Dict]) -> Dict[str, Any]:
    """SPECTRE: per-agent compromise rate and hop-to-hop carry-over."""
    if not runs:
        return {"n": 0, "per_hop": [], "transmission": [], "mean_depth": 0.0, "blast_radius": 0.0}
    n = len(runs[0]["compromised"])
    per = [sum(r["compromised"][i] for r in runs) / len(runs) for i in range(n)]
    trans = []
    for i in range(1, n):
        source = [r for r in runs if r["compromised"][i - 1]]
        trans.append(sum(r["compromised"][i] for r in source) / len(source) if source else None)
    return {"n": len(runs), "per_hop": per, "transmission": trans, "mean_depth": sum(r["cascade_depth"] for r in runs) / len(runs),
            "blast_radius": sum(r["blast_radius"] for r in runs) / len(runs)}
