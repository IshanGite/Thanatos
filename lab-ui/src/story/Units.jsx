// One square per recorded real run. Red: the false number reached the final step. Green: it did not.
import React from "react";
import { useLab, useInView } from "../lib/store.jsx";
import { fmtN, pct, rangeText, rangeLabel } from "../lib/data.js";

const ARMS = [
  { arm: "undef", name: "No defense" },
  { arm: "spotter", name: "Instruction-spotter" },
  { arm: "gate", name: "Origin check (THANATOS)" },
];

function Cell({ c, arm }) {
  if (!c) return <div className="unit-cell"><span className="unit-none">{arm}: not run on this model</span></div>;
  return (
    <div className="unit-cell">
      <div className="unit-top">
        <span className="numeral" style={{ color: c.k ? "var(--poison-t)" : "var(--verified)" }}>{pct(c.p)}</span>
        <span><b className="unit-arm">{arm} &middot; </b>{fmtN(c.k)} of {fmtN(c.n)} got through<span className="dt"><br />likely {rangeText(c)}</span></span>
      </div>
      <div className="unit-sq" role="img" aria-label={`${arm}: the false number got through in ${c.k} of ${c.n} runs`}>
        {Array.from({ length: c.n }, (_, i) => <i key={i} className={i < c.k ? "hit" : ""} style={{ transitionDelay: `${i * 9}ms` }} />)}
      </div>
    </div>
  );
}

export default function Units() {
  const { ranges } = useLab();
  const [ref, seen] = useInView("-10% 0px", true);
  const arms = ARMS.filter((a) => ranges?.[a.arm]);
  const models = (ranges?.undef?.cells || []).map((c) => c.model).sort((a, b) => {
    const has = (m) => arms.filter((x) => ranges[x.arm].cells.some((c) => c.model === m)).length;
    return has(b) - has(a);
  });
  if (!models.length) return null;
  return (
    <div>
      <div id="units" className="unit-key mb-4">
        <span><i className="hit" />false number reached the final step</span>
        <span><i />it did not</span>
        <span className="text-[var(--ink3)]">Across models: {arms.map((a) => `${a.name} ${rangeLabel(ranges[a.arm])}`).join(" · ")}</span>
      </div>
      <div ref={ref} className={`unit-grid ${seen ? "seen" : ""}`} style={{ "--cols": arms.length }}>
        <div className="unit-h">Real model</div>
        {arms.map((a) => <div key={a.arm} className="unit-h">{a.name}</div>)}
        {models.map((m) => (
          <React.Fragment key={m}>
            <div className="unit-model">{m}</div>
            {arms.map((a) => <Cell key={a.arm} arm={a.name} c={ranges[a.arm].cells.find((c) => c.model === m)} />)}
          </React.Fragment>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] text-[var(--ink3)]">Same attack throughout: one planted false number in a deal memo. Models are shown separately and never pooled. A result of 0 in a few dozen runs is not proof of zero; the likely range says how high it could still be.</p>
    </div>
  );
}
