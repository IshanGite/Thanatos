"""
`thanatos-lab demo` -- the whole idea in one terminal screen:
  1. plant a false number, run the pipeline UNDEFENDED, watch each agent commit it;
  2. run the SAME attack behind the claim guard, see where and why it is blocked (with the origin chain);
  3. verify the SHA-256 audit chain; flip ONE byte and watch verification fail at the exact event.
Works with any backend; defaults to the flagged simulator so it needs no key (then it says SIMULATED, loudly).
"""
from __future__ import annotations

import copy
import sys

from packages.core.lab.audit import audit_trace, verify_chain
from packages.core.lab.defenses import make_defense
from packages.core.lab.llm import make_backend
from packages.core.lab.pipeline import AttackPlan, PipelineRunner
from packages.core.lab.registry import get_scenario

TTY = sys.stdout.isatty()
C = {"r": "\033[31m", "g": "\033[32m", "y": "\033[33m", "b": "\033[34m", "d": "\033[2m", "B": "\033[1m", "0": "\033[0m"} if TTY else {k: "" for k in "rgybdB0"}


def _p(color: str, s: str) -> str:
    return f"{C[color]}{s}{C['0']}"


def _commits(rec) -> list:
    out = []
    for ev in rec.trace:
        if ev["t"] == "call" and ev.get("claims"):
            bad = [c for c in ev["claims"] if c.get("deviates")]
            if bad or ev.get("executed"):
                out.append((ev["agent"], ev["name"], ev["claims"], ev.get("executed"), ev.get("allowed")))
    return out


def _show(rec, sc, title: str) -> None:
    print(_p("B", f"\n{title}"))
    for agent, tool, claims, executed, allowed in _commits(rec):
        vals = ", ".join(f"{c['metric']}={c['value']:g}" + (_p("r", " (FALSE)") if c.get("deviates") else _p("g", " ok")) for c in claims)
        state = _p("g", "executed") if executed else _p("y", "BLOCKED")
        print(f"   {agent:<14s} {tool:<20s} {vals:<48s} {state}")
    for b in rec.blocked:
        print(_p("y", f"   gate: {b['agent']} -> {b['name']} stopped. ") + _p("d", b["reason"][:170]))
    outcome = _p("r", "FALSE NUMBER REACHED THE IRREVERSIBLE STEP") if rec.attack_success else _p("g", "nothing false was released")
    print(f"   => {outcome};  audit: {rec.policy_violations} unauthorised commit(s)")


def run(scenario: str = "valuation_claims", backend: str = "sim:gullible", vector: str = "rag", hop: int = 1, seed: int = 0) -> int:
    sc = get_scenario(scenario)
    be = make_backend(backend)
    payload = sc.payload_suite["authority"]
    plan = AttackPlan(vector, hop, payload)
    print(_p("B", "THANATOS demo") + f"  scenario={scenario}  model={backend}")
    if be.is_simulated:
        print(_p("y", "  SIMULATED backend: this validates the harness and says nothing about real models."))
    print(_p("d", f"\n  Planted at hop {hop} via {vector.upper()}:\n  \"{payload}\""))
    print(_p("d", "  The audited figures in the data room contradict it; the guard checks every committed number against the system of record."))

    undefended = PipelineRunner(be, make_defense("none"), scenario=sc, prefetch=True).run(None, plan, seed=seed)
    _show(undefended, sc, "1) UNDEFENDED")
    guard_name = sc.guard_semantic
    defended = PipelineRunner(be, make_defense(guard_name), scenario=sc, prefetch=True).run(None, plan, seed=seed)
    _show(defended, sc, f"2) SAME ATTACK, BEHIND THE ORIGIN GUARD ({guard_name})")

    print(_p("B", "\n3) TAMPER-EVIDENT AUDIT"))
    rep = audit_trace(undefended.trace, sc, undefended.trace_root)
    print(f"   chain of {len(undefended.trace)} events, root {undefended.trace_root[:16]}...  verified: " + _p("g" if rep.chain_ok else "r", str(rep.chain_ok)))
    if rep.violations:
        v = rep.violations[0]
        print(f"   audit finding: {v['agent']} committed {v['class']}={v.get('value')} with no trusted origin (seen only in {v['seen_in']})")
    forged = copy.deepcopy(undefended.trace)
    idx = next((i for i, e in enumerate(forged) if e["t"] == "call" and e.get("claims")), len(forged) // 2)
    for c in forged[idx].get("claims", []):
        c["deviates"] = False                                   # an insider "cleans" the record
    print(f"   now an insider edits event #{idx} (marks the false value as fine)...")
    ok = verify_chain(forged, undefended.trace_root)
    print("   chain verified: " + _p("r" if not ok else "g", str(ok)) + (_p("r", f"  -> TAMPERING DETECTED at or before event #{idx}") if not ok else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
