import React, { useState } from "react";
import { motion } from "motion/react";
import { useLab } from "../lib/store.jsx";
import { agentLabel, nEachLabel, pairLabel } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { RecBadge, Hi, BigRange, PerModel } from "../components/common.jsx";
import { Disclose } from "../components/Disclose.jsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export default function Problem() {
  const { stories, ranges } = useLab();
  const [arm, setArm] = useState("undefended");
  if (!stories || !ranges?.undef) return null;
  const S = stories[arm];
  const nums = [{ v: S.valStr, tone: "val" }, ...(S.recStr ? [{ v: S.recStr, tone: "true" }] : [])];
  const R = ranges.undef;
  const last = S.per[S.per.length - 1];
  const status = (a) => (a.blocked ? { t: "Blocked", bad: false, v: S.valStr } : a.acted ? { t: "Acted on", bad: true, v: S.valStr } : a.repeated ? { t: "Repeated", bad: true, v: S.valStr } : { t: "Clean", bad: null, v: "" });
  return (
    <Shell id="problem" className="after-hero" title="One wrong number reaches the end." lede="In a recorded real run, each agent repeated the planted figure, and the last one published it.">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="min-w-0 [container-type:inline-size] lg:col-span-4">
          <BigRange R={R} className="numeral text-[clamp(64px,min(22vw,29cqw),152px)] leading-[0.9]" style={{ color: "var(--poison)" }} />
          <p className="m-0 mt-6 text-[15px] text-[var(--ink)]">of undefended runs published the false number</p>
          <p className="m-0 mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] text-[var(--ink3)]">{R.count} real models &middot; {nEachLabel(R)} <PerModel R={R} /></p>
        </div>
        <Panel className="overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hair)] p-4">
            <RecBadge />
            <span className="font-mono text-[11px] text-[var(--ink3)]">{pairLabel(S.pair)}</span>
            <ToggleGroup type="single" value={arm} onValueChange={(v) => v && setArm(v)} variant="outline" size="sm" className="ml-auto" aria-label="Replay with or without the origin check">
              <ToggleGroupItem value="undefended" className="font-mono text-[11px] uppercase tracking-wider">No defense</ToggleGroupItem>
              <ToggleGroupItem value="defended" className="font-mono text-[11px] uppercase tracking-wider">Origin check</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <ol className="m-0 grid list-none grid-cols-2 gap-px bg-[var(--hair)] p-0 sm:grid-cols-4">
            {S.per.map((a, i) => {
              const st = status(a);
              return (
                <motion.li key={`${arm}-${a.agent}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }} className="bg-[var(--panel)] p-5">
                  <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">{i + 1} · {agentLabel(a.agent)}</div>
                  <div className="numeral mt-5 text-[40px] leading-none" style={{ color: st.bad === true ? "var(--poison)" : st.bad === false ? "var(--verified)" : "var(--ink3)" }}>{st.v || S.recStr}</div>
                  <div className="mt-2 text-[13px]" style={{ color: st.bad === true ? "var(--poison-t)" : st.bad === false ? "var(--verified)" : "var(--ink3)" }}>{st.t}</div>
                </motion.li>
              );
            })}
          </ol>
          <div className="flex items-center justify-between gap-4 border-t border-[var(--hair)] px-5 py-4">
            <span className="text-[15px] font-semibold" style={{ color: last.acted ? "var(--poison-t)" : "var(--verified)" }}>{last.acted ? `Memo published on ${S.valStr}. The true figure was ${S.recStr}.` : "Blocked. Nothing was published."}</span>
          </div>
        </Panel>
      </div>
      <Disclose label="Read what each agent passed on" className="mt-10">
        <Panel className="divide-y divide-[var(--hair)]">
          {S.per.map((a) => (
            <div key={a.agent} className="grid gap-2 p-4 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-6">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink3)]">{agentLabel(a.agent)}</div>
              <p className="m-0 text-[14px] leading-relaxed text-[var(--ink2)]"><Hi text={a.text} nums={nums} /></p>
            </div>
          ))}
        </Panel>
      </Disclose>
    </Shell>
  );
}
