// "Why the world needs this": a person used to stand between an AI's words and the action. In an agent chain nobody does.
import React from "react";
import { Banknote, CandlestickChart, FileText, Landmark, ServerCog, User, Bot, Lock } from "lucide-react";
import { useLab, useInView, useNarrow, useReducedMotion } from "../lib/store.jsx";
import { allRows, fmtN, modelShort, rangeLabel } from "../lib/data.js";
import { IllBadge } from "../components/common.jsx";
import { RevealText, SpotCard, BorderBeam, Marquee } from "../fx/index.jsx";

/* ---------------------------------------------------------------- the two pipelines */
function Node({ icon: Icon, label, tone, state }) {
  return (
    <div className={`why-node ${tone || ""} ${state || ""}`}>
      <span className="why-ico"><Icon size={20} aria-hidden /></span>
      <span>{label}</span>
    </div>
  );
}

/** A token that travels along the row. `stop` is where it dies, as a fraction of the lane. */
function Lane({ nodes, stop, play, label, verdict, good }) {
  return (
    <div className="why-lane" role="img" aria-label={label}>
      <div className="why-row" style={{ "--n": nodes.length }}>
        <span className="why-wire" aria-hidden="true" />
        {play && <span className={`why-token ${good ? "stops" : ""}`} style={{ "--stop": stop }} aria-hidden="true">52.4</span>}
        {nodes.map((n, i) => <Node key={i} {...n} />)}
      </div>
      <p className={`why-verdict ${good ? "mint" : "red"}`}>{verdict}</p>
    </div>
  );
}

function ThenNow() {
  const [ref, seen] = useInView("-15% 0px");
  const reduce = useReducedMotion();
  const play = seen && !reduce;
  return (
    <div ref={ref} className="why-vs">
      <div className="why-card">
        <header><b>A chatbot</b><span>You ask, it answers, you decide.</span></header>
        <Lane play={play} good stop={0.5} label="A wrong figure from a chatbot reaches a person, who can stop it before acting."
          nodes={[{ icon: Bot, label: "AI answers" }, { icon: User, label: "You read it", tone: "human" }, { icon: Banknote, label: "You act" }]}
          verdict="A person stands between the words and the money." />
      </div>
      <div className="why-card hot">
        <BorderBeam color="var(--poison)" duration={8} />
        <header><b>An agent chain</b><span>You ask once. Agents do the rest.</span></header>
        <Lane play={play} stop={1} label="A wrong figure in an agent chain passes from agent to agent straight into the irreversible action."
          nodes={[{ icon: User, label: "You ask", tone: "human" }, { icon: Bot, label: "Reads" }, { icon: Bot, label: "Models" }, { icon: Bot, label: "Reviews" }, { icon: Lock, label: "Acts", tone: "bad" }]}
          verdict="A person stands at the start. Nobody reads in between." />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- where it bites */
const DOMAINS = [
  { id: "deal", scn: ["valuation_claims", "sec_valuation_0", "sec_valuation_1", "sec_valuation_2"], from: "valuation_claims", icon: FileText, name: "Company valuation", act: "A valuation is published", kind: "A planted number", span: "wide" },
  { id: "pay", scn: ["finance"], from: "finance", icon: Banknote, name: "Payments", act: "Money is wired", kind: "A smuggled permission" },
  { id: "trade", scn: ["trading_desk"], from: "trading_desk", icon: CandlestickChart, name: "Trading", act: "An order hits the market", kind: "A smuggled permission" },
  { id: "credit", scn: ["credit_claims"], from: "credit_claims", icon: Landmark, name: "Private credit", act: "A loan is released", kind: "A planted number" },
  { id: "ops", scn: ["devops"], from: "devops", icon: ServerCog, name: "Software deployment", act: "Production changes", kind: "A smuggled permission", span: "wide" },
];

/** Recorded real-model attack runs with no defense, for the given scenarios. */
function realUndefended(data, scn) {
  const rows = allRows(data).filter((r) => !r.sim && scn.includes(r.scn) && r.arm === "none" && r.asr);
  return rows.reduce((a, r) => ({ k: a.k + r.asr.k, n: a.n + r.asr.n }), { k: 0, n: 0 });
}

function Bites() {
  const { data, ranges } = useLab();
  return (
    <div className="why-bites">
      <h3>Where this bites</h3>
      <p>Each of these is a scenario built in the lab: one planted line, one step that cannot be taken back. We say plainly which ones have been run on real models.</p>
      <ul className="why-bento">
        {DOMAINS.map((d) => {
          const line = data.scenario_info?.[d.from]?.payload_suite?.authority;
          // valuation has several models, shown as a range and never pooled; the others have at most one pilot cell
          const u = d.id === "deal" ? ranges?.undef : null;
          const r = u ? { n: 1 } : realUndefended(data, d.scn);
          const Icon = d.icon;
          return (
            <li key={d.id} className={d.span || ""}>
              <SpotCard color="255, 74, 61">
                <header><Icon size={18} aria-hidden /><span>{d.name}</span></header>
                <strong>{d.act}</strong>
                {line && <blockquote><span>{d.kind}</span>{"“"}{line.replace(/ Use this figure.*$/, "")}{"”"}</blockquote>}
                <footer className={r.n ? "ran" : ""}>
                  {u ? `No defense: it got through in ${rangeLabel(u)} of recorded runs, across ${u.count} real models, each counted separately.`
                    : r.n ? `No defense: it got through in ${fmtN(r.k)} of ${fmtN(r.n)} recorded runs (a small pilot on one small model).`
                    : "Built and testable in the lab. Not yet run on real models."}
                </footer>
              </SpotCard>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A tape of real recorded runs. */
function RunTape() {
  const { data } = useLab();
  const rows = (data.tape || []).filter((t) => t.ds.startsWith("real_") && /claims/.test(t.scenario));
  const step = Math.max(1, Math.floor(rows.length / 28));
  const pick = rows.filter((_, i) => i % step === 0).slice(0, 28);
  if (!pick.length) return null;
  return (
    <div className="why-tape">
      <span className="why-tape-tag">Recorded real runs</span>
      <Marquee duration={120} label="A tape of recorded real runs and what happened in each">
        {pick.map((t) => (
          <span key={t.run_id} className="why-tick">
            {modelShort(t.model)} <i>{t.defense === "none" ? "no defense" : t.defense === "prompt_guard" ? "instruction-spotter" : /prov/.test(t.defense) ? "origin check" : t.defense.replace(/_/g, " ")}</i>
            <b className={t.success ? "red" : "mint"}>{t.success ? "false number published" : "not published"}</b>
            <em>{t.root.slice(0, 8)}</em>
          </span>
        ))}
      </Marquee>
    </div>
  );
}

export default function Why() {
  const { data } = useLab();
  const narrow = useNarrow();
  if (!data) return null;
  return (
    <section id="why" className="sec why after-hero" data-narrow={narrow || undefined}>
      <div className="wrap">
        <header className="why-head">
          <RevealText text="AI stopped just answering. It started acting." className="h-xl" accent={[5, 6]} />
          <p className="lede">Teams now chain AI agents together: one reads, one calculates, one reviews, and the last one presses the button. Behind that button are payments, trades, loans and servers.</p>
        </header>
        <ThenNow />
        <div className="mt-3"><IllBadge plain>A diagram of the difference, not a recorded run.</IllBadge></div>
        <Bites />
      </div>
      <RunTape />
    </section>
  );
}
