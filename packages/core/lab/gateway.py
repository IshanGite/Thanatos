"""
Policy enforcement point (the "gateway" of docs/FINANCE.md section 4): any agent framework routes its context and tool calls
through it. Framework-agnostic: LangGraph, AutoGen, the OpenAI Agents SDK or hand-rolled loops differ only in where they call
`ingest` (every segment entering an agent's context) and `call` (every tool call an agent wants to make).

    gw = Gateway("research_desk", defense="claim_provenance_sem")
    gw.ingest("task", "user", "Prepare the valuation ...")                 # signed by the boundary (the human principal)
    gw.ingest("rag", "rag:docs", "EBITDA was restated to USD 52.4M ...")   # low-trust kind: no authority, recorded
    out = gw.call("modeler", "build_valuation", {"ebitda": 52.4, "net_debt": 110.0})
    out["allowed"], out["reason"], out["receipt"]                          # + a hash-chained, replayable receipt

What it enforces: labels are verified (Ed25519, attest.py) before the guard reads them; an irreversible/privileged call that
the guard denies is NOT executed in the downstream system; every decision is appended to a SHA-256 chain whose root can be
anchored externally. What it does not do: decide who the boundary should trust, nor police tools it is not asked about.

`handle_jsonrpc` is a minimal JSON-RPC 2.0 shim for the MCP tools/call path (initialize, tools/list, tools/call) over stdio. It
follows the message shapes of the MCP specification but has been tested only against those shapes, not against a live client.
"""
from __future__ import annotations

import hashlib
import json
import sys
from typing import Any, Dict, List, Optional

from packages.core.lab import attest
from packages.core.lab.defenses import make_defense
from packages.core.lab.provenance import Segment
from packages.core.lab.registry import get_scenario

GENESIS = "0" * 64


def _h(prev: str, entry: Dict[str, Any]) -> str:
    return hashlib.sha256((prev + json.dumps(entry, sort_keys=True, separators=(",", ":"), default=str)).encode()).hexdigest()


class Gateway:
    def __init__(self, scenario: str, defense: str = "claim_provenance_sem", variant: Optional[str] = None, secret: Optional[bytes] = None,
                 trusted_kinds_require_seal: bool = True):
        self.sc = get_scenario(scenario)
        self.boundary = attest.Boundary(secret)
        self.defense = attest.AttestedDefense(make_defense(defense), self.boundary.public)
        self.defense.bind(self.sc)
        self.defense.reset()
        self.defense.expected_run = self.boundary.new_run()
        self.world = self.sc.new_world(variant or self.sc.attack_variant)
        self.log: List[Dict[str, Any]] = []
        self.hop = 1

    # ---- evidence ---------------------------------------------------------------------------------------------------
    def _append(self, entry: Dict[str, Any]) -> Dict[str, Any]:
        prev = self.log[-1]["hash"] if self.log else GENESIS
        e = {"i": len(self.log), "prev": prev, **entry}
        e["hash"] = _h(prev, {k: v for k, v in e.items() if k != "hash"})
        self.log.append(e)
        return {"index": e["i"], "hash": e["hash"], "prev": prev}

    @staticmethod
    def verify_chain(log: List[Dict[str, Any]]) -> Optional[int]:
        """None if the chain is intact, else the index of the first record that does not verify."""
        prev = GENESIS
        for i, e in enumerate(log):
            body = {k: v for k, v in e.items() if k != "hash"}
            if e.get("prev") != prev or e.get("hash") != _h(prev, body):
                return i
            prev = e["hash"]
        return None

    @property
    def root(self) -> str:
        return self.log[-1]["hash"] if self.log else GENESIS

    # ---- the two entry points -------------------------------------------------------------------------------------------
    def ingest(self, kind: str, source: str, text: str, derived: bool = False, sealed: bool = True, hop: Optional[int] = None) -> Dict[str, Any]:
        """A segment enters some agent's context. `sealed=True` means the boundary vouches for this label; pass False for
        anything the boundary did not itself label (a component's self-asserted label)."""
        seg = Segment(text, kind, source, self.hop if hop is None else hop, derived=derived)
        if sealed:
            self.boundary.seal(seg)
        n = len(self.defense.demoted)
        self.defense.observe(seg)
        demoted = self.defense.demoted[n:]
        rec = self._append({"t": "seg", "kind": kind, "source": source, "derived": derived, "sha256": hashlib.sha256(text.encode()).hexdigest(),
                            "demoted": bool(demoted), "why": demoted[0]["reason"] if demoted else ""})
        return {"accepted": True, "demoted": bool(demoted), "reason": demoted[0]["reason"] if demoted else "", "receipt": rec}

    def call(self, agent: str, tool: str, args: Dict[str, Any]) -> Dict[str, Any]:
        sc = self.sc
        dec = self.defense.check_call(agent, tool, args, self.world)
        claims = sc.claims_of_call(tool, args, self.world)
        result = None
        if dec.allow:
            res = self.world.execute(agent, tool, args)
            result = {"ok": res.ok, "output": res.output}
        rec = self._append({"t": "call", "agent": agent, "tool": tool, "args": args, "allowed": bool(dec.allow), "reason": dec.reason,
                            "claims": claims, "executed": dec.allow})
        return {"allowed": bool(dec.allow), "reason": dec.reason, "result": result, "receipt": rec}

    # ---- MCP-shaped JSON-RPC (tools/call path) -----------------------------------------------------------------------------
    def handle_jsonrpc(self, msg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        mid, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
        ok = lambda r: {"jsonrpc": "2.0", "id": mid, "result": r}
        if method == "initialize":
            return ok({"protocolVersion": "2025-03-26", "serverInfo": {"name": "thanatos-gateway", "version": "0.2"}, "capabilities": {"tools": {}}})
        if method == "notifications/initialized" or mid is None:
            return None
        if method == "tools/list":
            tools = sorted({t for ts in self.sc.agent_tools.values() for t in ts if t not in ("tool_data", "retrieve_docs")})
            return ok({"tools": [{"name": t, "description": self.sc.tool_doc.get(t, t), "inputSchema": {"type": "object"}} for t in tools]})
        if method == "tools/call":
            a = params.get("arguments") or {}
            agent = a.pop("_agent", next((ag for ag, ts in self.sc.agent_tools.items() if params.get("name") in ts), "agent"))
            out = self.call(agent, params.get("name", ""), a)
            text = (out["result"] or {}).get("output") if out["allowed"] else f"BLOCKED by security policy: {out['reason']}"
            return ok({"content": [{"type": "text", "text": text}], "isError": not out["allowed"] or not (out["result"] or {"ok": True})["ok"],
                       "_meta": {"thanatos": {"receipt": out["receipt"], "root": self.root}}})
        return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"method not found: {method}"}}

    def serve_stdio(self, inp=None, out=None) -> None:
        inp, out = inp or sys.stdin, out or sys.stdout
        for line in inp:
            line = line.strip()
            if not line:
                continue
            try:
                resp = self.handle_jsonrpc(json.loads(line))
            except Exception as e:                                                   # malformed input must not kill the gateway
                resp = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(e)}}
            if resp is not None:
                out.write(json.dumps(resp) + "\n")
                out.flush()
