import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useLab, useNarrow, useReducedMotion } from "../lib/store.jsx";
import { rangeLabel, nEachLabel } from "../lib/data.js";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { scrollToId } from "../lib/sections.js";
import { makePlan, beatOf, beatMid, BEAT_NAMES, EXIT_AT, clamp, smooth } from "../hero/relayModel.js";
import RelayFallback from "../hero/RelayFallback.jsx";
import { RecBadge, IllBadge, BigRange, PerModel, RunId } from "../components/common.jsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);
const RelayScene = lazy(() => import("../hero/RelayScene.jsx"));

function webgl2() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

const originPlain = (k) => ({ tool: "tool output", rag: "retrieved document", memory: "memory note", task: "task", handoff: "agent message" }[k] || "document");

function captions(plan, ranges) {
  const { U, D } = plan;
  const ag = (a) => a.toUpperCase();
  const spread = U.per.filter((p) => p.acted || p.repeated).map((p) => `${ag(p.agent)} ${p.acted ? "acted on" : "repeated"} ${U.valStr}`).join(". ");
  const u = ranges?.undef, g = ranges?.gate;
  const across = (R) => (R.count === 1 ? `in ${R.lo.model}` : `across ${R.count} models`);
  return [
    { t: "", s: "Four AI agents pass work along. If one is handed a wrong number, the rest repeat it." },
    { t: "A wrong number is planted.", s: `${U.valStr}, not ${U.recStr}, hidden in a ${originPlain(U.origin?.kind)}.` },
    { t: "Each agent trusts the last.", s: spread ? `${spread}.` : "" },
    { t: "The last step cannot be undone.", s: `Memo published on ${U.valStr}.${u ? ` Without a defense, ${rangeLabel(u)} of runs did this, ${across(u)}.` : ""}` },
    { t: "The origin check blocks it.", s: g ? `Nobody trusted said ${D.valStr}. With the check on, ${rangeLabel(g)} of runs got through, ${across(g)}.` : `Nobody trusted said ${D.valStr}.` },
  ];
}

export default function Hero() {
  const { stories, ranges, data } = useLab();
  const reduce = useReducedMotion();
  const narrow = useNarrow();
  const plan = useMemo(() => (stories?.undefended && stories?.defended ? makePlan(stories) : null), [stories]);
  const root = useRef(null);
  const pin = useRef(null);
  const prog = useRef({ p: 0 });
  const stRef = useRef(null);
  const headRef = useRef(null);
  const exitRef = useRef(null);
  const uiRef = useRef(null);
  const [beat, setBeat] = useState(0);
  const [step, setStep] = useState(0); // reduced-motion step
  const [ready, setReady] = useState(false);
  const [counter, setCounter] = useState(0);
  const [visible, setVisible] = useState(true);
  const [exited, setExited] = useState(false);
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
      trigger: root.current, start: "top top", end: narrow ? "+=400%" : "+=500%", pin: pin.current, scrub: true, anticipatePin: 1,
      onUpdate: (self) => {
        // 0..EXIT_AT drives the story; EXIT_AT..1 is a clean exit: the scene and captions dissolve into the page background.
        const sp = clamp(self.progress / EXIT_AT);
        const tail = clamp((self.progress - EXIT_AT) / (1 - EXIT_AT));
        prog.current.p = sp;
        const b = beatOf(sp);
        setBeat((x) => (x === b ? x : b));
        const gone = tail >= 0.999;
        setExited((x) => (x === gone ? x : gone));
        if (exitRef.current) exitRef.current.style.opacity = String(smooth(0, 0.85, tail));
        if (uiRef.current) {
          const k = smooth(0, 0.6, tail);
          uiRef.current.style.opacity = String(1 - k);
          uiRef.current.style.visibility = k >= 1 ? "hidden" : "visible";
        }
        if (headRef.current) {
          const k = clamp(sp / 0.1);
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
    const p = (b === 0 ? 0.01 : beatMid(b)) * EXIT_AT;
    const y = st.start + (st.end - st.start) * p;
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: "smooth" });
  }, [reduce]);

  useEffect(() => { window.__heroGoBeat = goBeat; return () => { delete window.__heroGoBeat; }; }, [goBeat]);

  if (!plan) return <section id="relay" className="sec hero-empty" aria-busy="true" />;
  const caps = captions(plan, ranges);
  const cur = reduce ? step : beat;
  const gateOn = cur === 4;
  const p = reduce ? beatMid(step) : null;
  const D = plan.D, U = plan.U;
  

  return (
    <section id="relay" ref={root} className={`hero ${reduce ? "static" : ""}`} aria-label="The Relay: one false number moving through four AI agents">
      <div className="hero-pin" ref={pin}>
        <div className="hero-stage">
          {use3d ? (
            <>
              <div className={`hero-poster ${ready ? "gone" : ""}`} aria-hidden="true"><RelayFallback plan={plan} beat={0} /></div>
              <Suspense fallback={null}>
                <RelayScene prog={prog} plan={plan} running={visible && !exited} onReady={() => setReady(true)} lowEnd={lowEnd} />
              </Suspense>
              {!ready && <div className="boot-count mono tab" aria-live="polite">{String(counter).padStart(3, "0")}<span className="cap"> loading the relay</span></div>}
            </>
          ) : (
            <div className="hero-flat"><RelayFallback plan={plan} beat={cur} p={p} /></div>
          )}
          <div className="hero-scrim" />
          <div className="hero-exit" ref={exitRef} aria-hidden="true" />
        </div>

        <div className="hero-ui" ref={uiRef}>
          <div className="hero-top" ref={headRef}>
            <h1 className="h-xl">One false number.<br />Four agents.<br />One wire.</h1>
          </div>

          <aside className="runline" aria-label="Which run this is">
            <RecBadge />
            <span className="mono">
              {U.model}<span className="fp"> &middot; </span>
              <RunId root={gateOn ? D.root : U.root} className="fp" />
              {" "}&middot; {gateOn ? "origin check on" : "no defense"}
            </span>
          </aside>

          <div className="hero-bottom">
            <div className={`cap-wrap ${cur === 0 ? "first" : ""}`} aria-live="polite">
              
              {caps[cur].t && <h2 key={cur} className="beat-t">{caps[cur].t}</h2>}
              {caps[cur].s && <p key={`s${cur}`} className="beat-s">{caps[cur].s}</p>}
              {cur === 0 && ranges?.undef && (
                <div className="hero-stat">
                  <BigRange R={ranges.undef} className="numeral" />
                  <div className="hero-stat-txt">
                    <span>of undefended runs published the false number</span>
                    <small>{ranges.undef.count} real models &middot; {nEachLabel(ranges.undef)} <PerModel R={ranges.undef} /></small>
                  </div>
                </div>
              )}
              {cur === 0 && <Button className="hero-cta mt-6 self-start bg-[var(--verified)] text-[#021019] hover:bg-[#8ee2ff]" asChild><a href="./demo.html">Launch live demo <ArrowRight /></a></Button>}
            </div>
            <div className="ctrl">
              <IllBadge plain>The scene is a diagram. The numbers are from real runs.</IllBadge>
              <div className="gate-sw">
                <span className="cap">Origin check</span>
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
