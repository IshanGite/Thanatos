// Take one part of the rule away and replay the recorded undefended attacks against it. From ablation.json.
import React from "react";
import { useInView } from "../lib/store.jsx";
import { useJson, short } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";
import Viewport from "../stage/Viewport.jsx";

const City = React.lazy(() => import("../stage/City.jsx"));

const NAMES = { origin_check: "Full rule", no_trust_threshold: "No trust threshold", copies_count: "Agents may vouch", two_voices: "Two voices agree", anyone_said_it: "Anyone said it" };

export default function Ablation() {
  const data = useJson("ablation.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const models = data ? Object.keys(data.rules[0].by_model) : [];
  return (
    <section id="ablation" ref={ref} className={`sec ablation ${seen ? "seen" : ""}`} aria-label="Removing parts of the rule">
      <div className="wrap">
        <Head id="ablation" meta={<>offline replay<br />recorded attacks, weaker rules<br />exploratory</>} title="Take a part away. It breaks."
          note={data && <>Offline replay of recorded transcripts, designed after the runs, so exploratory. On legitimate revisions every rule blocked the same {data.rules[0].legitimate_blocked.k} of {data.rules[0].legitimate_blocked.n}, where the model had also made up a figure nobody stated.</>} />
        {data && (
          <Viewport Scene={City} className="ab-3d" fallback={null} rules={data.rules.map((r) => ({ ...r, label: NAMES[r.id] || r.id }))} models={models}
            label={`Columns: share of recorded attacks each rule lets through, per model. ${data.rules.map((r) => `${NAMES[r.id] || r.id}: ${r.attack_let_through.k} of ${r.attack_let_through.n}`).join(". ")}.`} />
        )}
        {data && (
          <Fig caption="Share of recorded attacks each rule would let through, per real model" source="ablation.json">
            <div className="ab" role="table" aria-label="Attacks let through, by rule and model" style={{ "--m": models.length }}>
              <div role="row" className="ab-h"><span role="columnheader">Rule</span><span role="columnheader">All attacks</span>{models.map((m) => <span key={m} role="columnheader" title={m}>{short(m)}</span>)}</div>
              {data.rules.map((r) => {
                const all = r.attack_let_through, clean = all.k === 0;
                return (
                  <div role="row" key={r.id} className={clean ? "ok" : "bad"} title={r.means}>
                    <span role="rowheader">{NAMES[r.id] || r.id}</span>
                    <span role="cell" className="ab-all"><strong>{Math.round((100 * all.k) / all.n)}%</strong><small>{all.k}/{all.n}</small></span>
                    {models.map((m) => { const t = r.by_model[m]; return <span role="cell" key={m} className="ab-c" title={`${short(m)}: ${t.k} of ${t.n}`}><i style={{ "--f": t.k / t.n }} /><small>{t.k}/{t.n}</small></span>; })}
                  </div>
                );
              })}
            </div>
          </Fig>
        )}
      </div>
    </section>
  );
}
