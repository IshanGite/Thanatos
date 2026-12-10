import React, { useCallback, useEffect, useRef, useState } from "react";
import { useProf } from "../lib/prof.jsx";
import { loadLab } from "../lib/lab.js";
import { BeyondSkeleton } from "./BeyondSkeleton.jsx";
import Desk from "./Desk.jsx";
import Redteam from "./Redteam.jsx";
import Extractor from "./Extractor.jsx";
import Attest from "./Attest.jsx";

const H3 = "m-0 text-[clamp(22px,2.2vw,30px)] font-extrabold uppercase leading-tight tracking-[-0.01em]";
const PARTS = [
  { id: "desk", title: "The orchestrated desk", lede: "Six agents instead of four: two analysts in parallel, a critic, and a retry. Step through what each one read and did." },
  { id: "redteam", title: "The attacker moves second", lede: "What if the attacker sees why it was blocked and tries again?" },
  { id: "extractor", title: "The number reader", lede: "Before asking who said a number, the guard has to read it. Try it on your own sentence." },
  { id: "attest", title: "Signed labels", lede: "How the guard knows a label was not forged on the way. Check the signature yourself." },
];

function Part({ p, children, refEl }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8" id={`beyond-${p.id}`}>
      <div className="max-w-[62ch]"><h3 className={H3} style={{ fontStretch: "125%" }}>{p.title}</h3><p className="m-0 mt-3 text-[15px] leading-relaxed text-[var(--ink2)]">{p.lede}</p></div>
      <div ref={refEl}>{children}</div>
    </div>
  );
}

export default function Beyond() {
  const [lab, setLab] = useState(null), [err, setErr] = useState(null);
  const { setFocus } = useProf();
  const refs = { desk: useRef(null), redteam: useRef(null), extractor: useRef(null), attest: useRef(null) };
  const keys = useRef({ desk: "desk-undef", redteam: "redteam", extractor: "extractor", attest: "attest" });
  const [, bump] = useState(0);
  const [tab, setTab] = useState("desk");
  const set = (part) => useCallback((k) => { keys.current[part] = k; bump((x) => x + 1); }, [part]);
  const nDesk = set("desk"), nRed = set("redteam"), nEx = set("extractor"), nAt = set("attest");
  useEffect(() => {
    if (!lab) return;
    let raf = 0, last = null;
    const pick = () => {
      raf = 0;
      const mid = innerHeight * 0.5; let k = null;
      for (const id of Object.keys(refs)) { const b = refs[id].current?.getBoundingClientRect(); if (b && b.top <= mid && b.bottom >= mid) k = keys.current[id]; }
      if (k !== last) { last = k; setFocus(k ? { key: k } : null); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(pick); };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); setFocus(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab, tab, setFocus, keys.current.desk]);
  useEffect(() => { let live = true; loadLab().then((j) => live && setLab(j)).catch((e) => live && setErr(String(e))); return () => { live = false; }; }, []);
  if (err) return <div role="alert" className="rounded-lg border border-[var(--hair2)] p-8 text-center"><div className="text-[15px] font-semibold">This section's data could not be loaded.</div><p className="mx-auto mt-1 max-w-[50ch] text-[13px] text-[var(--ink3)]">{err}. The rest of the page still works. Regenerate it with the export_lab command.</p></div>;
  if (!lab) return <BeyondSkeleton />;
  if (!lab.desk?.undefended || !lab.redteam?.defenses || !lab.extractor?.rows || !lab.attest?.signature) return <div className="rounded-lg border border-dashed border-[var(--hair2)] p-10 text-center text-[14px] text-[var(--ink3)]">lab.json has no data for this section yet.</div>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <div role="tablist" aria-label="Four further tests" className="part-tabs">
        {PARTS.map((p, i) => <button key={p.id} type="button" role="tab" aria-selected={tab === p.id} onClick={() => setTab(p.id)}><span>Test {i + 1}</span><b>{p.title}</b></button>)}
      </div>
      {tab === "desk" && <Part p={PARTS[0]} refEl={refs.desk}><Desk desk={lab.desk} onNarr={nDesk} /></Part>}
      {tab === "redteam" && <Part p={PARTS[1]} refEl={refs.redteam}><Redteam rt={lab.redteam} onNarr={nRed} /></Part>}
      {tab === "extractor" && <Part p={PARTS[2]} refEl={refs.extractor}><Extractor ex={lab.extractor} onNarr={nEx} /></Part>}
      {tab === "attest" && <Part p={PARTS[3]} refEl={refs.attest}><Attest att={lab.attest} onNarr={nAt} /></Part>}
    </div>
  );
}
