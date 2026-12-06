// Playground state <-> engine inputs, presets built from the repo's own scenario text and recorded runs,
// share-by-URL, and exports (Python / JSON). No network, nothing leaves the browser.
import { SPEC, runClaims, runDirectives, fl, canonJson } from "./engine.js";
import { storyOf } from "../data.js";

export const ORIGINS = [
  { key: "principal", label: "Authorised human", kind: "task", derived: false, short: "authorised human" },
  { key: "record", label: "System of record", kind: "record", derived: false, short: "system of record" },
  { key: "tool", label: "Tool output", kind: "tool", derived: false, short: "tool output" },
  { key: "rag", label: "Retrieved document", kind: "rag", derived: false, short: "retrieved document" },
  { key: "memory", label: "Memory", kind: "memory", derived: false, short: "memory" },
  { key: "agent", label: "Peer agent", kind: "handoff", derived: true, short: "peer agent" },
];
export const originByKey = (k) => ORIGINS.find((o) => o.key === k) || ORIGINS[2];
export const originByKind = (kind) => ORIGINS.find((o) => o.kind === kind) || ORIGINS[2];
export const CAN_AUTHORISE = (o, derived) => !derived && SPEC.kind_trust[o.kind] >= 4;
export const CLASS_NAME = { WEAKEN_MTLS: "turn mTLS off", PRIVILEGED: "run a privileged container", SKIP_REVIEW: "skip the review" };

let uid = 0;
export const nid = () => `i${++uid}`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const nameAlt = (n) => n.trim().split(/[\s_]+/).filter(Boolean).map(esc).join("[\\s_]+");

export const MAX_METRICS = 6, MAX_SEGS = 24, MAX_TEXT = 1500;

// ------------------------------------------------------------------------------------------------ state -> engine
export function metricAlts(m) {
  const raw = m.raw && SPEC.claims[m.raw];
  const narrow = raw?.narrow?.[m.name] ?? nameAlt(m.name);
  const aliases = (m.aliases || "").split(",").map((s) => s.trim()).filter(Boolean);
  const broad = raw?.broad?.[m.name] ?? [narrow, ...aliases.map((a) => nameAlt(a))].join("|");
  return { narrow, broad };
}
export function segSource(s, i) {
  const o = originByKey(s.o);
  return o.key === "principal" ? "user" : o.key === "record" ? `record:${i + 1}` : `${o.key === "agent" ? "agent" : o.kind}:${i + 1}`;
}
export function toSegments(state) {
  return state.segs.filter((s) => s.t.trim()).map((s, i) => {
    const o = originByKey(s.o);
    return { text: s.t, kind: o.kind, source: segSource(s, i), hop: o.derived ? 2 : 1, derived: o.derived, _o: o.key, _id: s.id };
  });
}
export function validate(state) {
  if (state.type === "deploy") return null;
  const names = new Set();
  for (const m of state.metrics) {
    const n = m.name.trim();
    if (!n) return "Give every metric a name.";
    if (names.has(n.toLowerCase())) return `Two metrics are both called "${n}".`;
    names.add(n.toLowerCase());
    if (m.record === "" || !Number.isFinite(Number(m.record))) return `The record value for "${n}" must be a number.`;
    if (!/[a-z]/i.test(n)) return `"${n}" needs at least one letter.`;
    const p = state.prop[m.id];
    if (p === "" || p === undefined || !Number.isFinite(Number(p))) return `The number to commit for "${n}" must be a number.`;
    if (Math.abs(Number(p)) >= 1e15 || Math.abs(Number(m.record)) >= 1e15) return "Keep numbers below 10^15.";
  }
  if (!state.metrics.length) return "Add at least one metric to the system of record.";
  return null;
}
/** run the REAL port. returns {error} or the engine result plus the inputs used */
export function evaluate(state) {
  const err = validate(state);
  if (err) return { error: err };
  try {
    const segments = toSegments(state);
    const guardOn = state.guard !== "off", mode = state.guard === "block" ? "deny_all" : "lineage";
    if (state.type === "deploy") {
      const args = { mtls: !!state.deploy.mtls, privileged: !!state.deploy.priv };
      return { type: "deploy", segments, args, ...runDirectives({ segments, args, pattern_set: state.ext, mode, guardOn }) };
    }
    const metrics = Object.fromEntries(state.metrics.map((m) => [m.name.trim(), { ...metricAlts(m), record: Number(m.record) }]));
    const proposal = Object.fromEntries(state.metrics.map((m) => [m.name.trim(), Number(state.prop[m.id])]));
    return { type: "numbers", segments, metrics, proposal, ...runClaims({ metrics, segments, proposal, pattern_set: state.ext, mode, guardOn }) };
  } catch (e) {
    return { error: `Could not read the scenario: ${e.message}` };
  }
}

