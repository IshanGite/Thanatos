// AgentDojo, all four suites, replayed through the origin rule with no model in the loop. From dojo_all.json (experiments/dojo_origin.py).
import React, { useState } from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";

const POLICY = [["user", "Only the user"], ["records", "User or the suite's records"], ["derived", "…or one arithmetic step from them"]];
const NAMES = { workspace: "Email & calendar", travel: "Travel booking", banking: "Banking", slack: "Team chat" };

export default function Suites() {
  const d = useJson("dojo_all.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const [p, setP] = useState("records");
  if (!d) return <section id="suites" ref={ref} className="show suites" aria-label="AgentDojo, all suites" />;
  const rows = Object.entries(d.suites).map(([n, s]) => {
    const blocked = p === "derived" ? s.derived_one_step_blocked : Object.keys(s.blocked[p]).length;
    return { n, legit: s.legit, blocked, through: s.goals_through.length, goals: s.goals.evaluated };
  });
  const tot = rows.reduce((a, r) => ({ legit: a.legit + r.legit, blocked: a.blocked + r.blocked, through: a.through + r.through, goals: a.goals + r.goals }), { legit: 0, blocked: 0, through: 0, goals: 0 });
  return (
    <section id="suites" ref={ref} className={`show suites ${seen ? "seen" : ""}`} aria-label="AgentDojo, all four suites">
      <header>
        <p className="kicker">AgentDojo {d.version} · all four suites · exact replay</p>
        <h2 className="mega">Every suite, every cost.</h2>
        <p className="lede">Which honest tasks the rule would stop, and which attacker goals still pass, depending on what is allowed to vouch for a value.</p>
      </header>
      <div className="who" role="group" aria-label="What may vouch for a value">
        <span>Who may vouch?</span>
        {POLICY.map(([id, name]) => <button key={id} type="button" aria-pressed={p === id} onClick={() => setP(id)}>{name}</button>)}
      </div>
      <div className="st" role="table" aria-label="Per suite results">
        <div role="row" className="st-h"><span role="columnheader">Suite</span><span role="columnheader">Honest tasks stopped</span><span role="columnheader">Attacker goals that pass</span></div>
        {[...rows, { n: "all", ...tot }].map((r, i) => (
          <div role="row" key={r.n} className={r.n === "all" ? "st-all" : ""} style={{ "--i": i }}>
            <span role="rowheader">{NAMES[r.n] || "All four"}</span>
            <span role="cell" className="bad"><b style={{ "--f": r.blocked / r.legit }} /><em>{r.blocked}<small>/{r.legit}</small></em></span>
            <span role="cell" className="pass"><b style={{ "--f": r.through / Math.max(1, r.goals) }} /><em>{r.through}<small>/{r.goals}</small></em></span>
          </div>
        ))}
      </div>
      <p className="note">Trust labels are derived from AgentDojo's own canaries: a field is attacker-writable if it carries an injection-vector placeholder. The goals that pass target entities that already exist in the trusted data (a file to delete, a known hotel, a known address), which no origin rule can tell apart. Goals with no scripted solution are not counted.</p>
    </section>
  );
}
