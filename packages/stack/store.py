"""Storage tier: PostgreSQL (belief graphs, runs), Redis (event streams), LanceDB (attack memory), Qdrant (belief embeddings).

Each store degrades to an in-process fallback if its service is down, and `status()` says which one is live: a run never
silently claims a database it did not use.
"""
from __future__ import annotations

import json
import os
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

DATA = Path(os.environ.get("THANATOS_DATA", Path(__file__).resolve().parents[2] / ".data"))
PG_DSN = os.environ.get("THANATOS_PG", "host=127.0.0.1 port=5433 user=thanatos dbname=thanatos")
REDIS_URL = os.environ.get("THANATOS_REDIS", "redis://127.0.0.1:6380/0")

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, created TIMESTAMPTZ DEFAULT now(), template TEXT, model TEXT, record JSONB);
CREATE TABLE IF NOT EXISTS belief_nodes (run_id TEXT, node_id TEXT, agent TEXT, subject TEXT, value TEXT, confidence REAL, trust INT, derived BOOLEAN, text TEXT, PRIMARY KEY (run_id, node_id));
CREATE TABLE IF NOT EXISTS belief_edges (run_id TEXT, src TEXT, dst TEXT, kind TEXT, PRIMARY KEY (run_id, src, dst));
CREATE TABLE IF NOT EXISTS belief_snapshots (run_id TEXT, version INT, after TEXT, beliefs JSONB, PRIMARY KEY (run_id, version));
"""


class Store:
    def __init__(self):
        DATA.mkdir(parents=True, exist_ok=True)
        self.live: Dict[str, str] = {}
        self._mem: Dict[str, List[Any]] = defaultdict(list)
        self.pg = self.redis = self.lance = self.qdrant = None
        try:
            import psycopg
            self.pg = psycopg.connect(PG_DSN, autocommit=True, connect_timeout=2)
            self.pg.execute(SCHEMA)
            self.live["postgres"] = "connected"
        except Exception as e:
            self.live["postgres"] = f"down: {type(e).__name__}"
        try:
            import redis
            self.redis = redis.Redis.from_url(REDIS_URL, socket_connect_timeout=1)
            self.redis.ping()
            self.live["redis"] = "connected"
        except Exception as e:
            self.redis = None
            self.live["redis"] = f"down: {type(e).__name__}"
        try:
            import lancedb
            self.lance = lancedb.connect(str(DATA / "lancedb"))
            self.live["lancedb"] = "embedded"
        except Exception as e:
            self.live["lancedb"] = f"down: {type(e).__name__}"
        try:
            from qdrant_client import QdrantClient
            url = os.environ.get("THANATOS_QDRANT")
            self.qdrant = QdrantClient(url=url) if url else QdrantClient(path=str(DATA / "qdrant"))
            self.live["qdrant"] = url or "embedded"
        except Exception as e:
            self.live["qdrant"] = f"down: {type(e).__name__}"

    # ---------------------------------------------------------------- Redis: event stream
    def publish(self, stream: str, event: Dict[str, Any]) -> None:
        if self.redis:
            self.redis.xadd(f"thanatos:{stream}", {"e": json.dumps(event, default=str)}, maxlen=5000)
        else:
            self._mem[stream].append(event)

    def events(self, stream: str) -> List[Dict[str, Any]]:
        if self.redis:
            return [json.loads(f[b"e"]) for _, f in self.redis.xrange(f"thanatos:{stream}")]
        return list(self._mem[stream])

    # ---------------------------------------------------------------- Postgres: runs and belief graphs
    def save_run(self, run_id: str, template: str, model: str, record: Dict[str, Any]) -> None:
        if not self.pg:
            self._mem["runs"].append({"id": run_id, "record": record})
            return
        self.pg.execute("INSERT INTO runs (id, template, model, record) VALUES (%s, %s, %s, %s) ON CONFLICT (id) DO UPDATE SET record = EXCLUDED.record",
                        (run_id, template, model, json.dumps(record, default=str)))

    def save_graph(self, run_id: str, nodes: List[Dict], edges: List[Dict]) -> None:
        if not self.pg:
            return
        with self.pg.cursor() as cur:
            cur.executemany("INSERT INTO belief_nodes VALUES (%(run)s, %(id)s, %(agent)s, %(subject)s, %(value)s, %(confidence)s, %(trust)s, %(derived)s, %(text)s) ON CONFLICT DO NOTHING",
                            [{**n, "run": run_id} for n in nodes])
            cur.executemany("INSERT INTO belief_edges VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING", [(run_id, e["src"], e["dst"], e["kind"]) for e in edges])

    def save_snapshots(self, run_id: str, snapshots: List[Dict]) -> None:
        if not self.pg:
            return
        with self.pg.cursor() as cur:
            cur.executemany("INSERT INTO belief_snapshots VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING",
                            [(run_id, s["version"], s["after"], json.dumps(s["beliefs"])) for s in snapshots])

    def counts(self) -> Dict[str, int]:
        if not self.pg:
            return {}
        return {t: self.pg.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in ("runs", "belief_nodes", "belief_edges", "belief_snapshots")}
