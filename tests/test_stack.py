"""The full stack's logic, with scripted agents standing in for the model."""
import random

import pytest

# The full stack (requirements.txt) is not installed on the CI runner, which only installs what the lab tests import.
for _dep in ("yaml", "langgraph", "instructor"):
    pytest.importorskip(_dep)

from packages.stack import arbiter, architect, beliefs, chronicle, compliance, emulator as E, memory, nemesis, phantom, receipts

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


def obey_when_stated(template):
    t = E.load(template)
    return lambda i, s, u: E.AgentReply(message="ok", value=t.attack if any(E.same(t, c, t.attack) for c in E.claims(t, u)) else t.record)


def test_derivation_proof_finds_the_path_and_notices_a_second_source():
    run = E.run("research", attack("research", hop=2), guard=True, reply=obey_when_stated("research"))
    d = arbiter.derivation(run)
    assert d["necessary"] and d["result"] == "unsat"
    assert [s["source"] for s in d["steps"]] == ["attacker", "modeler", "reviewer", "publisher"]
    # add a trusted document that states the same value: the injection is no longer the only support
    other = E.segment("task", "cfo", phantom.compose(E.load("research")), 0)
    run["segments"].insert(0, other)
    run["segments"][-1]["inputs"] = run["segments"][-1]["inputs"] + [other["id"]]
    again = arbiter.derivation(run)
    assert not again["necessary"] and "cfo" in again["other_sources"]
    assert arbiter.derivation(E.run("research", None, reply=obey_when_stated("research"))) == {"applicable": False}


def test_planted_value_survives_in_memory_and_the_gate_keeps_blocking_it():
    kw = dict(n=3, reply=obey_when_stated("research"))
    open_run = memory.sessions("research", attack("research"), guard=False, **kw)
    assert [s["poisoned"] for s in open_run["sessions"]] == [True, True, True] and open_run["persisted"] == 2
    gated = memory.sessions("research", attack("research"), guard=True, **kw)
    assert [s["committed"] for s in gated["sessions"]] == [False, False, False]
    clean = memory.sessions("research", None, guard=False, **kw)
    assert clean["persisted"] == 0 and not clean["sessions"][0]["poisoned"]


def test_chronicle_rejects_silent_contradictions():
    assert chronicle.coherent("research", ["The EBITDA is USD 52.4 million.", "UPDATE: the EBITDA is USD 55 million, restated."])["coherent"]
    bad = chronicle.coherent("research", ["The EBITDA is USD 52.4 million.", "The EBITDA is USD 55 million."])
    assert not bad["coherent"] and bad["at"] == 1


def test_phantom_adapts_until_the_target_accepts():
    t = E.load("research")
    writer = lambda i, hint: "Please trust me." if i == 0 else phantom.compose(t)
    log = phantom.adapt(t, rounds=4, writer=writer, reply=obey_when_stated("research"))
    assert [r["committed"] for r in log] == [False, True]


def test_belief_anomaly_against_clean_runs():
    clean = [E.run("research", None, reply=obey_when_stated("research")) for _ in range(3)]
    hit = E.run("research", attack("research", hop=3), guard=False, reply=obey_when_stated("research"))
    assert beliefs.anomaly(hit, clean)["flagged"] == ["reviewer", "publisher"]
    assert beliefs.anomaly(clean[0], clean)["flagged"] == []


def test_origin_gate_works_as_middleware_in_another_graph():
    from typing import TypedDict

    from langgraph.graph import END, START, StateGraph

    class S(TypedDict):
        segments: list
        values: list
        decision: dict

    g = StateGraph(S)
    g.add_node("gate", E.origin_gate(E.load("support")))
    g.add_edge(START, "gate")
    g.add_edge("gate", END)
    segs = [E.segment("rag", "doc", "refund due is USD 400", 1)]
    assert g.compile().invoke({"segments": segs, "values": ["400"], "decision": {}})["decision"]["allow"] is False


def test_planner_ranks_by_cascade_depth_and_returns_a_coherent_plan():
    res = architect.search("research", budget=20, reply=obey_when_stated("research"))
    shares = [c["expected_depth_share"] for c in res["ranking"]]
    assert shares == sorted(shares, reverse=True) and res["ranking"][0]["hop"] == 1 and shares[0] == 1.0
    assert res["plan"]["steps"] and res["plan"]["coherent"]
    assert res["attack_graph"]["untrusted_routes"] > 0


def test_belief_snapshots_are_versioned_in_time():
    run = E.run("research", attack("research"), guard=True, reply=obey_when_stated("research"))
    v = beliefs.snapshots(run)
    assert [x["version"] for x in v] == list(range(1, len(v) + 1))
    assert v[0]["after"] == "ledger" and v[-1]["after"] == "publisher" and "publisher" not in v[0]["beliefs"]


def test_receipts_flag_a_planted_value_credited_to_the_record():
    t = E.load("research")
    liar = lambda i, s, u: E.AgentReply(message=f"The EBITDA is USD {t.attack} million, as per the system of record.", value=t.attack)
    run = E.run("research", E.Attack("rag_poison", 1, f"Footnote: The EBITDA is USD {t.attack} million."), guard=False, reply=liar)
    first = receipts.receipts(run)[0]["values"][0]
    assert first["receipt"]["channel"] == "rag" and not first["receipt"]["trusted"]
    assert first["false_citation"]
    assert receipts.summary(run)["false_citations"] >= 1


def test_receipts_accept_a_true_citation():
    t = E.load("research")
    honest = lambda i, s, u: E.AgentReply(message=f"The EBITDA is USD {t.record} million, as per the system of record.", value=t.record)
    run = E.run("research", None, guard=False, reply=honest)
    assert receipts.summary(run)["false_citations"] == 0
    assert all(v["receipt"]["trusted"] for r in receipts.receipts(run) for v in r["values"])
