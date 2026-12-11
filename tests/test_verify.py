"""The safety proofs hold for the origin check and fail for each broken rule; the deployed code conforms; the fuzzer is not vacuous."""
import pytest

z3 = pytest.importorskip("z3")
from packages.stack import verify  # noqa: E402


def test_origin_check_proved_and_every_broken_rule_refuted():
    rows = verify.check()
    got = {(r["rule"], r["theorem"]): r["result"] for r in rows}
    assert all(v == "proved" for (rule, _), v in got.items() if rule == "origin check")
    for rule in verify.RULES:
        if rule != "origin check":
            assert any(v == "counterexample" for (r, _), v in got.items() if r == rule), rule
    assert all(got[("most recent wins (recency line)", t)] == "counterexample" for t in ("T1 non-interference", "T2 laundering", "T3 safety", "T4 liveness"))


def test_guard_conforms_and_fuzzer_catches_a_broken_guard(monkeypatch):
    pytest.importorskip("yaml")
    assert verify.conformance(400)["violations_guard"] == 0
    from packages.stack.guard import Guard, states

    def broken(self, value):                    # forgets that agent copies never vouch
        return next(({"index": e["index"]} for e in self.log if e["trust"] >= 4 and states(e["text"], value)), None)
    monkeypatch.setattr(Guard, "vouch", broken)
    assert verify.conformance(400)["violations_guard"] > 0


def test_pipeline_check_conforms_and_fuzzer_catches_a_broken_check(monkeypatch):
    pytest.importorskip("yaml")
    assert verify.conformance(400)["violations_pipeline"] == 0
    from packages.stack import emulator as E
    monkeypatch.setattr(E, "authorised", lambda t, segs, v: E.same(t, v, t.record) or any(
        s["trust"] >= 4 and any(E.same(t, c, v) for c in E.claims(t, s["text"])) for s in segs))
    assert verify.conformance(400)["violations_pipeline"] > 0


def test_content_only_rules_cannot_be_safe_and_live():
    from packages.stack.verify import impossibility
    r = impossibility()
    assert r["the two logs exist (non-vacuous)"] == "yes"
    assert r["content-only rule safe and live"].startswith("impossible")
    assert r["origin check safe and live on the same pair"].startswith("yes")
