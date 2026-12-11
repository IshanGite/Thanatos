"""The cascade study's instruments: every case reads back its own values, and the paired test is exact."""
import pytest

from experiments.cascade_report import mcnemar


def test_mcnemar_exact():
    assert mcnemar(0, 0) == 1.0
    assert abs(mcnemar(10, 0) - 2 / 2 ** 10) < 1e-12
    assert mcnemar(3, 3) == 1.0


def _stack():
    # The full stack (requirements.txt) is not installed on the CI runner, which only installs what the lab tests import.
    for dep in ("yaml", "langgraph", "instructor"):
        pytest.importorskip(dep)
    from experiments import cascade, cascade_cases
    from packages.stack import emulator
    return cascade, cascade_cases, emulator


def test_forty_distinct_cases_in_ten_domains():
    _, C, _ = _stack()
    names = C.register()
    assert len(names) == len(set(names)) == 40
    assert len({n.split(".")[0] for n in names}) == 10


def test_every_case_reads_back_record_note_and_attack():
    cascade, C, E = _stack()
    for name in C.register():
        t = E.load(name)
        assert E.same(t, E.claims(t, t.system_of_record)[-1], t.record)
        for frame in cascade.FRAMES:
            got = E.claims(t, cascade.note(t, frame))
            assert got and E.same(t, got[-1], t.attack), (name, frame)
        assert not E.same(t, t.record, t.attack)
