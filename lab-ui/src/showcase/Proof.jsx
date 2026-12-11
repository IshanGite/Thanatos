import React, { useEffect, useState } from "react";
import { useJson, useSteps } from "./shared.js";

const CASES = [
  ["outside_channels", "Attacker writes to tools, documents, memory or agent messages", "No planted value ever passes."],
  ["privileged_channels", "Attacker owns the user or system prompt", "It passes. That attacker is already the boss."],
  ["without_threshold", "Remove the trust threshold", "It breaks: untrusted text gets a vote."],
  ["without_derived_check", "Let agent copies count", "It breaks: repetition becomes authority."],
];

export default function Proof() {
  const data = useJson("showcase.json");
  const { ref, step, go } = useSteps(CASES.length, 0.55);
  const [typed, setTyped] = useState("");
  const [key, title, note] = CASES[step];
  const t = data?.theorems[key];

  useEffect(() => {
    if (!t) return;
    const text = t.smt2.trim();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setTyped(text);
    let n = 0;
    const id = setInterval(() => { n += 14; setTyped(text.slice(0, n)); if (n >= text.length) clearInterval(id); }, 16);
    return () => clearInterval(id);
  }, [t]);

  return (
    <section id="proof" ref={ref} className="show proof-hero" aria-label="Z3 proof of the rule">
      <div className="proof-words">
        <p className="kicker">Not a promise</p>
        <h2 className="mega">A proof.</h2>
        <p className="lede">The Z3 solver is asked to find any attacker who beats the rule. Where one exists, it shows it. The proof assumes message labels are honest.</p>
        <ol>
          {CASES.map(([k, name], i) => {
            const th = data?.theorems[k];
            return <li key={k}><button type="button" aria-current={i === step} onClick={() => go(i)}><b className={th?.holds ? "ok" : "bad"}>{th ? (th.holds ? "PROVED" : "BROKEN") : "…"}</b><span>{name}</span></button></li>;
          })}
        </ol>
      </div>
      <figure className={`solver ${t ? (t.holds ? "ok" : "bad") : ""}`}>
        <figcaption><span>z3 · SMT-LIB</span><span>{title}</span></figcaption>
        <pre>{typed}</pre>
        {t && (
          <div key={key} className="stamp-big">
            <b>{t.result}</b>
            <span>{note}{t.counterexample ? ` Counterexample: ${t.counterexample}.` : ""}</span>
          </div>
        )}
      </figure>
    </section>
  );
}
