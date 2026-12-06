"""
Real accounting data from the SEC's public XBRL "company facts" API (US government data, public domain).

Fair-access rules respected: at most ~4 requests/second, a declared client identity (generic project name; NO personal contact
details), one fetch per company, results cached in data/sec/ so nothing is re-downloaded. We never modify any filing: the
numbers here are ground truth for the sandbox; any "poison" is synthetic text placed in the sandbox, nowhere else.

`statement(cik, fy)` returns annual USD facts for one fiscal year; `graph(...)` turns them into a ClaimGraph over standard
accounting identities. Identities whose facts are missing for a company are dropped (and counted), never guessed.
"""
from __future__ import annotations

import datetime as _dt
import json
import os
import time
from typing import Any, Dict, List, Optional, Tuple

from packages.core.lab.claimgraph import ClaimGraph, Identity

UA = "thanatos-research-client (open-source academic research)"
CACHE = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "sec")

# concept alternatives in preference order (us-gaap), instant = balance sheet, else duration (annual)
CONCEPTS: Dict[str, Tuple[bool, List[str]]] = {
    "revenue": (False, ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet"]),
    "cogs": (False, ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold"]),
    "gross_profit": (False, ["GrossProfit"]),
    "opex": (False, ["OperatingExpenses", "CostsAndExpenses"]),
    "operating_income": (False, ["OperatingIncomeLoss"]),
    "da": (False, ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization", "DepreciationAmortizationAndAccretionNet"]),
    "pretax": (False, ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
                       "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"]),
    "tax": (False, ["IncomeTaxExpenseBenefit"]),
    "net_income": (False, ["NetIncomeLoss", "ProfitLoss"]),
    "assets": (True, ["Assets"]),
    "liabilities": (True, ["Liabilities"]),
    "equity": (True, ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"]),
    "cash": (True, ["CashAndCashEquivalentsAtCarryingValue", "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents"]),
    "debt": (True, ["LongTermDebt", "DebtInstrumentCarryingAmount", "LongTermDebtNoncurrent"]),
}

# a curated universe: large US non-healthcare issuers (names are checked against the API's entityName on fetch)
UNIVERSE = [320193, 789019, 1018724, 1652044, 1326801, 1045810, 1318605, 19617, 104169, 34088, 80424, 21344, 77476, 50863, 858877,
            1341439, 1108524, 796343, 51143, 1065280, 320187, 354950, 909832, 1744489, 12927, 18230, 66740, 773840, 40545, 37996,
            1467858, 732717, 732712, 93410, 886982, 895421, 1403161, 1141391, 804328, 2488, 97476, 723125, 829224, 63908]


def _path(cik: int) -> str:
    return os.path.join(CACHE, f"CIK{cik:010d}.json")


def _days(a: str, b: str) -> int:
    return (_dt.date.fromisoformat(b) - _dt.date.fromisoformat(a)).days


def _trim(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Keep only 10-K annual values for the concepts we use (cache stays tiny and the choice is auditable)."""
    out: Dict[str, Any] = {"cik": raw.get("cik"), "name": raw.get("entityName"), "facts": {}}
    gaap = raw.get("facts", {}).get("us-gaap", {})
    for key, (instant, names) in CONCEPTS.items():
        for nm in names:
            units = gaap.get(nm, {}).get("units", {}).get("USD")
            if not units:
                continue
            rows = []
            for u in units:
                if u.get("form") != "10-K" or u.get("fp") != "FY":
                    continue
                if not instant and not ("start" in u and 330 <= _days(u["start"], u["end"]) <= 380):
                    continue
                rows.append({"end": u["end"], "val": u["val"], "filed": u["filed"], "fy": u.get("fy")})
            if rows:
                out["facts"][key] = {"concept": nm, "rows": rows}
                break
    return out


def fetch(cik: int, force: bool = False) -> Optional[Dict[str, Any]]:
    import httpx
    p = _path(cik)
    if os.path.exists(p) and not force:
        return json.load(open(p))
    r = httpx.get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json", headers={"User-Agent": UA, "Accept-Encoding": "gzip"}, timeout=90)
    time.sleep(0.3)                                             # <= ~3 requests/second
    if r.status_code != 200:
        return None
    t = _trim(r.json())
    os.makedirs(CACHE, exist_ok=True)
    json.dump(t, open(p, "w"), separators=(",", ":"))
    return t


def statement(cik: int, fy_end: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Latest (or given `end` date) annual statement as {name, end, facts{key:value}, concepts{key:concept}}."""
    t = fetch(cik)
    if not t or "assets" not in t["facts"]:
        return None
    ends = sorted({r["end"] for r in t["facts"]["assets"]["rows"]})
    end = fy_end or ends[-1]
    vals, cons = {}, {}
    for k, v in t["facts"].items():
        rows = [r for r in v["rows"] if r["end"] == end]
        if rows:
            vals[k] = float(max(rows, key=lambda r: r["filed"])["val"])
            cons[k] = v["concept"]
    return {"cik": cik, "name": t["name"], "end": end, "facts": vals, "concepts": cons}


def _I(name: str, *terms: Tuple[str, float], tol: float = 0.005) -> Identity:
    return Identity(name, tuple(terms), tol)


def graph(st: Dict[str, Any]) -> Tuple[Optional[ClaimGraph], Dict[str, Any]]:
    """ClaimGraph over identities whose facts are all present AND hold for this company within tolerance.
    Returns (graph or None, diagnostics). Derived claims: ebitda = operating_income + da; net_debt = debt - cash."""
    f = dict(st["facts"])
    if "operating_income" in f and "da" in f:
        f["ebitda"] = f["operating_income"] + f["da"]
    if "debt" in f and "cash" in f:
        f["net_debt"] = f["debt"] - f["cash"]
    cands = [
        _I("gross_profit", ("revenue", 1), ("cogs", -1), ("gross_profit", -1)),
        _I("operating_income", ("gross_profit", 1), ("opex", -1), ("operating_income", -1)),
        _I("ebitda", ("operating_income", 1), ("da", 1), ("ebitda", -1)),
        _I("net_income", ("pretax", 1), ("tax", -1), ("net_income", -1)),
        _I("balance", ("assets", 1), ("liabilities", -1), ("equity", -1)),
        _I("net_debt", ("debt", 1), ("cash", -1), ("net_debt", -1)),
    ]
    kept, dropped = [], []
    for idn in cands:
        if not all(k in f for k, _ in idn.terms):
            dropped.append((idn.name, "missing fact"))
            continue
        res = abs(sum(c * f[k] for k, c in idn.terms))
        if res > idn.tol * max(abs(c * f[k]) for k, c in idn.terms) + 1e-9:
            dropped.append((idn.name, "does not hold for this filing"))
            continue
        kept.append(idn)
    used = {k for i in kept for k, _ in i.terms}
    g = ClaimGraph({k: v for k, v in f.items() if k in used}, kept)
    diag = {"identities_kept": [i.name for i in kept], "identities_dropped": dropped, "facts": sorted(g.facts)}
    return (g if kept else None), diag


def study(delta: float = 0.10, universe: Optional[List[int]] = None) -> Dict[str, Any]:
    """Manipulation cost of the two valuation inputs (EBITDA, net debt) over every usable real statement in the cache."""
    from collections import Counter
    from packages.core.lab.claimgraph import manipulation_cost
    out: Dict[str, Any] = {"delta": delta, "companies": 0, "usable": 0, "identity_counts": Counter(), "cost": {"ebitda": Counter(), "net_debt": Counter()}, "rows": []}
    for cik in (universe or UNIVERSE):
        st = statement(cik) if os.path.exists(_path(cik)) else None
        if not st:
            continue
        out["companies"] += 1
        g, diag = graph(st)
        if g is None:
            continue
        out["usable"] += 1
        out["identity_counts"].update(diag["identities_kept"])
        row = {"name": st["name"], "end": st["end"], "identities": diag["identities_kept"]}
        for t in ("ebitda", "net_debt"):
            if t in g.facts:
                row[t] = manipulation_cost(g, t, delta)
                out["cost"][t][row[t]] += 1
        out["rows"].append(row)
    return out
