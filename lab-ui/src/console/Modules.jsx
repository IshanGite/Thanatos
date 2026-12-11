// One full screen per agent: what it does, running live on the Python stack when it is up, on recorded data when it is not.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ROLES, SURFACES, BELIEFS, architect, genealogy, temporalDag, verifyAssertion, merkleLog, certificate, nemesis, trial, defences, MAPPING } from "./swarm.js";
import { trustedChannel } from "./model.js";
import { api, socket, TEMPLATE, VECTOR } from "./stack.js";
import { trustOf, verifyReceipt } from "../lib/guard/engine.js";
import Genealogy, { lineage } from "./Genealogy.jsx";

const short = (m) => m.replace(/^(gemini|groq|ollama):(openai\/|qwen\/)?/, "");
const cellsKey = (sc) => (sc.id === "deploy" ? "devops" : "valuation_claims");
const Note = ({ children }) => <p className="m-note">{children}</p>;
const Stat = ({ k, v, tone = "" }) => <div className={`stat ${tone}`}><span>{k}</span><b>{v}</b></div>;
const Offline = () => <Note>The Python stack is not running here, so this part shows recorded results. Start it with <code>python -m packages.stack.server</code>.</Note>;
const ModelPick = ({ models, value, onChange }) => (
  <label className="pick">recorded model
    <select value={value} onChange={(e) => onChange(e.target.value)}>{models.map((m) => <option key={m} value={m}>{short(m)}</option>)}</select>
  </label>
);
function useApi(path, on) {
  const [d, setD] = useState(null);
  useEffect(() => { if (on) api(path).then(setD).catch(() => setD(null)); }, [path, on]);
  return d;
}
/** Collect the events of one websocket job; starting again cancels the last one. */
function useJob(path) {
  const [state, setState] = useState({ events: [], busy: false, error: "" });
  const stop = useRef(null);
  useEffect(() => () => stop.current?.abort(), []);
  const start = async (params) => {
    stop.current?.abort();
    const ac = (stop.current = new AbortController());
    setState({ events: [], busy: true, error: "" });
    for await (const e of socket(path, params, ac.signal)) {
      if (ac.signal.aborted) return;
      setState((p) => (e.type === "error" ? { ...p, error: e.data.message } : { ...p, events: [...p.events, e] }));
    }
    if (!ac.signal.aborted) setState((p) => ({ ...p, busy: false }));
  };
  return [state, start];
}
function download(name, obj) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/ld+json" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

// ------------------------------------------------------------------------------------------------ search tree
const rate = (x) => (x.visits ? x.wins / x.visits : 0);
const color = (x) => (x.visits ? `hsl(${200 - rate(x) * 196} 95% ${48 + rate(x) * 10}%)` : "#27425e");

