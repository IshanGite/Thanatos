import React, { useRef } from "react";
import { ArrowRight } from "lucide-react";
import { useInView } from "../lib/store.jsx";

export default function ConsoleHero() {
  const [ref, seen] = useInView("-25% 0px", true);
  const frame = useRef(null);
  const tilt = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    frame.current.style.setProperty("--ry", `${((e.clientX - b.left) / b.width - 0.5) * 10}deg`);
    frame.current.style.setProperty("--rx", `${(0.5 - (e.clientY - b.top) / b.height) * 8}deg`);
  };
  return (
    <section id="console" ref={ref} className={`show console-hero ${seen ? "seen" : ""}`} onPointerMove={tilt} aria-label="The live console">
      <header>
        <p className="kicker">Do not take our word for it</p>
        <h2 className="mega">Attack it yourself.</h2>
        <a className="big-cta" href="./demo.html">Open the live console <ArrowRight size={18} /></a>
      </header>
      <a ref={frame} className="holo" href="./demo.html" aria-label="Open the live console">
        <img src="./console.webp" alt="The live console after the origin check has blocked a planted figure" loading="lazy" width="1920" height="1080" />
      </a>
    </section>
  );
}
