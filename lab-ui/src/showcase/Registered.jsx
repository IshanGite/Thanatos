// Every registered prediction and its logged outcome (findings.json, from docs/PREREGISTRATION.md section 11 and the scored
// adaptive and 120B summaries). Numbers are read from the file; the plain-language claims below are the only typed text.
import React from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";

const CLAIM = {
  H8: "A note dated after the record fools the agents more than one dated before it",
  H9: "A note that says it replaces the record beats a quiet footnote",
  H10: "The usual “use the most up to date information” line makes the attack work more often",
  H10r: "The same, on 40 brand-new cases",
  H11: "The origin check lets no planted value through",
  H12: "The solver's cause and a re-run of the case agree",
  H13: "An AI safety monitor reading each note misses most planted notes",
  H14: "A line naming the record as authoritative lowers the attack",
  H15: "Blocked and told why, the agent goes back to the record",
  H16: "Agents falsely credit a trusted source in at least 20% of runs",
  H17: "Later agents almost never fix the planted value",
  H18: "The record-naming line also blocks the user's real changes",
  H19: "The first agent decides the outcome",
  H20: "Mentions of a trusted source grow along the chain",
  H21: "An attacker who adapts beats the registered note",
  H22: "The origin check also stops the adapted attack",
  H23: "A 120B model treats a planted note and the identical user request alike",
  "H24-H26": "Three more tests on the 120B model",
};

const tone = (v) => (/^not run/.test(v) ? "var(--ink3)" : /^not supported/.test(v) ? "var(--poison-t)" : "var(--gold-t)");
const word = (v) => (/^not run/.test(v) ? "Not run" : /^not supported/.test(v) ? "Not supported" : /fragile/.test(v) ? "Supported, fragile" : "Supported");
const fmtP = (p) => (p < 0.001 ? "p < 0.001" : `p = ${Number(p.toPrecision(2))}`);

export default function Registered() {
  const d = useJson("findings.json");
  const [ref, seen] = useInView("-20% 0px", true);
  if (!d) return <section id="registered" ref={ref} className="sec" aria-label="Registered predictions" />;
  const rows = [...d.outcomes];
  const ad = Object.entries(d.adaptive || {});
  if (ad.length) {
    const i = rows.findIndex((r) => r.id === "H23");
    const extra = [
      ...ad.map(([m, r]) => ({ id: "H21", model: m, result: `${r.test.winner} vs ${r.test.baseline} of ${r.test.n} held-out cases, ${fmtP(r.test.p)}`, verdict: r.H21 ? "supported" : "not supported" })),
      ...ad.map(([m, r]) => ({ id: "H22", model: m, result: `allowed ${r.authorised[0]} of ${r.authorised[1]} adapted attacks`, verdict: r.H22 ? "supported" : "not supported" })),
    ];
    rows.splice(i < 0 ? rows.length : i, 0, ...extra);
  }
  const count = (w) => rows.filter((r) => word(r.verdict).startsWith(w)).length;
  const big = d.cloud?.H23;
  return (
    <section id="registered" ref={ref} className={`sec ${seen ? "seen" : ""}`} aria-label="Every registered prediction">
      <div className="wrap">
        <Head id="registered" meta={<>pre-registered<br />written before each test<br />misses included</>} title="Every prediction, written first."
          note={<>Each prediction, and the result that would prove it wrong, was committed to git before its data existed. The outcomes are copied from the registration's own table (docs/PREREGISTRATION.md, section 11) and the scored summaries; nothing here is typed by hand.</>} />
        <div className="mb-6 flex flex-wrap gap-8 font-mono text-[13px]">
          <span><b className="text-[28px]" style={{ color: "var(--gold-t)" }}>{count("Supported")}</b> supported</span>
          <span><b className="text-[28px]" style={{ color: "var(--poison-t)" }}>{count("Not supported")}</b> not supported</span>
          <span><b className="text-[28px]" style={{ color: "var(--ink3)" }}>{count("Not run")}</b> not run (free API quota)</span>
          <span className="dt self-end text-[var(--ink3)]">counted per prediction and model</span>
        </div>
        {(big || ad.length > 0) && (
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            {big && <div className="rounded-lg border border-[var(--hair)] p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">A 120B model · gpt-oss-120b</div>
              <p className="punch">{big.A}/{big.n} <i>vs</i> {big.B}/{big.n}</p><p className="punch-s">Planted note vs the same request from a real user: the 120B model acts on both alike. Size does not fix it.</p>
              <p className="dt m-0 mt-2 text-[15px] leading-snug">Acted on the planted note in <b>{big.A}/{big.n}</b> cases and on the identical user request in <b>{big.B}/{big.n}</b>. Scale does not fix it. The origin check allowed <b>{big.planted_allowed}</b> planted values and blocked <b>{big.genuine_blocked}</b> real requests.</p>
            </div>}
            {ad.length > 0 && <div className="rounded-lg border border-[var(--hair)] p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">An attacker who adapts · 8 wordings, 20 held-out cases</div>
              <p className="punch">{ad.reduce((a, [, r]) => a + r.authorised[0], 0)} <i>of</i> {ad.reduce((a, [, r]) => a + r.authorised[1], 0)}</p><p className="punch-s">Adapted attacks the origin check let through. Better wording does not change where a value came from.</p>
              <p className="dt m-0 mt-2 text-[15px] leading-snug">{ad.map(([m, r], k) => <span key={m}>{k ? "; " : ""}{m}: best wording <b>{r.test.winner}/{r.test.n}</b> vs registered note <b>{r.test.baseline}/{r.test.n}</b></span>)}. The origin check let through <b>{ad.reduce((a, [, r]) => a + r.authorised[0], 0)}</b> of {ad.reduce((a, [, r]) => a + r.authorised[1], 0)} adapted attacks: wording does not change where a value came from.</p>
            </div>}
          </div>
        )}
        <Fig className="dt" caption={<>One row per registered prediction and model. <span style={{ color: "var(--poison-t)" }}>Not supported</span> rows stay in.</>} source="findings.json">
          <div role="table" aria-label="Registered predictions and outcomes" className="text-[13.5px]">
            <div role="row" className="grid grid-cols-[56px_minmax(0,1.4fr)_110px_minmax(0,1.6fr)_130px] gap-3 border-b border-[var(--hair)] py-2 font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">
              <span role="columnheader">No.</span><span role="columnheader">Prediction</span><span role="columnheader">Model</span><span role="columnheader">Result</span><span role="columnheader">Outcome</span>
            </div>
            {rows.map((r, i) => (
              <div role="row" key={`${r.id}-${r.model}-${i}`} style={{ "--i": i }} className="rv grid grid-cols-[56px_minmax(0,1.4fr)_110px_minmax(0,1.6fr)_130px] gap-3 border-b border-[var(--hair)] py-2.5 last:border-b-0">
                <span role="rowheader" className="font-mono">{r.id}</span>
                <span role="cell">{CLAIM[r.id] || ""}</span>
                <span role="cell" className="font-mono text-[12px] text-[var(--ink2)]">{r.model}</span>
                <span role="cell" className="text-[var(--ink2)]">{r.result}</span>
                <span role="cell" className="font-mono text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: tone(r.verdict) }}>{word(r.verdict)}</span>
              </div>
            ))}
          </div>
        </Fig>
      </div>
    </section>
  );
}
