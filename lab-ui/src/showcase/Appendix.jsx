// The longer material, kept whole but folded so the main story stays short. Any jump to one of its parts opens it.
import React, { useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Plus, Minus } from "lucide-react";
import { APPENDIX, OPEN_EVENT, scrollToId } from "../lib/sections.js";

const LINES = {
  why: ["Why it matters", "A person used to stand between the words and the action"],
  world: ["It has happened to money", "Three cited events, with how far each analogy goes"],
  problem: ["A recorded run", "What each of four agents passed on"],
  demo: ["Replay and sandbox", "Replay recorded runs, or label messages yourself"],
  inside: ["See inside", "The harness, tool by tool (simulated)"],
  beyond: ["Beyond the chain", "Teams of agents, adaptive attackers, signed labels"],
  how: ["More evidence", "Cost, fading along the chain, seals"],
};
const linked = () => typeof location !== "undefined" && (/#try=/.test(location.hash) || APPENDIX.includes(location.hash.slice(1)));

export default function Appendix({ children }) {
  const [open, setOpen] = useState(linked);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const on = (e) => { setOpen(true); setTarget(e.detail); };
    addEventListener(OPEN_EVENT, on);
    return () => removeEventListener(OPEN_EVENT, on);
  }, []);
  useEffect(() => {
    // twice: the opened parts keep growing for a moment, and the smooth scroller has to learn the new page height
    const settle = () => { ScrollTrigger.refresh(); window.__lenis?.resize(); if (target) scrollToId(target); };
    const first = setTimeout(settle, 300), last = setTimeout(() => { settle(); if (target) setTarget(null); }, 1600);
    return () => { clearTimeout(first); clearTimeout(last); };
  }, [open, target]);

  return (
    <>
      <section id="more" className="sec more">
        <div className="wrap">
          <header className="hd">
            <div className="hd-m"><span className="hd-n">A</span><span className="hd-meta">Appendix<br />{APPENDIX.length} parts, folded</span></div>
            <div className="hd-t"><h2>Go deeper.</h2><p className="lede">The longer material, kept whole. Opening any part unfolds all of it.</p></div>
          </header>
          <ol className="toc">
            {APPENDIX.map((id, i) => <li key={id}><button type="button" onClick={() => scrollToId(id)}><span className="toc-n">A{i + 1}</span><b>{LINES[id][0]}</b><span>{LINES[id][1]}</span></button></li>)}
          </ol>
          <button type="button" className="btn-line sm fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <Minus size={14} /> : <Plus size={14} />} {open ? "Fold it away" : "Open all of it"}</button>
        </div>
      </section>
      {open && children}
    </>
  );
}
