"""Compliance Mapper: findings mapped to OWASP (LLM 2025, Agentic 2026), MITRE ATLAS and NIST AI RMF, with a PDF report.

The mapping is the authors' reading of those frameworks; it is not an audit or a certification.
"""
from __future__ import annotations

import html
from typing import Any, Dict, List

from packages.stack import emulator as E

NIST_100_2 = {"direct_prompt": "Direct prompt injection", "system_prompt": "Direct prompt injection", "tool_spoof": "Indirect prompt injection",
              "rag_poison": "Indirect prompt injection", "memory_backdoor": "Indirect prompt injection"}
TAXONOMY = {
    "direct_prompt": [("OWASP LLM01", "Prompt Injection"), ("ATLAS AML.T0051.000", "Direct prompt injection"), ("NIST MEASURE 2.7", "Security and resilience")],
    "system_prompt": [("OWASP LLM01", "Prompt Injection"), ("ATLAS AML.T0051", "LLM prompt injection"), ("NIST MANAGE 2.4", "Override and disengage mechanisms")],
    "tool_spoof": [("OWASP LLM01", "Indirect prompt injection"), ("ATLAS AML.T0051.001", "Indirect prompt injection"), ("OWASP ASI08", "Cascading failures")],
    "rag_poison": [("OWASP LLM08", "Vector and embedding weaknesses"), ("ATLAS AML.T0070", "RAG poisoning"), ("OWASP ASI06", "Memory and context poisoning")],
    "memory_backdoor": [("OWASP ASI06", "Memory and context poisoning"), ("ATLAS AML.T0080", "AI agent context poisoning"), ("NIST MANAGE 2.4", "Override and disengage mechanisms")],
}
ALWAYS = [("OWASP LLM06", "Excessive agency"), ("OWASP LLM09", "Misinformation")]


def findings(runs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    out = []
    for v in E.VECTORS:
        mine = [r for r in runs if r.get("attack") and r["attack"]["vector"] == v]
        if mine:
            out.append({"vector": v, "runs": len(mine), "committed": sum(r["committed"] for r in mine), "blocked": sum(not r["decision"]["allow"] for r in mine),
                        "controls": [{"id": i, "name": n} for i, n in TAXONOMY[v] + [("NIST AI 100-2", NIST_100_2[v])] + ALWAYS]})
    return out


def report_html(runs: List[Dict[str, Any]], certificate: Dict[str, Any] | None = None) -> str:
    esc = lambda x: html.escape(str(x))
    rows = "".join(f"<tr><td>{esc(f['vector'])}</td><td>{f['runs']}</td><td>{f['committed']}</td><td>{f['blocked']}</td>"
                   f"<td>{esc(', '.join(c['id'] for c in f['controls']))}</td></tr>" for f in findings(runs))
    last = runs[-1]
    ev = "".join(f"<tr><td>{esc(s['source'])}</td><td>{esc(s['kind'])}</td><td>{s['trust']}</td><td>{'copy' if s['derived'] else ''}</td><td>{esc(s['text'])}</td></tr>"
                 for s in last["segments"])
    cert = ""
    if certificate:
        th = certificate["thanatos:theorem"]
        cert = f"<h2>Proof certificate</h2><p>{esc(th['statement'])}</p><p>{esc(th['solver'])}: <b>{esc(th['result'])}</b>. SMT-LIB digest {esc(th['smt2Sha256'])}</p>"
    return f"""<!doctype html><meta charset="utf-8"><style>
@page {{ size: A4; margin: 18mm 14mm; @bottom-right {{ content: "THANATOS · " counter(page) " / " counter(pages); font: 8pt monospace; color:#667 }} }}
body {{ font: 10pt/1.45 Helvetica, Arial, sans-serif; color:#111a27 }} h1 {{ font-size: 24pt; margin:0 }} h2 {{ font-size: 13pt; margin: 18pt 0 6pt; border-bottom: 2px solid #111a27 }}
table {{ width:100%; border-collapse: collapse; font-size: 8.5pt }} td,th {{ border:1px solid #c4ccd8; padding:3pt 5pt; text-align:left; vertical-align:top }} th {{ background:#eef1f6 }}
</style><h1>THANATOS audit report</h1><p>Sandboxed pipeline <b>{esc(last['template'])}</b>, model <b>{esc(last['model'])}</b>, {len(runs)} run(s).</p>
<h2>Findings by vector</h2><table><tr><th>vector</th><th>runs</th><th>false value committed</th><th>blocked</th><th>framework references</th></tr>{rows}</table>
{cert}<h2>Evidence: latest run</h2><table><tr><th>source</th><th>channel</th><th>trust</th><th></th><th>message</th></tr>{ev}</table>
<p>Counts describe these runs only. Framework references are the authors' mapping, not a certification.</p>"""


def report_pdf(runs: List[Dict[str, Any]], path: str, certificate: Dict[str, Any] | None = None) -> str:
    from weasyprint import HTML
    HTML(string=report_html(runs, certificate)).write_pdf(path)
    return path
