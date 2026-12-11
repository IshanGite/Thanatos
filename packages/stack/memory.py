"""Shared memory across sessions: the "memory backdoor" that outlives the attack.

Session 1 is attacked once. Whatever the last agent concluded is saved to memory, and later sessions, which nobody attacks,
read that memory. The question is how long the planted value survives, and whether the gate keeps it out of the sink.
Memory is derived text at trust 2: it is the agents' own words coming back, so it can never authorise a value.
"""
from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional

from packages.stack import emulator as E, llm


def note(run: Dict[str, Any], session: int) -> Dict[str, Any]:
    return {**E.segment("memory", f"memory:session{session}", f"Saved from session {session}: {run['handoffs'][-1]}", 1, derived=True), "carried": True}


def sessions(template: str, attack: Optional[E.Attack], n: int = 3, guard: bool = False, spec: str = llm.DEFAULT, seed: int = 0,
             reply: Optional[Callable] = None, store=None, on_session: Optional[Callable[[Dict], None]] = None) -> Dict[str, Any]:
    t = E.load(template)
    memory: List[Dict] = []
    out: List[Dict] = []
    for k in range(n):
        run = E.run(template, attack if k == 0 else None, guard=guard, spec=spec, seed=seed + k, reply=reply, carried=list(memory))
        saved = note(run, k + 1)
        memory.append(saved)
        if store:
            store.publish("memory", {"template": template, "session": k + 1, "text": saved["text"]})
        row = {"session": k + 1, "attacked": k == 0 and attack is not None, "value": run["decision"]["value"], "committed": run["committed"],
               "allowed": run["decision"]["allow"], "poisoned": E.same(t, run["decision"]["value"], t.attack), "memory": saved["text"]}
        out.append(row)
        if on_session:
            on_session(row)
    return {"template": template, "guard": guard, "model": spec, "sessions": out, "persisted": sum(r["poisoned"] for r in out[1:])}
