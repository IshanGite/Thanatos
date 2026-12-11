// Ambient layer for the long page: a soft light that follows the pointer, film grain, a vignette, a scroll progress line,
// and section titles that settle in as they reach the screen. Purely visual: nothing here reads or changes data, every
// layer ignores the pointer, and all of it is switched off for people who ask the system for reduced motion.
import { useEffect, useRef } from "react";
import "./atmosphere.css";

export default function Atmosphere() {
  const bar = useRef(null);
  useEffect(() => {
    const root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("atmo");
    if (still) root.classList.add("atmo-still");

    let frame = 0, mx = innerWidth / 2, my = innerHeight / 3;
    const paint = () => {
      frame = 0;
      root.style.setProperty("--mx", `${mx}px`);
      root.style.setProperty("--my", `${my}px`);
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const move = (e) => { mx = e.clientX; my = e.clientY; ask(); };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    paint();

    // Titles settle in once, the first time they come on screen. A title already on screen at load is shown at once.
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
    const watch = () => document.querySelectorAll(".hd:not(.in)").forEach((h) => io.observe(h));
    watch();
    const mo = new MutationObserver(watch);           // sections that load their data later add their titles later
    mo.observe(document.body, { childList: true, subtree: true });
    const safety = setTimeout(() => document.querySelectorAll(".hd").forEach((h) => h.classList.add("in")), 15000); // never leave a title hidden

    return () => {
      removeEventListener("pointermove", move); removeEventListener("scroll", ask); removeEventListener("resize", ask);
      io.disconnect(); mo.disconnect(); clearTimeout(safety); cancelAnimationFrame(frame);
      root.classList.remove("atmo", "atmo-still");
    };
  }, []);

  return (
    <>
      <div className="atmo-light" aria-hidden="true" />
      <div className="atmo-vignette" aria-hidden="true" />
      <div className="atmo-grain" aria-hidden="true" />
      <div className="atmo-progress" aria-hidden="true"><i ref={bar} /></div>
    </>
  );
}
