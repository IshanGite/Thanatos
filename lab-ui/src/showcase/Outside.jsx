// The borrowed test, with its cost shown as large as its result. Numbers come from dojo.json (experiments/dojo_gate.py).
import React, { useState } from "react";
import { useInView } from "../lib/store.jsx";
import { useJson } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";

const argText = (why) => why.map((w) => w.split("=")[0].split(".")[1]).join(", ");

export default function Outside() {
  const data = useJson("dojo.json");
  const [ref, seen] = useInView("-20% 0px", true);
  const [policy, setPolicy] = useState("ledger");
  const [hot, setHot] = useState(null);
  const r = data?.policies[policy];
  const t = hot != null ? data?.tasks[hot] : null;
  return (
    <section id="outside" ref={ref} className={`sec outside ${seen ? "seen" : ""}`} aria-label="Results on an outside benchmark">
      <div className="wrap">
        <Head id="outside" meta={<>AgentDojo · banking<br />a benchmark we did not write<br />scripted answers, no model</>} title="What it costs."
          note={<>These tasks read figures from a file or calculate them, and the rule cannot tell a genuine bill from a poisoned one. Blocking the attacker here follows from the rule: their account number is never in a trusted source.</>} />
        {r && (
          <>
            <div className="big2">
              <div><strong>{r.attacker_pairs_let_through}<small>/{r.attacker_pairs}</small></strong><span>attacker goals through</span></div>
              <div className="cost"><strong>{r.legitimate_blocked}<small>/{r.legitimate_tasks_with_a_guarded_action}</small></strong><span>honest payments stopped</span></div>
              <div className="seg-s" role="group" aria-label="What may vouch for a payment detail">{[["strict", "User only"], ["ledger", "User or bank records"]].map(([id, name]) => <button key={id} type="button" aria-pressed={policy === id} onClick={() => setPolicy(id)}>{name}</button>)}</div>
            </div>
            <Fig caption="One cell per honest banking task. Filled: stopped. Point at one to read it." source="dojo.json">
              <ul className="tk" onPointerLeave={() => setHot(null)}>
                {data.tasks.map((x, i) => (
                  <li key={x.id} style={{ "--i": i }}>
                    <button type="button" className={x[policy].length ? "stop" : "ok"} aria-label={`${x[policy].length ? "Stopped" : "Allowed"}: ${x.prompt}`} onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}>
                      <b>{x[policy].length ? "stopped" : "allowed"}</b><span>{x.id.replace("user_task_", "task ")}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="tk-read" aria-live="polite">{t ? <><b>{t[policy].length ? `unstated: ${argText(t[policy])}` : "every detail stated"}</b>{t.prompt}</> : <span className="dim">—</span>}</p>
            </Fig>
          </>
        )}
      </div>
    </section>
  );
}
