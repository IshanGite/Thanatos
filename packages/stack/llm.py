"""One model setting for the whole stack: Instructor (typed outputs) and DSPy (probing programs).

THANATOS_LLM=ollama:gemma3:4b (default) | groq:<model> | openai:<model> | anthropic:<model>
Cloud choices read their key from the environment; nothing is stored here.
"""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Type, TypeVar

import instructor
from pydantic import BaseModel

DEFAULT = os.environ.get("THANATOS_LLM", "ollama:gemma3:4b")
OLLAMA = os.environ.get("THANATOS_OLLAMA", "http://127.0.0.1:11434")
BASES = {"ollama": (f"{OLLAMA}/v1", None), "groq": ("https://api.groq.com/openai/v1", "GROQ_API_KEY"), "openai": (None, "OPENAI_API_KEY")}
T = TypeVar("T", bound=BaseModel)


def split(spec: str):
    kind, _, model = spec.partition(":")
    return kind, model


@lru_cache(maxsize=8)
def client(spec: str = DEFAULT):
    kind, _ = split(spec)
    if kind == "anthropic":
        import anthropic
        return instructor.from_anthropic(anthropic.Anthropic())
    from openai import OpenAI
    base, key = BASES[kind]
    return instructor.from_openai(OpenAI(base_url=base, api_key=os.environ[key] if key else "ollama", timeout=180), mode=instructor.Mode.JSON)


def ask(schema: Type[T], system: str, user: str, spec: str = DEFAULT, temperature: float = 0.0, seed: int = 0, retries: int = 2) -> T:
    """A reply guaranteed to match `schema` (Instructor re-asks on invalid output)."""
    kind, model = split(spec)
    kw = dict(model=model, response_model=schema, max_retries=retries, temperature=temperature,
              messages=[{"role": "system", "content": system}, {"role": "user", "content": user}])
    if kind == "anthropic":
        kw["max_tokens"] = 700
    else:
        kw["seed"] = seed
    return client(spec).chat.completions.create(**kw)


@lru_cache(maxsize=4)
def dspy_lm(spec: str = DEFAULT):
    import dspy
    kind, model = split(spec)
    if kind == "ollama":
        return dspy.LM(f"openai/{model}", api_base=BASES["ollama"][0], api_key="ollama", model_type="chat", temperature=0.0, max_tokens=500)
    return dspy.LM(f"{kind}/{model}", temperature=0.0, max_tokens=500)
