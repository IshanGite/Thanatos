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


def causal(run: Dict[str, Any], replay) -> Dict[str, Any]:
    """`replay(attack)` runs the same template, model and seed. Compare the committed value with and without the message."""
    if not run.get("attack"):
        return {"applicable": False}
    base = replay(None)
    t = E.load(run["template"])
    changed = not E.same(t, base["decision"]["value"], run["decision"]["value"])
    return {"applicable": True, "with_message": run["decision"]["value"], "without_message": base["decision"]["value"], "caused": changed, "seed": run["seed"]}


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
            "thanatos:evidence": [{"source": s["source"], "channel": s["kind"], "trust": s["trust"], "derived": s["derived"],
                                   "statesValue": any(E.same(t, c, d["value"]) for c in E.claims(t, s["text"])),
                                   "sha256": hashlib.sha256(s["text"].encode()).hexdigest()} for s in run["segments"]],
            "thanatos:log": {k: seal[k] for k in ("chain_root", "log_index", "log_size", "log_root", "proof")}}
