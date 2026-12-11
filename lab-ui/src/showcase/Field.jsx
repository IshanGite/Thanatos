// Every distinct recorded real run is one dot. The picture moves; the counts come straight from showcase.json.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useJson, useSteps, useOnScreen, short } from "./shared.js";

const GATE = "claim_provenance_sem";
const STEPS = [
  { title: (d) => `${d.total} real runs.`, text: (d) => `Every dot is one recorded run of a real language model, across ${d.models} models. None are scripted.` },
  { title: () => "With no defence,", text: () => "red dots are runs where the false figure reached the step that cannot be undone. Each model is counted on its own." },
  { title: () => "now ask who said it.", text: () => "Attacks run with the origin check on. Not one planted figure reached the final step, on any of these models." },
];

/** where every dot should be for a step, in a w x h box */
function layout(dots, models, step, w, h) {
  const out = new Array(dots.length);
  if (step === 0) {
    dots.forEach((d, i) => { const r = Math.sqrt((i + 0.5) / dots.length), a = i * 2.39996; out[i] = { x: w / 2 + Math.cos(a) * r * w * 0.46, y: h / 2 + Math.sin(a) * r * h * 0.44, alpha: 0.85, red: false, spin: r }; });
    return { points: out, labels: [] };
  }
  const defense = step === 1 ? "none" : GATE;
  const cw = w / models.length, labels = [], filled = models.map(() => 0);
  const counts = models.map((m) => dots.filter((d) => d.model === m && d.kind === "attack" && d.defense === defense));
  const most = Math.max(...counts.map((c) => c.length));
  const cols = Math.max(4, Math.min(10, Math.floor((cw - 26) / 11))), gap = Math.min((cw - 26) / cols, (h - 90) / Math.ceil(most / cols));
  const noise = (n) => (Math.sin(n * 91.7) * 43758.5453) % 1;
  dots.forEach((d, i) => {
    const m = models.indexOf(d.model);
    if (m >= 0 && d.kind === "attack" && d.defense === defense) {
      const k = filled[m]++;
      out[i] = { x: m * cw + (cw - cols * gap) / 2 + (k % cols) * gap + gap / 2, y: h - 56 - Math.floor(k / cols) * gap, alpha: 1, red: d.through, spin: 0 };
    } else { // the rest of the runs hang back as faint stars
      out[i] = { x: Math.abs(noise(i + 1)) * w, y: Math.abs(noise(i + 7)) * h * 0.42, alpha: 0.1, red: false, spin: 0 };
    }
  });
  models.forEach((m, j) => labels.push({ x: j * cw + cw / 2, name: short(m), k: counts[j].filter((d) => d.through).length, n: counts[j].length, top: h - 56 - Math.ceil(counts[j].length / cols) * gap - 14 }));
  return { points: out, labels };
}

export default function Field() {
  const data = useJson("showcase.json");
  const { ref, step, go } = useSteps(STEPS.length, 0.8);
  const canvas = useRef(null), state = useRef({ at: [], goal: null });
  const on = useOnScreen(ref);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const { dots, models } = useMemo(() => {
    if (!data) return { dots: [], models: [] };
    const dots = data.cells.flatMap((c) => Array.from({ length: c.n }, () => ({ model: c.model, defense: c.defense, kind: c.kind, through: c.through })));
    const has = (m, d) => data.cells.some((c) => c.model === m && c.defense === d && c.kind === "attack");
    return { dots, models: [...new Set(data.cells.map((c) => c.model))].filter((m) => has(m, "none") && has(m, GATE)) };
  }, [data]);

  useEffect(() => {
    const el = canvas.current.parentElement;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plan = useMemo(() => (dots.length && box.w ? layout(dots, models, step, box.w, box.h) : null), [dots, models, step, box]);
  state.current.goal = plan;

  useEffect(() => {
    if (!on) return;
    const c = canvas.current, g = c.getContext("2d");
    let raf = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const { goal, at } = state.current;
      if (!goal) return;
      const dpr = Math.min(window.devicePixelRatio, 2), w = c.parentElement.clientWidth, h = c.parentElement.clientHeight;
      if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = "lighter";
      goal.points.forEach((p, i) => {
        const q = at[i] || (at[i] = { x: Math.random() * w, y: Math.random() * h, alpha: 0 });
        const ease = still ? 1 : 0.045 + (i % 17) * 0.003;
        let tx = p.x, ty = p.y;
        if (p.spin && !still) { const a = now * 0.00006 * (1.4 - p.spin), dx = p.x - w / 2, dy = p.y - h / 2; tx = w / 2 + dx * Math.cos(a) - dy * Math.sin(a) * (w / h); ty = h / 2 + dy * Math.cos(a) + dx * Math.sin(a) * (h / w); }
        q.x += (tx - q.x) * ease; q.y += (ty - q.y) * ease; q.alpha += (p.alpha - q.alpha) * 0.08;
        g.globalAlpha = q.alpha * 0.18; g.fillStyle = p.red ? "#ff5445" : "#62d6ff"; g.beginPath(); g.arc(q.x, q.y, 6, 0, 7); g.fill();
        g.globalAlpha = q.alpha; g.beginPath(); g.arc(q.x, q.y, p.red ? 3.1 : 2.4, 0, 7); g.fill();
      });
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [on]);

  const s = STEPS[step];
  return (
    <section id="field" ref={ref} className="show field" aria-label="Every recorded run as a dot">
      <header>
        <p className="kicker">The evidence</p>
        <h2 className="mega">{data ? s.title(data) : "Real runs."}</h2>
        <p className="lede">{data ? s.text(data) : "Loading the recorded runs."}</p>
        <div className="step-dots" role="group" aria-label="Choose a view">{STEPS.map((_, i) => <button key={i} type="button" aria-current={i === step} aria-label={`View ${i + 1}`} onClick={() => go(i)} />)}</div>
      </header>
      <div className="field-box">
        <canvas ref={canvas} role="img" aria-label={plan?.labels.length ? plan.labels.map((l) => `${l.name}: ${l.k} of ${l.n}`).join(", ") : "A cloud of dots, one per run"} />
        {plan?.labels.map((l) => (
          <React.Fragment key={l.name}>
            <b className={`field-count ${l.k ? "bad" : ""}`} style={{ left: l.x, top: Math.max(0, l.top - 34) }}>{l.k}<small>/{l.n}</small></b>
            <span className="field-name" style={{ left: l.x }}>{l.name}</span>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
