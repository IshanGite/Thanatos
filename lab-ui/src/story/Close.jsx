// The closing screen: the one sentence to remember, the three things that were shown, and who built it.
import React from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { useLab, useInView } from "../lib/store.jsx";
import { rangeLabel } from "../lib/data.js";
import { scrollToId } from "../lib/sections.js";
import { Mark } from "../brand/Logo.jsx";

export default function Close() {
  const { ranges } = useLab();
  const [ref, seen] = useInView("-30% 0px", true);
  if (!ranges?.undef) return null;
  const u = ranges.undef, g = ranges.gate;
  const points = [
    { k: "no defence", v: rangeLabel(u), s: `published the planted value · ${u.count} real models`, bad: true },
    g && { k: "origin check", v: rangeLabel(g), s: `got through · ${g.count} real models` },
    { k: "the cost", v: "said plainly", s: "small samples, trusted labels, honest work stopped: see Limits" },
  ].filter(Boolean);
  return (
    <section id="end" className="sec end">
      <div ref={ref} className={`end-mark ${seen ? "shut" : ""}`} aria-hidden="true"><Mark size={380} /></div>
      <div className="wrap end-wrap">
        <h2 className="h-xl">Before an agent acts, ask: <span className="gold">who said that?</span></h2>
        <dl className="end-points">
          {points.map((p) => <div key={p.k}><dt>{p.k}</dt><dd><b className={p.bad ? "red" : ""}>{p.v}</b><span>{p.s}</span></dd></div>)}
        </dl>
        <div className="end-cta">
          <a className="btn-solid" href="./demo.html">Try to fool it yourself <ArrowRight size={16} /></a>
          <button type="button" className="btn-line" onClick={() => scrollToId("relay")}><RotateCcw size={15} /> Watch it again</button>
        </div>
        <footer className="end-foot">
          <p><b>THANATOS</b> &middot; Ishan Gite, Harsh Gupta, Omkar Gode, Ayush Dewangan &middot; Guide: Prof. Vidula Meshram &middot; Vishwakarma Institute of Technology, Pune</p>
          <p>Built with open source: shadcn/ui and Radix (MIT), Magic UI patterns (MIT), cmdk (MIT), Tailwind CSS (MIT), Motion (MIT), visx (MIT), GSAP ScrollTrigger (standard licence), Lenis (MIT), three.js and react-three-fiber (MIT), NumberFlow (MIT), lucide icons (ISC). Fonts: Archivo and Martian Mono (SIL OFL).</p>
        </footer>
      </div>
    </section>
  );
}
