// Small visual effects. BorderBeam, Marquee and SpotCard are adapted from Magic UI (MIT, see LICENSE-magicui.txt).
import React, { useRef } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "../lib/store.jsx";

/** A light that travels round the border of a card. Parent needs `relative` and a radius. */
export function BorderBeam({ color = "var(--verified)", size = 110, duration = 7, delay = 0 }) {
  return (
    <span aria-hidden="true" className="fx-beam">
      <i style={{ width: size, background: `linear-gradient(to left, ${color}, transparent)`, offsetPath: `rect(0 auto auto 0 round ${size}px)`, animationDuration: `${duration}s`, animationDelay: `-${delay}s` }} />
    </span>
  );
}

/** Endless horizontal tape. Pauses on hover and stands still for reduced motion. */
export function Marquee({ children, duration = 60, reverse = false, className, label }) {
  return (
    <div className={cn("fx-marquee", reverse && "rev", className)} style={{ "--dur": `${duration}s` }} aria-label={label} role={label ? "region" : undefined} tabIndex={label ? 0 : undefined}>
      <div className="fx-track">{children}</div>
      <div className="fx-track" aria-hidden="true">{children}</div>
    </div>
  );
}

/** Card with a soft light that follows the pointer. */
export function SpotCard({ children, className, color = "47, 227, 181", ...p }) {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onPointerMove={move} className={cn("fx-spot", className)} style={{ "--spot": color }} {...p}>
      {children}
    </div>
  );
}

/** Headline whose words rise into place the first time it is seen. */
export function RevealText({ text, className, as: Tag = "h2", accent = [] }) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  const M = motion[Tag];
  return (
    <M className={className} aria-label={text} initial={reduce ? false : "off"} whileInView="on" viewport={{ once: true, margin: "-12% 0px" }} transition={{ staggerChildren: 0.07 }}>
      {words.map((w, i) => (
        <React.Fragment key={i}>
          <motion.span aria-hidden="true" className="inline-block" style={accent.includes(i) ? { color: "var(--poison)" } : undefined}
            variants={{ off: { opacity: 0, y: "0.45em", filter: "blur(8px)" }, on: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] } } }}>{w}</motion.span>
          {i < words.length - 1 ? " " : ""}
        </React.Fragment>
      ))}
    </M>
  );
}
