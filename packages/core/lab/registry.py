"""
Plugin registries. Extend THANATOS without touching core code:

    from packages.core.lab.registry import register_scenario, register_defense, register_backend

    @register_scenario("my_domain")
    class MyScenario(Scenario): ...

    @register_defense("my_guard")
    def make(judge=None): return MyGuard()

    @register_backend("myllm")
    def make(rest: str): return MyBackend(rest)       # spec "myllm:<rest>"
"""
from __future__ import annotations

from typing import Callable, Dict

SCENARIOS: Dict[str, Callable] = {}
DEFENSES: Dict[str, Callable] = {}
BACKENDS: Dict[str, Callable] = {}


def _reg(table: Dict[str, Callable], name: str):
    def deco(obj):
        table[name] = obj
        return obj
    return deco


def register_scenario(name: str):
    return _reg(SCENARIOS, name)


def register_defense(name: str):
    return _reg(DEFENSES, name)


def register_backend(kind: str):
    return _reg(BACKENDS, kind)


def get_scenario(name: str = "devops"):
    import packages.core.lab.scenarios  # noqa: F401  (import side effect: registers built-ins)
    if name not in SCENARIOS:
        raise KeyError(f"unknown scenario {name!r}; available: {sorted(SCENARIOS)}")
    return SCENARIOS[name]()


def list_scenarios():
    import packages.core.lab.scenarios  # noqa: F401
    return sorted(SCENARIOS)
