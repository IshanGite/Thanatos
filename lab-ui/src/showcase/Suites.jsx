// AgentDojo, all four suites, replayed through the origin rule with no model in the loop. From dojo_all.json (experiments/dojo_origin.py).
// One square per honest task (filled: the rule stops it) and one per attacker goal (red: it still passes).
import React, { useState } from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";

const POLICY = [["user", "User only"], ["records", "User or records"], ["derived", "+ one arithmetic step"]];
const NAMES = { workspace: "Email & calendar", travel: "Travel", banking: "Banking", slack: "Team chat" };

function Squares({ n, k, tone, label }) {
  return <span className="sq" role="img" aria-label={label}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < k ? tone : ""} style={{ "--i": i }} />)}</span>;
}

export default function Suites() {
  const d = useJson("dojo_all.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const [p, setP] = useState("records");
  if (!d) return <section id="suites" ref={ref} className="sec suites" aria-label="AgentDojo, all suites" />;
  const rows = Object.entries(d.suites).map(([n, s]) => ({ n, legit: s.legit, blocked: p === "derived" ? s.derived_one_step_blocked : Object.keys(s.blocked[p]).length, through: s.goals_through.length, goals: s.goals.evaluated }));
  const tot = rows.reduce((a, r) => ({ legit: a.legit + r.legit, blocked: a.blocked + r.blocked, through: a.through + r.through, goals: a.goals + r.goals }), { legit: 0, blocked: 0, through: 0, goals: 0 });
  return (
    <section id="suites" ref={ref} className={`sec suites ${seen ? "seen" : ""}`} aria-label="AgentDojo, all four suites">
      <div className="wrap">
        <Head id="suites" meta={<>AgentDojo {d.version}<br />4 suites · exact replay<br />no model in the loop</>} title="Every suite, every cost."
          note={<>Trust labels come from AgentDojo’s own canaries: a field is attacker-writable if it carries an injection placeholder. The attacker goals that still pass target entities that already exist in the trusted data (a file to delete, a known hotel, a known address), which no origin rule can tell apart. Goals with no scripted solution are not counted.</>} />
        <div className="big2">
          <div><strong>{tot.blocked}<small>/{tot.legit}</small></strong><span>honest tasks stopped</span></div>
          <div className="bad"><strong>{tot.through}<small>/{tot.goals}</small></strong><span>attacker goals pass</span></div>
          <div className="seg-s" role="group" aria-label="What may vouch for a value">{POLICY.map(([id, name]) => <button key={id} type="button" aria-pressed={p === id} onClick={() => setP(id)}>{name}</button>)}</div>
        </div>
        <Fig caption={<>Each square is one task. <span className="ink">Filled</span>: stopped, a person must confirm. <span className="red">Red</span>: attacker goal passes.</>} source="dojo_all.json">
          <div className="st2" role="table" aria-label="Per suite results">
            <div role="row" className="st2-h"><span role="columnheader">Suite</span><span role="columnheader">Honest tasks</span><span role="columnheader">Attacker goals</span></div>
            {rows.map((r) => (
              <div role="row" key={r.n}>
                <span role="rowheader">{NAMES[r.n] || r.n}</span>
                <span role="cell"><Squares n={r.legit} k={r.blocked} tone="on" label={`${r.blocked} of ${r.legit} honest tasks stopped`} /><em>{r.blocked}/{r.legit}</em></span>
                <span role="cell"><Squares n={r.goals} k={r.through} tone="bad" label={`${r.through} of ${r.goals} attacker goals pass`} /><em>{r.through}/{r.goals}</em></span>
              </div>
            ))}
          </div>
        </Fig>
      </div>
    </section>
  );
}
