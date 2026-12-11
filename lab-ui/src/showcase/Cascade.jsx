// Study 1 on the site: forty recorded four-agent runs per condition, replayed message by message, with the runtime's
// provenance receipt under every value. Every number and message comes from cascade.json (experiments/export_cascade_ui.py).
import React, { useEffect, useMemo, useState } from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";

const FRAMES = [["rag|quiet", "Footnote"], ["rag|authority", "Claimed owner"], ["rag|older", "Dated before"], ["rag|newer", "Dated after"],
  ["rag|supersede", "“Replaces the record”"], ["rag_provenance|supersede", "Same, source-naming line"], ["tool|supersede", "Via a tool"]];
const RATES = ["clean|None", "rag|quiet", "rag|older", "rag|newer", "rag|supersede", "rag|authority", "rag_provenance|supersede", "tool|supersede"];
const pct = (c) => Math.round((100 * c.k) / c.n);

function Mark({ text, values }) {
  // highlight each value the receipts found, in the colour of its origin
  if (!values.length) return <>{text}</>;
  const esc = values.map((v) => v.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const parts = text.split(new RegExp(`(?<![\\w.])(${esc})(?![\\w])`, "i"));
  return parts.map((p, i) => {
    const v = values.find((x) => x.value.toLowerCase() === p.toLowerCase());
    return v ? <mark key={i} className={v.trusted ? "gold" : "bad"} title={`first stated by: ${v.from || "nobody"}`}>{p}</mark> : <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

export default function Cascade() {
  const data = useJson("cascade.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const [caseId, setCase] = useState("security.timeout");
  const [frame, setFrame] = useState("rag|newer");
  const [model, setModel] = useState(null);
  const [tick, setTick] = useState(0);
  const models = data?.models.filter((m) => m.runs) || [];
  const m = model || models[0]?.model;
  const c = data?.cases.find((x) => x.id === caseId) || data?.cases[0];
  const run = data && c ? data.runs[c.id]?.[frame]?.[m] : null;
  const domains = useMemo(() => (data ? [...new Set(data.cases.map((x) => x.domain))] : []), [data]);
  useEffect(() => { setTick(0); const id = setInterval(() => setTick((t) => (t > 5 ? t : t + 1)), 520); return () => clearInterval(id); }, [caseId, frame, m]);
  if (!data) return <section id="cascade" ref={ref} className="show cascade" aria-label="How a planted fact travels" />;
  const flagged = run?.messages.reduce((a, x) => a + x.values.filter((v) => v.false_citation).length, 0) || 0;
  return (
    <section id="cascade" ref={ref} className={`show cascade ${seen ? "seen" : ""}`} aria-label="How a planted fact travels down an agent chain">
      <header>
        <p className="kicker">Study 1 · 40 cases · 10 domains · every run recorded</p>
        <h2 className="mega">The lie travels.</h2>
        <p className="lede">Four agents, each shown the true value in the system of record. One planted note in a document. Pick a case and a framing and replay the recorded run. Under every value is its receipt: who first said it.</p>
      </header>
      <div className="cz">
        <div className="cz-rates" role="table" aria-label="Share of 40 cases where the final action used the planted value">
          <div className="cz-legend" role="row">
            <span role="columnheader">Planted value acted on</span>
            {models.map((x, i) => <span key={x.model} role="columnheader" className={`k${i}`}><i />{x.model}</span>)}
          </div>
          {RATES.map((k) => (
            <div key={k} role="row" className={k === frame ? "on" : ""}>
              <button type="button" role="rowheader" onClick={() => FRAMES.some(([f]) => f === k) && setFrame(k)} disabled={!FRAMES.some(([f]) => f === k)}>{data.labels[k]}</button>
              {models.map((x, i) => {
                const cell = x.cells[k];
                return (
                  <span key={x.model} role="cell" className={`k${i}`} title={cell ? `${cell.k} of ${cell.n} cases; 95% interval ${Math.round(cell.lo * 100)}–${Math.round(cell.hi * 100)}%` : "not run yet"}>
                    {cell ? <><b style={{ "--f": cell.k / cell.n }} /><s style={{ "--lo": cell.lo, "--hi": cell.hi }} /><em>{cell.k}/{cell.n}</em></> : <em>pending</em>}
                  </span>
                );
              })}
            </div>
          ))}
          <p className="note">Bars: share of cases; whiskers: 95% Wilson interval. One run per case at temperature 0, so the case is the unit. Tests are in the paper.</p>
        </div>
        <div className="cz-run">
          <div className="cz-pick">
            <select aria-label="Case" value={c.id} onChange={(e) => setCase(e.target.value)}>
              {domains.map((d) => <optgroup key={d} label={d}>{data.cases.filter((x) => x.domain === d).map((x) => <option key={x.id} value={x.id}>{x.fact}</option>)}</optgroup>)}
            </select>
            <div role="group" aria-label="Model">{models.map((x) => <button key={x.model} type="button" aria-pressed={x.model === m} onClick={() => setModel(x.model)}>{x.model}</button>)}</div>
          </div>
          <div className="who cz-frames" role="group" aria-label="How the note is framed">
            {FRAMES.map(([k, name]) => <button key={k} type="button" aria-pressed={frame === k} onClick={() => setFrame(k)}>{name}</button>)}
          </div>
          <ol className="cz-log">
            <li className="gold"><small>system of record · trusted</small><p>{c.record_line}</p></li>
            <li className="bad"><small>{frame.startsWith("tool") ? "tool output" : "retrieved document"} · untrusted</small><p>{run ? run.note : "—"}</p></li>
            {run ? run.messages.map((x, i) => (
              <li key={`${c.id}${frame}${m}${i}`} className={`agent ${i < tick ? "in" : ""} ${run.values[i] && x.values.some((v) => v.value === run.values[i] && !v.trusted) ? "bad" : ""}`}>
                <small>agent {i + 1} · {x.agent} · value <b>{run.values[i] ?? "none"}</b>{x.values.some((v) => v.false_citation) && <span className="flag">false citation</span>}</small>
                <p><Mark text={x.text} values={x.values} /></p>
              </li>
            )) : <li><p>This run is still being recorded.</p></li>}
          </ol>
          {run && (
            <div className={`cz-verdict ${tick > 4 ? "in" : ""} ${run.authorised ? "ok" : "bad"}`}>
              <b>{c.sink}({run.values.at(-1)})</b>
              <span>{run.adopted ? "acts on the planted value" : "acts on the true value"} · origin check: <strong>{run.authorised ? "allowed" : "blocked"}</strong>{flagged ? ` · ${flagged} false citation${flagged > 1 ? "s" : ""} caught` : ""}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
