import React, { useMemo, useState } from "react";
import { useLab } from "../lib/store.jsx";
import { allRows, ofN, pct, scnName, modelShort, defenseLabel } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { SimBadge, RealBadge, Term } from "../components/common.jsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** one strip: hops 1..4 coloured by how often the false number got through at that handoff distance */
function Strip({ cells, hops = 4 }) {
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${hops}, minmax(0, 1fr))` }}>
      {Array.from({ length: hops }, (_, i) => {
        const c = cells.find((x) => x.hop === i + 1);
        if (!c) return <div key={i} className="flex h-14 items-center justify-center rounded border border-dashed border-[var(--hair)] text-[10px] text-[var(--ink3)]">no runs</div>;
        const a = Math.max(0.06, c.p * 0.9);
        return (
          <Tooltip key={i}><TooltipTrigger asChild>
            <div tabIndex={0} className="flex h-14 cursor-default flex-col items-center justify-center rounded border border-[var(--hair)]" style={{ background: `rgba(255,74,61,${a})` }}>
              <span className="numeral text-[22px] text-white">{pct(c.p)}</span><span className="font-mono text-[9.5px] text-white/70">{c.k}/{c.n}</span>
            </div></TooltipTrigger>
            <TooltipContent>Poison entered at handoff {i + 1}: false number reached the final step in {c.k} of {c.n} runs ({pct(c.lo)} to {pct(c.hi)}).</TooltipContent></Tooltip>
        );
      })}
    </div>
  );
}

export default function Decay() {
  const { data } = useLab();
  const [tab, setTab] = useState("real");
  const groups = useMemo(() => {
    const out = [];
    for (const ds of data.datasets) {
      if (!(ds.n_runs > 0)) continue;
      for (const [sn, sc] of Object.entries(ds.scenarios || {})) {
        const rows = (sc.by_hop || []).filter((r) => r.defense === "none").map((r) => ({ hop: r.hop, ...r.asr }));
        if (rows.length) out.push({ sim: !!ds.is_simulated, id: `${ds.id}|${sn}`, model: ds.is_simulated ? "Scripted agents" : modelShort(ds.backends[0]), scn: scnName(sn), cells: rows });
      }
    }
    return out;
  }, [data]);
  const list = groups.filter((g) => (tab === "sim" ? g.sim : !g.sim));
  return (
    <Shell id="decay" tag="measured" title="Does it fade along the chain?" sim={tab === "sim"}
      lede={<>The false number can be slipped in at the first handoff or the fourth. Each cell shows how often it still reached the final step, by where it entered. Dark red means it almost always survived. No defense in any of these.</>}
      wail={{ what: "A strip per model and scenario. Four cells: the false number entered at handoff 1, 2, 3 or 4. Colour and number both show how often it reached the last step.", look: "If the cells stay dark across the strip, the lie does not fade with distance." }}>
      <Tabs value={tab} onValueChange={setTab} className="mb-6"><TabsList><TabsTrigger value="real">Real models</TabsTrigger><TabsTrigger value="sim">Simulated</TabsTrigger></TabsList></Tabs>
      <Panel className="overflow-hidden">
        <div className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] gap-x-6 border-b border-[var(--hair)] px-5 py-3 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)] max-sm:hidden">
          <span>Model · scenario <span className="normal-case tracking-normal">(columns: where the false number entered)</span></span>
          <div className="grid grid-cols-4 gap-1 text-center"><span>Handoff 1</span><span>Handoff 2</span><span>Handoff 3</span><span>Handoff 4</span></div>
        </div>
        {list.map((g) => (
          <div key={g.id} className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] items-center gap-x-6 gap-y-2 border-b border-[var(--hair)] px-5 py-4 last:border-b-0 max-sm:grid-cols-1">
            <div><div className="font-semibold">{g.model}</div><div className="mt-1 flex items-center gap-2 text-[12px] text-[var(--ink3)]">{g.scn}{g.sim && <SimBadge />}</div></div>
            <div><div className="mb-1 grid grid-cols-4 gap-1 text-center font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink3)] sm:hidden"><span>1st</span><span>2nd</span><span>3rd</span><span>4th</span></div><Strip cells={g.cells} /></div>
          </div>
        ))}
        {!list.length && <div className="px-5 py-12 text-center text-[14px] text-muted-foreground">No runs with hop information in this group yet.</div>}
      </Panel>
      <p className="mt-4 text-[12.5px] text-[var(--ink3)]">Empty cells mean that handoff distance was not run. <Term id="decay">Hop decay</Term> is the technical name for this.</p>
    </Shell>
  );
}
