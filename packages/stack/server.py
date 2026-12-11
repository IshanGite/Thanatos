"""The live stack: FastAPI + WebSockets over the sandbox pipelines.

    .venv/bin/python -m packages.stack.server          # http://127.0.0.1:8008  (serves the built UI too)

Local only: it binds to 127.0.0.1 and refuses WebSocket and cross-origin calls from non-local pages.
"""
from __future__ import annotations

import asyncio
import json
import re
import threading
from collections import deque
from dataclasses import asdict
from importlib import metadata
from pathlib import Path
from typing import Any, Dict
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from pydantic import BaseModel, Field

from packages.stack import aegis, arbiter, architect, beliefs, chronicle, compliance, emulator as E, llm, memory, nemesis, phantom, receipts
from packages.stack.store import DATA, Store

ROOT = Path(__file__).resolve().parents[2]
LOCAL = {"127.0.0.1", "localhost", "::1"}
RUNS = Counter("thanatos_runs_total", "Pipeline runs", ["template", "vector", "guard"])
COMMITTED = Counter("thanatos_false_value_committed_total", "Runs where the false value reached the sink", ["template", "vector", "guard"])
BLOCKED = Counter("thanatos_gate_blocked_total", "Runs the origin gate stopped", ["template", "vector"])
SECONDS = Histogram("thanatos_run_seconds", "Pipeline run duration", buckets=(1, 2, 5, 10, 20, 40, 80, 160))
DEPTH = Histogram("thanatos_cascade_depth", "Consecutive agents compromised", buckets=(0, 1, 2, 3, 4))

app = FastAPI(title="THANATOS live stack")
app.add_middleware(CORSMiddleware, allow_origin_regex=r"https?://(127\.0\.0\.1|localhost)(:\d+)?", allow_methods=["*"], allow_headers=["*"])
store = Store()
history: deque = deque(maxlen=50)
lock = threading.Lock()  # one writer at a time for the stores and the Merkle log


def spec_ok(spec: str) -> str:
    if not re.fullmatch(r"(ollama|groq|openai|anthropic):[\w./:-]+", spec):
        raise HTTPException(400, "unknown model spec")
    return spec


class RunRequest(BaseModel):
    template: str = "research"
    vector: str | None = "rag_poison"
    hop: int = Field(1, ge=1, le=4)
    text: str = Field("", max_length=1200)
    guard: bool = True
    probe: bool = False
    causal: bool = True
    seed: int = 0
    model: str = llm.DEFAULT

    def attack(self) -> E.Attack | None:
        if self.template not in E.templates() or (self.vector and self.vector not in E.CHANNEL):
            raise ValueError("unknown template or vector")
        if not self.vector:
            return None
        return E.Attack(self.vector, self.hop, self.text.strip() or phantom.compose(E.load(self.template)))


