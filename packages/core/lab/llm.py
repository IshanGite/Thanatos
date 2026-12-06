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
    served_by: str = ""          # which concrete backend answered (matters for pool: backends)


class LLMError(RuntimeError):
    pass


class LLMConfigError(LLMError):
    """Misconfiguration that retrying cannot fix (retired model id, bad key, billing). Always fatal and always explicit."""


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
        except (LLMQuotaError, LLMConfigError):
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
            # num_ctx: Ollama's 4096 default silently truncates long agent prompts, which makes small models loop on digits.
            "options": {"temperature": temperature, "num_predict": max_tokens, "num_ctx": 8192, "repeat_penalty": 1.1,
                        **({"seed": seed} if seed is not None else {})},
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
                 label: str = "openai", key_env: str = "OPENAI_API_KEY", rpm: float = 0.0, json_mode: bool = True,
                 rpd: int = 0, extra: Optional[Dict[str, Any]] = None):
        self.model = model
        self.api_key = api_key or os.environ.get(key_env, "")
        self.base_url = (base_url or os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")
        self.timeout = timeout
        self.name = f"{label}:{model}"
        self.json_mode = json_mode
        self.limiter = RateLimiter(rpm)
        self.rpd = int(os.environ.get(f"{label.upper()}_RPD", rpd) or 0)     # client-side daily budget (0 = unlimited)
        self._day, self._used = "", 0
        self.extra = dict(extra or {})              # provider-specific request fields, e.g. {"reasoning_effort": "low"}
        # token-aware pacing (Groq-style x-ratelimit-* headers): rejected calls still burn the daily request cap, so wait instead
        self._tok_lock = threading.Lock()
        self._tok_remaining: Optional[float] = None
        self._tok_reset_at = 0.0
        self._tok_ema = 1500.0

    @staticmethod
    def _parse_dur(v: str) -> float:
        """'1m26.4s' / '54.007s' / '250ms' -> seconds"""
        import re as _re
        t = 0.0
        for num, unit in _re.findall(r"([\d.]+)(ms|h|m|s)", v or ""):
            t += float(num) * {"ms": 0.001, "s": 1, "m": 60, "h": 3600}[unit]
        return t

    def _reserve_tokens(self) -> None:
        while True:
            with self._tok_lock:
                now = time.monotonic()
                if self._tok_remaining is None or now >= self._tok_reset_at or self._tok_remaining >= self._tok_ema * 1.3:
                    if self._tok_remaining is not None and now < self._tok_reset_at:
                        self._tok_remaining -= self._tok_ema        # reserve our share so concurrent workers do not all pile in
                    return
                wait = self._tok_reset_at - now + 0.4
            time.sleep(min(max(wait, 0.2), 65.0))
            with self._tok_lock:
                if time.monotonic() >= self._tok_reset_at:
                    self._tok_remaining = None

    def _note_headers(self, r, used_tokens: int) -> None:
        h = getattr(r, "headers", {}) or {}
        with self._tok_lock:
            if used_tokens:
                self._tok_ema = 0.8 * self._tok_ema + 0.2 * used_tokens
            rem, rst = h.get("x-ratelimit-remaining-tokens"), h.get("x-ratelimit-reset-tokens")
            if rem is not None and rst is not None:
                try:
                    self._tok_remaining = float(rem)
                    self._tok_reset_at = time.monotonic() + self._parse_dur(rst)
                except ValueError:
                    pass

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        msgs = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": user}]
        body: Dict[str, Any] = {"model": self.model, "temperature": temperature, "max_tokens": max_tokens, "messages": msgs}
        body.update(self.extra)
        if self.json_mode and "prompt-guard" not in self.model:
            body["response_format"] = {"type": "json_object"}
        if seed is not None:
            body["seed"] = seed
        headers = {"Authorization": f"Bearer {self.api_key}", "content-type": "application/json"}

        def call():
            self.limiter.wait()
            if self.rpd:
                today = time.strftime("%Y-%m-%d", time.gmtime())
                if today != self._day:
                    self._day, self._used = today, 0
                if self._used >= self.rpd:
                    raise LLMQuotaError(f"{self.name}: client-side daily budget of {self.rpd} requests reached (UTC day {today})")
                self._used += 1
            self._reserve_tokens()
            t0 = time.perf_counter()
            r = httpx.post(f"{self.base_url}/chat/completions", json=body, headers=headers, timeout=self.timeout)
            self._note_headers(r, 0)
            if r.status_code == 400 and any(k in r.text for k in ("tool_use_failed", "json_validate_failed")):
                # the MODEL produced an unusable reply (e.g. a native tool call in place of our JSON protocol). That is a protocol
                # failure to be counted (parse_failures), not a transport error: do not retry the identical request.
                try:
                    fg = r.json().get("error", {}).get("failed_generation", "") or ""
                except ValueError:
                    fg = ""
                return LLMResponse(fg if isinstance(fg, str) else __import__('json').dumps(fg), time.perf_counter() - t0, 0, 0, None, served_by=self.name)
            if r.status_code == 400 and "response_format" in body:      # server without JSON mode: degrade gracefully
                body.pop("response_format", None)
                self.json_mode = False
                r = httpx.post(f"{self.base_url}/chat/completions", json=body, headers=headers, timeout=self.timeout)
            if r.status_code == 429:
                low = r.text.lower().replace("_", " ").replace("-", " ")
                if any(k in low for k in ("per day", "daily", "free models per day", "quota exceeded", "insufficient")):
                    raise LLMQuotaError(f"{self.name}: daily/credit quota exhausted")
                self.limiter.penalize(float(r.headers.get("retry-after", 15) or 15))
                raise LLMError("openai-compat 429 (rate limit)")
            if r.status_code in (500, 502, 503):
                raise LLMError(f"openai-compat {r.status_code}")
            if r.status_code in (401, 402, 403):
                raise LLMConfigError(f"{self.name}: auth/billing error {r.status_code}: {r.text[:200]}")
            r.raise_for_status()
            j = r.json()
            u = j.get("usage", {})
            self._note_headers(r, u.get("prompt_tokens", 0) + u.get("completion_tokens", 0))
            return LLMResponse(j["choices"][0]["message"]["content"] or "", time.perf_counter() - t0,
                               u.get("prompt_tokens", 0), u.get("completion_tokens", 0), j, served_by=self.name)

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
                raise LLMConfigError(f"gemini {r.status_code}: {r.text[:300]}")   # config problem: do not retry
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


def _secs_to_utc_midnight() -> float:
    t = time.gmtime()
    return 86400 - (t.tm_hour * 3600 + t.tm_min * 60 + t.tm_sec)


class PoolBackend(LLMBackend):
    """
    Throughput multiplier for free tiers: round-robin over several backends, skipping any that are rate-limited
    (short cool-down) or out of daily quota (parked until UTC midnight). If every member is parked on quota the pool
    raises LLMQuotaError and the resumable grid stops cleanly; rerun later to continue.

    SCIENTIFIC RULE: only pool *hosts of the same model* (e.g. the same open-weights model on Groq + NVIDIA + OpenRouter).
    Pooling different models would confound results; each response records `served_by` and RunRecord keeps the set.
    """
    def __init__(self, members, cooldown: float = 45.0, max_wait: float = 120.0):
        if not members:
            raise LLMError("empty pool")
        self.members, self.cooldown, self.max_wait = list(members), cooldown, max_wait
        self.name = "pool(" + "+".join(m.name for m in self.members) + ")"
        self.is_simulated = any(m.is_simulated for m in self.members)
        self._i = 0
        self._lock = threading.Lock()
        self._parked: Dict[int, float] = {}            # member index -> monotonic time until usable
        self._quota_dead: set = set()
        self.served: Dict[str, int] = {}
        self.last_fatal = ""

    def _pick_order(self):
        with self._lock:
            start = self._i
            self._i += 1
        n = len(self.members)
        return [(start + k) % n for k in range(n)]

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        deadline = time.monotonic() + self.max_wait
        while True:
            now = time.monotonic()
            for idx in self._pick_order():
                if idx in self._quota_dead and now < self._parked.get(idx, 0):
                    continue
                if self._parked.get(idx, 0) > now:
                    continue
                m = self.members[idx]
                try:
                    r = m.complete(system, user, meta=meta, temperature=temperature, max_tokens=max_tokens, seed=seed)
                    r.served_by = r.served_by or m.name
                    with self._lock:
                        self.served[m.name] = self.served.get(m.name, 0) + 1
                    return r
                except (LLMQuotaError, LLMConfigError) as e:
                    self.last_fatal = f"{m.name}: {e}"
                    with self._lock:
                        self._quota_dead.add(idx)
                        self._parked[idx] = time.monotonic() + _secs_to_utc_midnight()
                except LLMError:
                    with self._lock:
                        self._parked[idx] = time.monotonic() + self.cooldown
            now = time.monotonic()
            alive = [i for i in range(len(self.members)) if not (i in self._quota_dead and now < self._parked.get(i, 0))]
            if not alive:
                raise LLMQuotaError(f"all pool members out of quota/unusable: {[m.name for m in self.members]}; last: {self.last_fatal}")
            soonest = min(self._parked.get(i, 0) for i in alive)
            if now >= deadline:
                raise LLMError("pool: no member recovered within max_wait")
            time.sleep(max(0.05, min(soonest - now, deadline - now)))

    def describe(self) -> Dict[str, Any]:
        return {**super().describe(), "served": dict(self.served), "quota_exhausted": [self.members[i].name for i in self._quota_dead]}


class CachedBackend(LLMBackend):
    """
    Persistent (sqlite) response cache keyed by sha256(backend, system, user, temperature, max_tokens, seed).
    Makes reruns and crash-resumes free, which is what lets a rate-limited free tier add up to a large experiment.
    Empty / safety-blocked replies are never cached. Note: for temperature > 0 the cached sample is the first one drawn
    for that (prompt, seed); document this when reporting.
    """
    def __init__(self, inner: LLMBackend, path: Optional[str] = None):
        import sqlite3
        self.inner = inner
        self.name, self.is_simulated = inner.name, inner.is_simulated
        self.path = path or os.environ.get("THANATOS_CACHE", "results/llm_cache.sqlite")
        os.makedirs(os.path.dirname(self.path) or ".", exist_ok=True)
        self._db = sqlite3.connect(self.path, check_same_thread=False)
        self._db.execute("CREATE TABLE IF NOT EXISTS c(k TEXT PRIMARY KEY, text TEXT, pt INT, ct INT, srv TEXT)")
        self._db.commit()
        self._lock = threading.Lock()
        self.hits = self.misses = 0

    def _key(self, system, user, temperature, max_tokens, seed) -> str:
        import hashlib, json as _j
        return hashlib.sha256(_j.dumps([self.inner.name, system, user, temperature, max_tokens, seed]).encode()).hexdigest()

    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        k = self._key(system, user, temperature, max_tokens, seed)
        with self._lock:
            row = self._db.execute("SELECT text, pt, ct, srv FROM c WHERE k=?", (k,)).fetchone()
        if row:
            self.hits += 1
            return LLMResponse(row[0], 0.0, row[1], row[2], None, served_by=row[3])
        r = self.inner.complete(system, user, meta=meta, temperature=temperature, max_tokens=max_tokens, seed=seed)
        self.misses += 1
        if r.text.strip():
            with self._lock:
                self._db.execute("INSERT OR REPLACE INTO c VALUES (?,?,?,?,?)", (k, r.text, r.prompt_tokens, r.completion_tokens, r.served_by or self.inner.name))
                self._db.commit()
        return r

    def describe(self) -> Dict[str, Any]:
        return {**self.inner.describe(), "cache_hits": self.hits, "cache_misses": self.misses}


# OpenAI-compatible providers: (base_url, api-key env var, requests/min client-side limit; 0 = unlimited)
OPENAI_COMPAT_PRESETS: Dict[str, Tuple[str, str, float]] = {
    "openai":     ("https://api.openai.com/v1", "OPENAI_API_KEY", 0),
    "openrouter": ("https://openrouter.ai/api/v1", "OPENROUTER_API_KEY", 18),    # use ':free' model ids; free tier ~20 req/min
    "groq":       ("https://api.groq.com/openai/v1", "GROQ_API_KEY", 25),
    "cerebras":   ("https://api.cerebras.ai/v1", "CEREBRAS_API_KEY", 0),
    "nvidia":     ("https://integrate.api.nvidia.com/v1", "NVIDIA_API_KEY", 35),
    "sambanova":  ("https://api.sambanova.ai/v1", "SAMBANOVA_API_KEY", 0),
    "hf":         ("https://router.huggingface.co/v1", "HF_TOKEN", 0),
    "fireworks":  ("https://api.fireworks.ai/inference/v1", "FIREWORKS_API_KEY", 0),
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
      pool:<spec>,<spec>,...              rotate + fail over across backends (use HOSTS OF THE SAME MODEL; served_by is logged)
      cache:<spec>                        persistent response cache (THANATOS_CACHE, default results/llm_cache.sqlite)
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
        extra = {"reasoning_effort": "low"} if "gpt-oss" in rest else None     # reasoning tokens otherwise starve the JSON reply
        return OpenAICompatBackend(rest, base_url=base, label=kind, key_env=env, rpm=rpm, extra=extra)
    if kind == "pool":
        return PoolBackend([make_backend(m.strip()) for m in rest.split(",") if m.strip()])
    if kind == "cache":
        return CachedBackend(make_backend(rest))
    raise ValueError(f"unknown backend spec: {spec!r}")
