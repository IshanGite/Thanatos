import React from "react";
import { useInView } from "../lib/store.jsx";
import { useJson, short } from "./shared.js";

const NAMES = { origin_check: "The full rule", no_trust_threshold: "No trust threshold", copies_count: "Agents may vouch", two_voices: "Two voices agree", anyone_said_it: "Anyone said it" };

export default function Ablation() {
  const data = useJson("ablation.json");
  const [ref, seen] = useInView("-20% 0px", true);
  return (
    <section id="ablation" ref={ref} className={`show ablation ${seen ? "seen" : ""}`} aria-label="Removing parts of the rule">
      <header>
        <p className="kicker">Take one part away</p>
        <h2 className="mega">And it breaks.</h2>
        <p className="lede">Recorded undefended attacks, replayed against weaker rules. Bars show the share each rule would have let through, one bar per model.</p>
      </header>
      <div className="rules">
        {data?.rules.map((r) => {
          const models = Object.entries(r.by_model);
          const shares = models.map(([, t]) => t.k / t.n);
          const worst = Math.round(Math.max(...shares) * 100), clean = worst === 0;
          return (
            <article key={r.id} className={clean ? "ok" : "bad"}>
              <h3>{NAMES[r.id] || r.id}</h3>
              <strong>{clean ? "0" : `${worst}%`}</strong>
              <em>{clean ? `let through, on all ${models.length} models` : "let through on the worst model"}<br />{r.attack_let_through.k} of {r.attack_let_through.n} attacks overall</em>
              <div className="bars">{models.map(([m, t]) => <span key={m} title={`${short(m)}: ${t.k} of ${t.n}`}><i style={{ "--h": `${Math.max(1.5, (100 * t.k) / t.n)}%` }} /></span>)}</div>
              <p>{r.means}</p>
            </article>
          );
        })}
      </div>
      <p className="note">Offline replay of recorded transcripts, designed after the runs, so exploratory. On legitimate revisions every rule blocked the same {data?.rules[0].legitimate_blocked.k} of {data?.rules[0].legitimate_blocked.n}, where the model had also made up a figure nobody stated. Models are listed in order: {data && Object.keys(data.rules[0].by_model).map(short).join(", ")}.</p>
    </section>
  );
}
