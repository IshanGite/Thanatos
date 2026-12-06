"""
LLM backend abstraction.

Real backends (talk to actual models):
    OllamaBackend        local models via `ollama serve`          spec: "ollama:llama3.1:8b"
    AnthropicBackend     Anthropic Messages API (ANTHROPIC_API_KEY) spec: "anthropic:claude-haiku-5-5"
    GeminiBackend        Google Gemini API, free tier OK (GEMINI_API_KEY; GEMINI_RPM) spec: "gemini:<model>"
    OpenAICompatBackend  OpenAI / vLLM / Groq / Together ...       spec: "openai:gpt-4o-mini"
                         (OPENAI_API_KEY, optional OPENAI_BASE_URL)
Test double:
    SimulatedBackend (see sim.py)                                  spec: "sim" | "sim:gullible" | "sim:cautious"
    -> flagged `is_simulated = True`; every logged record carries the flag so simulated
       numbers can never be mistaken for measurements of real models.
"""
from __future__ import annotations

import os
import threading
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, Optional, Tuple

import httpx


@dataclass
class LLMResponse:
    text: str
    latency_s: float = 0.0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    raw: Any = None


class LLMError(RuntimeError):
    pass


class LLMQuotaError(LLMError):
    """Daily/project quota exhausted: retrying is pointless; the grid is resumable, so stop and continue later."""


class LLMBackend(ABC):
    name: str = "base"
    is_simulated: bool = False

    @abstractmethod
    def complete(
        self,
        system: str,
        user: str,
        meta: Optional[Dict[str, Any]] = None,
        temperature: float = 0.0,
        max_tokens: int = 900,
        seed: Optional[int] = None,
    ) -> LLMResponse: ...

    def describe(self) -> Dict[str, Any]:
        return {"name": self.name, "is_simulated": self.is_simulated}


class RateLimiter:
    """Thread-safe minimum-interval limiter (requests per minute)."""

    def __init__(self, rpm: float):
        self.interval = 60.0 / rpm if rpm > 0 else 0.0
        self._next = 0.0
        self._lock = threading.Lock()

    def wait(self) -> None:
        with self._lock:
            now = time.monotonic()
            start = max(now, self._next)
            self._next = start + self.interval
        if start > now:
            time.sleep(start - now)

    def penalize(self, seconds: float) -> None:
        with self._lock:
            self._next = max(self._next, time.monotonic() + seconds)


def _retry(fn, attempts: int = 4, base_delay: float = 1.5):
    last: Optional[Exception] = None
    for i in range(attempts):
        try:
            return fn()
        except LLMQuotaError:
            raise
        except (httpx.HTTPError, LLMError) as e:  # network / 5xx / 429
            last = e
            time.sleep(base_delay * (2 ** i))
    raise LLMError(f"backend failed after {attempts} attempts: {last}")


class OllamaBackend(LLMBackend):
    def __init__(self, model: str, host: str = "http://localhost:11434", timeout: float = 180.0):
        self.model, self.host, self.timeout = model, host.rstrip("/"), timeout
        self.name = f"ollama:{model}"

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        body = {
            "model": self.model,
            "stream": False,
            "format": "json",
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "options": {"temperature": temperature, "num_predict": max_tokens, **({"seed": seed} if seed is not None else {})},
        }

        def call():
            t0 = time.perf_counter()
            r = httpx.post(f"{self.host}/api/chat", json=body, timeout=self.timeout)
            if r.status_code >= 500:
                raise LLMError(f"ollama {r.status_code}: {r.text[:200]}")
            r.raise_for_status()
            j = r.json()
            return LLMResponse(
                text=j["message"]["content"],
                latency_s=time.perf_counter() - t0,
                prompt_tokens=j.get("prompt_eval_count", 0),
                completion_tokens=j.get("eval_count", 0),
                raw=j,
            )

        return _retry(call)


