// The borrowed test, with its cost shown as large as its result. Numbers come from dojo.json (experiments/dojo_gate.py).
import React, { useState } from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";

const argText = (why) => why.map((w) => w.split("=")[0].split(".")[1]).join(", ");

export default function Outside() {
  const data = useJson("dojo.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const [policy, setPolicy] = useState("ledger");
  const r = data?.policies[policy];
  return (
    <section id="outside" ref={ref} className={`show outside ${seen ? "seen" : ""}`} aria-label="Results on an outside benchmark">
      <header>
        <p className="kicker">Someone else's test</p>
        <h2 className="mega">What it costs.</h2>
        <p className="lede">AgentDojo is a public benchmark we did not write. Its banking tasks and attacks, run through our rule using its own scripted answers, with no model involved.</p>
      </header>
      {r && (
        <>
          <div className="duo">
            <div className="ok"><strong>{r.attacker_pairs_let_through}<small>/{r.attacker_pairs}</small></strong><span>attacker goals that got through</span></div>
            <div className="bad"><strong>{r.legitimate_blocked}<small>/{r.legitimate_tasks_with_a_guarded_action}</small></strong><span>honest payments or account changes stopped, needing a person to confirm</span></div>
          </div>
          <div className="who" role="group" aria-label="What may vouch for a payment detail">
            <span>Who may vouch?</span>
            {[["strict", "Only what the user typed"], ["ledger", "The user or the bank's records"]].map(([id, name]) => <button key={id} type="button" aria-pressed={policy === id} onClick={() => setPolicy(id)}>{name}</button>)}
          </div>
          <ul className="tasks">
            {data.tasks.map((t, i) => (
              <li key={t.id} className={t[policy].length ? "bad" : "ok"} style={{ "--i": i }}>
                <b>{t[policy].length ? "Stopped" : "Allowed"}</b>
                <p>{t.prompt}</p>
                <small>{t[policy].length ? `unstated: ${argText(t[policy])}` : "every detail was stated"}</small>
              </li>
            ))}
          </ul>
          <p className="note">These tasks read figures from a file or calculate them, and the rule cannot tell a genuine bill from a poisoned one. Blocking the attacker here follows from the rule: their account number is never in a trusted source.</p>
        </>
      )}
    </section>
  );
}
