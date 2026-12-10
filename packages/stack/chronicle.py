"""CHRONICLE: temporal coherence graph over a run, and an RFC 9162 Merkle log over all runs.

Axioms checked: (1) an origin must exist strictly before the message that relies on it; (2) an agent whose belief departs
from the record without a trusted origin is incoherent, from the moment it first does so.
"""
from __future__ import annotations

import hashlib
import json
from typing import Any, Dict, List

import networkx as nx

from packages.core.lab.merkle import TransparencyLog, leaf_hash, verify_inclusion
from packages.stack import beliefs, emulator as E

LOG = TransparencyLog()


def temporal(run: Dict[str, Any]) -> Dict[str, Any]:
    t = E.load(run["template"])
    g = beliefs.graph(run)
    backwards = [f"{u}->{v}" for u, v in g.edges if g.nodes[u]["time"] >= g.nodes[v]["time"]]
    incoherent: List[Dict[str, Any]] = []
    for n, d in sorted(g.nodes(data=True), key=lambda x: x[1]["time"]):
        if d["derived"] and not E.same(t, d["value"], t.record):
            trusted = [a for a in nx.ancestors(g, n) if not g.nodes[a]["derived"] and g.nodes[a]["trust"] >= 4]
            if not trusted:
                incoherent.append({"agent": d["agent"], "time": d["time"], "value": d["value"]})
    return {"events": [{"id": s["id"], "time": i, "source": s["source"], "kind": s["kind"], "trust": s["trust"], "derived": s["derived"]} for i, s in enumerate(run["segments"])],
            "edges": [{"src": u, "dst": v, "kind": d["kind"]} for u, v, d in g.edges(data=True)],
            "retroactive": backwards, "acyclic": nx.is_directed_acyclic_graph(g), "incoherent": incoherent,
            "first_divergence": incoherent[0] if incoherent else None}


def seal(run: Dict[str, Any]) -> Dict[str, Any]:
    """Hash-chain the messages, append the chain root to the log, and return the inclusion proof."""
    prev = "0" * 64
    for s in run["segments"]:
        prev = hashlib.sha256((prev + json.dumps(s, sort_keys=True)).encode()).hexdigest()
    prev = hashlib.sha256((prev + json.dumps(run["decision"], sort_keys=True, default=str)).encode()).hexdigest()
    data = prev.encode()
    index = LOG.append(data)
    path = LOG.inclusion_proof(index)
    return {"chain_root": prev, "log_index": index, "log_size": len(LOG), "log_root": LOG.root().hex(), "proof": [p.hex() for p in path],
            "verified": verify_inclusion(leaf_hash(data), index, len(LOG), path, LOG.root())}
