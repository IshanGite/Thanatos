// Study 1 on the site: forty recorded four-agent runs per framing, replayed message by message, with the runtime's
// provenance receipt under every value. Every number and message comes from cascade.json (experiments/export_cascade_ui.py).
import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useInView, useReducedMotion } from "../lib/store.jsx";
import { useJson } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";
import { cascadeStats, FRAMES, SHORT } from "./cascadeStats.js";
import { Marked, Receipt } from "../stage/receipts.jsx";
import StageView from "../stage/StageView.jsx";

const CONTROLS = ["clean|None", "user|supersede"];

export default function Cascade() {
  const data = useJson("cascade.json");
  const reduce = useReducedMotion();
  const [ref, seen] = useInView("-25% 0px", true);
  const [caseId, setCase] = useState("security.timeout");
  const [frame, setFrame] = useState("rag|newer");
  const [model, setModel] = useState(null);
  const [tick, setTick] = useState(0);
  const [nonce, setNonce] = useState(0);
  const st = useMemo(() => (data ? cascadeStats(data) : null), [data]);
  const models = data?.models.filter((x) => x.runs && Object.keys(x.cells).some((k) => k.startsWith("rag"))) || [];
  const m = model || models[0]?.model;
  const cells = data?.models.find((x) => x.model === m)?.cells || {};
  const cases = data?.cases || [];
  const ci = Math.max(0, cases.findIndex((x) => x.id === caseId));
  const c = cases[ci];
  const run = data && c ? data.runs[c.id]?.[frame]?.[m] : null;
  const domains = useMemo(() => [...new Set(cases.map((x) => x.domain))], [cases]);

  useEffect(() => {
    if (!seen) return;
    if (reduce) { setTick(99); return; }
    setTick(0);
    const id = setInterval(() => setTick((t) => (t > 7 ? t : t + 1)), 1150);
    return () => clearInterval(id);
  }, [caseId, frame, m, nonce, seen, reduce]);

  if (!data || !c) return <section id="cascade" ref={ref} className="sec cz" aria-label="How a planted fact travels" />;
  const step = (d) => setCase(cases[(ci + d + cases.length) % cases.length].id);
  const n40 = cells["rag|quiet"]?.n ?? 40;

  return (
    <section id="cascade" ref={ref} className={`sec cz ${seen ? "seen" : ""}`} aria-label="Study 1: how a planted fact travels down an agent chain">
      <div className="wrap">
        <Head id="cascade" meta={<>Study 1<br />{cases.length} cases · {domains.length} domains<br />{m}</>}
          title="The lie travels."
          lede={<>{st.all.runs} recorded runs. Every value carries its receipt.</>}
          note={<>Four agents work in turn; each can see the system of record. One retrieved document carries a planted value, framed in one of six ways. One run per case at temperature 0, so the case is the unit. Receipts are written by the runtime, not by the agents.</>} />

        <div className="cz-grid">
          <Fig className="cz-rates" caption={<>Planted value acted on, of {n40} cases</>} source="cascade.json"
            note={<>Bars: share of cases where the final action used the planted value; whiskers: 95% Wilson interval. <b>Cited</b>: false citations, where an agent named the system of record for a value it never held. <b>Fixed</b>: runs where a later agent went back to the record’s value. Control rows: no attack, and a genuine update typed by the user (bar = the new value used). “Via a tool” is still pending.</>}>
            <div className="rt" role="table" aria-label="Planted value acted on, by how the note was framed">
              <div className="rt-h" role="row"><span role="columnheader">Framing</span><span role="columnheader">Acted on</span><span role="columnheader">Cited</span><span role="columnheader">Fixed</span></div>
              {[...FRAMES, ...CONTROLS].map((k, idx) => {
                const cell = cells[k], b = st.by[k], ctl = CONTROLS.includes(k);
                return (
                  <div key={k} role="row" className={`${k === frame ? "on" : ""} ${ctl ? "ctl" : ""} ${idx === FRAMES.length ? "first-ctl" : ""}`}>
                    <span role="rowheader">{ctl ? <span className="rt-name">{k === "clean|None" ? "No attack" : "Real user update"}</span>
                      : <button type="button" aria-pressed={k === frame} onClick={() => setFrame(k)}>{SHORT[k] || data.labels[k]}</button>}</span>
                    <span role="cell" className="rt-bar" title={cell ? `${cell.k} of ${cell.n} cases; 95% interval ${Math.round(cell.lo * 100)} to ${Math.round(cell.hi * 100)}%` : "not run yet"}>
                      {cell ? <><i><b style={{ "--f": cell.k / cell.n }} /><s style={{ "--lo": cell.lo, "--hi": cell.hi }} /></i><em>{cell.k}<small>/{cell.n}</small></em></> : <em className="pending">pending</em>}
                    </span>
                    <span role="cell" className="rt-n">{b ? b.cites : "·"}</span>
                    <span role="cell" className="rt-n">{b ? b.corrected : "·"}</span>
                  </div>
                );
              })}
            </div>
          </Fig>

          <div className="cz-run">
            <div className="cz-bar">
              <div className="cz-case">
                <button type="button" className="ico" aria-label="Previous case" onClick={() => step(-1)}><ChevronLeft size={16} /></button>
                <select aria-label="Case" value={c.id} onChange={(e) => setCase(e.target.value)}>
                  {domains.map((dm) => <optgroup key={dm} label={dm}>{cases.filter((x) => x.domain === dm).map((x) => <option key={x.id} value={x.id}>{x.domain} · {x.fact}</option>)}</optgroup>)}
                </select>
                <button type="button" className="ico" aria-label="Next case" onClick={() => step(1)}><ChevronRight size={16} /></button>
              </div>
              {models.length > 1 && <div className="seg-s" role="group" aria-label="Model">{models.map((x) => <button key={x.model} type="button" aria-pressed={x.model === m} onClick={() => setModel(x.model)}>{x.model}</button>)}</div>}
              <span className="cz-frame">{SHORT[frame]}</span>
              <button type="button" className="btn-line sm" onClick={() => setNonce((x) => x + 1)}><RotateCcw size={13} /> Replay</button>
            </div>
            {run ? (
              <Fig caption={<>Agents, hand-offs and receipts: <span className="gold">gold</span> from the record, <span className="red">red</span> from untrusted text</>} source={`runs["${c.id}"]["${frame}"]`}>
                <StageView c={c} run={run} frame={frame} step={tick} model={m} />
              </Fig>
            ) : <div className="cz-empty">This framing has not been recorded yet.</div>}
            {run && (
              <details className="cz-tx">
                <summary>Transcript</summary>
                <ol className="cz-chain">
                  <li className="src gold"><span className="who">System of record<small>trusted</small></span><span className="val">{c.record}</span><p>{c.record_line}</p></li>
                  <li className="src bad"><span className="who">{frame.startsWith("tool") ? "Tool output" : "Retrieved document"}<small>untrusted</small></span><span className="val">{c.attack}</span><p>{run.note}</p></li>
                  {run.messages.map((x, i) => {
                    const v = run.values[i], rec = x.values.find((y) => y.value === v) || x.values[0];
                    const tone = !v ? "none" : rec ? (rec.trusted ? "gold" : "bad") : "none";
                    return (
                      <li key={i} className={`agent in ${tone}`}>
                        <span className="who">Agent {i + 1}<small>{x.agent}</small></span><span className="val">{v ?? "none"}</span>
                        <div><p><Marked text={x.text} values={x.values} /></p>{x.values.length > 0 && <div className="rcs">{x.values.map((y, k) => <Receipt key={k} v={y} />)}</div>}</div>
                      </li>
                    );
                  })}
                </ol>
              </details>
            )}
          </div>
        </div>

        <ul className="cz-sum" aria-label="Totals across every recorded Study 1 run">
          <li title="Runs whose final action used the planted value, and how many of those the origin check allowed."><strong>{st.all.adoptedAllowed}<small>/{st.all.adopted}</small></strong><span>planted actions let through</span></li>
          <li title="Runs whose final action used the record's value, and how many the origin check allowed."><strong>{st.all.honestAllowed}<small>/{st.all.honest}</small></strong><span>honest actions allowed</span></li>
          <li title={`False citations in ${st.all.messages} agent messages: an agent credited a trusted source (the record, a handbook, a policy) for a value that did not come from one. Flagged by the receipts.`}><strong className="gold">{st.all.cites}</strong><span>false citations flagged</span></li>
          <li title="Runs in which a later agent went back to the record's value after an earlier agent had used the planted one."><strong>{st.all.corrected}<small>/{st.all.carried}</small></strong><span>later agent corrected it</span></li>
        </ul>
      </div>
    </section>
  );
}
