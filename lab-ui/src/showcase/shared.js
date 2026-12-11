// What every showcase screen shares: the exported real-run data and pinned, scroll-driven steps.
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import { useReducedMotion, useNarrow } from "../lib/store.jsx";

gsap.registerPlugin(ScrollTrigger);

const cache = {};
export function useJson(file) {
  const [data, setData] = useState(null);
  useEffect(() => {
    cache[file] ||= fetch(`./${file}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    cache[file].then((d) => { setData(d); requestAnimationFrame(() => ScrollTrigger.refresh()); });
  }, [file]);
  return data;
}

/** Pin the element and advance through `count` steps as the page scrolls. `go(i)` jumps to one. */
export function useSteps(count, screens = 0.6) {
  const ref = useRef(null), trigger = useRef(null);
  const [step, setStep] = useState(0);
  const flat = useReducedMotion() | useNarrow();
  useEffect(() => {
    if (flat || !ref.current) return;
    const st = (trigger.current = ScrollTrigger.create({
      trigger: ref.current, start: "top top", end: () => `+=${count * screens * innerHeight}`, pin: true,
      onUpdate: (s) => setStep(Math.min(count - 1, Math.floor(s.progress * count))),
    }));
    ScrollTrigger.sort(); ScrollTrigger.refresh();
    return () => { st.kill(); trigger.current = null; };
  }, [count, screens, flat]);
  const go = useCallback((i) => {
    const st = trigger.current;
    if (!st) return setStep(i);
    const y = st.start + ((i + 0.5) / count) * (st.end - st.start);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 0.9 }); else window.scrollTo({ top: y, behavior: "smooth" });
  }, [count]);
  return { ref, step, go };
}

/** true while any of the element is on screen: 3D and canvas loops stop otherwise */
export function useOnScreen(ref) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: "120px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

export const short = (m) => m.replace(/^(gemini|groq|ollama):(openai\/|qwen\/)?/, "");
