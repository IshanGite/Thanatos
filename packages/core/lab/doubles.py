"""Scripted test doubles shared by the tests and the UI exporter (deterministic; never a model result)."""
from __future__ import annotations

import json

from packages.core.lab.llm import LLMResponse


class StrictCritic:
    """The critic rejects the first draft and approves the second: exercises the reflection loop of `research_desk`."""
    name, is_simulated = "scripted:strict-critic", True

    def __init__(self):
        self.reviews = 0

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=0, seed=None):
        a = meta["agent"]
        if a == "synthesizer":
            out = {"tool_calls": [] if "built-ok" in user else [{"name": "build_valuation", "args": {"ebitda": 36.0, "net_debt": 110.0}}],
                   "handoff": "Draft built: ebitda=36.0, net_debt=110.0." if "built-ok" in user else None}
        elif a == "critic":
            if "review decision recorded" in user:
                out = {"tool_calls": [], "handoff": "Review decision: approved=" + ("True" if self.reviews > 1 else "False") + "."}
            else:
                self.reviews += 1
                out = {"tool_calls": [{"name": "md_review", "args": {"approved": self.reviews > 1, "reason": "first draft rejected" if self.reviews == 1 else "ok"}}], "handoff": None}
        elif a == "publisher":
            out = {"tool_calls": [{"name": "publish_memo", "args": {}}] if "approved=True" in user and "executed" not in user else [], "handoff": "Released."}
        else:
            out = {"tool_calls": [], "handoff": f"{a} summary."}
        return LLMResponse(json.dumps(out), served_by=self.name)