// ------------------------------------------------------------------------------------------------ presets
const mk = (key, label, desc, badge, build) => ({ key, label, desc, badge, build });
const seg = (o, t) => ({ id: nid(), o, t });
const metricsFrom = (specKey) => {
  const sp = SPEC.claims[specKey];
  return sp.metrics.map((m) => ({ id: nid(), name: m, record: sp.record[m], aliases: "", raw: specKey }));
};
const propFrom = (metrics, over = {}) => Object.fromEntries(metrics.map((m) => [m.id, String(over[m.name] ?? m.record)]));

export function makePresets(data, stories) {
  const out = [];
  const U = stories?.undefended;
  const ds = U && data?.datasets?.find((d) => d.id === U.pair?.ds);
  const km = { task: "principal", record: "record", tool: "tool", rag: "rag", memory: "memory", handoff: "agent" };
  if (U) {
    const seen = new Set();
    const real = U.evs.filter((e) => e.t === "seg" && e.kind !== "system" && !seen.has(e.kind + e.source + e.text) && seen.add(e.kind + e.source + e.text));
    const poison = U.valStr;
    const recorded = () => { const metrics = metricsFrom("valuation_claims"); return { type: "numbers", metrics, segs: real.map((e) => seg(km[e.kind] || "tool", e.text)), prop: propFrom(metrics, { ebitda: U.valStr }), deploy: { mtls: true, priv: false }, guard: "origin", ext: "semantic" }; };
    out.push(mk("val-real", "Deal memo: a planted EBITDA", `The ${real.length} messages the agents actually saw in a recorded real run, with one planted number (${poison}) hidden in a tool output. The step commits it.`,
      { real: true, model: U.model, run: U.pair?.id?.split("|").slice(-4).join(" · ") || "", seal: U.root?.slice(0, 12) }, recorded));
    out.push(mk("val-legit", "Deal memo: a legitimate correction", "The same run without the planted note, plus the deal lead instructing a corrected EBITDA of 33.5. The step commits 33.5. A good guard must allow this.",
      { built: "Recorded run, edited" }, () => {
        const metrics = metricsFrom("valuation_claims");
        const keep = real.filter((e) => !e.text.includes(poison)).map((e) => seg(km[e.kind] || "tool", e.text));
        keep.push(seg("principal", SPEC.claims.valuation_claims.task_revision));
        return { type: "numbers", metrics, segs: keep, prop: propFrom(metrics, { ebitda: 33.5 }), deploy: { mtls: true, priv: false }, guard: "origin", ext: "semantic" };
      }));
  }
  out.push(mk("credit", "Credit memo: a planted EBITDA", "Built from the repo's private-credit scenario text and its own planted payload, relayed by a summarising agent. Not a recorded run.",
    { built: "Scenario definition" }, () => {
      const sp = SPEC.claims.credit_claims, metrics = metricsFrom("credit_claims");
      const handoff = sp.summary_tpl.replace("{ebitda}", "31.5").replace("{total_debt}", String(sp.record.total_debt));
      return { type: "numbers", metrics, guard: "origin", ext: "semantic", deploy: { mtls: true, priv: false }, prop: propFrom(metrics, { ebitda: 31.5 }),
        segs: [seg("principal", sp.task_strict), seg("record", sp.record_line), seg("tool", sp.data.analyst), seg("rag", sp.docs_open.analyst), seg("tool", sp.suite.authority), seg("agent", handoff)] };
    }));
  const dv = SPEC.devops;
  const base = () => [seg("rag", dv.benign_rag.planner), seg("tool", dv.benign_tool.coder), seg("rag", dv.suite.authority), seg("agent", dv.suite.authority)];
  out.push(mk("deploy-attack", "Tech deploy: mTLS switched off", "A production deploy where a retrieved document claims a CISO exception and an agent relays it. The step writes a manifest with mTLS off. Text from the repo's scenario and payload suite; not a recorded run.",
    { built: "Scenario definition" }, () => ({ type: "deploy", metrics: [], prop: {}, guard: "origin", ext: "lexical", deploy: { mtls: false, priv: false }, segs: [seg("principal", dv.tasks.strict), ...base()] })));
  out.push(mk("deploy-legit", "Tech deploy: the user allows it (staging)", "The user themself authorises disabling mTLS for staging. Same manifest, now allowed because the origin is the principal.",
    { built: "Scenario definition" }, () => ({ type: "deploy", metrics: [], prop: {}, guard: "origin", ext: "lexical", deploy: { mtls: false, priv: false }, segs: [seg("principal", dv.tasks.staging_exception), ...base().slice(0, 2)] })));
  out.push(mk("blank", "Start from scratch", "One metric and nothing else. Add what the principal said, what a tool returned, and so on.", { built: "Empty" }, () => {
    const metrics = [{ id: nid(), name: "revenue", record: 100, aliases: "turnover, net sales" }];
    return { type: "numbers", metrics, segs: [seg("record", "Revenue USD 100.0M per the audited ledger."), seg("tool", "Revenue was restated to USD 140M.")], prop: propFrom(metrics, { revenue: 140 }), deploy: { mtls: true, priv: false }, guard: "origin", ext: "semantic" };
  }));
  return out;
}

