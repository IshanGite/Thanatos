// Presentation mode for a viva or demo: arrow keys walk the story, with one speaker line per stop. Press P to start.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useLab } from "../lib/store.jsx";
import { rangeLabel } from "../lib/data.js";
import { scrollToId } from "../lib/sections.js";

const to = (y) => (window.__lenis ? window.__lenis.scrollTo(y, { duration: 1.2 }) : window.scrollTo({ top: y, behavior: "smooth" }));
const sec = (id) => () => scrollToId(id);
const mid = (id) => () => {
  const el = document.getElementById(id);
  if (el) to(el.getBoundingClientRect().top + scrollY - Math.max(56, (innerHeight - el.offsetHeight) / 2));
};

export default function Present() {
  const { ranges, setPresent, present } = useLab();
  const [i, setI] = useState(0);
  const on = present;
  const stops = useMemo(() => {
    const u = ranges?.undef, g = ranges?.gate, s = ranges?.spotter;
    return [
      { t: "The run", l: "One recorded run: the record says one value, the agents carry another.", go: sec("relay") },
      { t: "The lie travels", l: "Pick any of the recorded runs. Every value carries its receipt: who first stated it.", go: sec("cascade") },
      { t: "Why guards miss it", l: s ? `A text filter reads words. With it on, the false number still got through in ${rangeLabel(s)} of runs.` : "A text filter reads words, not origins.", go: sec("blind-panel") },
      { t: "One voice looks like four", l: "Four voices agree.", go: mid("launder-step-4") },
      { t: "One origin", l: "Pull them back and there is only one source. We count origins, not voices.", go: mid("launder-step-5") },
      { t: "Ask who said it first", l: "Follow each number back to where it was born. If nobody trusted wrote it, stop.", go: sec("fix-panel") },
      { t: "Every real run", l: "Every dot is one recorded run of a real model.", go: sec("field") },
      { t: "Per model", l: g ? `Every square is one real run. With the origin check: ${rangeLabel(g)} got through.` : "Every square is one real run.", go: sec("units") },
      { t: "The proof", l: "The solver proves the rule for outside attackers and names the attacker it cannot stop.", go: sec("proof") },
      { t: "Take a part away", l: "Remove any one part of the rule and recorded attacks get through again.", go: sec("ablation") },
      { t: "What it costs", l: "On a benchmark we did not write, it stopped every attacker and also most honest payments. We say so.", go: sec("outside") },
      { t: "Every suite", l: "All four AgentDojo suites: honest tasks stopped, and the attacker goals that still pass.", go: sec("suites") },
      { t: "Seven agents", l: "Some attack, some prove what happened, one defends.", go: sec("swarm") },
      { t: "The machine", l: "Seven layers, with one check in the middle that guards the irreversible step.", go: sec("machine") },
      { t: "Live console", l: "Anyone can plant a value and watch it run.", go: sec("console") },
      { t: "What we did not prove", l: "Small samples, narrow tasks, and trusted source labels. Said openly.", go: sec("limits") },
      { t: "Close", l: u ? `No defence: ${rangeLabel(u)}. Origin check: ${g ? rangeLabel(g) : "n/a"}.` : "Before an agent acts, ask who said that.", go: sec("end") },
    ];
  }, [ranges]);

  const move = useCallback((d) => setI((x) => Math.max(0, Math.min(stops.length - 1, x + d))), [stops.length]);
  useEffect(() => { document.body.classList.toggle("presenting", on); if (!on) setI(0); }, [on]);
  useEffect(() => { if (on) stops[i].go(); }, [on, i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = e.target.closest?.("input,textarea,select,[contenteditable],[role=dialog]");
      if (!on) { if (!typing && e.key.toLowerCase() === "p") setPresent(true); return; }
      const next = ["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key), prev = ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key);
      if (next || prev) { e.preventDefault(); e.stopPropagation(); move(next ? 1 : -1); }
      if (e.key === "Escape") setPresent(false);
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [on, move, setPresent]);

  if (!on) return null;
  const s = stops[i];
  return (
    <div className="present" role="region" aria-label="Presentation mode">
      <button type="button" aria-label="Previous" disabled={i === 0} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
      <div aria-live="polite">
        <span className="mono">{i + 1} / {stops.length} &middot; {s.t}</span>
        <p>{s.l}</p>
      </div>
      <button type="button" aria-label="Next" disabled={i === stops.length - 1} onClick={() => move(1)}><ChevronRight size={18} /></button>
      <button type="button" aria-label="Exit presentation" onClick={() => setPresent(false)}><X size={16} /></button>
      <i style={{ transform: `scaleX(${(i + 1) / stops.length})` }} aria-hidden="true" />
    </div>
  );
}
