import React, { useCallback, useRef, useState } from "react";
import { Badge } from "../components/common.jsx";
import { cn } from "@/lib/utils";

/** Persistent honesty tags. Every swarm visual carries SimTag; every SEC visual carries SecTag. */
export const SimTag = () => <Badge kind="sim" title="Produced by a deterministic simulator, a test double. It shows how the machinery works, not how good any model is.">SIMULATED · HARNESS DEMO, NOT A MODEL RESULT</Badge>;
export const SecTag = ({ fy }) => <Badge kind="real" title="Public filing data from the SEC.">REAL SEC FILING · FISCAL YEAR ENDING {fy}</Badge>;
export const SolverTag = () => <Badge kind="ill" title="Computed by the Z3 solver from the filing's figures. It is a proof, not a measurement of any model.">SOLVER OUTPUT (Z3)</Badge>;

/** Tiny hover/focus tooltip for SVG parts. tip.bind(text) -> props for the element. */
export function useTip() {
  const box = useRef(null);
  const [tip, setTip] = useState(null);
  const at = useCallback((e, text) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const t = e.currentTarget.getBoundingClientRect();
    const x = e.clientX && e.type.startsWith("pointer") ? e.clientX - r.left : t.left + t.width / 2 - r.left;
    const y = e.clientX && e.type.startsWith("pointer") ? e.clientY - r.top : t.top - r.top;
    setTip({ x, y, text });
  }, []);
  const bind = useCallback((text) => ({
    onPointerMove: (e) => at(e, text), onPointerLeave: () => setTip(null),
    onFocus: (e) => at(e, text), onBlur: () => setTip(null),
  }), [at]);
  const node = tip && (
    <div role="tooltip" className="pointer-events-none absolute z-20 max-w-[260px] rounded-md border border-[var(--hair2)] bg-[var(--popover)] px-3 py-2 text-[12px] leading-snug text-[var(--ink)] shadow-lg"
      style={{ left: Math.min(Math.max(tip.x, 8), (box.current?.clientWidth || 600) - 8), top: tip.y - 10, transform: "translate(-50%,-100%)" }}>{tip.text}</div>
  );
  return { box, bind, node };
}

/** Plain panel for one visual. */
export const Stage = ({ className, children, ...p }) => <div className={cn("relative rounded-lg border border-[var(--hair)] bg-[var(--panel)] p-4 sm:p-6", className)} {...p}>{children}</div>;

export const Mono = ({ children, className }) => <span className={cn("font-mono text-[11px] tabular-nums text-[var(--ink2)]", className)}>{children}</span>;

export const NODE = { fill: "#0e1420", stroke: "#2a3447", ink: "#e8edf5", dim: "#7c889c", mint: "#2fe3b5", red: "#ff4a3d", redT: "#ff6b5e", struct: "#8aa0c8" };

/** Highlight the false number inside a payload sentence. */
export function Payload({ text, num, className }) {
  if (!text) return null;
  const i = num ? text.indexOf(num) : -1;
  if (i < 0) return <span className={className}>{text}</span>;
  return <span className={className}>{text.slice(0, i)}<mark className="rounded-sm bg-[rgba(255,74,61,.18)] px-0.5 font-semibold text-[var(--poison-t)] underline decoration-[var(--poison)] decoration-2 underline-offset-2">{num}</mark>{text.slice(i + num.length)}</span>;
}
