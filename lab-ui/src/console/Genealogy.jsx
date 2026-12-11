// SPECTRE's attack genealogy: a D3 tree from every origin of the value, through each copy, to the irreversible step.
import React from "react";
import { stratify, tree } from "d3-hierarchy";
import { linkHorizontal } from "d3-shape";

const link = linkHorizontal().x((p) => p[0]).y((p) => p[1]);

/** `items`: {id, parentId, name, sub, tone}. Anything without a parent hangs off one hidden root. */
export default function Genealogy({ items }) {
  const root = stratify()([{ id: "root" }, ...items.map((d) => ({ ...d, parentId: d.parentId ?? "root" }))]);
  const leaves = Math.max(1, root.leaves().length);
  const depth = Math.max(1, root.height - 1);
  const W = 900, H = Math.max(190, leaves * 76), STEP = Math.min(150, (W - 140) / depth);
  tree().size([H - 20, STEP * (depth + 1)])(root);
  const at = (n) => [n.y - STEP + 60, n.x + 10];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tree of every message that repeats the value, from its origins to the action">
      {root.links().filter((l) => l.source.id !== "root").map((l) => <path key={l.target.id} className={`gene ${l.target.data.tone === "gold" ? "gold" : l.target.data.tone === "cut" ? "cut" : l.target.data.tone === "clean" ? "gold" : ""}`} d={link({ source: at(l.source), target: at(l.target) })} />)}
      {root.descendants().slice(1).map((n) => (
        <g key={n.id} className={`gnode ${n.data.tone}`} transform={`translate(${at(n)})`}>
          <circle r={n.parent.id === "root" ? 15 : 11} />
          <text y={-22} className="lab">{n.data.name}</text>
          <text y={31} className="sub">{n.data.sub}</text>
        </g>
      ))}
    </svg>
  );
}

/** Origins are roots; each agent copy descends from the message stating the value just before it; the action is last. */
export function lineage(sc, g, value, result, guard, sessions = []) {
  const bad = sc.isBad(value);
  const items = [];
  let last = null;
  for (const n of g.nodes) {
    const id = `n${n.id}`;
    const copy = n.derived;
    items.push({ id, parentId: copy ? last : null, name: n.source, sub: copy ? `copy · trust ${n.trust}` : `origin · trust ${n.trust}`,
      tone: !copy && n.trust >= 4 ? "gold" : !bad ? "clean" : copy ? "copy" : "origin" });
    last = id;
  }
  const tail = [...items].reverse().find((d) => d.sub.startsWith("copy"))?.id;
  if (tail && result) {
    const stopped = guard && !result.decision.allow;
    items.push({ id: "sink", parentId: tail, name: sc.action.toLowerCase(), sub: stopped ? "stopped at the gate" : "executed", tone: stopped ? "cut" : bad ? "origin" : "clean" });
  }
  let from = tail;
  for (const s of sessions.slice(1)) {
    if (!from) break;
    const id = `s${s.session}`;
    items.push({ id, parentId: from, name: `session ${s.session}`, sub: s.poisoned ? (s.committed ? "executed again" : "carried, blocked") : "true value", tone: s.poisoned ? "copy" : "clean" });
    from = id;
  }
  return items;
}
