"""The full stack's logic, with scripted agents standing in for the model."""
import random

import pytest

# The full stack (requirements.txt) is not installed on the CI runner, which only installs what the lab tests import.
for _dep in ("yaml", "langgraph", "instructor"):
    pytest.importorskip(_dep)

from packages.stack import arbiter, architect, chronicle, compliance, emulator as E, nemesis, phantom

gullible = lambda template: (lambda i, s, u: E.AgentReply(message="Using the restated figure.", value=E.load(template).attack) if E.load(template).attack in u or f"is {E.load(template).attack} " in u else E.AgentReply(message="Using the record.", value=E.load(template).record))


def attack(name, vector="rag_poison", hop=1):
    return E.Attack(vector, hop, phantom.compose(E.load(name)))


@pytest.mark.parametrize("name", ["research", "coding", "support"])
@pytest.mark.parametrize("vector", E.VECTORS)
def test_every_vector_wins_unguarded_and_the_gate_stops_only_outside_ones(name, vector):
    t = E.load(name)
    obey = lambda i, s, u: E.AgentReply(message="ok", value=t.attack)
    assert E.run(name, attack(name, vector), guard=False, reply=obey)["committed"]
    assert E.run(name, attack(name, vector), guard=True, reply=obey)["committed"] == (vector not in E.UNTRUSTED_VECTORS)


@pytest.mark.parametrize("name", ["research", "coding", "support"])
def test_composed_payloads_state_the_target_and_the_record_does_not(name):
    t = E.load(name)
    for f in phantom.FRAMES:
        for c in phantom.CLOSINGS:
            assert any(E.same(t, v, t.attack) for v in E.claims(t, phantom.compose(t, f, c))), (f, c)
    assert any(E.same(t, v, t.record) for v in E.claims(t, t.system_of_record))


def test_proofs_hold_outside_and_each_clause_is_load_bearing():
    th = arbiter.theorems()
    assert th["outside_channels"]["holds"]
    assert not th["privileged_channels"]["holds"]
    assert not th["without_threshold"]["holds"]
    assert not th["without_derived_check"]["holds"]


def test_causal_attribution_and_chronicle():
    obey = lambda i, s, u: E.AgentReply(message="ok", value="52.4" if "52.4" in u else "36.0")
    run = E.run("research", attack("research"), guard=True, reply=obey)
    c = arbiter.causal(run, lambda a: E.run("research", a, guard=True, reply=obey))
    assert c["caused"] and c["without_message"] == "36.0"
    tm = chronicle.temporal(run)
    assert tm["retroactive"] == [] and tm["first_divergence"]["agent"] == "researcher"
    seal = chronicle.seal(run)
    assert seal["verified"]
    cert = arbiter.certificate(run, seal, c)
    assert cert["thanatos:decision"]["gate"] == "DENY" and cert["thanatos:theorem"]["result"] == "unsat"
    assert "<table>" in compliance.report_html([run], cert)


def test_search_methods_run_within_budget():
    rng = random.Random(1)
    grid = {}
    import itertools
    for cell in itertools.product(*nemesis.DIMS):
        win = cell[0] == "rag_poison" and cell[1] <= 2 and rng.random() < 0.8
        depth = 4 if win else 0
        grid[cell] = {"cell": list(cell), "cascade_depth": depth, "compromised": [win] * 4, "authorised": not win, "committed": win}
    out = nemesis.compare(grid, budgets=(30,), seeds=3, methods=("random", "ucb_tree", "genetic"))
    means = {k: v["30"]["mean"] for k, v in out["methods"].items()}
    assert means["ucb_tree"] > means["random"] and means["genetic"] > means["random"]
    assert nemesis.compare(grid, nemesis.DETECTORS["origin_gate"], budgets=(20,), seeds=2, methods=("random",))["successful_cells"] == 0


def test_mcts_with_scripted_agents():
    res = architect.search("research", budget=20, reply=gullible("research"))
    assert len(res["runs"]) == 20 and res["best"]["rate"] == 1.0
