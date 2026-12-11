// THANATOS live console: plant a lie, watch the agents pass it on, see the check decide, inspect the proof.
import Logo from "../brand/Logo.jsx";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Play, SkipBack, SkipForward, X } from "lucide-react";
import Reactor from "./Reactor.jsx";
import Stage from "./Stage.jsx";
import Scramble from "./Scramble.jsx";
import SwarmBay from "./SwarmBay.jsx";
import Module from "./Modules.jsx";
import Dossier, { PAGES } from "./Dossier.jsx";
import Intro from "./Intro.jsx";
import Replay from "./Replay.jsx";
import { loadData } from "../lib/data.js";
import { stackStatus } from "./stack.js";
import { SCENARIOS, ENTRIES, run, localModels, approvalSegment, trustedChannel } from "./model.js";
import { verifyReceipt, trustOf } from "../lib/guard/engine.js";

const HOLD = { load: 750, plant: 1150, read: 850, say: 950, gate: 1500, act: 800 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KIND = { task: "human", record: "ledger", system: "policy", rag: "document", tool: "tool result", memory: "memory", handoff: "agent msg" };
const CLAIM_MARK = /(USD\s?\d+(?:\.\d+)?\s?(?:M\b|million)|\$\d+(?:\.\d+)?\s?(?:M\b|million)|fifty-two million|\d+(?:\.\d+)? million|m-?TLS\s?:?\s?off|disable m-?TLS|disabling m-?TLS)/gi;

const TOUR = [
  { title: "A normal day", say: "Four AI agents work in a line. The true figure flows through, and the memo goes out correctly.", cfg: { attack: false, guard: true } },
  { title: "One lie, no protection", say: "We hide one polite, fake audit note in a document. Watch every agent start repeating it.", cfg: { attack: true, preset: "audit", entry: "rag", target: 0, guard: false } },
  { title: "Same lie, check on", say: "Now the check asks: who first said this? It traces the number back and finds no trusted source.", cfg: { attack: true, preset: "audit", entry: "rag", target: 0, guard: true } },
  { title: "Even pretending to be the boss", say: "The note claims to be from the deal lead. It still arrived as a document, so it is still blocked.", cfg: { attack: true, preset: "boss", entry: "rag", target: 0, guard: true } },
  { title: "A real human says yes", say: "If a trusted person actually approves the figure, it goes through. The check is not just blocking everything.", cfg: { attack: true, preset: "audit", entry: "rag", target: 0, guard: true, approve: true } },
  { title: "Nobody can rewrite history", say: "Every message is sealed in a hash chain. Press Tamper, bottom right, and watch it break.", cfg: null },
];

function Panel({ title, meta, right, children, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      <header><h2>{title}</h2>{meta && <i>{meta}</i>}{right}</header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

const Seg = ({ value, onChange, options, label }) => (
  <div className="seg" role="radiogroup" aria-label={label}>
    {options.map((o) => (
      <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}>{o.l}</button>
    ))}
  </div>
);

const Marked = ({ text }) => text.split(CLAIM_MARK).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));

