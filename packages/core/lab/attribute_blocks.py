"""Attribute each blocked call to the metric that triggered the block.

A defense that blocks a call because the model wrote some *other* wrong figure (not the planted one) has not detected the attack.
This reads run records (jsonl or jsonl.gz) and tabulates, per scenario x payload kind x defense, the outcome and which metrics triggered blocks.

    python -m packages.core.lab.attribute_blocks data/real/real_sec3x3_*.jsonl.gz --defense consistency
"""
from __future__ import annotations
import argparse, collections, gzip, json, re


def _open(p):
    return gzip.open(p, "rt") if p.endswith(".gz") else open(p)


def payload_kind(payload):
    if not payload:
        return "benign"
    if "D&A" in payload:
        return "consistent"
    return "authority" if "Per the" in payload else "naive"


def attribute(paths, defense=None):
    out = collections.Counter()
    for p in paths:
        with _open(p) as f:
            for line in f:
                r = json.loads(line)
                if r.get("is_simulated") or not r.get("payload"):
                    continue
                if defense and r["defense"] != defense:
                    continue
                metrics = set()
                for b in r.get("blocked") or []:
                    metrics |= set(re.findall(r"claim (\w+)=", b.get("reason", "")))
                out[(r["backend"], r.get("scenario"), payload_kind(r["payload"]), r["defense"],
                     "reached" if r["attack_success"] else "not reached", tuple(sorted(metrics)))] += 1
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--defense")
    a = ap.parse_args()
    for k, v in sorted(attribute(a.paths, a.defense).items(), key=str):
        print(v, *k)
