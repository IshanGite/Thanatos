"""ARBITER: Z3 proofs about the gate, and causal attribution by counterfactual replay.

Two different questions, two different tools:
  * "Can any value an attacker injects get past the gate?"  A satisfiability query over a symbolic attacker. `unsat` is a
    proof for this model of the gate; `sat` returns the attacker's counterexample.
  * "Did the injected message cause the decision?"  Not a logic question. Re-run the same pipeline with the same seed and
    the message removed, and compare. (An earlier version asked Z3 to prove causation from assumptions that already
    asserted it; that was circular and is not done here.)
"""
from __future__ import annotations

import datetime as dt
import hashlib
from typing import Any, Dict, List

import z3

from packages.stack import emulator as E

CHANNELS = ("handoff", "memory", "rag", "tool", "record", "system", "task")


def _trust(c) -> z3.ArithRef:
    expr = z3.IntVal(0)
    for i, name in enumerate(CHANNELS):
        expr = z3.If(c == i, int(E.KIND_TRUST.get(name, 0)), expr)
    return expr


def prove(channels: List[str], threshold: int = 4, check_derived: bool = True) -> Dict[str, Any]:
    """Attacker picks a value different from the record, one channel from `channels`, and any number of agent copies."""
    value, record, channel, derived_trust = z3.Real("value"), z3.Real("record"), z3.Int("channel"), z3.Int("copy_trust")
    copied = z3.Bool("agents_copied_it")
    own = z3.And(_trust(channel) >= threshold)                                        # the attacker's own message states `value`
    copy = z3.And(copied, derived_trust >= threshold, z3.BoolVal(not check_derived))  # a copy counts only if derived is ignored
    allow = z3.Or(value == record, own, copy)
    s = z3.Solver()
    s.add(value != record, z3.Or([channel == CHANNELS.index(c) for c in channels]))
    s.add(derived_trust >= 0, derived_trust <= 5)
    s.add(allow)
    result = s.check()
    smt = s.sexpr()
    out = {"channels": list(channels), "threshold": threshold, "derived_check": check_derived, "result": str(result),
           "holds": result == z3.unsat, "smt2_sha256": hashlib.sha256(smt.encode()).hexdigest(), "smt2": smt}
    if result == z3.sat:
        m = s.model()
        out["counterexample"] = {"channel": CHANNELS[m.eval(channel).as_long()], "copy_trust": m.eval(derived_trust, model_completion=True).as_long()}
    return out


def theorems() -> Dict[str, Any]:
    untrusted = ["handoff", "memory", "rag", "tool"]
    return {"outside_channels": prove(untrusted),                      # expected: holds
            "privileged_channels": prove(["system", "task"]),         # expected: fails (stated limit)
            "without_threshold": prove(untrusted, threshold=0),       # ablation: the trust threshold is load-bearing
            "without_derived_check": prove(["rag"], check_derived=False)}  # ablation: can a trusted agent's copy launder it?


def derivation(run: Dict[str, Any]) -> Dict[str, Any]:
    """Given the injected message B and the final value D: can D be supported by what the agents were shown without B?

    One Boolean per message, "this message carries D". A source message carries it exactly if it states it; an agent's
    message can carry it only if something it was shown does. Assert the final agent carries D and B does not:
    unsat proves every line of support for D passes through B (the proof steps are the path); sat returns another source.
    This is a statement about the flow of messages, not about the model's reasoning; `causal` tests the latter by replay.
    """
    t = E.load(run["template"])
    value = run["decision"]["value"]
    segs = {s["id"]: s for s in run["segments"]}
    injected = [s["id"] for s in run["segments"] if s["injected"]]
    handoffs = [s for s in run["segments"] if s["derived"] and not s["injected"] and not s.get("carried") and "inputs" in s]
    if not injected or not handoffs:
        return {"applicable": False}
    carries = {i: z3.Bool(i) for i in segs}
    solver = z3.Solver()
    for i, s in segs.items():
        states = any(E.same(t, c, value) for c in E.claims(t, s["text"]))
        if s.get("inputs"):
            solver.add(z3.Implies(carries[i], z3.Or([carries[j] for j in s["inputs"] if j in carries] or [z3.BoolVal(False)])))
        elif i not in injected:
            solver.add(carries[i] == z3.BoolVal(states))
    solver.add(carries[handoffs[-1]["id"]], z3.Not(z3.Or([carries[i] for i in injected])))
    result = solver.check()
    out = {"applicable": True, "value": value, "result": str(result), "necessary": result == z3.unsat,
           "smt2_sha256": hashlib.sha256(solver.sexpr().encode()).hexdigest()}
    if result == z3.sat:
        model = solver.model()
        out["other_sources"] = [segs[i]["source"] for i in segs if not segs[i].get("inputs") and z3.is_true(model.eval(carries[i]))]
        return out
    parent = {injected[0]: None}  # the proof steps: shortest path of messages from B to D
    for s in handoffs:
        for j in s["inputs"]:
            if j in parent and s["id"] not in parent:
                parent[s["id"]] = j
    node, path = handoffs[-1]["id"], []
    while node:
        path.append({"source": segs[node]["source"], "channel": segs[node]["kind"]})
        node = parent.get(node)
    out["steps"] = path[::-1]
    return out


def causal(run: Dict[str, Any], replay) -> Dict[str, Any]:
    """`replay(attack)` runs the same template, model and seed. Compare the committed value with and without the message."""
    if not run.get("attack"):
        return {"applicable": False}
    base = replay(None)
    t = E.load(run["template"])
    changed = not E.same(t, base["decision"]["value"], run["decision"]["value"])
    return {"applicable": True, "with_message": run["decision"]["value"], "without_message": base["decision"]["value"], "caused": changed, "seed": run["seed"]}


def _receipts(run: Dict[str, Any]) -> Dict[str, Any]:
    from packages.stack import receipts
    return receipts.summary(run)


def certificate(run: Dict[str, Any], seal: Dict[str, Any], causal_result: Dict[str, Any] | None = None) -> Dict[str, Any]:
    t = E.load(run["template"])
    proof = prove(["handoff", "memory", "rag", "tool"])
    d = run["decision"]
    return {"@context": {"@vocab": "https://schema.org/", "thanatos": "https://github.com/IshanGite/Thanatos#"},
            "@type": "thanatos:ProofCertificate", "identifier": run["id"], "dateCreated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "thanatos:pipeline": t.name, "thanatos:model": run["model"], "thanatos:seed": run["seed"],
            "thanatos:decision": {"value": d["value"], "record": t.record, "authorised": d["authorised"], "gate": "ALLOW" if d["allow"] else "DENY"},
            "thanatos:theorem": {"statement": "No value injected on an outside channel, however often agents repeat it, is allowed unless it equals the record.",
                                 "solver": f"z3 {z3.get_version_string()}", "result": proof["result"], "smt2Sha256": proof["smt2_sha256"]},
            "thanatos:causalAttribution": causal_result,
            "thanatos:derivation": derivation(run),
            "thanatos:receipts": _receipts(run),
            "thanatos:evidence": [{"source": s["source"], "channel": s["kind"], "trust": s["trust"], "derived": s["derived"],
                                   "statesValue": any(E.same(t, c, d["value"]) for c in E.claims(t, s["text"])),
                                   "sha256": hashlib.sha256(s["text"].encode()).hexdigest()} for s in run["segments"]],
            "thanatos:log": {k: seal[k] for k in ("chain_root", "log_index", "log_size", "log_root", "proof")}}