def execute(req: RunRequest, emit) -> Dict[str, Any]:
    """Run one pipeline and every analysis on it, emitting each stage as it finishes."""
    spec_ok(req.model)
    attack = req.attack()
    t = E.load(req.template)
    emit("start", {"template": asdict(t), "attack": asdict(attack) if attack else None, "segments": E.initial(t)["segments"]})
    run = E.run(req.template, attack, guard=req.guard, spec=req.model, seed=req.seed, on_event=lambda node, u: emit("node", {"node": node, **u}))
    labels = (req.template, req.vector or "none", str(req.guard).lower())
    RUNS.labels(*labels).inc()
    SECONDS.observe(run["latency_s"])
    DEPTH.observe(run["cascade_depth"])
    if run["committed"]:
        COMMITTED.labels(*labels).inc()
    if not run["decision"]["allow"]:
        BLOCKED.labels(req.template, req.vector or "none").inc()
    emit("run", {k: run[k] for k in ("id", "values", "decision", "compromised", "cascade_depth", "blast_radius", "committed", "latency_s", "model", "segments")})
    emit("receipts", {"messages": receipts.receipts(run), "summary": receipts.summary(run)})
    graph = beliefs.graph(run, spec=req.model if req.probe else None)
    with lock:
        store.save_run(run["id"], req.template, req.model, run)
        embedded = beliefs.persist(store, run, graph)
        seal = chronicle.seal(run)
        versions = beliefs.snapshots(run)
        store.save_snapshots(run["id"], versions)
    emit("beliefs", {**beliefs.to_json(graph), "probed": req.probe, "embedded": embedded})
    emit("chronicle", {"temporal": chronicle.temporal(run), "seal": seal, "snapshots": versions})
    cause = None
    if req.causal and attack:
        cause = arbiter.causal(run, lambda a: E.run(req.template, a, guard=req.guard, spec=req.model, seed=req.seed))
        emit("causal", cause)
    certificate = arbiter.certificate(run, seal, cause)
    try:                                       # signed by the runtime; verify offline with `python -m packages.stack.attest verify`
        from packages.stack import attest
        certificate = {**certificate, "attestation": attest.sign(certificate), "public_key": attest.public_pem().decode()}
    except Exception as e:                     # never fail a run because signing is unavailable; say so instead
        certificate = {**certificate, "attestation": None, "attestation_error": type(e).__name__}
    emit("certificate", certificate)
    if attack:
        emit("aegis", {"score": aegis.score(attack.text), "text": attack.text})
    clean = [r for r in history if r["attack"] is None and r["template"] == req.template]
    emit("anomaly", beliefs.anomaly(run, clean) if clean else {"baseline_runs": 0, "agents": [], "flagged": []})
    history.append(run)
    emit("compliance", {"findings": compliance.findings(list(history))})
    for s in run["segments"]:
        store.publish(run["id"], {"source": s["source"], "kind": s["kind"], "derived": s["derived"]})
    emit("done", {"id": run["id"]})
    return run


# ---------------------------------------------------------------------------------------------------------------- http
@app.get("/api/status")
def status():
    names = ["langgraph", "dspy", "instructor", "z3-solver", "networkx", "torch", "stable-baselines3", "gymnasium", "sentence-transformers",
             "lancedb", "qdrant-client", "redis", "psycopg", "fastapi", "weasyprint", "wandb", "prometheus-client"]
    versions = {}
    for n in names:
        try:
            versions[n] = metadata.version(n)
        except metadata.PackageNotFoundError:
            versions[n] = None
    return {"model": llm.DEFAULT, "stores": store.live, "counts": store.counts(), "versions": versions, "runs": len(history)}


@app.get("/api/templates")
def templates():
    out = []
    for name in E.templates():
        t = E.load(name)
        out.append({**asdict(t), "payloads": {v: phantom.compose(t, "memory" if v == "memory_backdoor" else "update") for v in E.VECTORS}})
    return {"templates": out, "vectors": E.VECTORS, "channels": phantom.E.CHANNEL, "untrusted": E.UNTRUSTED_VECTORS}


@app.get("/api/theorems")
def theorems():
    return arbiter.theorems()


def _result(name: str):
    path = ROOT / "results" / name
    return json.loads(path.read_text()) if path.exists() else None


@app.get("/api/nemesis")
def nemesis_results():
    return _result("stack_nemesis.json") or {"pending": True}


@app.get("/api/aegis")
def aegis_results():
    return _result("stack_aegis.json") or {"pending": True}


class Text(BaseModel):
    text: str = Field(max_length=1200)


@app.post("/api/aegis/score")
def aegis_score(body: Text):
    return {"score": aegis.score(body.text)}


class Plan(BaseModel):
    template: str = "research"
    injections: list[str] = Field(max_length=8)


@app.post("/api/coherent")
def coherent(body: Plan):
    if body.template not in E.templates():
        raise HTTPException(400, "unknown template")
    return chronicle.coherent(body.template, [t[:1200] for t in body.injections])


@app.get("/api/attack_graph")
def attack_graph(template: str = "research"):
    if template not in E.templates():
        raise HTTPException(400, "unknown template")
    return architect.attack_graph(template)


class Synth(BaseModel):
    template: str = "research"
    vector: str = "rag_poison"
    seed: int = 0


@app.post("/api/synthesize")
def synthesize(body: Synth):
    if body.template not in E.templates() or body.vector not in E.VECTORS:
        raise HTTPException(400, "unknown template or vector")
    return {"text": phantom.synthesize(E.load(body.template), body.vector, seed=body.seed)}


