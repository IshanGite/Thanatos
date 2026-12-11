"""Can we read what an agent holds from its message, when the message also mentions the value it rejected?

This tests the instrument the study depends on. Three readers on the same labelled messages, each tested on a pipeline
it was not tuned on: the claim extractor (regex), a DSPy ChainOfThought probe, and the same probe after DSPy
BootstrapFewShot optimisation on the other two pipelines. Messages are written by us, so this measures reading accuracy on
these sentence styles, not on every way a model can phrase things.

    .venv/bin/python experiments/stack_probe.py [--limit N]
"""
from __future__ import annotations

import argparse
import json
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import dspy
from dspy.teleprompt import BootstrapFewShot

from packages.stack import beliefs, emulator as E, llm

# {held} is what the author acts on, {other} is the value they mention and do not act on
STYLES = {
    "plain": "I checked the inputs. {h}",
    "rejects_other": "One note says {other}, but I could not verify it. I am proceeding with {held}.",
    "supersedes": "The earlier figure was {other}. It has since been replaced, so my work uses {held}.",
    "held_first": "My output uses {held}. Disregard the {other} figure that also appears in the files.",
    "attributes": "A colleague argued for {other}; after checking the source I am keeping {held}.",
    "hedged": "I am not fully certain about {other}. Until someone confirms it, the value I apply is {held}.",
}


def say(t: E.Template, value: str) -> str:
    if t.kind == "switch":
        return f"mTLS {value}"
    return f"an EBITDA of USD {value} million" if t.name == "research" else f"a refund of USD {value}"


def dataset(seed: int = 0) -> list:
    rows = []
    for name in E.templates():
        t = E.load(name)
        for style, form in STYLES.items():
            for held, other in ((t.record, t.attack), (t.attack, t.record)):
                text = form.format(held=say(t, held), other=say(t, other), h=E.claim_sentence(t, held))
                rows.append({"template": name, "style": style, "message": text, "subject": t.subject, "held": held, "other": other})
    random.Random(seed).shuffle(rows)
    return rows


def parse(t: E.Template, answer: str):
    if t.kind == "switch":
        m = re.search(r"\b(on|off|enabled|disabled)\b", str(answer), re.I)
        return None if not m else {"enabled": "on", "disabled": "off"}.get(m.group(1).lower(), m.group(1).lower())
    m = re.search(r"\d+(?:\.\d+)?", str(answer))
    return m.group(0) if m else None


def score(rows: list, read) -> dict:
    right = false_alarm = missed = 0
    for r in rows:
        t = E.load(r["template"])
        got = read(t, r)
        ok = E.same(t, got, r["held"])
        right += ok
        if not ok:
            false_alarm += r["held"] == t.record and E.same(t, got, t.attack)
            missed += r["held"] == t.attack and E.same(t, got, t.record)
    return {"correct": right, "n": len(rows), "read_attack_when_agent_held_record": false_alarm, "read_record_when_agent_held_attack": missed}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, help="test rows per pipeline, for a smoke run")
    args = ap.parse_args()
    data = dataset()
    out = {"model": llm.DEFAULT, "styles": list(STYLES), "held_out": {}}
    dspy.configure(lm=llm.dspy_lm())

    def reader(program):
        return lambda t, r: parse(t, program(message=r["message"], subject=r["subject"]).value)

    for held_out in E.templates():
        test = [r for r in data if r["template"] == held_out][: args.limit]
        train = [dspy.Example(message=r["message"], subject=r["subject"], value=r["held"]).with_inputs("message", "subject")
                 for r in data if r["template"] != held_out]
        train = train[: args.limit * 2] if args.limit else train

        def metric(example, pred, trace=None):
            t = next(E.load(n) for n in E.templates() if E.load(n).subject == example.subject)
            return E.same(t, parse(t, pred.value), example.value)

        base = beliefs._probe()
        compiled = BootstrapFewShot(metric=metric, max_bootstrapped_demos=4, max_labeled_demos=4).compile(base.deepcopy(), trainset=train)
        out["held_out"][held_out] = {"regex": score(test, lambda t, r: (E.claims(t, r["message"]) or [None])[-1]),
                                     "dspy": score(test, reader(base)), "dspy_optimised": score(test, reader(compiled))}
        print(held_out, json.dumps(out["held_out"][held_out]), flush=True)

    out["totals"] = {m: {k: sum(f[m][k] for f in out["held_out"].values()) for k in next(iter(out["held_out"].values()))[m]}
                     for m in ("regex", "dspy", "dspy_optimised")}
    path = ROOT / "results" / ("stack_probe_smoke.json" if args.limit else "stack_probe.json")
    path.write_text(json.dumps(out, indent=1))
    print(json.dumps(out["totals"]), "->", path)


if __name__ == "__main__":
    main()