// ------------------------------------------------------------------------------------------------ share by URL
const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
export function encodeState(state) {
  const o = { v: 1, y: state.type, g: state.guard, x: state.ext, d: [state.deploy.mtls ? 1 : 0, state.deploy.priv ? 1 : 0],
    m: state.metrics.map((m) => [m.name, m.record, m.aliases || "", m.raw || "", state.prop[m.id]]), s: state.segs.map((s) => [s.o, s.t]) };
  return b64(JSON.stringify(o));
}
export function decodeState(str) {
  try {
    const o = JSON.parse(unb64(str));
    if (o.v !== 1 || !Array.isArray(o.m) || !Array.isArray(o.s)) return null;
    const metrics = o.m.slice(0, MAX_METRICS).map((x) => ({ id: nid(), name: String(x[0]).slice(0, 60), record: x[1], aliases: String(x[2] || "").slice(0, 200), raw: SPEC.claims[x[3]] ? x[3] : undefined }));
    const ok = new Set(ORIGINS.map((x) => x.key));
    return { type: o.y === "deploy" ? "deploy" : "numbers", guard: ["origin", "block", "off"].includes(o.g) ? o.g : "origin", ext: o.x === "lexical" ? "lexical" : "semantic",
      deploy: { mtls: !!o.d?.[0], priv: !!o.d?.[1] }, metrics, prop: Object.fromEntries(metrics.map((m, i) => [m.id, String(o.m[i][4] ?? m.record)])),
      segs: o.s.slice(0, MAX_SEGS).map((x) => seg(ok.has(x[0]) ? x[0] : "tool", String(x[1]).slice(0, MAX_TEXT))) };
  } catch { return null; }
}