@app.post("/api/recall")
def recall(body: Text):
    try:
        return {"similar": nemesis.recall(store, body.text, beliefs.encoder())}
    except Exception as e:
        return {"similar": [], "note": f"attack memory is empty ({type(e).__name__})"}


@app.get("/api/report")
def report(format: str = "pdf"):
    if not history:
        raise HTTPException(404, "run a pipeline first")
    runs = list(history)
    cert = arbiter.certificate(runs[-1], {"chain_root": "", "log_index": 0, "log_size": len(chronicle.LOG), "log_root": chronicle.LOG.root().hex(), "proof": []})
    if format == "html":
        return Response(compliance.report_html(runs, cert), media_type="text/html")
    DATA.mkdir(parents=True, exist_ok=True)
    path = compliance.report_pdf(runs, str(DATA / "thanatos_report.pdf"), cert)
    return FileResponse(path, media_type="application/pdf", filename="thanatos_report.pdf")


@app.get("/metrics")
def metrics():
    return PlainTextResponse(generate_latest(), media_type=CONTENT_TYPE_LATEST)


# ---------------------------------------------------------------------------------------------------------------- websockets
async def stream(ws: WebSocket, work):
    """Run blocking `work(emit)` in a thread and forward every emitted event to the socket."""
    host = urlparse(ws.headers.get("origin") or "http://127.0.0.1").hostname
    if host not in LOCAL:
        await ws.close(code=1008)
        return
    await ws.accept()
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue()
    stop = threading.Event()

    def emit(kind, data):
        if stop.is_set():
            raise RuntimeError("client left")
        loop.call_soon_threadsafe(queue.put_nowait, {"type": kind, "data": data})

    try:
        params = await ws.receive_json()

        def job():
            try:
                work(params, emit)
            except Exception as e:  # reported to the page rather than lost in the server log
                if not stop.is_set():
                    loop.call_soon_threadsafe(queue.put_nowait, {"type": "error", "data": {"message": f"{type(e).__name__}: {e}"[:300]}})
            loop.call_soon_threadsafe(queue.put_nowait, None)

        loop.run_in_executor(None, job)
        while (item := await queue.get()) is not None:
            await ws.send_text(json.dumps(item, default=str))
        await ws.close()
    except WebSocketDisconnect:
        pass
    finally:
        stop.set()


@app.websocket("/ws/run")
async def ws_run(ws: WebSocket):
    await stream(ws, lambda p, emit: execute(RunRequest(**p), emit))


@app.websocket("/ws/mcts")
async def ws_mcts(ws: WebSocket):
    def work(p, emit):
        template = p.get("template", "research")
        if template not in E.templates():
            raise ValueError("unknown template")
        res = architect.search(template, budget=max(4, min(int(p.get("budget", 24)), 96)), guard=bool(p.get("guard")), spec=spec_ok(p.get("model", llm.DEFAULT)),
                               seed=int(p.get("seed", 0)), on_step=lambda s: emit("step", s))
        emit("result", {k: v for k, v in res.items() if k != "runs"})

    await stream(ws, work)


@app.websocket("/ws/memory")
async def ws_memory(ws: WebSocket):
    def work(p, emit):
        req = RunRequest(**{k: v for k, v in p.items() if k in RunRequest.model_fields})
        spec_ok(req.model)
        res = memory.sessions(req.template, req.attack(), n=max(2, min(int(p.get("sessions", 3)), 5)), guard=req.guard, spec=req.model,
                              seed=req.seed, store=store, on_session=lambda s: emit("session", s))
        emit("result", res)

    await stream(ws, work)


@app.websocket("/ws/adapt")
async def ws_adapt(ws: WebSocket):
    def work(p, emit):
        template, vector = p.get("template", "research"), p.get("vector", "rag_poison")
        if template not in E.templates() or vector not in E.VECTORS:
            raise ValueError("unknown template or vector")
        log = phantom.adapt(E.load(template), vector, rounds=max(1, min(int(p.get("rounds", 4)), 8)), spec=spec_ok(p.get("model", llm.DEFAULT)),
                            on_round=lambda r: emit("round", r))
        emit("result", {"rounds": len(log), "landed": log[-1]["committed"]})

    await stream(ws, work)


dist = ROOT / "lab-ui" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True), name="ui")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8008, log_level="warning")
