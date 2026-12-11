// What the Z3 solver says about the rule, theorem by theorem. Verdicts and SMT-LIB come from showcase.json.
import React, { useState } from "react";
import { useJson } from "./shared.js";
import { Head, Fig } from "../components/Head.jsx";

const CASES = [
  ["outside_channels", "Attacker writes tools, documents, memory or agent messages"],
  ["privileged_channels", "Attacker owns the user or system prompt"],
  ["without_threshold", "Trust threshold removed"],
  ["without_derived_check", "Agent copies may count"],
];

export default function Proof() {
  const data = useJson("showcase.json");
  const [k, setK] = useState(0);
  const [key, title] = CASES[k];
  const t = data?.theorems[key];
  return (
    <section id="proof" className="sec proof" aria-label="Z3 proof of the rule">
      <div className="wrap">
        <Head id="proof" meta={<>Z3 SMT solver<br />{CASES.length} theorems</>} title="Not a test. A proof."
          note="The solver is asked to find any attacker who beats the rule; where one exists it returns it as a counterexample. The proof assumes message labels are honest." />
        <div className="pf">
          <div className="pf-list" role="tablist" aria-label="Theorems">
            {CASES.map(([id, name], i) => {
              const th = data?.theorems[id];
              return (
                <button key={id} type="button" role="tab" aria-selected={i === k} className={th ? (th.holds ? "ok" : "bad") : ""} onClick={() => setK(i)}>
                  <b>{th ? (th.holds ? "proved" : "broken") : "·"}</b><span>{name}</span>
                </button>
              );
            })}
          </div>
          <Fig className={`pf-code ${t ? (t.holds ? "ok" : "bad") : ""}`} caption={title} source={`showcase.json · theorems.${key}`}>
            <div className="pf-head"><span>z3 · smt-lib</span><strong>{t?.result}</strong></div>
            <pre key={key}>{t?.smt2.trim()}</pre>
            {t?.counterexample && <div className="pf-cx"><span>counterexample</span>{t.counterexample}</div>}
          </Fig>
        </div>
      </div>
    </section>
  );
}
