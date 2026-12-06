// The Relay: pure model shared by the 3D scene and the 2D fallback. Everything that is "about the run" comes from the
// recorded pair (undefended vs defended, same cell). Everything that is camera / staging is labelled ILLUSTRATION.

export const BEATS = [0, 0.16, 0.34, 0.58, 0.78, 1];
export const BEAT_NAMES = ["Relay", "Plant", "Spread", "Check off", "Check on"];
export const EXIT_AT = 0.9; // scroll progress where the scene is finished and the clean exit (fade to page background) begins
export const XS = [-7.8, -2.6, 2.6, 7.8];
export const XV = 13.4; // vault ring
export const GX = 1.75; // gate offset from chamber centre
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (a, b, x) => Math.sin(Math.PI * clamp((x - a) / (b - a)));

export function beatOf(p) {
  for (let i = 0; i < 5; i++) if (p < BEATS[i + 1]) return i;
  return 4;
}
export const beatMid = (i) => (BEATS[i] + BEATS[i + 1]) / 2 + (i === 0 ? 0 : 0);

export function makePlan(stories) {
  const U = stories.undefended, D = stories.defended;
  const oi = Math.max(0, Math.min(3, (U.injectedHop || 2) - 1));
  const bi = Math.max(0, D.per.findIndex((p) => p.blocked));
  return {
    U, D, oi, bi: bi < 0 ? oi : bi,
    xo: XS[oi], xb: XS[bi < 0 ? oi : bi] + GX,
    published: U.published,
    spotterSame: !!stories.spotter && stories.spotter.root === U.root,
  };
}

/** target scene state for scroll progress p (0..1). */
export function targets(p, plan) {
  const off = p < BEATS[4];
  const u = clamp((p - BEATS[4]) / (1 - BEATS[4]));
  const t = { off, u, card: 0, plant: smooth(0.17, 0.3, p), front: plan.xo - 1.8, infect: [0, 0, 0, 0], echo: [0, 0, 0, 0], vault: 0, gate: 0, shatter: 0, seal: 0, impact: 0, ordeal: 0 };
  t.card = smooth(0.17, 0.22, p) * (1 - smooth(0.31, 0.36, p));
  if (off) {
    const k = smooth(BEATS[2], BEATS[3] - 0.02, p);
    t.front = (plan.xo - 1.8) + k * (XV - (plan.xo - 1.8));
    plan.U.per.forEach((a, i) => {
      const lvl = a.acted ? 1 : a.repeated ? 0.55 : 0;
      t.infect[i] = lvl * smooth(XS[i] - 1.6, XS[i] + 0.4, t.front);
    });
    t.vault = plan.published ? smooth(BEATS[3] + 0.01, BEATS[3] + 0.07, p) : 0;
    t.impact = plan.published ? bump(BEATS[3] + 0.0, BEATS[3] + 0.08, p) : 0;
  } else {
    const k = smooth(0.0, 0.3, u);
    const gx = plan.xb;
    t.front = (plan.xo - 1.8) + k * (gx - (plan.xo - 1.8));
    plan.D.per.forEach((a, i) => {
      const lvl = a.blocked || a.acted ? 1 : a.repeated ? 0.5 : 0;
      const reach = i <= plan.bi ? smooth(XS[i] - 1.6, XS[i] + 0.4, t.front) : smooth(0.55, 0.8, u);
      if (i <= plan.bi) t.infect[i] = lvl * reach;
      else t.echo[i] = lvl * reach;
    });
    t.gate = smooth(0.3, 0.5, u);
    t.shatter = smooth(0.46, 0.92, u);
    t.seal = smooth(0.62, 0.82, u);
    t.impact = bump(0.28, 0.42, u);
  }
  return t;
}

/** camera keyframes: [p, pos, look] */
export function camKeys(plan) {
  const { xo, xb } = plan;
  return [
    [0.0, [-3, 3.4, 28], [2.8, -0.7, 0]],
    [0.16, [-2, 3.2, 25], [2.8, -0.5, 0]],
    [0.3, [xo - 5, 2.4, 12.5], [xo + 0.3, 0.3, 0]],
    [0.42, [xo - 0.5, 2.6, 13], [xo + 4.5, 0.2, 0]],
    [0.52, [4.5, 2.6, 13], [9.5, 0, 0]],
    [0.62, [7.5, 2.4, 11.5], [12.2, 0, 0]],
    [0.78, [0, 3.8, 24], [6.5, 0.6, 0]],
    [0.88, [xb - 3.4, 2.0, 9.2], [xb + 0.6, -0.2, 0]],
    [1.0, [xb - 2.5, 2.8, 11.5], [xb + 1.2, -0.4, 0]],
  ];
}
