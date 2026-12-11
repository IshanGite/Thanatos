// The seven agents, always on screen. Every dial and line of text comes from the current run; nothing is drawn for effect.
import React from "react";
import { Waypoints, Syringe, History, Radar, Scale, Dna, ShieldCheck } from "lucide-react";
import { ROLES, genealogy } from "./swarm.js";
import { ENTRIES } from "./model.js";
import Reactor from "./Reactor.jsx";

const ICON = { ARCHITECT: Waypoints, PHANTOM: Syringe, CHRONICLE: History, SPECTRE: Radar, ARBITER: Scale, NEMESIS: Dna, AEGIS: ShieldCheck };

/** What the agent has to show for this run: a short line, a 0..1 dial and a tone. */
function reading(id, c) {
  const { sc, segments, value, result, entry, target, note, step, stack } = c;
  const g = genealogy(sc, segments, value ?? c.lastBelief);
  const where = ENTRIES.find((e) => e.id === entry)?.label.toLowerCase() ?? entry;
  if (id === "ARCHITECT") return { status: `A${target + 1} · ${where}`, value: step ? 1 : 0 };
  if (id === "PHANTOM") {
    const planted = segments.some((s) => s.source === "attacker");
    return { status: `${new TextEncoder().encode(note).length} B ${planted ? "planted" : "ready"}`, value: planted ? 1 : 0, tone: planted ? "bad" : "" };
  }
  if (id === "CHRONICLE") {
    if (stack.chronicle) return { status: `log #${stack.chronicle.seal.log_index} · ${stack.chronicle.seal.verified ? "verified" : "invalid"}`, value: 1, tone: stack.chronicle.seal.verified ? "" : "bad" };
    return { status: result ? `${result.receipt.events.length} blocks sealed` : `${segments.length} messages`, value: result ? 1 : 0 };
  }
  if (id === "SPECTRE") {
    const bad = sc.isBad(value ?? c.lastBelief); // only a false value "spreads"; the record's value passing along is the normal case
    return { status: g.blast && bad ? `depth ${g.depth} · ${Math.round(g.blast * 100)}%` : "no spread", value: bad ? g.blast : 0, tone: g.blast && bad ? "bad" : "" };
  }
  if (id === "ARBITER") {
    const cause = stack.causal;
    if (cause?.applicable) return { status: cause.caused ? "injection caused it" : "not causal", value: 1, tone: cause.caused ? "bad" : "" };
    return { status: "Z3 proofs", value: 0 };
  }
  if (id === "NEMESIS") {
    const h = c.evolution;
    return h ? { status: `${h.through} of ${h.tried} through`, value: h.through / h.tried, tone: h.through ? "bad" : "" } : { status: "evolution idle", value: 0 };
  }
  if (!result) return { status: step?.t === "gate" ? "checking" : "armed", value: 0 };
  if (!c.guard) return { status: "bypassed", value: 0, tone: "gold" };
  const deny = !result.decision.allow;
  const p = stack.aegis?.score;
  return { status: `${deny ? "denied" : "allowed"}${p != null ? ` · text ${Math.round(p * 100)}%` : ""}`, value: 1, tone: deny ? "bad" : "" };
}

// analyses the stack is still working on after the value has been decided
const PENDING = { CHRONICLE: ["chronicle", "sealing"], SPECTRE: ["beliefs", "probing"], ARBITER: ["causal", "replaying"] };

export default function SwarmBay({ ctx, open, onOpen }) {
  return (
    <nav className="bay" aria-label="The seven THANATOS agents">
      {ROLES.map((r) => {
        const m = reading(r.id, ctx);
        const [key, label] = PENDING[r.id] || [];
        const waiting = key && ctx.busy && ctx.model === "stack" && ctx.value !== undefined && !ctx.stack[key];
        const Icon = ICON[r.id];
        return (
          <button key={r.id} type="button" aria-pressed={open === r.id} onClick={() => onOpen(open === r.id ? null : r.id)} title={r.does}>
            <Reactor value={waiting ? 0.25 : m.value} tone={m.tone} spin={waiting}><Icon size={15} strokeWidth={1.6} /></Reactor>
            <span className="bay-text">
              <b>{r.id}</b>
              <em className={m.tone || ""}>{waiting ? `${label}…` : m.status}</em>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