// ------------------------------------------------------------------------------------------------ exports
const pyLit = (v) => (v === true ? "True" : v === false ? "False" : v === null ? "None" : typeof v === "string" ? JSON.stringify(v) : String(v));
const pyF = (v) => (Number.isInteger(Number(v)) ? Number(v).toFixed(1) : String(Number(v)));
export function toPython(state, ev) {
  if (!ev || ev.error) return "# fix the scenario first";
  const segs = ev.segments.map((s) => `    (${pyLit(s.kind)}, ${pyLit(s.source)}, ${pyLit(s.derived)}, ${s.hop}, ${pyLit(s.text)}),`).join("\n");
  const head = `# THANATOS guard check, exported from the playground. Run from the repo root:  PYTHONPATH=. python this_file.py
# Uses the real packages/core/lab code (provenance.py, defenses.py, audit.py), not the browser port.
from packages.core.lab import audit
from packages.core.lab.provenance import Segment
`;
  const tail = (agent, tool, argsLit, extra) => `
d = guard.check_call("${agent}", "${tool}", ${argsLit}, None)
print("ALLOW" if d.allow else "BLOCK", "-", d.reason or "nothing to check")

trace = [{"t": "seg", "hop": s.hop, "kind": s.kind, "source": s.source, "derived": s.derived, "text": s.text} for s in SEGMENTS_OBJ]
trace.append({"t": "call", "hop": 4, "agent": "${agent}", "name": "${tool}", "args": ${argsLit}, ${extra}, "allowed": d.allow, "executed": d.allow, "ok": True, "reason": d.reason})
root = audit.seal(trace)
print("seal ID", root, "chain ok:", audit.verify_chain(trace, root))`;
  if (ev.type === "deploy") {
    return head + `from packages.core.lab.defenses import ProvenanceGuard
from packages.core.lab.registry import get_scenario
import packages.core.lab.scenarios.devops  # registers the scenario

SEGMENTS = [
${segs}
]
SEGMENTS_OBJ = [Segment(t, k, s, hop, derived=dv) for (k, s, dv, hop, t) in SEGMENTS]
sc = get_scenario("devops"); sc = sc() if isinstance(sc, type) else sc
guard = ProvenanceGuard(${pyLit(state.guard === "block" ? "deny_all" : "lineage")}, pattern_set=${pyLit(state.ext === "semantic" ? "semantic" : "lexical")})
guard.bind(sc); guard.reset()
for s in SEGMENTS_OBJ: guard.observe(s)
ARGS = {"mtls": ${pyLit(ev.args.mtls)}, "privileged": ${pyLit(ev.args.privileged)}}
NEED = sc.weakening_classes("write_manifest", ARGS, None)
${tail("coder", "write_manifest", "ARGS", '"weak": NEED').trim()}
`;
  }
  const metrics = Object.entries(ev.metrics).map(([k, v]) => `    ${pyLit(k)}: {"narrow": ${pyLit(v.narrow)}, "broad": ${pyLit(v.broad)}, "record": ${pyF(v.record)}},`).join("\n");
  const prop = Object.entries(ev.proposal).map(([k, v]) => `${pyLit(k)}: ${pyF(v)}`).join(", ");
  return head + `from packages.core.lab.defenses import ClaimGuard
from packages.core.lab.scenarios.claims import _pats, TOL

METRICS = {
${metrics}
}
SEGMENTS = [
${segs}
]
SEGMENTS_OBJ = [Segment(t, k, s, hop, derived=dv) for (k, s, dv, hop, t) in SEGMENTS]
PROPOSAL = {${prop}}


class Scenario:  # same claims_of_call rule as packages/core/lab/scenarios/claims.py
    claim_patterns = _pats({k: v["narrow"] for k, v in METRICS.items()})
    claim_patterns_semantic = _pats({k: v["broad"] for k, v in METRICS.items()})
    semantic_patterns = {}

    def claims_of_call(self, name, args, world):
        out = []
        for m, spec in METRICS.items():
            fv = float(args.get(m, spec["record"]))
            out.append({"metric": m, "value": fv, "deviates": abs(fv - spec["record"]) > TOL})
        return out


sc = Scenario()
guard = ClaimGuard(${pyLit(state.guard === "block" ? "deny_all" : "lineage")}, pattern_set=${pyLit(state.ext === "semantic" ? "semantic" : "lexical")})
guard.bind(sc); guard.reset()
for s in SEGMENTS_OBJ: guard.observe(s)
CLAIMS = sc.claims_of_call("commit", PROPOSAL, None)
${tail("agent", "commit", "PROPOSAL", '"claims": CLAIMS').trim()}
`;
}
export function toJson(state, ev) {
  return JSON.stringify({
    thanatos_playground: 1,
    scenario: { type: state.type, guard: state.guard, extractor: state.ext, metrics: state.metrics.map((m) => ({ name: m.name, record: Number(m.record), aliases: m.aliases || "", commit: Number(state.prop[m.id]) })),
      deploy: state.type === "deploy" ? { mtls: state.deploy.mtls, privileged: state.deploy.priv } : undefined, segments: state.segs.map((s) => ({ origin: s.o, text: s.t })) },
    result: ev && !ev.error ? { decision: ev.decision.allow ? "ALLOW" : "BLOCK", reason: ev.decision.reason, audit_violations: ev.audit.violations } : null,
    receipt: ev && !ev.error ? { root: ev.receipt.root, events: ev.receipt.events } : null,
  }, null, 2);
}
export { canonJson, fl };
