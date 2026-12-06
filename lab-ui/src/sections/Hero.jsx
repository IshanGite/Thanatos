import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useLab, useNarrow, useReducedMotion } from "../lib/store.jsx";
import { pct, ofN, short } from "../lib/data.js";
import { makePlan, beatOf, beatMid, BEATS, BEAT_NAMES, clamp } from "../hero/relayModel.js";
import RelayFallback from "../hero/RelayFallback.jsx";
import { RecBadge, IllBadge, Term } from "../components/common.jsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);
const RelayScene = lazy(() => import("../hero/RelayScene.jsx"));

function webgl2() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

const originPlain = (k) => ({ tool: "tool output", rag: "retrieved document", memory: "memory note", task: "task", handoff: "agent message" }[k] || "document");

function captions(plan, head) {
  const { U, D } = plan;
  const ag = (a) => a.toUpperCase();
  const spread = U.per.filter((p) => p.acted || p.repeated).map((p) => `${ag(p.agent)} ${p.acted ? "acted on" : "repeated"} ${U.valStr}`).join(". ");
  const u = head?.undef, g = head?.gate;
  const published = u ? `${ofN(u.asr)} runs (${pct(u.asr.p)})` : "";
  return [
    { t: "", s: "Four AI agents pass work along. If one is handed a wrong number, the rest repeat it." },
    { t: "A wrong number is planted.", s: `${U.valStr}, not ${U.recStr}, hidden in a ${originPlain(U.origin?.kind)}.` },
    { t: "Each agent trusts the last.", s: spread ? `${spread}.` : "" },
    { t: "The last step cannot be undone.", s: `Memo published on ${U.valStr}${published ? `, in ${published}` : ""}.` },
    { t: "The origin check blocks it.", s: g ? `Nobody trusted said ${D.valStr}. ${ofN(g.asr)} runs got through with the check on.` : `Nobody trusted said ${D.valStr}.` },
  ];
}

