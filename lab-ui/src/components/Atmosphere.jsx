// Ambient and cinematic layer for the long page. Purely visual: it never reads or changes data, every layer ignores the
// pointer, and it is all switched off for people who ask the system for reduced motion.
//  - a light that follows the pointer and takes the colour of the chapter (red where the attack is shown, gold for the fix)
//  - film grain, a vignette, a scroll progress line, a letterbox that opens when the page starts
//  - section titles wipe in under a sweep of light; a chapter card names each part as you arrive
//  - "story mode": footnotes and long text stay folded until you ask. Click a section's number (or press D) for details.
import { useEffect, useRef, useState } from "react";
import "./atmosphere.css";

const RED = new Set(["relay", "cascade", "blind", "launder"]);   // chapters that show the attack
const LABEL = {
  cascade: "The lie travels", blind: "Why guards miss it", launder: "How a copy becomes proof", fix: "The fix: who said it",
  field: "Every real run", measured: "Per model", proof: "The proof", ablation: "Take a part away", outside: "What it costs",
  suites: "Every suite", registered: "Every prediction", swarm: "Seven agents", machine: "The machine", console: "Live console", limits: "Limits",
};

export default function Atmosphere() {
  const bar = useRef(null), ring = useRef(null);
  const [card, setCard] = useState(null);      // { n, label, key }
  const [more, setMore] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("atmo", "cine");
    if (still) root.classList.add("atmo-still");
    else { root.classList.add("cine-intro"); setTimeout(() => root.classList.remove("cine-intro"), 2200); }

    // pointer light, cursor ring (eased), progress line
    let frame = 0, mx = innerWidth / 2, my = innerHeight / 3, rx = mx, ry = my, hot = false;
    const paint = () => {
      frame = 0;
      root.style.setProperty("--mx", `${mx}px`);
      root.style.setProperty("--my", `${my}px`);
      const max = root.scrollHeight - innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      rx += (mx - rx) * 0.22; ry += (my - ry) * 0.22;
      if (ring.current) { ring.current.style.transform = `translate(${rx}px, ${ry}px)`; ring.current.classList.toggle("hot", hot); }
      if (Math.abs(mx - rx) + Math.abs(my - ry) > 0.5) ask();
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const move = (e) => { mx = e.clientX; my = e.clientY; hot = !!e.target.closest?.("a, button, [role=button], select, input, label, .hd-m, canvas, [role=row]"); ask(); };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    paint();

    // titles wipe in once, the first time they come on screen
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
    const watch = () => document.querySelectorAll(".hd:not(.in)").forEach((h) => io.observe(h));
    watch();

    // chapter: colour of the light and a short chapter card when a new part fills the screen
    let current = "", timer = 0, hide = 0;
    const chapter = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const id = e.target.id;
      if (id === current) return;
      current = id;
      root.classList.toggle("cine-red", RED.has(id));
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!LABEL[id] || still) return;
        const n = e.target.querySelector(".hd")?.dataset.n;
        setCard({ n, label: LABEL[id], key: id + Date.now() });
        clearTimeout(hide); hide = setTimeout(() => setCard(null), 2000);
      }, 260);
    }), { rootMargin: "-45% 0px -45% 0px" });
    const watchSections = () => document.querySelectorAll("main section.sec[id]").forEach((s) => chapter.observe(s));
    watchSections();

    const mo = new MutationObserver(() => { watch(); watchSections(); });   // sections that load their data later
    mo.observe(document.body, { childList: true, subtree: true });
    const safety = setTimeout(() => document.querySelectorAll(".hd").forEach((h) => h.classList.add("in")), 15000);

    // story mode: click a section's number for its details; D toggles them everywhere
    const click = (e) => {
      const m = e.target.closest?.(".hd-m");
      if (!m) return;
      const s = m.closest("section");
      if (s) s.toggleAttribute("data-more");
    };
    const key = (e) => {
      if (e.key !== "d" && e.key !== "D") return;
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
      setMore((v) => !v);
    };
    addEventListener("click", click);
    addEventListener("keydown", key);

    return () => {
      removeEventListener("pointermove", move); removeEventListener("scroll", ask); removeEventListener("resize", ask);
      removeEventListener("click", click); removeEventListener("keydown", key);
      io.disconnect(); chapter.disconnect(); mo.disconnect(); clearTimeout(safety); clearTimeout(timer); clearTimeout(hide); cancelAnimationFrame(frame);
      root.classList.remove("atmo", "atmo-still", "cine", "cine-intro", "cine-red", "cine-more");
    };
  }, []);

  useEffect(() => { document.documentElement.classList.toggle("cine-more", more); }, [more]);

  return (
    <>
      <div className="atmo-light" aria-hidden="true" />
      <div className="atmo-vignette" aria-hidden="true" />
      <div className="atmo-grain" aria-hidden="true" />
      <div className="atmo-progress" aria-hidden="true"><i ref={bar} /></div>
      <div className="cine-bars" aria-hidden="true"><i /><i /></div>
      <div className="cine-ring" ref={ring} aria-hidden="true" />
      {card && <div key={card.key} className="cine-card" aria-hidden="true"><span>{card.n}</span><b>{card.label}</b></div>}
      <button type="button" className="cine-toggle" aria-pressed={more} onClick={() => setMore((v) => !v)} title="Show or hide footnotes and long text (D)">
        <i>{more ? "−" : "+"}</i>{more ? "All details" : "Story mode"}<kbd>D</kbd>
      </button>
    </>
  );
}
