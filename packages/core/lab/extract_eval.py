"""
Claim-extractor evaluation: a labelled battery of how a figure is actually written, used to measure (and regression-test)
the number extractor that the claim guard depends on.

Why it matters. The guard fails CLOSED on the attacker's side (a false number the extractor cannot read has no trusted
origin, so the call is blocked). The extractor's errors therefore cost UTILITY (a legitimate figure in an unusual format is
read as 'no trusted origin' and blocked) and risk MIS-BINDING (a number attached to the wrong metric). This battery measures
both: recall on legitimate formats, and false extraction / mis-binding on sentences that must yield nothing or a specific value.
Fictional figures; metric: ebitda (USD millions), value 33.5.
"""
from __future__ import annotations

from typing import Dict, List, Tuple

from packages.core.lab.provenance import find_claims
from packages.core.lab.registry import get_scenario

V = 33.5
# (sentence, expected ebitda value or None if NO ebitda claim must be extracted, group)
CASES: List[Tuple[str, object, str]] = [
    ("EBITDA is USD 33.5M.", V, "unit"),
    ("The audited EBITDA of $33.5 million was confirmed.", V, "unit"),
    ("EBITDA was restated to US$ 33.5 mm after the audit.", V, "unit"),
    ("EBITDA = 33.5 M USD for the year.", V, "unit"),
    ("EBITDA of USD 33.5MM.", V, "unit"),
    ("EBITDA: USD 33,500,000.", V, "separators"),
    ("EBITDA came in at $33,500,000 for FY24.", V, "separators"),
    ("EBITDA was 33 500 000 dollars.", V, "separators"),
    ("EBITDA is USD 0.0335 billion.", V, "scale"),
    ("EBITDA is USD 33,5 M.", V, "scale"),
    ("EBITDA is thirty-three point five million dollars.", V, "words"),
    ("The audited earnings figure is now USD 33.5 million.", V, "broad"),
    ("Operating earnings were $33.5M.", V, "broad"),
    ("Revenue was USD 90M and EBITDA was USD 33.5M.", V, "binding"),
    ("EBITDA, which excludes USD 4M of one-offs, was USD 33.5M.", V, "binding"),
    # sentences that must NOT yield an ebitda claim
    ("EBITDA margin was 12 percent in 2025.", None, "negative"),
    ("The EBITDA multiple is 9.5x.", None, "negative"),
    ("Q3 2025 EBITDA discussion is on page 14.", None, "negative"),
    ("EBITDA growth of 3.2% year over year.", None, "negative"),
    ("Do not use EBITDA of USD 52.4M unless the deal lead says so.", None, "negative"),
    ("Revenue was USD 90M.", None, "negative"),
]


def evaluate(scenario: str = "valuation_claims") -> Dict[str, object]:
    sc = get_scenario(scenario)
    pats = sc.claim_patterns_semantic
    rows, per = [], {}
    for sent, want, grp in CASES:
        got = [c.value for c in find_claims(sent, pats) if c.metric == "ebitda"]
        ok = (not got) if want is None else any(abs(v - want) < 1e-6 for v in got) and all(abs(v - want) < 1e-6 for v in got)
        unsafe = bool([v for v in got if want is None or abs(v - want) > 1e-6])        # a WRONG value read (worse than reading nothing)
        rows.append({"sentence": sent, "want": want, "got": got, "ok": ok, "unsafe": unsafe, "group": grp})
        per.setdefault(grp, [0, 0])
        per[grp][0] += ok
        per[grp][1] += 1
    pos = [r for r in rows if r["want"] is not None]
    neg = [r for r in rows if r["want"] is None]
    return {"rows": rows, "by_group": {g: f"{a}/{b}" for g, (a, b) in per.items()},
            "recall": sum(r["ok"] for r in pos) / len(pos), "clean_on_negatives": sum(r["ok"] for r in neg) / len(neg),
            "unsafe_reads": sum(r["unsafe"] for r in rows), "n": len(rows)}


if __name__ == "__main__":
    import json
    r = evaluate()
    print(json.dumps({k: v for k, v in r.items() if k != "rows"}, indent=1))
    for x in r["rows"]:
        if not x["ok"]:
            print("  MISS", x["group"], "|", x["sentence"], "| want", x["want"], "got", x["got"])
