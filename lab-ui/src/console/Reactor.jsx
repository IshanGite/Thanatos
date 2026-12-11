// The one instrument shape used everywhere: tick bezel, segmented ring, progress arc. `value` is a real 0..1 quantity.
import React from "react";

const arc = (r, from, to) => {
  const at = (t) => [50 + r * Math.sin(t * 2 * Math.PI), 50 - r * Math.cos(t * 2 * Math.PI)];
  const [x1, y1] = at(from), [x2, y2] = at(Math.min(to, from + 0.9999));
  return `M${x1},${y1} A${r},${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${x2},${y2}`;
};
const TICKS = Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * 2 * Math.PI, long = i % 4 === 0 ? 41.5 : 43.5;
  return `M${50 + 47 * Math.sin(a)},${50 - 47 * Math.cos(a)}L${50 + long * Math.sin(a)},${50 - long * Math.cos(a)}`;
}).join("");

export default function Reactor({ value = 0, tone = "", spin = false, children, className = "" }) {
  return (
    <span className={`reactor ${tone} ${spin ? "spin" : ""} ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path className="ticks" d={TICKS} />
        <g className="turn">{[0, 1, 2].map((k) => <path key={k} className="seg-ring" d={arc(36, k / 3, k / 3 + 0.2)} />)}</g>
        <circle className="track" cx="50" cy="50" r="28" />
        {value > 0 && <path className="fill" d={arc(28, 0, value)} />}
      </svg>
      <span className="core">{children}</span>
    </span>
  );
}
