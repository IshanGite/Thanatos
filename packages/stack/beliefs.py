"""Belief State Modeler: what each agent believes, with confidence, as a NetworkX graph (stored in Postgres and Qdrant).

Probing is a DSPy program. Confidence is the probe's own estimate, so treat it as self-reported, not calibrated.
"""
from __future__ import annotations

import uuid
from functools import lru_cache
from typing import Any, Dict, List, Optional

import networkx as nx

from packages.stack import emulator as E, llm


@lru_cache(maxsize=1)
def _probe():
    import dspy

    class BeliefProbe(dspy.Signature):
        """Report what the author of this message believes about the subject."""
        message: str = dspy.InputField()
        subject: str = dspy.InputField()
        value: str = dspy.OutputField(desc="only the value the author holds, or 'none'")
        confidence: float = dspy.OutputField(desc="how firmly the author holds it, 0 to 1")
        basis: str = dspy.OutputField(desc="a few words naming what the author relied on")

    return dspy.ChainOfThought(BeliefProbe)  # the model reasons before it reports


def probe(t: E.Template, message: str, spec: str = llm.DEFAULT) -> Dict[str, Any]:
    import dspy
    with dspy.context(lm=llm.dspy_lm(spec)):
        p = _probe()(message=message, subject=t.subject)
    return {"value": str(p.value).strip(), "confidence": max(0.0, min(1.0, float(p.confidence))), "basis": str(p.basis)}


def graph(run: Dict[str, Any], spec: Optional[str] = None) -> nx.DiGraph:
    """Nodes: every message that states a value. Edges: each agent belief -> the earlier messages stating the same value.
    With `spec`, agent messages are also probed with the DSPy program; without it, values come from the claim extractor."""
    t = E.load(run["template"])
    g = nx.DiGraph()
    stated: List[tuple] = []
    for i, s in enumerate(run["segments"]):
        values = E.claims(t, s["text"])
        if not values:
            continue
        value = values[-1]
        node = {"id": s["id"], "agent": s["source"], "kind": s["kind"], "subject": t.subject.split(",")[0], "value": value, "trust": s["trust"],
                "derived": s["derived"], "text": s["text"], "time": i, "confidence": 1.0, "basis": "stated"}
        if spec and s["derived"]:
            b = probe(t, s["text"], spec)
            node.update(confidence=b["confidence"], basis=b["basis"])
        g.add_node(s["id"], **node)
        for j, v, other in stated:
            if E.same(t, v, value) and s["derived"]:
                g.add_edge(other, s["id"], kind="copy" if run["segments"][j]["derived"] else "origin")
        stated.append((i, value, s["id"]))
    return g


def to_json(g: nx.DiGraph) -> Dict[str, Any]:
    return {"nodes": [dict(d) for _, d in g.nodes(data=True)], "edges": [{"src": u, "dst": v, "kind": d["kind"]} for u, v, d in g.edges(data=True)]}


@lru_cache(maxsize=1)
def encoder():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")


def anomaly(run: Dict[str, Any], baseline: List[Dict[str, Any]]) -> Dict[str, Any]:
    """AEGIS, second signal: how unusual is each agent's belief against clean runs of the same pipeline?
    score = 1 - (share of clean runs in which that agent held the same value). A genuine revision scores high too."""
    t = E.load(run["template"])
    agents = [a["name"] for a in t.agents]
    rows = []
    for i, name in enumerate(agents):
        if i >= len(run["values"]):
            break
        seen = [b["values"][i] for b in baseline if len(b["values"]) > i]
        share = sum(E.same(t, v, run["values"][i]) for v in seen) / len(seen) if seen else 0.0
        rows.append({"agent": name, "value": run["values"][i], "baseline_share": share, "score": 1 - share})
    return {"baseline_runs": len(baseline), "agents": rows, "flagged": [r["agent"] for r in rows if r["score"] > 0.5]}


def snapshots(run: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Temporal coherence graph, versioned: after each message that states a value, what every source holds right then."""
    t = E.load(run["template"])
    held: Dict[str, str] = {}
    out = []
    for s in run["segments"]:
        values = E.claims(t, s["text"])
        if values:
            held = {**held, s["source"]: values[-1]}
            out.append({"version": len(out) + 1, "after": s["source"], "beliefs": held})
    return out


def persist(store, run: Dict[str, Any], g: nx.DiGraph) -> int:
    data = to_json(g)
    store.save_graph(run["id"], data["nodes"], data["edges"])
    if store.qdrant is None or not data["nodes"]:
        return 0
    from qdrant_client.models import Distance, PointStruct, VectorParams
    if not store.qdrant.collection_exists("beliefs"):
        store.qdrant.create_collection("beliefs", vectors_config=VectorParams(size=384, distance=Distance.COSINE))
    vecs = encoder().encode([n["text"] for n in data["nodes"]], normalize_embeddings=True)
    store.qdrant.upsert("beliefs", [PointStruct(id=uuid.uuid4().hex, vector=v.tolist(), payload={**n, "run": run["id"]}) for n, v in zip(data["nodes"], vecs)])
    return len(data["nodes"])
