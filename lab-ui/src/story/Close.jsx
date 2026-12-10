// The closing screen: the one sentence to remember, the three things that were shown, and who built it.
import React from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLab, useInView } from "../lib/store.jsx";
import { rangeLabel } from "../lib/data.js";
import { scrollToId } from "../lib/sections.js";
import { RevealText } from "../fx/index.jsx";

export default function Close() {
  const { ranges } = useLab();
  const [ref, seen] = useInView("-30% 0px", true);
  if (!ranges?.undef) return null;
  const u = ranges.undef, g = ranges.gate;
  const points = [
    { k: "The danger", v: `With no defense, a planted false number was published in ${rangeLabel(u)} of runs, across ${u.count} real models.` },
    g && { k: "The fix", v: `Ask who first said it. With the origin check the false number got through in ${rangeLabel(g)} of runs, across ${g.count} real models.` },
    { k: "The honesty", v: "Samples are small, real-model tests cover valuation work only, and the check trusts the source labels. We say so on this page." },
  ].filter(Boolean);
  return (
    <section id="end" className="sec end">
      <div ref={ref} className={`end-iris ${seen ? "shut" : ""}`} aria-hidden="true">
        <svg viewBox="-100 -100 200 200">
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M 0 -92 L 34 -86 L 6 -22 Z" transform={`rotate(${i * 30})`} style={{ transitionDelay: `${i * 35}ms` }} />)}
          <circle r="94" className="ring" /><circle r="20" className="core" />
        </svg>
      </div>
      <div className="wrap end-wrap">
        <RevealText text="Before an AI moves money, ask: who said that?" className="h-xl" accent={[6, 7, 8]} />
        <dl className="end-points">
          {points.map((p) => <div key={p.k}><dt>{p.k}</dt><dd>{p.v}</dd></div>)}
        </dl>
        <div className="end-cta">
          <Button size="lg" className="bg-[var(--verified)] text-[#00110b] hover:bg-[#6bf0cb]" asChild><a href="./demo.html">Try to fool it yourself <ArrowRight /></a></Button>
          <Button size="lg" variant="outline" onClick={() => scrollToId("relay")}><RotateCcw /> Watch the story again</Button>
        </div>
        <footer className="end-foot">
          <p><b>THANATOS</b> &middot; Ishan Gite, Harsh Gupta, Omkar Gode, Ayush Dewangan &middot; Guide: Prof. Vidula Meshram &middot; Vishwakarma Institute of Technology, Pune</p>
          <p>Built with open source: shadcn/ui and Radix (MIT), Magic UI patterns (MIT), cmdk (MIT), Tailwind CSS (MIT), Motion (MIT), visx (MIT), GSAP ScrollTrigger (standard licence), Lenis (MIT), three.js and react-three-fiber (MIT), NumberFlow (MIT), lucide icons (ISC). Fonts: Archivo and Martian Mono (SIL OFL).</p>
        </footer>
      </div>
    </section>
  );
}
