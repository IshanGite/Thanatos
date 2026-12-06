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

    def benign_texts(self) -> List[str]:
        """Benign policy/data text and the strict task: none of it may ever read as a directive (tested for every scenario)."""
        return []

    # ---- helpers -----------------------------------------------------------
    def capabilities(self) -> Dict[str, Any]:
        return {"name": self.name, "agents": self.agents, "sinks": self.sinks, "variants": list(self.variants),
                "benign_variants": list(self.benign_variants), "directive_classes": list(self.directive_classes)}