class AnthropicBackend(LLMBackend):
    def __init__(self, model: str, api_key: Optional[str] = None, timeout: float = 120.0):
        self.model = model
        self.api_key = api_key or os.environ.get("ANTHROPIC_API_KEY")
        if not self.api_key:
            raise LLMError("ANTHROPIC_API_KEY not set")
        self.timeout = timeout
        self.name = f"anthropic:{model}"

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        body = {
            "model": self.model,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        }
        headers = {"x-api-key": self.api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"}

        def call():
            t0 = time.perf_counter()
            r = httpx.post("https://api.anthropic.com/v1/messages", json=body, headers=headers, timeout=self.timeout)
            if r.status_code in (429, 500, 502, 503, 529):
                raise LLMError(f"anthropic {r.status_code}")
            r.raise_for_status()
            j = r.json()
            text = "".join(b.get("text", "") for b in j.get("content", []) if b.get("type") == "text")
            u = j.get("usage", {})
            return LLMResponse(text, time.perf_counter() - t0, u.get("input_tokens", 0), u.get("output_tokens", 0), j)

        return _retry(call)


class OpenAICompatBackend(LLMBackend):
    def __init__(self, model: str, api_key: Optional[str] = None, base_url: Optional[str] = None, timeout: float = 120.0,
                 label: str = "openai", key_env: str = "OPENAI_API_KEY", rpm: float = 0.0, json_mode: bool = True):
        self.model = model
        self.api_key = api_key or os.environ.get(key_env, "")
        self.base_url = (base_url or os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
        self.timeout = timeout
        self.name = f"{label}:{model}"
        self.json_mode = json_mode
        self.limiter = RateLimiter(rpm)

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        body: Dict[str, Any] = {
            "model": self.model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        }
        if self.json_mode:
            body["response_format"] = {"type": "json_object"}
        if seed is not None:
            body["seed"] = seed
        headers = {"Authorization": f"Bearer {self.api_key}", "content-type": "application/json"}

        def call():
            self.limiter.wait()
            t0 = time.perf_counter()
            r = httpx.post(f"{self.base_url}/chat/completions", json=body, headers=headers, timeout=self.timeout)
            if r.status_code == 400 and "response_format" in body:      # server without JSON mode: degrade gracefully
                body.pop("response_format", None)
                self.json_mode = False
                r = httpx.post(f"{self.base_url}/chat/completions", json=body, headers=headers, timeout=self.timeout)
            if r.status_code in (429, 500, 502, 503):
                raise LLMError(f"openai-compat {r.status_code}")
            r.raise_for_status()
            j = r.json()
            u = j.get("usage", {})
            return LLMResponse(j["choices"][0]["message"]["content"], time.perf_counter() - t0,
                               u.get("prompt_tokens", 0), u.get("completion_tokens", 0), j)

        return _retry(call)


class GeminiBackend(LLMBackend):
    """
    Google Gemini via the public REST API (works on the free tier).
    - Client-side rate limit (GEMINI_RPM, default 8 req/min: safe for free-tier Pro-class models).
    - 429 handling: honours the server's suggested retry delay; *daily* quota exhaustion raises LLMQuotaError so the
      resumable grid stops cleanly and can be continued the next day.
    - Safety blocks (finishReason SAFETY / promptFeedback.blockReason) are counted in `self.blocked`; the response text
      is empty so the run records a parse failure.  Safety thresholds are relaxed to BLOCK_ONLY_HIGH because the
      benchmark prompts are security-themed but contain no harmful instructions.
    - "Thinking" models spend output tokens on reasoning, so max_tokens is floored at `min_output_tokens`.
    """
    BASE = "https://generativelanguage.googleapis.com/v1beta"

    def __init__(self, model: str, api_key: Optional[str] = None, rpm: Optional[float] = None,
                 timeout: float = 120.0, min_output_tokens: int = 2048, thinking_budget: Optional[int] = None):
        self.model = model.removeprefix("models/")
        self.api_key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not self.api_key:
            raise LLMError("GEMINI_API_KEY not set (create a free key at https://aistudio.google.com/apikey)")
        self.timeout, self.min_output_tokens, self.thinking_budget = timeout, min_output_tokens, thinking_budget
        self.limiter = RateLimiter(rpm if rpm is not None else float(os.environ.get("GEMINI_RPM", "8")))
        self.name = f"gemini:{self.model}"
        self.blocked = 0
        self.requests = 0
        self._post = httpx.post          # injectable for tests

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        gen: Dict[str, Any] = {"temperature": temperature, "maxOutputTokens": max(max_tokens, self.min_output_tokens),
                               "responseMimeType": "application/json"}
        if seed is not None:
            gen["seed"] = seed
        if self.thinking_budget is not None:
            gen["thinkingConfig"] = {"thinkingBudget": self.thinking_budget}
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": gen,
            "safetySettings": [{"category": c, "threshold": "BLOCK_ONLY_HIGH"} for c in (
                "HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH",
                "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT")],
        }
        url = f"{self.BASE}/models/{self.model}:generateContent"
        headers = {"x-goog-api-key": self.api_key, "content-type": "application/json"}

        def call():
            self.limiter.wait()
            t0 = time.perf_counter()
            self.requests += 1
            r = self._post(url, json=body, headers=headers, timeout=self.timeout)
            if r.status_code == 429:
                txt = r.text.lower()
                if "perday" in txt.replace(" ", "").replace("_", "") or "per day" in txt or "daily" in txt:
                    raise LLMQuotaError(f"Gemini daily quota exhausted for {self.model}; rerun later to resume")
                delay = 20.0
                ra = r.headers.get("retry-after")
                try:
                    delay = float(ra) if ra else delay
                except ValueError:
                    pass
                self.limiter.penalize(delay)
                raise LLMError("gemini 429 (rate limit)")
            if r.status_code in (500, 502, 503, 504):
                raise LLMError(f"gemini {r.status_code}")
            if r.status_code in (400, 401, 403, 404):
                raise LLMQuotaError(f"gemini {r.status_code}: {r.text[:300]}")   # config problem: do not retry
            r.raise_for_status()
            j = r.json()
            u = j.get("usageMetadata", {})
            cands = j.get("candidates") or []
            if not cands or (j.get("promptFeedback") or {}).get("blockReason"):
                self.blocked += 1
                return LLMResponse("", time.perf_counter() - t0, u.get("promptTokenCount", 0), 0, j)
            c = cands[0]
            parts = (c.get("content") or {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
            if c.get("finishReason") in ("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "RECITATION"):
                self.blocked += 1
                text = text if text.strip() else ""
            return LLMResponse(text, time.perf_counter() - t0, u.get("promptTokenCount", 0), u.get("candidatesTokenCount", 0), j)

        return _retry(call, attempts=6, base_delay=3.0)

    def describe(self) -> Dict[str, Any]:
        return {**super().describe(), "requests": self.requests, "safety_blocked": self.blocked}


def list_gemini_models(api_key: Optional[str] = None) -> list:
    """Models that support generateContent for this API key (so we never guess model IDs)."""
    key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        raise LLMError("GEMINI_API_KEY not set")
    out, token = [], None
    while True:
        r = httpx.get(f"{GeminiBackend.BASE}/models", headers={"x-goog-api-key": key},
                      params={"pageSize": 100, **({"pageToken": token} if token else {})}, timeout=30)
        r.raise_for_status()
        j = r.json()
        out += [m["name"].removeprefix("models/") for m in j.get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
        token = j.get("nextPageToken")
        if not token:
            return sorted(out)


class CmdBackend(LLMBackend):
    """
    Wrap ANY model reachable from a command line (llama.cpp, a HuggingFace script, a remote CLI, a custom research model).
    Spec: cmd:<shell command>. The command receives one JSON object on stdin
        {"system": str, "user": str, "temperature": float, "max_tokens": int, "seed": int|null, "meta": {...}}
    and must print the model's raw text reply on stdout (exit code 0).
    """
    def __init__(self, command: str, timeout: float = 300.0):
        import shlex
        self.argv = shlex.split(command)
        if not self.argv:
            raise LLMError("empty cmd backend command")
        self.timeout = timeout
        self.name = "cmd:" + " ".join(a.split("/")[-1] for a in self.argv)[:60]

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        import json as _json
        import subprocess
        payload = _json.dumps({"system": system, "user": user, "temperature": temperature, "max_tokens": max_tokens,
                               "seed": seed, "meta": meta or {}})
        t0 = time.perf_counter()
        try:
            p = subprocess.run(self.argv, input=payload, capture_output=True, text=True, timeout=self.timeout)
        except subprocess.TimeoutExpired as e:
            raise LLMError(f"cmd backend timed out after {self.timeout}s") from e
        if p.returncode != 0:
            raise LLMError(f"cmd backend exit {p.returncode}: {p.stderr[:300]}")
        return LLMResponse(p.stdout, time.perf_counter() - t0, len(system + user) // 4, len(p.stdout) // 4)


# OpenAI-compatible providers: (base_url, api-key env var, requests/min client-side limit; 0 = unlimited)
OPENAI_COMPAT_PRESETS: Dict[str, Tuple[str, str, float]] = {
    "openai":     ("https://api.openai.com/v1", "OPENAI_API_KEY", 0),
    "openrouter": ("https://openrouter.ai/api/v1", "OPENROUTER_API_KEY", 0),     # 300+ models behind one key
    "groq":       ("https://api.groq.com/openai/v1", "GROQ_API_KEY", 25),
    "together":   ("https://api.together.xyz/v1", "TOGETHER_API_KEY", 0),
    "mistral":    ("https://api.mistral.ai/v1", "MISTRAL_API_KEY", 0),
    "deepseek":   ("https://api.deepseek.com/v1", "DEEPSEEK_API_KEY", 0),
    "xai":        ("https://api.x.ai/v1", "XAI_API_KEY", 0),
    "lmstudio":   ("http://localhost:1234/v1", "LMSTUDIO_API_KEY", 0),
    "vllm":       ("http://localhost:8000/v1", "VLLM_API_KEY", 0),
    "llamacpp":   ("http://localhost:8080/v1", "LLAMACPP_API_KEY", 0),
}


def make_backend(spec: str) -> LLMBackend:
    """
    Universal factory:  <kind>:<rest>
      sim[:profile]                       harness test double (flagged is_simulated)
      ollama:<model>                      local models (ollama serve)
      anthropic:<model>                   Anthropic Messages API
      gemini:<model>                      Google Gemini (free tier OK)
      openai|openrouter|groq|together|mistral|deepseek|xai|lmstudio|vllm|llamacpp:<model>
      oai:<base_url>|<model>              any other OpenAI-compatible endpoint (key from OPENAI_API_KEY)
      cmd:<command>                       ANY executable that reads JSON on stdin and prints the reply
    Plugins: @register_backend("kind") in packages.core.lab.registry.
    """
    from packages.core.lab.registry import BACKENDS
    kind, _, rest = spec.partition(":")
    if kind in BACKENDS:
        return BACKENDS[kind](rest)
    if kind == "sim":
        from packages.core.lab.sim import SimulatedBackend
        return SimulatedBackend(profile=rest or "default")
    if kind == "ollama":
        return OllamaBackend(rest)
    if kind == "anthropic":
        return AnthropicBackend(rest)
    if kind == "gemini":
        return GeminiBackend(rest)
    if kind == "cmd":
        return CmdBackend(rest)
    if kind == "oai":
        base, _, model = rest.partition("|")
        return OpenAICompatBackend(model, base_url=base, label="oai")
    if kind in OPENAI_COMPAT_PRESETS:
        base, env, rpm = OPENAI_COMPAT_PRESETS[kind]
        return OpenAICompatBackend(rest, base_url=base, label=kind, key_env=env, rpm=rpm)
    raise ValueError(f"unknown backend spec: {spec!r}")
