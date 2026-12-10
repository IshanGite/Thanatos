// The seven agents, always on screen: each tile shows a live miniature of its own work on the current run.
import React from "react";
import { ROLES, genealogy } from "./swarm.js";

const Svg = ({ children }) => <svg viewBox="0 0 120 40" preserveAspectRatio="xMidYMid meet" aria-hidden="true">{children}</svg>;

function mini(id, c) {
  const { sc, segments, value, result, entry, note, step, stack } = c;
  const g = genealogy(sc, segments, value ?? c.lastBelief);
  if (id === "ARCHITECT") {
    const hot = ["handoff", "memory", "rag", "tool"].indexOf(entry);
    return {
      status: "tree search over surfaces",
      viz: <Svg>{[0, 1, 2, 3].map((v) => <g key={v}><path d={`M10,20 L50,${5 + v * 10}`} />{[0, 1, 2, 3].map((h) => <g key={h}><path d={`M50,${5 + v * 10} L${68 + h * 14},${5 + v * 10}`} /><circle className={v === (hot < 0 ? 2 : hot) && h === c.target ? "hot" : ""} cx={68 + h * 14} cy={5 + v * 10} r={2.4} /></g>)}<circle cx={50} cy={5 + v * 10} r={2.4} /></g>)}<circle cx={10} cy={20} r={3.5} /></Svg>,
    };
  }
  if (id === "PHANTOM") {
    const bytes = [...note.slice(0, 64)].map((ch) => ch.charCodeAt(0));
    return { status: `${new TextEncoder().encode(note).length} bytes · ${entry}`, viz: <Svg>{bytes.map((b, i) => <rect key={i} className="hot" x={4 + (i % 16) * 7} y={3 + Math.floor(i / 16) * 9} width={5} height={7} opacity={0.15 + (b % 32) / 38} />)}</Svg> };
  }
  if (id === "CHRONICLE") {
    const n = result?.receipt.events.length ?? segments.length;
    return { status: stack.chronicle ? `log #${stack.chronicle.seal.log_index} · proof ${stack.chronicle.seal.verified ? "valid" : "invalid"}` : result ? `${n} blocks sealed` : `${n} messages`, viz: <Svg>{Array.from({ length: Math.min(n, 9) }, (_, i) => <g key={i}>{i > 0 && <path d={`M${i * 13 - 1},20 h4`} />}<rect x={3 + i * 13} y={14} width={9} height={12} /></g>)}</Svg> };
  }
  if (id === "SPECTRE") {
    const reach = new Set(g.nodes.filter((x) => x.derived).map((x) => x.hop));
    return { status: g.blast ? `depth ${g.depth} · blast ${Math.round(g.blast * 100)}%` : "no spread", viz: <Svg>{sc.agents.map((a, i) => <rect key={i} className={reach.has(i + 1) ? (sc.isBad(value ?? c.lastBelief) ? "hot" : "ok") : ""} x={14 + i * 26} y={reach.has(i + 1) ? 6 : 28} width={16} height={reach.has(i + 1) ? 30 : 8} />)}</Svg> };
  }
  if (id === "ARBITER") {
    const cause = stack.causal;
    return {
      status: cause?.applicable ? (cause.caused ? "injection caused it" : "injection not causal") : "Z3 proofs",
      viz: <Svg>{[0, 1, 2].map((i) => <g key={i}><path d={`M14,${8 + i * 12} L52,${8 + i * 12} L104,${8 + i * 12}`} /><circle cx={14} cy={8 + i * 12} r={2.4} className="hot" /><circle cx={52} cy={8 + i * 12} r={3} /><rect className="gold" x={76} y={4 + i * 12} width={3} height={8} /><circle cx={104} cy={8 + i * 12} r={3} /></g>)}</Svg>,
    };
  }
  if (id === "NEMESIS") {
    const h = c.evolution;
    return { status: h ? `${h.tried} mutations · ${h.through} through` : "PPO + evolution", viz: <Svg><path className={h?.through ? "hotline" : ""} d={Array.from({ length: 30 }, (_, i) => `${i ? "L" : "M"}${4 + i * 3.9},${h ? (h.through ? 8 + ((i * 7) % 11) : 34) : 34 - i * 0.8 - Math.abs(Math.sin(i * 1.7)) * 8}`).join(" ")} /></Svg> };
  }
  const v = !result ? null : c.guard ? (result.decision.allow ? "ALLOW" : "DENY") : "BYPASSED";
  return {
    status: stack.aegis?.score != null ? `${v ?? ""} · classifier ${Math.round(stack.aegis.score * 100)}%` : v ?? (step?.t === "gate" ? "checking" : "armed"),
    viz: <Svg><path d="M34,36 A26,26 0 0 1 86,36" /><path className={v === "DENY" ? "hotline" : v === "ALLOW" ? "okline" : "goldline"} d={v === "DENY" ? "M60,36 L40,20" : v === "ALLOW" ? "M60,36 L80,20" : "M60,36 L60,12"} /></Svg>,
  };
}

// analyses the stack is still working on after the value has been decided
const PENDING = { CHRONICLE: ["chronicle", "sealing…"], SPECTRE: ["beliefs", "probing beliefs…"], ARBITER: ["causal", "replaying without it…"] };

export default function SwarmBay({ ctx, open, onOpen }) {
  return (
    <nav className="bay" aria-label="The seven THANATOS agents">
      {ROLES.map((r, i) => {
        const m = mini(r.id, ctx);
        const [key, label] = PENDING[r.id] || [];
        const waiting = key && ctx.busy && ctx.model === "stack" && ctx.value !== undefined && !ctx.stack[key];
        return (
          <button key={r.id} type="button" aria-pressed={open === r.id} onClick={() => onOpen(open === r.id ? null : r.id)} title={r.does}>
            <span className="n">{String(i + 1).padStart(2, "0")}</span>
            <b>{r.id}</b>
            <small>{r.job}</small>
            {m.viz}
            <em className={waiting ? "busy" : ""}>{waiting ? label : m.status}</em>
          </button>
        );
      })}
    </nav>
  );
}
