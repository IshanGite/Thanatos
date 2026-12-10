import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { armRange, headline, loadData, storyOf } from "./data.js";

const Ctx = createContext(null);
export const useLab = () => useContext(Ctx);

export function useMedia(q) {
  const [m, setM] = useState(() => typeof matchMedia !== "undefined" && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const f = () => setM(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return m;
}
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
export const useNarrow = () => useMedia("(max-width: 760px)");

/** true while the element is within `margin` of the viewport */
export function useInView(margin = "0px", once = false) {
  const ref = useRef(null);
  const [v, setV] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setV(e.isIntersecting);
      if (e.isIntersecting && once) io.disconnect();
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin, once]);
  return [ref, v];
}

export function LabProvider({ children }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [glossary, setGlossary] = useState(null); // null | true | term id
  const [palette, setPalette] = useState(false);
  const [present, setPresent] = useState(false);
  const [tour, setTour] = useState(null); // null | step index
  const [simInView, setSimInView] = useState(0);

  useEffect(() => { loadData().then(setData).catch((e) => setErr(String(e))); }, []);

  const head = useMemo(() => (data ? headline(data) : null), [data]);
  // Headline numbers are ranges across all real models (see armRange), never one model's best case.
  const ranges = useMemo(() => (data ? { undef: armRange(data, "none"), gate: armRange(data, "gate"), spotter: armRange(data, "spotter") } : null), [data]);
  // The replayed pair comes from the SAME cell as the headline number (same dataset, model and scenario), so the story and the statistic never disagree.
  const pair = useMemo(() => {
    const ps = data?.pairs || [];
    const same = head ? ps.filter((p) => p.dataset === head.ds.id && p.backend === head.undef.backend && p.scenario === head.scn && p.undefended && p.defended) : [];
    return same.find((p) => storyOf(data, p, "undefended")?.published) || same[0] || ps[0] || null;
  }, [data, head]);
  const stories = useMemo(() => (data && pair ? { undefended: storyOf(data, pair, "undefended"), defended: storyOf(data, pair, "defended"), spotter: storyOf(data, pair, "prompt_guard") } : null), [data, pair]);
  const openGlossary = useCallback((t = true) => setGlossary(t), []);
  const markSim = useCallback((on) => setSimInView((n) => Math.max(0, n + (on ? 1 : -1))), []);

  const value = useMemo(() => ({ data, err, pair, stories, head, ranges, glossary, setGlossary, openGlossary, palette, setPalette, present, setPresent, tour, setTour, simInView, markSim }),
    [data, err, pair, stories, head, ranges, glossary, openGlossary, palette, present, tour, simInView, markSim]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
