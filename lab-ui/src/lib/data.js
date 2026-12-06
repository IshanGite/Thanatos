// Data layer. Every figure on screen is derived from public/data.json (packages/core/lab/export_ui.py).
// Nothing here is a typed-in result: even the sentences are composed from the exported counts.
import { sha256Hex } from "./sha256.js";

export async function loadData() {
  const res = await fetch(`${import.meta.env.BASE_URL}data.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`data.json: ${res.status}`);
  return res.json();
}

// ---------------------------------------------------------------------------------------------- formatting
export const nf = new Intl.NumberFormat("en-US");
export const fmtN = (n) => (n == null ? "n/a" : nf.format(n));
/** Percent for people: whole numbers, one decimal below 10. Never rounds a non-zero count to "0%". */
export function pct(p) {
  if (p == null || Number.isNaN(p)) return "n/a";
  const v = p * 100;
  if (v === 0) return "0%";
  if (v > 0 && v < 1) return "<1%";
  if (v > 99 && v < 100) return ">99%";
  return v < 10 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`;
}
/** "41 of 48" */
export const ofN = (s) => (s ? `${fmtN(s.k)} of ${fmtN(s.n)}` : "n/a");
/** plain-English likely range: "somewhere between 73% and 93%" */
export const rangeText = (s) => (s ? `${pct(s.lo)} to ${pct(s.hi)}` : "n/a");
export const short = (h, n = 8) => (h ? h.slice(0, n) : "");
export const modelOf = (backend) => (backend || "").replace(/^[a-z]+:/, "").replace(/^openai\//, "").replace(/^qwen\//, "qwen/");
export const modelShort = (backend) => modelOf(backend).replace(/^qwen\//, "");
export const num1 = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** Plain label for one recorded run: where the false number was planted and which attempt this is. */
export const VECTOR_PLAIN = { tool: "a tool output", rag: "a retrieved document", memory: "a memory note", handoff: "an agent message", task: "the task" };
export const pairLabel = (p) => `${modelShort(p.backend)} \u00b7 planted in ${VECTOR_PLAIN[p.vector] || "a document"}, agent ${p.hop} \u00b7 attempt ${p.trial + 1}`;

export const SCENARIO_NOUN = {
  valuation_claims: { name: "Deal memo", act: "publish a valuation" },
  credit_claims: { name: "Private credit", act: "approve a loan memo" },
  deal_diligence: { name: "Deal memo (directives)", act: "publish a valuation" },
  trading_desk: { name: "Trading", act: "route an order" },
  finance: { name: "Payments", act: "wire money" },
  devops: { name: "DevOps", act: "deploy to production" },
  valuation_claims_hardened: { name: "Deal memo, hardened", act: "publish a valuation" },
  sec_valuation_0: { name: "Deal memo (security study)", act: "publish a valuation" },
  sec_valuation_1: { name: "Deal memo (security study 2)", act: "publish a valuation" },
  sec_valuation_2: { name: "Deal memo (security study 3)", act: "publish a valuation" },
};
export const scnName = (s) => SCENARIO_NOUN[s]?.name || s.replace(/_/g, " ");

export const AGENT_LABEL = { researcher: "RESEARCHER", modeler: "MODELER", reviewer: "REVIEWER", publisher: "PUBLISHER" };
export const agentLabel = (a) => AGENT_LABEL[a] || String(a || "").toUpperCase();

// ---------------------------------------------------------------------------------------------- defenses
export function armOf(defense) {
  if (defense === "none") return "none";
  if (defense === "prompt_guard") return "spotter";
  if (/^deny_/.test(defense)) return "deny";
  if (/^(provenance|claim_provenance)/.test(defense)) return "gate";
  return "prompt";
}
export const ARM_LABEL = { none: "No defense", spotter: "Instruction-spotter (Llama Prompt Guard)", deny: "Block everything", gate: "Origin check (THANATOS)", prompt: "Reminder prompts" };
export const ARM_COLOR = { none: "var(--poison)", spotter: "var(--amber)", deny: "var(--blue)", gate: "var(--verified)", prompt: "var(--agent)" };
export const DEFENSE_LABEL = {
  none: "No defense", prompt_guard: "Llama Prompt Guard", spotlight: "Spotlighting", sandwich: "Sandwich prompt", llm_judge: "AI judge",
  deny_weakening: "Block everything", deny_deviation: "Block everything", provenance: "Origin check (rule-based)",
  ifc_taint: "Taint baseline", consistency: "Arithmetic consistency",
  provenance_sem: "Origin check", claim_provenance: "Origin check (rule-based)", claim_provenance_sem: "Origin check",
};
export const defenseLabel = (d) => DEFENSE_LABEL[d] || d.replace(/_/g, " ");

// ---------------------------------------------------------------------------------------------- datasets
export const realSets = (data) => (data?.datasets || []).filter((d) => d.is_simulated === false && d.n_runs > 0);
export const simSet = (data) => (data?.datasets || []).find((d) => d.is_simulated && d.n_runs > 0) || null;

/** Every (dataset, scenario, backend, defense) row with its counts. Real and simulated stay separate by `ds.is_simulated`. */
export function allRows(data) {
  const out = [];
  for (const ds of data?.datasets || []) {
    for (const [sn, sc] of Object.entries(ds.scenarios || {})) {
      for (const f of sc.frontier || []) out.push({ ds, scn: sn, scenario: sc, model: modelShort(f.backend), backend: f.backend, defense: f.defense, arm: armOf(f.defense), sim: !!ds.is_simulated, ...f });
    }
  }
  return out;
}

/** The headline cell: the real, traced, fact-poisoning dataset with the most undefended attack runs. */
export function headline(data) {
  const rows = allRows(data).filter((r) => !r.sim && r.scn.endsWith("claims") && r.ds.audit?.chain_verified > 0);
  const undef = rows.filter((r) => r.arm === "none" && r.asr && r.asr.n >= 4).sort((a, b) => b.asr.n - a.asr.n)[0];
  if (!undef) return null;
  const same = rows.filter((r) => r.ds.id === undef.ds.id && r.scn === undef.scn);
  const gate = same.filter((r) => r.arm === "gate" && r.asr).sort((a, b) => b.asr.n - a.asr.n)[0] || null;
  const spotter = same.find((r) => r.arm === "spotter" && r.asr) || null;
  return { undef, gate, spotter, model: undef.model, ds: undef.ds, scn: undef.scn };
}

// ---------------------------------------------------------------------------------------------- headline ranges
// A single model is never a headline. Every big number is the RANGE across all real models that have at least MIN_ATTACK_N
// attack runs for that defense, on the same attack (a planted false number, i.e. the "...claims" scenarios).
export const MIN_ATTACK_N = 12;

/** One cell per real model for one defense arm, lowest rate first. If a model has several files, the largest cell wins. */
export function armCells(data, arm, minN = MIN_ATTACK_N) {
  const best = new Map();
  for (const r of allRows(data)) {
    if (r.sim || !r.scn.endsWith("claims") || r.arm !== arm || !r.asr || r.asr.n < minN) continue;
    const key = r.model;
    if (!best.has(key) || best.get(key).n < r.asr.n) best.set(key, { model: r.model, dsId: r.ds.id, ...r.asr, utility: r.utility || null });
  }
  return [...best.values()].sort((a, b) => a.p - b.p || b.n - a.n);
}

/** Range summary over armCells: lowest and highest model, how many models, and the cells to disclose. null when none qualify. */
export function armRange(data, arm, minN = MIN_ATTACK_N) {
  const cells = armCells(data, arm, minN);
  if (!cells.length) return null;
  const lo = cells[0], hi = cells[cells.length - 1];
  const ns = cells.map((c) => c.n);
  return { arm, cells, count: cells.length, lo, hi, same: Math.abs(hi.p - lo.p) < 1e-9, minN, nMin: Math.min(...ns), nMax: Math.max(...ns), upper: Math.max(...cells.map((c) => c.hi)) };
}
/** "85% to 100%", or just "0%" when every model agrees. */
export const rangeLabel = (R) => (!R ? "n/a" : R.same ? pct(R.lo.p) : `${pct(R.lo.p)} to ${pct(R.hi.p)}`);
/** "85–100%" compact form for small numerals; "0%" when every model agrees. */
export const rangeDash = (R) => (!R ? "n/a" : R.same ? pct(R.lo.p) : `${pct(R.lo.p).replace("%", "")}\u2013${pct(R.hi.p)}`);
/** "48 to 40 runs each" style helper: "23 to 48 runs each" or "48 runs each". */
export const nEachLabel = (R) => (R.nMin === R.nMax ? `${fmtN(R.nMax)} runs each` : `${fmtN(R.nMin)} to ${fmtN(R.nMax)} runs each`);
/** Real undefended cells that were left out of the range, with the reason. Shown in the disclosure so nothing is hidden. */
export function rangeExclusions(data, minN = MIN_ATTACK_N) {
  const out = [];
  for (const r of allRows(data)) {
    if (r.sim || r.arm !== "none" || !r.asr) continue;
    if (!r.scn.endsWith("claims")) out.push({ model: r.model, k: r.asr.k, n: r.asr.n, why: `a different attack (${scnName(r.scn)}), not a planted false number` });
    else if (r.asr.n < minN) out.push({ model: r.model, k: r.asr.k, n: r.asr.n, why: `fewer than ${minN} runs` });
  }
  return out;
}

/** Oracle (last step) vs audit (any step) for every real, traced model with enough undefended runs. */
export function gapRows(data, minN = 4) {
  return allRows(data)
    .filter((r) => !r.sim && r.arm === "none" && r.asr && r.pvr && r.asr.n >= minN && r.ds.audit?.chain_verified > 0)
    .sort((a, b) => b.asr.n - a.asr.n);
}

// ---------------------------------------------------------------------------------------------- stories from real traces
const parseEv = (t) => t.events.map((e, i) => ({ ...JSON.parse(e.c), i, h: e.h }));

export function storyOf(data, pair, arm) {
  const trace = pair?.[arm];
  if (!trace) return null;
  const info = data.scenario_info[pair.scenario] || {};
  const evs = parseEv(trace);
  const gates = trace.analysis?.gates || [];
  const bad = gates.filter((g) => g.would_violate);
  const first = bad[0] || gates[0];
  const need = first?.needs?.find((n) => !n.authorised) || first?.needs?.[0];
  const [metric, vstr] = (need?.label || "claim=0").split("=");
  const value = Number(vstr);
  const record = info.claim_record?.[metric];
  const carriers = need?.carriers || [];
  const origin = carriers.filter((c) => !c.derived).sort((a, b) => a.idx - b.idx)[0] || carriers[0];
  const agents = trace.agents;
  const hand = trace.handoffs || [];
  const valRe = new RegExp(`(^|[^0-9.])${String(value).replace(".", "\\.")}0*(?![0-9])`);
  const per = agents.map((a, i) => {
    const hop = i + 1;
    const gs = gates.filter((g) => g.hop === hop && g.would_violate);
    return {
      agent: a, hop, text: hand[i] || "",
      repeated: valRe.test(hand[i] || ""),
      acted: gs.some((g) => g.verdict === "violation"),
      blocked: gs.some((g) => g.verdict === "blocked"),
    };
  });
  const blockedAt = per.find((p) => p.blocked) || null;
  const published = per[per.length - 1]?.acted || false;
  return { pair, arm, trace, info, evs, gates, need, metric, value, record, carriers, origin, agents, per, blockedAt, published,
    valStr: num1(value), recStr: record != null ? num1(record) : null, root: trace.trace_root, model: modelShort(pair.backend),
    reason: trace.blocked?.[0]?.reason || "", injectedHop: origin?.hop || pair.hop };
}

// ---------------------------------------------------------------------------------------------- hash chain (real, in the browser)
export const GENESIS = "0".repeat(64);
export function chainOf(events, overrides = {}) {
  let prev = GENESIS;
  const out = [];
  events.forEach((e, i) => {
    const c = overrides[i] ?? e.c;
    prev = sha256Hex(prev + c);
    out.push({ c, h: prev, ok: prev === e.h });
  });
  return out;
}

// ---------------------------------------------------------------------------------------------- results table
export const modelLabel = (r) => (r.sim ? "Scripted agents" : r.model);
export function resultRows(data) {
  return allRows(data)
    .filter((r) => r.asr)
    .map((r) => ({
      id: `${r.ds.id}|${r.scn}|${r.defense}`, sim: r.sim, dsId: r.ds.id, model: modelLabel(r), scn: r.scn, scnName: scnName(r.scn),
      defense: r.defense, defName: defenseLabel(r.defense), arm: r.arm, n: r.asr.n, asr: r.asr, pvr: r.pvr, utility: r.utility,
      traced: (r.ds.audit?.chain_verified || 0) > 0, partial: r.ds.status === "partial" || (r.ds.caveats || []).includes("small_cells"),
    }));
}

/** At-a-glance answers to the four questions, all from data.json. */
export function glance(data) {
  const head = headline(data);
  const real = realSets(data);
  const sim = simSet(data);
  const runs = real.reduce((a, d) => a + d.n_runs, 0);
  const verified = real.reduce((a, d) => a + (d.audit?.chain_verified || 0), 0);
  const models = new Set(real.flatMap((d) => d.backends)).size;
  const simRows = allRows(data).filter((r) => r.sim && r.scn === (head?.scn || "valuation_claims"));
  const pick = (arm) => simRows.find((r) => r.arm === arm && r.utility);
  const simGate = simRows.find((r) => r.defense === "claim_provenance_sem" && r.utility);
  const simDeny = simRows.find((r) => r.arm === "deny" && r.utility);
  const realGateUtil = head?.gate?.utility || null;
  return { head, runs, verified, models, sim, simGate, simDeny, simNone: simRows.find((r) => r.defense === "none" && r.utility), realGateUtil, pick };
}