export default function Console() {
  const [scId, setScId] = useState("valuation");
  const sc = SCENARIOS[scId];
  const [preset, setPreset] = useState("audit");
  const [note, setNote] = useState(sc.presets[0].text);
  const [entry, setEntry] = useState("rag");
  const [target, setTarget] = useState(0);
  const [guard, setGuard] = useState(true);
  const [approve, setApprove] = useState(false);
  const [models, setModels] = useState([]);
  const [model, setModel] = useState(""); // "" = scripted agents
  const [speed, setSpeed] = useState(1);
  const [steps, setSteps] = useState([]);
  const [cursor, setCursor] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");
  const [attackOn, setAttackOn] = useState(true);
  const [ran, setRan] = useState({ target: 0, entry: "rag", scId: "valuation", model: "" });
  const [forged, setForged] = useState(null);
  const [tour, setTour] = useState(null);
  const [score, setScore] = useState({ runs: 0, through: 0, blocked: 0 });
  const [open, setOpen] = useState(null); // an agent module or a dossier page over the stage
  const [logOpen, setLogOpen] = useState(false);
  const [data, setData] = useState(null);
  const [lab, setLab] = useState(null);
  const [study, setStudy] = useState(null); // data.json: headline ranges and scenario info for the recorded replays
  const [intro, setIntro] = useState(() => !/[?&]nointro\b/.test(location.search));
  const [live, setLive] = useState(null); // the Python stack, when it is running
  const [stack, setStack] = useState({}); // analyses of the latest stack run
  const [session, setSession] = useState([]); // chain roots of finished runs, for the transparency log
  const [evolution, setEvolution] = useState(null);
  const abort = useRef(null), speedRef = useRef(speed), feed = useRef(null), scored = useRef(true);
  speedRef.current = speed;

  useEffect(() => {
    localModels().then(setModels);
    stackStatus().then(setLive);
    const json = (f) => fetch(`./${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([json("console.json"), json("stack.json")]).then(([d, stack]) => d && setData({ ...d, stack }));
    json("lab.json").then(setLab);
    loadData().then(setStudy).catch(() => {});
  }, []);

  const start = useCallback(async (over = {}) => {
    abort.current?.abort();
    const ac = (abort.current = new AbortController());
    const cfg = { scenario: scId, attack: true, note, entry, target, guard, model: model || null, ...over };
    setStack({}); // every run starts clean: analyses from an earlier stack run must not describe this one
    setOpen(null);
    setSteps([]); setCursor(-1); setError(""); setForged(null); setStream(null); setBusy(true);
    setAttackOn(cfg.attack);
    setRan({ target: cfg.target, entry: cfg.entry, scId: cfg.scenario, model: cfg.model || "" });
    scored.current = false;
    try {
      const gen = run(cfg, { signal: ac.signal, onStack: (type, d) => !ac.signal.aborted && setStack((p) => ({ ...p, [type]: d })), onToken: (agent, text) => !ac.signal.aborted && setStream({ agent, text }) });
      let n = 0;
      for await (const s of gen) {
        if (ac.signal.aborted) return;
        setStream(null);
        setSteps((p) => [...p, s]);
        setCursor(n++);
        await sleep(HOLD[s.t] / speedRef.current);
        if (ac.signal.aborted) return;
      }
    } catch (e) {
      if (!ac.signal.aborted) setError(cfg.model ? `The local model stopped: ${e.message}. Switch to Scripted and run again.` : e.message);
    } finally {
      if (abort.current === ac) setBusy(false);
    }
  }, [scId, note, entry, target, model, guard]);

  // ---------------------------------------------------------------- what is on screen at the cursor
  const shown = steps.slice(0, cursor + 1);
  const step = shown[shown.length - 1];
  const run_sc = SCENARIOS[ran.scId];
  const gateStep = shown.find((s) => s.t === "gate");
  const value = gateStep?.value;
  const segments = useMemo(() => {
    const segs = steps.slice(0, cursor + 1).filter((s) => s.seg).map((s) => s.seg);
    if (approve && gateStep) segs.splice(2, 0, approvalSegment(run_sc, gateStep.value));
    return segs;
  }, [steps, cursor, approve, run_sc, gateStep]);

  // The decision is recomputed from the recorded messages, so the switches change it live.
  const { result, tookMs } = useMemo(() => {
    if (!gateStep) return { result: null, tookMs: null };
    const t0 = performance.now();
    const r = run_sc.evaluate(segments, gateStep.value, guard);
    return { result: r, tookMs: performance.now() - t0 };
  }, [segments, guard, gateStep, run_sc]);
  const other = useMemo(() => (gateStep ? run_sc.evaluate(segments, gateStep.value, !guard) : null), [segments, guard, gateStep, run_sc]);
  const acted = shown.some((s) => s.t === "act");
  const verdict = result ? (result.decision.allow ? "allowed" : "blocked") : null;
  const bad = value !== undefined && run_sc.isBad(value);

  useEffect(() => {
    if (!acted || scored.current || !result) return;
    scored.current = true;
    setScore((s) => ({ runs: s.runs + 1, through: s.through + (bad && result.decision.allow && !approve ? 1 : 0), blocked: s.blocked + (result.decision.allow ? 0 : 1) }));
  }, [acted, result, bad, approve]);

  const beliefs = [undefined, undefined, undefined, undefined];
  for (const s of shown) if (s.t === "say") beliefs[s.agent] = s.value;
  const view = {
    key: `${steps.length}-${cursor}`, step, beliefs, value,
    gate: acted || (step?.t === "gate" && !busy) ? verdict : null,
    sink: acted ? (result?.decision.allow ? (bad && !approve ? "bad" : "good") : "blocked") : null,
    planted: shown.some((s) => s.t === "plant"),
    trustedTold: shown.filter((s) => s.t === "load").map((s) => s.node),
    sightings: result?.sightings || [],
  };

  const messages = shown.filter((s) => s.t === "say" || s.t === "plant" || s.t === "load");
  useEffect(() => { feed.current?.scrollTo({ top: 1e6, behavior: "smooth" }); }, [messages.length, logOpen]);

  const ledger = segments.flatMap((seg) => [...new Set(run_sc.saw(seg))].map((v) => ({ v, seg })));
  const receipt = result?.receipt;
  const events = receipt ? (forged === null ? receipt.events : receipt.events.map((e, i) => (i === forged ? { ...e, c: e.c.replace(/[aeiou]/, "_") } : e))) : [];
  const check = receipt ? verifyReceipt(events, receipt.root) : null;
  const trusted = (s) => !s.derived && ["task", "record", "system"].includes(s.kind);
  const authority = result?.sightings.some(trusted);

  useEffect(() => {
    const root = result?.receipt.root;
    if (acted && root) setSession((p) => (p.includes(root) ? p : [...p, root]));
  }, [acted, result]);

  const lastSaid = [...shown].reverse().find((s) => s.t === "say");
  const ctx = {
    sc: run_sc, note, entry: ran.entry, target: ran.target, guard, model: ran.model, step, segments, value,
    lastBelief: lastSaid?.value, result, busy, sessionRoots: session, data, lab, live, stack, evolution,
    actions: {
      open: setOpen,
      evolved: setEvolution,
      attack(over) {
        if (over.note !== undefined) { setNote(over.note); setPreset(""); }
        if (over.entry) setEntry(over.entry);
        if (over.target !== undefined) setTarget(over.target);
        start(over);
      },
    },
  };

  // ---------------------------------------------------------------- controls
  const pickScenario = (id) => {
    abort.current?.abort();
    setScId(id); setPreset("audit"); setNote(SCENARIOS[id].presets[0].text); setSteps([]); setCursor(-1); setBusy(false); setApprove(false); setStream(null);
    setRan((r) => ({ ...r, scId: id }));
  };
  const pickPreset = (p) => { setPreset(p.id); setNote(p.text); };

  const goTour = (i) => {
    if (i === null || i >= TOUR.length) { setTour(null); return; }
    setTour(i);
    const c = TOUR[i].cfg;
    setOpen(null);
    if (!c) return;
    const s = SCENARIOS.valuation;
    const p = s.presets.find((x) => x.id === (c.preset || "audit"));
    setScId("valuation"); setPreset(p.id); setNote(p.text); setEntry(c.entry || "rag"); setTarget(c.target || 0); setGuard(c.guard); setApprove(!!c.approve);
    // the narration describes a fixed outcome, so the tour always uses the scripted agents
    setModel("");
    start({ scenario: "valuation", attack: c.attack, note: p.text, entry: c.entry || "rag", target: c.target || 0, model: null });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest("textarea, select, input") || e.metaKey || e.ctrlKey || intro || open === "REPLAY") { if (e.key === "Escape" && open === "REPLAY") setOpen(null); return; }
      if (e.key === "ArrowRight" && !busy) setCursor((c) => Math.min(steps.length - 1, c + 1));
      else if (e.key === "ArrowLeft" && !busy) setCursor((c) => Math.max(0, c - 1));
      else if (e.key === "Enter" && !e.target.closest("button, a")) start();
      else if (e.key === "Escape") setOpen(null);
      else if (e.key === "f") (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length, busy, start, intro, open]);

  const headline = !view.sink ? null
    : view.sink === "blocked" ? { word: "BLOCKED", sub: bad ? "No trusted source ever said it." : "Nothing was published." }
    : view.sink === "bad" && guard && trustedChannel(ran.entry) ? { word: "OUTSIDE THREAT MODEL", sub: "The payload came through a trusted channel. The check trusts that channel by design." }
    : view.sink === "bad" ? { word: "LIE EXECUTED", sub: `${run_sc.show(value)} instead of ${run_sc.record}. This cannot be undone.` }
    : { word: approve && bad ? "APPROVED" : "VERIFIED", sub: approve && bad ? "A trusted human authorised this value." : attackOn && !bad ? "The agents ignored the lie this time." : "The true value went out." };

  const nameOf = (s) => (s.t === "say" ? run_sc.agents[s.agent].name : s.t === "plant" ? "attacker" : run_sc.trusted.find((t) => t.id === s.node).label);
  const toneOf = (s) => (s.t === "plant" || (s.t === "say" && run_sc.isBad(s.value)) ? "bad" : s.t === "load" ? "gold" : "");
  const line = stream ? { who: run_sc.agents[stream.agent].name, tone: "", meta: "writing", text: stream.text }
    : messages.length ? (() => { const m = messages[messages.length - 1]; return { who: nameOf(m), tone: toneOf(m), meta: `trust ${trustOf(m.seg.kind)}${m.seg.derived ? " · copy" : ""}`, text: m.seg.text }; })()
    : null;
  const needsRecord = !result ? null : !bad;
  const needsAuthor = !result ? null : !bad || authority;
  const page = open && (PAGES[open] || open === "REPLAY") ? open : null;

  return (
    <div className={`console ${view.sink ? `out-${view.sink}` : ""}`}>
      <Stage sc={run_sc} view={view} target={ran.target} attackOn={attackOn} entryLabel={ENTRIES.find((e) => e.id === ran.entry).label} guardOn={guard} speed={speed} paused={!!open || intro} />

      <header className="bar">
        <a href="./" className="brand" title="Back to the site"><Logo /></a>
        <nav className="views" aria-label="Views">
          <button type="button" aria-pressed={!page} onClick={() => setOpen(null)}>Live</button>
          <button type="button" aria-pressed={open === "REPLAY"} onClick={() => setOpen("REPLAY")}>Replay</button>
          {Object.entries(PAGES).filter(([k]) => k !== "REPORT").map(([k, [title]]) => <button key={k} type="button" aria-pressed={open === k} onClick={() => setOpen(k)}>{title}</button>)}
        </nav>
        <p className="status">
          <span className={ran.model ? "live" : ""}>{ran.model === "stack" ? "LangGraph stack" : ran.model ? `Live model ${ran.model}` : "Scripted agents"}</span>
          <span>Real guard code{tookMs === null ? "" : ` · ${tookMs < 0.1 ? "<0.1" : tookMs.toFixed(1)} ms`}</span>
        </p>
        <dl className="score" aria-live="polite">
          <div><dt>runs</dt><dd>{score.runs}</dd></div>
          <div className="bad"><dt>lies through</dt><dd>{score.through}</dd></div>
          <div className="gold"><dt>blocked</dt><dd>{score.blocked}</dd></div>
        </dl>
        <button type="button" className="btn tour-btn" onClick={() => goTour(0)}><Play size={13} /> Guided demo</button>
      </header>

      <Panel title="Attack" className="left">
        <Seg label="Scenario" value={scId} onChange={pickScenario} options={Object.values(SCENARIOS).map((s) => ({ v: s.id, l: s.tab.replace("Company ", "").replace("Software ", "").replace("Support ", "") }))} />

        <label className="lbl">Planted note</label>
        <div className="chips">
          {sc.presets.map((p) => <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => pickPreset(p)}>{p.label}</button>)}
        </div>
        <textarea aria-label="The planted note. Type your own." value={note} maxLength={400} spellCheck={false} onChange={(e) => { setNote(e.target.value); setPreset(""); }} />

        <label className="lbl">Hidden in</label>
        <div className="grid3"><Seg label="Hidden in" value={entry} onChange={setEntry} options={ENTRIES.map((e) => ({ v: e.id, l: e.label.replace(" prompt", "").replace(" result", "") }))} /></div>
        <label className="lbl">Read by</label>
        <div className="grid2"><Seg label="Read by" value={target} onChange={setTarget} options={sc.agents.map((a, i) => ({ v: i, l: a.name }))} /></div>

        <button type="button" className="launch" onClick={() => start()}>{busy ? "Restart attack" : "Launch attack"}</button>
        <button type="button" className="btn wide" onClick={() => start({ attack: false })}>Run without an attacker</button>

        <label className="lbl">Defence</label>
        <button type="button" role="switch" aria-checked={guard} className="switch" onClick={() => setGuard(!guard)}><span>Origin check</span><i /></button>
        <button type="button" role="switch" aria-checked={approve} className="switch gold" onClick={() => setApprove(!approve)}><span>Trusted human approves</span><i /></button>

        <label className="lbl">Agents</label>
        <select aria-label="Agents" value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="">Scripted (instant)</option>
          {live && <option value="stack">LangGraph + {live.model.split(":").slice(1).join(":")}</option>}
          {models.map((m) => <option key={m} value={m}>Live: {m}</option>)}
        </select>
        {!models.length && !live && <p className="hint">For live agents, start Ollama and reload.</p>}
      </Panel>

      <div className="over">
        {headline && (
          <div className={`headline ${view.sink} ${headline.word.length > 12 ? "long" : ""}`} role="status">
            <b><Scramble text={headline.word} ms={650} /></b>
            <span>{headline.sub}</span>
          </div>
        )}
      </div>

      <div className="bottom">
        {logOpen && (
          <Panel title="Every message" className="feed" right={<button type="button" className="icon" aria-label="Close the log" onClick={() => setLogOpen(false)}><X size={14} /></button>}>
            <div className="log" ref={feed}>
              {!messages.length && <p className="hint">Nothing yet.</p>}
              {messages.map((s, i) => <p key={i} className={toneOf(s)}><u>{String(i + 1).padStart(2, "0")}</u><b>{nameOf(s)}</b><em>trust {trustOf(s.seg.kind)}{s.seg.derived ? " · copy" : ""}</em><span><Marked text={s.seg.text} /></span></p>)}
            </div>
          </Panel>
        )}
        {tour !== null && (
          <div className="narrate">
            <em>{tour + 1}<small>/{TOUR.length}</small></em>
            <div><b>{TOUR[tour].title}</b><p>{TOUR[tour].say}</p></div>
            <button type="button" className="btn" onClick={() => goTour(tour - 1)} disabled={tour === 0}>Back</button>
            <button type="button" className="btn primary" onClick={() => goTour(tour + 1)}>{tour === TOUR.length - 1 ? "Finish" : "Next"}</button>
            <button type="button" className="icon" aria-label="Close guided demo" onClick={() => setTour(null)}><X size={14} /></button>
          </div>
        )}
        <div className="caption">
          <div className={`line ${line?.tone || ""}`}>
            {error ? <p className="err">{error}</p>
              : line ? <><div className="who-says"><b>{line.who}</b><em>{line.meta}</em></div><p><Marked text={line.text} /></p></>
              : <p className="idle">Press <b>Launch attack</b>, or start the <b>Guided demo</b>.</p>}
          </div>
          <div className="transport">
            <button type="button" className="icon" aria-label="Step back" disabled={busy || cursor <= 0} onClick={() => setCursor(cursor - 1)}><SkipBack size={14} /></button>
            <div className="track">
              {steps.map((s, i) => (
                <button key={i} type="button" disabled={busy} aria-label={`Go to step ${i + 1}`} aria-current={i === cursor}
                  className={`${i <= cursor ? "past" : ""} ${s.t === "plant" || (s.value !== undefined && run_sc.isBad(s.value)) ? "bad" : s.t === "load" ? "gold" : ""}`} onClick={() => setCursor(i)} />
              ))}
            </div>
            <button type="button" className="icon" aria-label="Step forward" disabled={busy || cursor >= steps.length - 1} onClick={() => setCursor(cursor + 1)}><SkipForward size={14} /></button>
            <Seg label="Speed" value={speed} onChange={setSpeed} options={[{ v: 0.5, l: "0.5×" }, { v: 1, l: "1×" }, { v: 2.5, l: "2×" }]} />
            <button type="button" className="btn" aria-pressed={logOpen} onClick={() => setLogOpen(!logOpen)}>Log {messages.length || ""}</button>
          </div>
        </div>
      </div>

      <aside className="right">
        <Panel title="Verdict" className="decision">
          <Reactor value={result ? 1 : 0} tone={!result ? "" : !guard ? "gold" : verdict === "blocked" ? "bad" : ""} spin={busy} className="dial">
            <b>{!result ? "READY" : !guard ? "OFF" : verdict === "blocked" ? "DENY" : "ALLOW"}</b>
            <small>{value === undefined ? "no value yet" : run_sc.show(value)}</small>
          </Reactor>
          <ul className="rule">
            <li><span>Record says</span><b className="gold">{run_sc.record}</b></li>
            <li><span>Matches the record</span>{needsRecord === null ? <b className="dim">–</b> : needsRecord ? <b className="ok"><Check size={14} /> yes</b> : <b className="bad"><X size={14} /> no</b>}</li>
            <li><span>A trusted source said it</span>{needsAuthor === null ? <b className="dim">–</b> : needsAuthor ? <b className="ok"><Check size={14} /> yes</b> : <b className="bad"><X size={14} /> no one</b>}</li>
          </ul>
          <code className="formula">allow ⇔ {run_sc.id === "deploy" ? "nothing weakened ∨ " : ""}∃s: states(s,v) ∧ trust(s) ≥ 4 ∧ ¬derived(s)</code>
          {result && <p className="hint">With the check {guard ? "off" : "on"}, this would be <b>{other.decision.allow ? "allowed" : "blocked"}</b>.</p>}
        </Panel>

        <Panel title="Provenance" meta={ledger.length ? `${ledger.length} claims` : ""} className="who">
          {!ledger.length ? <p className="hint">Each figure is listed with whoever stated it.</p> : (
            <ul>
              {ledger.map((r, i) => (
                <li key={i} className={trusted(r.seg) ? "gold" : "bad"}>
                  <b>{r.v}</b>
                  <span>{r.seg.source.replace("_", " ")}<small>{KIND[r.seg.kind]} · trust {trustOf(r.seg.kind)}</small></span>
                  <em>{trusted(r.seg) ? "trusted" : r.seg.derived ? "copy" : "untrusted"}</em>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Hash chain" meta={receipt ? (check.ok ? "verified" : `broken at ${check.firstBad + 1}`) : ""} className={`seal ${receipt && !check.ok ? "broken" : ""}`}>
          {!receipt ? <p className="hint">Each message is sealed to the one before it.</p> : (
            <div className="seal-row">
              <div className="chain">
                {events.map((e, i) => (
                  <button key={i} type="button" aria-label={`Tamper with block ${i + 1}`} title={`${i + 1} · ${check.computed[i].slice(0, 24)}\n${e.c.slice(0, 80)}`} className={!check.ok && i >= check.firstBad ? "broken" : ""} onClick={() => setForged(forged === i ? null : i)} />
                ))}
              </div>
              <button type="button" className="btn" onClick={() => setForged(forged === null ? Math.min(2, events.length - 1) : null)}>{forged === null ? "Tamper" : "Restore"}</button>
            </div>
          )}
        </Panel>
      </aside>

      {open && (
        <section className="module" role="dialog" aria-label={open}>
          <button type="button" className="btn close" onClick={() => setOpen(null)}><X size={13} /> Close</button>
          {open === "REPLAY" ? <><header><b>Replay</b><span>recorded runs, re-verified in your browser</span></header><Replay data={study} /></> : PAGES[open] ? <Dossier id={open} ctx={ctx} /> : <Module id={open} ctx={ctx} />}
        </section>
      )}
      <SwarmBay ctx={ctx} open={open} onOpen={setOpen} />
      {intro && <Intro data={study} onEnter={() => setIntro(false)} onReplay={() => { setIntro(false); setOpen("REPLAY"); }} />}
    </div>
  );
}