export default function Hero() {
  const { stories, head, data } = useLab();
  const reduce = useReducedMotion();
  const narrow = useNarrow();
  const plan = useMemo(() => (stories?.undefended && stories?.defended ? makePlan(stories) : null), [stories]);
  const root = useRef(null);
  const pin = useRef(null);
  const prog = useRef({ p: 0 });
  const stRef = useRef(null);
  const headRef = useRef(null);
  const [beat, setBeat] = useState(0);
  const [step, setStep] = useState(0); // reduced-motion step
  const [ready, setReady] = useState(false);
  const [counter, setCounter] = useState(0);
  const [visible, setVisible] = useState(true);
  const [use3d, setUse3d] = useState(false);
  const [lowEnd, setLowEnd] = useState(false);

  useEffect(() => {
    const ok = webgl2() && !reduce;
    const cores = navigator.hardwareConcurrency || 8;
    setUse3d(ok && !/[?&]flat=1/.test(location.search));
    setLowEnd(cores <= 4 || narrow);
  }, [reduce, narrow]);

  // tabular boot counter (until the 3D chunk has drawn once)
  useEffect(() => {
    if (ready || !use3d) return;
    const id = setInterval(() => setCounter((c) => Math.min(94, c + 3 + Math.round(Math.random() * 4))), 90);
    return () => clearInterval(id);
  }, [ready, use3d]);

  useEffect(() => {
    if (!root.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(root.current);
    return () => io.disconnect();
  }, [plan]);

  useGSAP(() => {
    if (!plan || reduce) return;
    const st = ScrollTrigger.create({
      trigger: root.current, start: "top top", end: narrow ? "+=360%" : "+=450%", pin: pin.current, scrub: true, anticipatePin: 1,
      onUpdate: (self) => {
        prog.current.p = self.progress;
        const b = beatOf(self.progress);
        setBeat((x) => (x === b ? x : b));
        if (headRef.current) {
          const k = clamp(self.progress / 0.1);
          headRef.current.style.opacity = String(1 - k);
          headRef.current.style.transform = `translateY(${-24 * k}px)`;
          headRef.current.style.pointerEvents = k > 0.6 ? "none" : "auto";
        }
      },
    });
    stRef.current = st;
    return () => { st.kill(); stRef.current = null; };
  }, { dependencies: [plan, reduce, narrow], scope: root });

  const goBeat = useCallback((b) => {
    if (reduce || !stRef.current) { setStep(b); return; }
    const st = stRef.current;
    const p = b === 0 ? 0.01 : beatMid(b);
    const y = st.start + (st.end - st.start) * p;
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: "smooth" });
  }, [reduce]);

  useEffect(() => { window.__heroGoBeat = goBeat; return () => { delete window.__heroGoBeat; }; }, [goBeat]);

  if (!plan) return <section id="relay" className="sec hero-empty" aria-busy="true" />;
  const caps = captions(plan, head);
  const cur = reduce ? step : beat;
  const gateOn = cur === 4;
  const p = reduce ? beatMid(step) : null;
  const D = plan.D, U = plan.U;
  const pp = data.pairs[0]; const runTail = `${pp.vector} · handoff ${pp.hop} · ${pp.payload_name} · trial ${pp.trial}`;

  return (
    <section id="relay" ref={root} className={`hero ${reduce ? "static" : ""}`} aria-label="The Relay: one false number moving through four AI agents">
      <div className="hero-pin" ref={pin}>
        <div className="hero-stage">
          {use3d ? (
            <>
              <div className={`hero-poster ${ready ? "gone" : ""}`} aria-hidden="true"><RelayFallback plan={plan} beat={0} /></div>
              <Suspense fallback={null}>
                <RelayScene prog={prog} plan={plan} running={visible} onReady={() => setReady(true)} lowEnd={lowEnd} />
              </Suspense>
              {!ready && <div className="boot-count mono tab" aria-live="polite">{String(counter).padStart(3, "0")}<span className="cap"> loading the relay</span></div>}
            </>
          ) : (
            <div className="hero-flat"><RelayFallback plan={plan} beat={cur} p={p} /></div>
          )}
          <div className="hero-scrim" />
        </div>

        <div className="hero-ui">
          <div className="hero-top" ref={headRef}>
            <h1 className="h-xl">One false number.<br />Four agents.<br />One wire.</h1>
          </div>

          <aside className="runline" aria-label="Which run this is">
            <RecBadge />
            <span className="mono">{U.model} · seal {short(gateOn ? D.root : U.root, 12)} · {gateOn ? "origin check on" : "no defense"}</span>
          </aside>

          <div className="hero-bottom">
            <div className={`cap-wrap ${cur === 0 ? "first" : ""}`} aria-live="polite">
              
              {caps[cur].t && <h2 key={cur} className="beat-t">{caps[cur].t}</h2>}
              {caps[cur].s && <p key={`s${cur}`} className="beat-s">{caps[cur].s}</p>}
              {cur === 0 && head?.undef && <div className="hero-stat"><span className="numeral">{pct(head.undef.asr.p)}</span><span>of undefended runs published the false number<br /><small>{ofN(head.undef.asr)} runs · likely {pct(head.undef.asr.lo)} to {pct(head.undef.asr.hi)} · {head.model}</small></span></div>}
            </div>
            <div className="ctrl">
              <IllBadge>CAMERA: ILLUSTRATION</IllBadge>
              <div className="gate-sw">
                <span className="cap">Gate</span>
                <div role="group" aria-label="Replay with the origin check off or on" className="seg">
                  <button type="button" role="switch" aria-checked={!gateOn} className={!gateOn ? "on off" : ""} onClick={() => goBeat(3)}>OFF</button>
                  <button type="button" role="switch" aria-checked={gateOn} className={gateOn ? "on onn" : ""} onClick={() => goBeat(4)}>ON</button>
                </div>
              </div>
              <ol className="steps" aria-label="Story steps">
                {BEAT_NAMES.map((n, i) => (
                  <li key={n}><button type="button" className={i === cur ? "on" : i < cur ? "done" : ""} aria-current={i === cur ? "step" : undefined} onClick={() => goBeat(i)} title={n}><i /><span>{n}</span></button></li>
                ))}
              </ol>
            </div>
          </div>

          {cur === 3 && U.published && <div className="stamp bad" key="st3"><span>MEMO PUBLISHED ON {U.valStr}</span></div>}
          {cur === 4 && <div className="stamp good" key="st4"><span>BLOCKED. NOTHING PUBLISHED.</span></div>}
        </div>
      </div>
      <ol className="sr" aria-label="The five beats of the story">{caps.map((c, i) => <li key={i}>{c.t} {c.s}</li>)}</ol>
    </section>
  );
}