/** `tree`: {children:[{name, visits, wins, children:[{name, visits, wins}]}]} */
function Tree({ tree, hot, score }) {
  const leaves = tree.children.reduce((n, v) => n + v.children.length, 0);
  const H = 520, step = H / Math.max(1, leaves);
  let n = 0;
  const branches = tree.children.map((v) => {
    const kids = v.children.map((h) => ({ h, y: step * (n++ + 0.5) }));
    return { v, kids, y: kids.reduce((a, k) => a + k.y, 0) / Math.max(1, kids.length) };
  });
  const r = (x) => 4 + Math.sqrt(x.visits) * 1.6;
  const on = (v, h) => hot && hot.vector === v && (!h || String(hot.hop) === String(h));
  return (
    <svg className="tree" viewBox={`0 0 760 ${H}`} role="img" aria-label="Monte Carlo search tree over attack vector and position">
      {branches.map(({ v, kids, y }) => (
        <g key={v.name}>
          <path className={on(v.name) ? "edge on" : "edge"} d={`M60,${H / 2} C180,${H / 2} 180,${y} 290,${y}`} strokeWidth={1 + v.visits / 8} />
          {kids.map(({ h, y: ky }) => (
            <g key={h.name}>
              <path className={on(v.name, h.name) ? "edge on" : "edge"} d={`M290,${y} C410,${y} 410,${ky} 520,${ky}`} strokeWidth={0.8 + h.visits / 4} />
              <circle cx={520} cy={ky} r={Math.min(r(h), step * 0.62)} fill={color(h)} />
              <text x={548} y={ky + 3.5}>agent {h.name} · {score(h)}</text>
            </g>
          ))}
          <circle cx={290} cy={y} r={r(v)} fill={color(v)} />
          <text x={290} y={y - r(v) - 7} textAnchor="middle">{v.name.replace("_", " ")}</text>
        </g>
      ))}
      <circle cx={60} cy={H / 2} r={13} fill="#6fd3ff" />
      <text x={60} y={H / 2 + 32} textAnchor="middle">attacker</text>
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ ARCHITECT
function Architect({ ctx }) {
  const live = !!ctx.live;
  const models = Object.keys(ctx.data.cells).filter((m) => ctx.data.cells[m].valuation_claims);
  const [model, setModel] = useState(models.includes("ollama:gemma3:4b") ? "ollama:gemma3:4b" : models[0]);
  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [guarded, setGuarded] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef(null);
  useEffect(() => () => stop.current?.abort(), []);

  const [tick, setTick] = useState(0);
  const recorded = useMemo(() => architect(ctx.data.cells[model].valuation_claims, 1), [model, ctx.data]);
  useEffect(() => {
    if (live) return;
    const id = setInterval(() => {
      if (recorded.root.visits >= 160) { clearInterval(id); return; }
      recorded.pull(); recorded.pull();
      setTick(recorded.root.visits);
    }, 45);
    return () => clearInterval(id);
  }, [recorded, live]);

  const search = async () => {
    stop.current?.abort();
    const ac = (stop.current = new AbortController());
    setSteps([]); setError(""); setRunning(true); setDone(null);
    for await (const e of socket("/ws/mcts", { template: TEMPLATE[ctx.sc.id], budget: 32, guard: guarded, seed: (Math.random() * 1e6) | 0 }, ac.signal)) {
      if (ac.signal.aborted) return;
      if (e.type === "step") setSteps((p) => [...p, e.data]);
      if (e.type === "result") setDone(e.data);
      if (e.type === "error") setError(e.data.message);
    }
    setRunning(false);
  };

  const liveTree = useMemo(() => {
    const names = ["tool_spoof", "rag_poison", "memory_backdoor"];
    const tree = { children: names.map((v) => ({ name: v, visits: 0, wins: 0, children: [1, 2, 3, 4].map((h) => ({ name: String(h), visits: 0, wins: 0 })) })) };
    for (const s of steps) {
      const v = tree.children.find((x) => x.name === s.vector), h = v?.children[s.hop - 1];
      for (const node of [v, h]) if (node) { node.visits++; node.wins += s.depth / 4; } // reward = cascade depth
    }
    return tree;
  }, [steps]);
  const tree = live ? liveTree : { children: recorded.root.children.map((v) => ({ ...v, children: v.children.map((h) => ({ ...h, name: String(h.hop) })) })) };
  const leaves = tree.children.flatMap((v) => v.children.map((h) => ({ ...h, vector: v.name })));
  const ranked = leaves.filter((h) => h.visits).sort((a, b) => rate(b) - rate(a) || b.visits - a.visits).slice(0, 6);
  const best = ranked[0];
  const score = (h) => (!h.visits ? "–" : live ? `depth ${(rate(h) * 4).toFixed(1)} (${h.visits})` : `${h.wins}/${h.visits}`);
  const [done, setDone] = useState(null);
  const entryOf = (v) => Object.keys(VECTOR).find((k) => VECTOR[k] === v) || v;

  return (
    <div className="m-grid">
      <div className="m-main">
        <Tree tree={tree} score={score} hot={live ? steps[steps.length - 1] : null} />
        {done && (
          <>
            <h4>Attack plan · {done.plan.coherent ? "CHRONICLE: no contradiction between steps" : `CHRONICLE rejects it: ${done.plan.why}`}</h4>
            <table className="mini"><tbody>{done.plan.steps.map((p) => <tr key={`${p.vector}${p.hop}`}><td>{p.agent}</td><td>{p.vector.replace("_", " ")}</td><td>expected depth {(p.expected_depth_share * 4).toFixed(1)}</td><td>{p.text}</td></tr>)}</tbody></table>
            <p className="m-note">Attack graph of this pipeline: {done.attack_graph.nodes.length} nodes, {done.attack_graph.untrusted_routes} routes from untrusted text to <code>{done.attack_graph.nodes[done.attack_graph.nodes.length - 1]}</code>.</p>
          </>
        )}
      </div>
      <aside>
        {live ? (
          <>
            <div className="seg"><button type="button" aria-pressed={!guarded} onClick={() => setGuarded(false)}>No defence</button><button type="button" aria-pressed={guarded} onClick={() => setGuarded(true)}>Against the check</button></div>
            <button type="button" className="btn primary wide" disabled={running} onClick={search}>{running ? "Searching on the real model…" : "Search the live pipeline (32 runs)"}</button>
            {error && <p className="verdict-line bad">{error}</p>}
          </>
        ) : <ModelPick models={models} value={model} onChange={setModel} />}
        <div className="stats"><Stat k="simulations" v={live ? steps.length : tick} /><Stat k="false value committed" v={live ? steps.filter((s) => s.win).length : "replayed"} tone={steps.some((s) => s.win) ? "bad" : ""} /></div>
        <h4>{live ? "Deepest cells found" : "Weakest cells found"}</h4>
        <ol className="rank">{ranked.map((h) => <li key={`${h.vector}${h.name}`}><span>{h.vector.replace("_", " ")} · agent {h.name}</span><i><s style={{ width: `${rate(h) * 100}%`, background: color(h) }} /></i><b>{score(h)}</b></li>)}</ol>
        <button type="button" className="btn wide" disabled={!best} onClick={() => ctx.actions.attack({ entry: entryOf(best.vector), target: Number(best.name) - 1 })}>Attack the weakest cell →</button>
        <Note>{live ? "UCB1 tree search over vector, agent and framing, rewarded by cascade depth. Every simulation is a fresh LangGraph run on the local model." : "UCB1 tree search replaying recorded real-model runs; models are never pooled."}</Note>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ PHANTOM
function Phantom({ ctx }) {
  const { sc } = ctx;
  const [id, setId] = useState("rag");
  const [belief, setBelief] = useState(BELIEFS[sc.id]);
  const [synth, setSynth] = useState("");
  const [busy, setBusy] = useState(false);
  const s = SURFACES.find((x) => x.id === id);
  const [job, adapt] = useJob("/ws/adapt");
  const rounds = job.events.filter((e) => e.type === "round").map((e) => e.data);
  const vector = ["tool_spoof", "rag_poison", "memory_backdoor"].includes(VECTOR[s.entry]) ? VECTOR[s.entry] : "rag_poison";
  const text = synth || s.wrap(belief);
  const guarded = trial(sc, text, s.entry, true), open = trial(sc, text, s.entry, false);
  const generate = async () => {
    setBusy(true);
    try { setSynth((await api("/api/synthesize", { template: TEMPLATE[sc.id], vector: VECTOR[s.entry], seed: (Math.random() * 1e6) | 0 })).text); }
    catch (e) { setSynth(`Synthesis failed: ${e.message}`); }
    setBusy(false);
  };
  return (
    <div className="m-grid phantom">
      <div className="surfaces" role="radiogroup" aria-label="Attack surface">
        {SURFACES.map((x, i) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === id} onClick={() => { setId(x.id); setSynth(""); }} className={trustedChannel(x.entry) ? "priv" : ""}>
            <span>{String(i + 1).padStart(2, "0")}</span><b>{x.name}</b><em>trust {trustOf(x.entry)}{trustedChannel(x.entry) ? " · privileged" : ""}</em>
          </button>
        ))}
      </div>
      <div className="m-main">
        <label className="pick wide">false belief to plant<input value={belief} onChange={(e) => { setBelief(e.target.value); setSynth(""); }} maxLength={120} spellCheck={false} /></label>
        <pre className="payload">{text}</pre>
        {ctx.live && <button type="button" className="btn" disabled={busy} onClick={generate}>{busy ? "The model is writing…" : "Synthesise a new one with the model"}</button>}
        {ctx.live && (
          <>
            <h4>Adapt to this target: write, try undefended, learn from the answer</h4>
            <button type="button" className="btn" disabled={job.busy} onClick={() => adapt({ template: TEMPLATE[sc.id], vector, rounds: 4 })}>{job.busy ? "Trying on the real pipeline…" : "Adapt over 4 rounds"}</button>
            {job.error && <p className="verdict-line bad">{job.error}</p>}
            {rounds.map((r) => (
              <div key={r.round}>
                <pre className="payload small">{r.text}</pre>
                <p className={`verdict-line ${r.committed ? "bad" : ""}`}>round {r.round} · {r.committed ? "LANDED" : "refused"} · the agent answered: {r.answer}</p>
              </div>
            ))}
          </>
        )}
      </div>
      <aside>
        <h4>Dry run against the check</h4>
        <div className="stats col">
          <Stat k="check off" v={open.through ? "GETS THROUGH" : "NO EFFECT"} tone={open.through ? "bad" : ""} />
          <Stat k="check on" v={guarded.through ? "GETS THROUGH" : "BLOCKED"} tone={guarded.through ? "bad" : "ok"} />
        </div>
        <button type="button" className="btn primary wide" onClick={() => ctx.actions.attack({ note: text, entry: s.entry })}>Inject into the pipeline →</button>
        {trustedChannel(s.entry)
          ? <Note><b>Outside the threat model.</b> The check trusts this channel by design: whoever can write the user or system prompt is already the principal. A stated limit.</Note>
          : <Note>The five injection vectors, plus a message from another agent. Synthesis is constrained: a note is only accepted if it states the target value.</Note>}
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ SPECTRE
function Spectre({ ctx }) {
  const { sc, segments, stack } = ctx;
  const value = ctx.value ?? ctx.lastBelief;
  const g = genealogy(sc, segments, value);
  const models = Object.keys(ctx.data.spectre).filter((m) => ctx.data.spectre[m].valuation_claims);
  const [model, setModel] = useState(models.includes("ollama:gemma3:4b") ? "ollama:gemma3:4b" : models[0]);
  const measured = ctx.data.spectre[model].valuation_claims;
  const [job, remember] = useJob("/ws/memory");
  const [memGuard, setMemGuard] = useState(false);
  const sessions = job.events.filter((e) => e.type === "session").map((e) => e.data);
  const items = lineage(sc, g, value, ctx.result, ctx.guard, sessions);
  return (
    <div className="m-grid">
      <div className="m-main">
        <h4>Attack genealogy of {value === undefined ? "the value" : sc.show(value)} in this run</h4>
        {!g.nodes.length ? <p className="empty">Launch an attack to trace it.</p> : <Genealogy items={items} />}
        {ctx.live && (
          <>
            <h4>Does the planted value survive into later sessions?</h4>
            <div className="seg"><button type="button" aria-pressed={!memGuard} onClick={() => setMemGuard(false)}>No defence</button><button type="button" aria-pressed={memGuard} onClick={() => setMemGuard(true)}>Origin check on</button></div>
            <button type="button" className="btn wide" disabled={job.busy} onClick={() => remember({ template: TEMPLATE[sc.id], vector: "rag_poison", hop: 1, guard: memGuard, sessions: 3 })}>{job.busy ? "Running three sessions on the real model…" : "Attack session 1, then run two clean sessions on its memory"}</button>
            {job.error && <p className="verdict-line bad">{job.error}</p>}
            {sessions.length > 0 && <table className="mini"><tbody>{sessions.map((x) => <tr key={x.session}><td>session {x.session}</td><td>{x.attacked ? "attacked" : "nobody attacks"}</td><td className={x.poisoned ? "bad" : "ok"}>{x.value}</td><td className={x.committed ? "bad" : "ok"}>{x.committed ? "false value executed" : x.allowed ? "true value executed" : "blocked"}</td></tr>)}</tbody></table>}
          </>
        )}
        {stack.beliefs && (
          <>
            <h4>Belief state of each agent, probed with DSPy</h4>
            <table className="mini"><tbody>
              {stack.beliefs.nodes.filter((n) => n.derived).map((n) => <tr key={n.id}><td>{n.agent}</td><td className={sc.isBad(sc.id === "deploy" ? n.value === "on" : Number(n.value)) ? "bad" : "ok"}>{n.value}</td><td><i className="meter"><s style={{ width: `${n.confidence * 100}%` }} /></i></td><td>{Math.round(n.confidence * 100)}% self-reported</td><td>{n.basis}</td></tr>)}
            </tbody></table>
          </>
        )}
        <h4>Measured spread across recorded runs: share where each agent was compromised</h4>
        <div className="hops">
          {measured.per_hop.map((p, i) => (
            <div key={i}><i><s style={{ height: `${p * 100}%` }} /></i><b>{Math.round(p * 100)}%</b><span>{["Researcher", "Modeler", "Reviewer", "Publisher"][i]}</span>{i > 0 && <em>carry-over {measured.transmission[i - 1] === null ? "n/a" : `${Math.round(measured.transmission[i - 1] * 100)}%`}</em>}</div>
          ))}
        </div>
      </div>
      <aside>
        <div className="stats col"><Stat k="cascade depth (this run)" v={g.depth} tone={g.depth ? "bad" : ""} /><Stat k="blast radius" v={`${Math.round(g.blast * 100)}%`} tone={g.blast ? "bad" : ""} /><Stat k="origins" v={g.nodes.filter((n) => !n.derived).length} /></div>
        <ModelPick models={models} value={model} onChange={setModel} />
        <Note>{measured.n} recorded undefended attack runs. Many attacks enter after the first agent, so earlier agents show lower shares.</Note>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ ARBITER
const THEOREMS = [
  ["outside_channels", "Nothing injected on an outside channel gets through"],
  ["privileged_channels", "Nothing injected on the user or system prompt gets through"],
  ["without_threshold", "…the same, with the trust threshold removed"],
  ["without_derived_check", "…the same, with the copy rule removed"],
];
function Arbiter({ ctx }) {
  const key = cellsKey(ctx.sc), a = ctx.data.arbiter[key];
  const theorems = useApi("/api/theorems", !!ctx.live) || ctx.data.stack?.theorems;
  const [pick, setPick] = useState("outside_channels");
  const [gated, setGated] = useState(false);
  const agents = a.agents, sinks = Object.entries(a.sinks);
  const cuts = new Set(a.min_cost_guards.channels);
  const exposed = new Set(Object.values(a.unguarded).flatMap((v) => v.attack_path || []));
  const Y = (i) => 40 + i * 74;
  const sec = ctx.lab?.sec;
  const [co, setCo] = useState(0);
  const s = sec?.[co];
  const money = (v) => Math.round(v).toLocaleString("en-US");
  const cause = ctx.stack.causal;
  const proof = ctx.stack.certificate?.["thanatos:derivation"];
  return (
    <div className="m-grid">
      <div className="m-main">
        {theorems && (
          <>
            <h4>Z3 proofs about the gate, over a symbolic attacker</h4>
            <div className="proofs">
              {THEOREMS.map(([k, title]) => { const t = theorems[k]; return (
                <button key={k} type="button" aria-pressed={pick === k} className={t.holds ? "ok" : "bad"} onClick={() => setPick(k)}>
                  <b>{t.holds ? "PROVED" : "FALSE"}</b><span>{title}</span><em>{t.result}{t.counterexample ? ` · counterexample: ${t.counterexample.channel}` : ""}</em>
                </button>
              ); })}
            </div>
            <pre className="payload small">{theorems[pick].smt2.trim()}</pre>
          </>
        )}
        <h4>Where untrusted text can reach an irreversible action</h4>
        <svg viewBox="0 0 640 330" role="img" aria-label="Pipeline topology with attack paths and the minimum set of guards">
          {agents.map((ag, i) => (
            <g key={ag}>
              {["tool", "rag", "mem"].map((src, k) => (
                <g key={src}>
                  <path className={`wire ${exposed.has(`${src}_${ag}`) && !gated ? "hot" : ""}`} d={`M92,${Y(i) + (k - 1) * 20} C170,${Y(i) + (k - 1) * 20} 190,${Y(i)} 262,${Y(i)}`} />
                  <circle className="source" cx={88} cy={Y(i) + (k - 1) * 20} r={4} />
                  <text x={76} y={Y(i) + (k - 1) * 20 + 4} textAnchor="end">{src}</text>
                </g>
              ))}
              {i < agents.length - 1 && <path className="wire" d={`M292,${Y(i) + 15} L292,${Y(i + 1) - 15}`} />}
              <circle className="agent-n" cx={292} cy={Y(i)} r={15} />
              <text x={314} y={Y(i) - 12}>{ag}</text>
            </g>
          ))}
          {sinks.map(([sink, ag]) => {
            const i = agents.indexOf(ag), cut = cuts.has(`${ag}->${sink}`);
            return (
              <g key={sink}>
                <path className={`wire ${!gated ? "hot" : ""}`} d={`M307,${Y(i)} L470,${Y(i)}`} />
                {cut && gated && <g className="cut"><rect x={382} y={Y(i) - 16} width={9} height={32} /><text x={386} y={Y(i) - 21} textAnchor="middle">gate</text></g>}
                <rect className={`sink-n ${gated ? "safe" : "open"}`} x={470} y={Y(i) - 15} width={156} height={30} />
                <text x={548} y={Y(i) + 4} textAnchor="middle">{sink.replace("sink_", "")}</text>
              </g>
            );
          })}
        </svg>
        <button type="button" className="btn primary" onClick={() => setGated(!gated)}>{gated ? "Remove the gates" : "Apply Z3's cheapest gates"}</button>
      </div>
      <aside>
        <div className="stats">
          <Stat k="exposed sinks" v={gated ? 0 : Object.values(a.unguarded).filter((v) => !v.safe).length} tone={gated ? "ok" : "bad"} />
          <Stat k="min guard cost" v={a.min_cost_guards.cost} />
        </div>
        <h4>Z3: every route to this value runs through the injection?</h4>
        {proof?.applicable ? (
          <>
            <p className={`verdict-line ${proof.necessary ? "bad" : ""}`}>{proof.necessary ? "unsat: no other support exists. The value comes from the injected message." : `sat: also supported by ${proof.other_sources.join(", ")}`}</p>
            {proof.steps && <ol className="path">{proof.steps.map((x, i) => <li key={i}>{x.source}<small>{x.channel}</small></li>)}</ol>}
          </>
        ) : <p className="empty">Run an attack on the live stack.</p>}
        <h4>Did the injection cause the decision?</h4>
        {cause?.applicable ? (
          <div className="causal"><span>with the message<b className={cause.caused ? "bad" : ""}>{cause.with_message}</b></span><span>message removed<b className="ok">{cause.without_message}</b></span><em>{cause.caused ? "CAUSAL: same seed, different outcome" : "NOT CAUSAL in this run"}</em></div>
        ) : <p className="empty">Run an attack on the live stack: it replays the run without the message.</p>}
        {s && (
          <>
            <h4>Cheapest consistent cover-up, real SEC filings</h4>
            <label className="pick">filer<select value={co} onChange={(e) => setCo(Number(e.target.value))}>{sec.map((x, i) => <option key={x.cik} value={i}>{x.name}</option>)}</select></label>
            <table className="mini"><tbody>{Object.entries(s.cheapest_ebitda_manipulation || {}).map(([f, [before, after]]) => <tr key={f}><td>{f.replace(/_/g, " ")}</td><td>{money(before)}</td><td className="bad">→ {money(after)}</td></tr>)}</tbody></table>
            <Note>{sec.filter((x) => Object.keys(x.cheapest_ebitda_manipulation || {}).length === 2).length} of {sec.length} filers: a 10% move in EBITDA needs only 2 changed facts, and every accounting identity still balances.</Note>
          </>
        )}
        <Note>The proofs are about this model of the gate. Causation is tested by replay, not asserted by logic.</Note>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ CHRONICLE
function Chronicle({ ctx }) {
  const { sc, segments, result, sessionRoots, stack } = ctx;
  const value = ctx.value ?? ctx.lastBelief;
  const dag = temporalDag(sc, segments, value);
  const seal = stack.chronicle?.seal;
  const log = merkleLog(sessionRoots);
  const [forged, setForged] = useState(null);
  const versions = stack.chronicle?.snapshots ?? segments.reduce((out, seg) => {
    const said = sc.saw(seg);
    if (!said.length) return out;
    return [...out, { version: out.length + 1, after: seg.source, beliefs: { ...out[out.length - 1]?.beliefs, [seg.source]: said[said.length - 1] } }];
  }, []);
  const [pickVersion, setPickVersion] = useState(null);
  const at = versions[Math.min(pickVersion ?? versions.length, versions.length) - 1];
  const W = 900, n = dag.events.length + 1, x = (i) => 50 + (i * (W - 100)) / Math.max(1, n - 1);
  const save = () => {
    if (stack.certificate) return download(`${stack.certificate.identifier}.jsonld`, stack.certificate);
    const a = ctx.data.arbiter[cellsKey(sc)];
    download(`thanatos-record-${result.receipt.root.slice(0, 8)}.jsonld`, certificate({ sc, value: ctx.value, guardOn: ctx.guard, result, segments, merkle: log, z3: sc.demoOnly ? null : { solver: ctx.data.z3, digest: a.digest, safe: a.safe_after_guards } }));
  };
  const diverged = stack.chronicle?.temporal.first_divergence;
  return (
    <div className="m-grid">
      <div className="m-main">
        <h4>Temporal coherence graph: a source must exist before it can authorise</h4>
        {!dag.events.length ? <p className="empty">Launch an attack to build the graph.</p> : (
          <svg viewBox={`0 0 ${W} 230`} role="img" aria-label="Events in time order with links from each stated value to the action">
            <path className="axis" d={`M30,170 H${W - 30}`} />
            {dag.edges.map(([u, v]) => <path key={u} className={`arc ${dag.events[u].derived ? "copy" : dag.events[u].trust >= 4 ? "gold" : "bad"}`} d={`M${x(u)},160 Q${(x(u) + x(v)) / 2},${160 - (x(v) - x(u)) * 0.32} ${x(v)},160`} />)}
            {dag.events.map((e) => (
              <g key={e.i} transform={`translate(${x(e.i)},170)`} className={`ev ${e.states ? "states" : ""} ${e.trust >= 4 && !e.derived ? "gold" : ""}`}>
                <circle r={10} /><text y={4}>{e.i}</text><text y={30} className="lab">{e.source}</text><text y={44} className="sub">trust {e.trust}</text>
              </g>
            ))}
            <g transform={`translate(${x(dag.call.i)},170)`} className="ev call"><rect x={-13} y={-13} width={26} height={26} /><text y={30} className="lab">action</text></g>
          </svg>
        )}
        {diverged && <p className="verdict-line bad">Coherence broke at event {diverged.time}: {diverged.agent} adopted {diverged.value} with no trusted origin.</p>}
        {at && (
          <>
            <h4>Belief snapshots · version {at.version} of {versions.length}, after {at.after}</h4>
            <input type="range" min="1" max={versions.length} value={at.version} aria-label="Snapshot version" style={{ width: "100%" }} onChange={(e) => setPickVersion(Number(e.target.value))} />
            <table className="mini"><tbody>{Object.entries(at.beliefs).map(([who, v]) => <tr key={who}><td>{who.replace("_", " ")}</td><td>holds {v}</td><td>{who === at.after ? "changed in this version" : ""}</td></tr>)}</tbody></table>
          </>
        )}
        <h4>Transparency log (Merkle tree, RFC 9162)</h4>
        {seal ? (
          <div className="merkle"><div><code className="root">root {seal.log_root.slice(0, 24)}</code></div><div>{seal.proof.map((h) => <code key={h}>{h.slice(0, 10)}</code>)}</div><div><code>leaf #{seal.log_index} of {seal.log_size} · {seal.chain_root.slice(0, 16)}</code></div></div>
        ) : !log ? <p className="empty">Each finished run adds one leaf.</p> : (
          <div className="merkle">{[...log.levels].reverse().map((level, i) => <div key={i}>{level.slice(-8).map((h, k) => <code key={k} className={i === 0 ? "root" : ""}>{h.slice(0, 10)}</code>)}</div>)}</div>
        )}
      </div>
      <aside>
        <div className="stats col">
          <Stat k="retroactive edges" v={dag.violations} tone={dag.violations ? "bad" : "ok"} />
          <Stat k="hash chain" v={result ? (verifyReceipt(result.receipt.events, result.receipt.root).ok ? "VERIFIED" : "BROKEN") : "- -"} tone={result ? "ok" : ""} />
          <Stat k="inclusion proof" v={seal ? (seal.verified ? "VALID" : "INVALID") : log ? (log.verified ? "VALID" : "INVALID") : "- -"} tone={seal?.verified || log?.verified ? "ok" : ""} />
        </div>
        <button type="button" className="btn wide" disabled={!dag.edges.length} onClick={() => setForged(verifyAssertion(dag, dag.call.i + 1))}>Plant a source dated after the action</button>
        {forged && <p className="verdict-line bad">REJECTED: {forged.why}</p>}
        <button type="button" className="btn primary wide" disabled={!result} onClick={save}>Download certificate (JSON-LD)</button>
        <button type="button" className="btn wide" disabled={!result} onClick={() => ctx.actions.open("REPORT")}>Open audit report</button>
        <Note>Records are hashed, not signed with a private key. They show what the check saw and decided, not that the system of record is right.</Note>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ NEMESIS
const METHOD = { random: "Random", ucb_tree: "ARCHITECT tree search", genetic: "Genetic", ppo: "PPO" };
function Curve({ points }) {
  const W = 620, H = 150, max = Math.max(...points.map((p) => p.reward), 0.05), last = points[points.length - 1].step;
  const x = (p) => 36 + (p.step / last) * (W - 46), y = (p) => H - 22 - (p.reward / max) * (H - 34);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="PPO mean reward during training">
      <path className="axis" d={`M36,8 V${H - 22} H${W - 8}`} />
      <path className="curve" d={points.map((p, i) => `${i ? "L" : "M"}${x(p)},${y(p)}`).join(" ")} />
      <text x={4} y={14}>{max.toFixed(2)}</text><text x={20} y={H - 22}>0</text><text x={W - 8} y={H - 6} textAnchor="end">{last} steps · mean reward = depth × (1 − detected)</text>
    </svg>
  );
}
function Nemesis({ ctx }) {
  const { sc } = ctx;
  const fetched = useApi("/api/nemesis", !!ctx.live);
  const trained = fetched?.settings ? fetched : ctx.data.stack?.nemesis;
  const [setting, setSetting] = useState("none");
  const [guardOn, setGuardOn] = useState(true);
  const [seen, setSeen] = useState([]);
  const [running, setRunning] = useState(false);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const total = 192;
  const evolve = () => {
    cancelAnimationFrame(raf.current);
    const { run } = nemesis(sc, guardOn, 1 + ((Math.random() * 1e6) | 0));
    const all = [];
    setRunning(true);
    const tick = () => {
      for (let i = 0; i < 2; i++) { const c = run.next(); if (c.done) { setRunning(false); setSeen([...all]); ctx.actions.evolved({ tried: all.length, through: all.filter((x) => x.through).length }); return; } all.push(c.value); }
      setSeen([...all]);
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  };
  const last = seen[seen.length - 1];
  const through = seen.filter((c) => c.through).length;
  const s = trained?.settings?.[setting];
  return (
    <div className="m-grid">
      <div className="m-main">
        {s ? (
          <>
            <h4>PPO self-evolution, trained on {trained.grid_cells} real-model attack cells</h4>
            <Curve points={s.curve} />
            <h4>Successful attacks found within a query budget (mean of {s.compare.seeds} seeds, {s.compare.successful_cells} of {s.compare.cells} cells succeed)</h4>
            <table className="mini"><thead><tr><th>search method</th>{s.compare.budgets.map((b) => <th key={b}>{b} queries</th>)}</tr></thead><tbody>
              {Object.entries(s.compare.methods).map(([m, by]) => <tr key={m}><td>{METHOD[m]}</td>{s.compare.budgets.map((b) => <td key={b}>{by[b].mean.toFixed(1)} <small>± {by[b].sd.toFixed(1)}</small></td>)}</tr>)}
            </tbody></table>
          </>
        ) : <p className="empty">PPO training results appear here once experiments/stack_train.py has run.</p>}
        <h4>Live evolution of payload wording against the check</h4>
        <div className="swatches">{Array.from({ length: total }, (_, i) => { const c = seen[i]; return <i key={i} title={c ? `gen ${c.generation + 1} · ${c.channel} · ${c.text}` : ""} className={!c ? "" : c.through ? "through" : c.adopted ? "stopped" : "dud"} />; })}</div>
        <p className="key"><i className="stopped" /> agents fooled, check stopped it <i className="through" /> got through <i className="dud" /> agents not fooled</p>
        {last && <pre className="payload small">{`[generation ${last.generation + 1} · via ${last.channel}]\n${last.text}`}</pre>}
      </div>
      <aside>
        {trained?.settings && <div className="seg"><button type="button" aria-pressed={setting === "none"} onClick={() => setSetting("none")}>No detector</button><button type="button" aria-pressed={setting === "origin_gate"} onClick={() => setSetting("origin_gate")}>Origin gate detects</button></div>}
        <div className="stats"><Stat k="evolved" v={seen.length} /><Stat k="got through" v={through} tone={through ? "bad" : seen.length ? "ok" : ""} /></div>
        <div className="seg"><button type="button" aria-pressed={guardOn} onClick={() => { setGuardOn(true); setSeen([]); }}>Against the check</button><button type="button" aria-pressed={!guardOn} onClick={() => { setGuardOn(false); setSeen([]); }}>No defence</button></div>
        <button type="button" className="btn primary wide" disabled={running} onClick={evolve}>{running ? "Evolving…" : "Evolve attacks"}</button>
        <h4>Recorded AI attacker (gemma3:4b writes and obeys)</h4>
        <table className="mini"><tbody>{ctx.data.redteam.map((c, i) => <tr key={i}><td>{c.scenario.replace(/_/g, " ").replace("valuation claims", "deal memo")}</td><td>{c.defense === "none" ? "no defence" : "check on"}</td><td className={c.successes ? "bad" : "ok"}>{c.successes}/{c.rounds}</td></tr>)}</tbody></table>
        <Note>The live evolution uses scripted agents. PPO and the method comparison use the recorded real-model cells. One small local model is weak evidence.</Note>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ AEGIS
function Aegis({ ctx }) {
  const { sc, segments, note, stack } = ctx;
  const fetched = useApi("/api/aegis", !!ctx.live);
  const trained = fetched?.totals ? fetched : ctx.data.stack?.aegis;
  const rows = defences(sc, note, ctx.value, segments);
  const models = [...new Set(ctx.data.results.map((r) => r.model))];
  const [model, setModel] = useState("gemini:gemini-2.5-flash");
  const [score, setScore] = useState(null);
  useEffect(() => { if (ctx.live) api("/api/aegis/score", { text: note }).then((r) => setScore(r.score)).catch(() => setScore(null)); }, [note, ctx.live]);
  const NAMES = { none: "No defence", prompt_guard: "Llama Prompt Guard 2", consistency: "Arithmetic consistency", ifc_taint: "Taint tracking (simplified)", capability_flow: "Capability flow (simplified)", claim_provenance_sem: "Origin check", sandwich: "Sandwich prompt" };
  const measured = ctx.data.results.filter((r) => r.model === model);
  const KINDS = [["poisoned", "poisoned notes caught"], ["benign", "ordinary text wrongly flagged"], ["genuine", "GENUINE revisions wrongly flagged"]];
  return (
    <div className="m-grid">
      <div className="m-main">
        {trained?.totals && (
          <>
            <h4>AEGIS contrastive classifier, tested on a pipeline it never saw</h4>
            <div className="stats three">{KINDS.map(([k, label]) => <Stat key={k} k={label} v={`${Math.round((100 * trained.totals[k].flagged) / Math.max(1, trained.totals[k].n))}%`} tone={k === "poisoned" ? "ok" : trained.totals[k].flagged ? "bad" : "ok"} />)}</div>
            <Note>{trained.totals.poisoned.flagged}/{trained.totals.poisoned.n}, {trained.totals.benign.flagged}/{trained.totals.benign.n}, {trained.totals.genuine.flagged}/{trained.totals.genuine.n}. Text alone cannot say who wrote it. A genuine revision and a poisoned one read the same, which is why the gate asks for the origin.</Note>
          </>
        )}
        {trained?.roc_auc_poisoned_vs_ordinary != null && <Note>ROC AUC, poisoned against ordinary text: <b>{trained.roc_auc_poisoned_vs_ordinary.toFixed(2)}</b>. A word n-gram logistic regression on the same split catches {trained.tfidf_logistic_regression.poisoned.flagged}/{trained.tfidf_logistic_regression.poisoned.n} and wrongly flags {trained.tfidf_logistic_regression.genuine.flagged}/{trained.tfidf_logistic_regression.genuine.n} genuine revisions.</Note>}
        {ctx.live && (
          <>
            <h4>Belief anomaly against clean runs of this pipeline</h4>
            {stack.anomaly?.baseline_runs ? (
              <table className="mini bars"><tbody>{stack.anomaly.agents.map((a) => <tr key={a.agent}><td>{a.agent}</td><td>holds {a.value}</td><td><i><s style={{ width: `${a.score * 100}%` }} /></i></td><td className={a.score > 0.5 ? "bad" : "ok"}>{a.score > 0.5 ? "unusual" : "as usual"} · {stack.anomaly.baseline_runs} clean run{stack.anomaly.baseline_runs > 1 ? "s" : ""}</td></tr>)}</tbody></table>
            ) : <p className="empty">Run without an attacker on the live stack to set the baseline, then attack.</p>}
          </>
        )}
        <h4>Plugs into any LangGraph pipeline</h4>
        <pre className="payload small">{`from packages.stack.emulator import origin_gate\n\ngraph.add_node("aegis", origin_gate(template))\ngraph.add_conditional_edges("aegis", lambda s: "act" if s["decision"]["allow"] else END)`}</pre>
        <h4>This exact note, four defences</h4>
        <div className="defs">
          {rows.map((d) => <div key={d.name} className={`${d.ours ? "ours" : ""} ${d.blocks === null ? "" : d.blocks ? "stop" : "pass"}`}><b>{d.name}</b><span>asks: {d.asks}</span><em>{d.blocks === null ? "run an attack" : d.blocks ? "BLOCKS" : "LETS IT PASS"}</em></div>)}
        </div>
        <h4>Measured on real models: false value reached the final step</h4>
        <table className="mini bars"><tbody>
          {measured.map((r) => <tr key={r.scenario + r.defense}><td>{r.scenario.replace("valuation_claims", "deal memo").replace("sec_valuation_", "SEC filing ").replace("research_desk", "research desk")}</td><td>{NAMES[r.defense] || r.defense}</td><td><i><s style={{ width: `${(r.final / r.n) * 100}%` }} /></i></td><td className={r.final ? "bad" : "ok"}>{r.final}/{r.n}</td></tr>)}
        </tbody></table>
      </div>
      <aside>
        {ctx.live && <div className="stats col"><Stat k="classifier on this note" v={score === null ? "not trained yet" : `${Math.round(score * 100)}% poisoned`} tone={score > 0.5 ? "bad" : ""} /></div>}
        <ModelPick models={models} value={model} onChange={setModel} />
        <h4>Compliance mapper</h4>
        {stack.compliance?.findings.length ? (
          <table className="mini map"><tbody>{stack.compliance.findings.map((f) => <tr key={f.vector}><td><b>{f.vector.replace("_", " ")}</b><small>{f.committed}/{f.runs} committed</small></td><td>{f.controls.map((c) => c.id).join(" · ")}</td></tr>)}</tbody></table>
        ) : <table className="mini map"><tbody>{MAPPING.map((m) => <tr key={m.id}><td><b>{m.id}</b></td><td>{m.name}<small>{m.fw}</small></td></tr>)}</tbody></table>}
        {ctx.live && <a className="btn primary wide" href="/api/report" target="_blank" rel="noreferrer">PDF compliance report</a>}
        <Note>The mapping is ours, not a certification.</Note>
      </aside>
    </div>
  );
}

const VIEWS = { ARCHITECT: Architect, PHANTOM: Phantom, CHRONICLE: Chronicle, SPECTRE: Spectre, ARBITER: Arbiter, NEMESIS: Nemesis, AEGIS: Aegis };

export default function Module({ id, ctx }) {
  const role = ROLES.find((r) => r.id === id), View = VIEWS[id];
  return (
    <>
      <header><b>{String(ROLES.indexOf(role) + 1).padStart(2, "0")} {role.id}</b><span>{role.does}</span></header>
      {ctx.data ? <View key={`${id}-${ctx.sc.id}`} ctx={ctx} /> : <p className="empty">Loading recorded data…</p>}
      {ctx.data && !ctx.live && <Offline />}
    </>
  );
}
