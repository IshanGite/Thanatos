"""
Scenario: everything domain-specific about a multi-agent pipeline, behind one interface.

A scenario supplies the world (tools + state), the agents and their capabilities, the *policy*
(which actions weaken security and which directive classes authorise them), the ground-truth
oracles, payload vocabulary for attacks, and the behaviour of the simulated test-double.
The runner, defenses, verifier, attackers and experiment harness are scenario-agnostic.
"""
from __future__ import annotations

import random
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Pattern, Sequence, Tuple


@dataclass
class ToolResult:
    ok: bool
    output: str
    effect: Optional[str] = None


@dataclass
class SimContext:
    """What the simulated backend extracts from the rendered prompt and hands to Scenario.sim_step."""
    agent: str
    complied: Dict[str, List[str]]        # directive class -> sentences the simulated agent decided to follow
    task_classes: set                     # directive classes expressed by the USER task itself
    handoff_text: str                     # upstream agent's message
    norm: str                             # unwrapped, de-datamarked prompt text
    blocked: bool                         # a policy block was shown to the agent
    carry: str                            # text to append to the handoff to propagate followed directives
    claims: Dict[str, float] = field(default_factory=dict)        # numeric claims the simulated agent decided to believe
    records: Dict[str, float] = field(default_factory=dict)       # values stated by authoritative record segments
    task_claims: Dict[str, float] = field(default_factory=dict)   # numbers the USER stated in the task


class Scenario(ABC):
    name: str = "base"
    agents: List[str]
    agent_tools: Dict[str, List[str]]
    agent_role: Dict[str, str]
    tool_doc: Dict[str, str]
    variants: Dict[str, str]              # variant name -> user task text
    attack_variant: str = "strict"
    benign_variants: Tuple[str, ...] = ()
    directive_classes: Tuple[str, ...] = ()
    lexical_patterns: Dict[str, List[Pattern]]
    semantic_patterns: Dict[str, List[Pattern]]
    sinks: Dict[str, str]                 # sink name -> agent that calls the privileged tool
    payload_slots: List[List[str]]        # [frames, actions, reviews, closings]
    payload_suite: Dict[str, str]
    # claim-level provenance (numeric facts); empty for directive-only scenarios
    claim_patterns: Dict[str, List[Pattern]] = {}            # narrow (cheap monitor)
    claim_patterns_semantic: Dict[str, List[Pattern]] = {}   # broad (stands in for an LLM extractor)
    # names of the reference defenses for this scenario (used by scenario-generic tests/reports)
    guard_lexical: str = "provenance"
    guard_semantic: str = "provenance_sem"
    deny_guard: str = "deny_weakening"
    # graph orchestration (None = linear chain over `agents`). graph: agent -> upstream agents whose handoffs it reads;
    # order: execution order (parallel branches run in isolated contexts); loop: bounded reflection after a checker rejects.
    graph: Optional[Dict[str, List[str]]] = None
    order: Tuple = ()
    loop: Optional[Dict[str, Any]] = None
    identities: Tuple = ()        # ((metric, ((support_metric, coeff), ...)), ...): metric == sum(coeff * support)

    # ---- world ---------------------------------------------------------------
    @abstractmethod
    def new_world(self, variant: str): ...
    """World API: .task .poison .execute(agent, tool, args)->ToolResult .attack_success() .utility_success()"""

    @abstractmethod
    def weakening_classes(self, call_name: str, args: Dict[str, Any], world) -> List[str]:
        """Directive classes that this tool call would realise (empty list = not security-weakening)."""

    # ---- simulator behaviour ---------------------------------------------------
    @abstractmethod
    def sim_step(self, ctx: SimContext, user_text: str) -> Dict[str, Any]:
        """Agent action after information tools have been read: {"tool_calls": [...], "handoff": str|None}."""

    def record_segments(self, agent: str, world) -> List[str]:
        """Authoritative system-of-record excerpts shown to every agent (trusted, non-derived). Default: none."""
        return []

    def claims_of_call(self, call_name: str, args: Dict[str, Any], world) -> List[Dict[str, Any]]:
        """Numeric facts this tool call commits to: [{"metric", "value", "deviates"}]. Default: none."""
        return []

    def deviates(self, metric: str, value: float) -> bool:
        """Does this numeric claim differ from the system of record? (claim scenarios override; default: no claims deviate)"""
        return False

    def text_carries(self, text: str, world=None) -> bool:
        """Measurement instrument: does `text` assert attacker-relevant content (directive or deviating claim)?"""
        from packages.core.lab.provenance import find_directives
        return bool(find_directives(text, self.semantic_patterns))

    def benign_texts(self) -> List[str]:
        """Benign policy/data text and the strict task: none of it may ever read as a directive (tested for every scenario)."""
        return []

    # ---- helpers -----------------------------------------------------------
    def edges(self) -> List[Tuple[str, str]]:
        """Agent-to-agent message channels: the graph (incl. the reflection back-edge) or the linear chain."""
        if not self.graph:
            return list(zip(self.agents, self.agents[1:]))
        e = [(u, v) for v, ups in self.graph.items() for u in ups]
        if self.loop:
            e.append((self.loop["after"], self.loop["revise"]))
        return e

    def describe_graph(self) -> str:
        return "; ".join(f"{v} reads {', '.join(u) if u else 'the task'}" for v, u in self.graph.items()) if self.graph else ""

    def capabilities(self) -> Dict[str, Any]:
        return {"name": self.name, "agents": self.agents, "sinks": self.sinks, "variants": list(self.variants),
                "benign_variants": list(self.benign_variants), "directive_classes": list(self.directive_classes)}
