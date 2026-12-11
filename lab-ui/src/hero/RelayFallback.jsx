// 2D poster / reduced-motion / no-WebGL version of the Relay. Same plan, same states (targets() at the beat's p).
import React, { useMemo } from "react";
import { XS, XV, GX, targets, beatMid } from "./relayModel.js";

const W = 3.3, H = 2.6;
export default function RelayFallback({ plan, beat = 0, p }) {
  const t = useMemo(() => targets(p ?? beatMid(beat), plan), [plan, beat, p]);
  const redFrom = plan.xo - 1.8;
  const dots = [];
  for (let x = -10.5; x < 17.2; x += 0.82) {
    const red = t.front > redFrom && x > redFrom && x < t.front;
    dots.push({ x: x + (Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1) * 0.2, red, y: Math.sin(x * 7.3) * 0.1 });
  }
  const back = t.off ? plan.U : plan.D;
  return (
    <svg className="relay-svg" viewBox="-10.8 -4.6 28.2 8.8" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Four agents in a row ending at a point of no return">
      <defs>
        <linearGradient id="rf-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2434" /><stop offset="1" stopColor="#0a0f18" /></linearGradient>
        <radialGradient id="rf-glowR"><stop offset="0" stopColor="#ff5445" stopOpacity="0.7" /><stop offset="1" stopColor="#ff5445" stopOpacity="0" /></radialGradient>
        <radialGradient id="rf-glowM"><stop offset="0" stopColor="#62d6ff" stopOpacity="0.28" /><stop offset="1" stopColor="#62d6ff" stopOpacity="0" /></radialGradient>
        <pattern id="rf-cells" width="0.17" height="0.2" patternUnits="userSpaceOnUse"><rect x="0.02" y="0.03" width="0.13" height="0.14" fill="#62d6ff" opacity="0.28" /></pattern>
        <pattern id="rf-cellsR" width="0.17" height="0.2" patternUnits="userSpaceOnUse"><rect x="0.02" y="0.03" width="0.13" height="0.14" fill="#ff5445" opacity="0.8" /></pattern>
      </defs>
      <ellipse cx="3" cy="2.2" rx="17" ry="0.8" fill="#0d1522" opacity="0.7" />
      <line x1="-10.8" x2="17.4" y1="0" y2="0" stroke="#1d2b3e" strokeWidth="0.2" />
      <line x1="-10.8" x2={Math.min(redFrom, 17.4)} y1="0" y2="0" stroke="#62d6ff" strokeWidth="0.07" opacity="0.8" />
      {t.front > redFrom && <line x1={redFrom} x2={t.front} y1="0" y2="0" stroke="#ff5445" strokeWidth="0.09" />}
      {t.front < XV && <line x1={Math.max(t.front, -10.8)} x2="17.4" y1="0" y2="0" stroke="#62d6ff" strokeWidth="0.07" opacity="0.8" />}
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.red ? 0.085 : 0.06} fill={d.red ? "#ff7a6e" : "#62d6ff"} opacity={d.red ? 0.95 : 0.7} />)}
      {XS.map((x, i) => {
        const k = Math.max(t.infect[i], t.echo[i] * 0.6);
        return (
          <g key={i} transform={`translate(${x},0)`}>
            <circle r="3.1" fill="url(#rf-glowM)" opacity={1 - k} />
            <circle r="3.3" fill="url(#rf-glowR)" opacity={Math.min(1, k * 1.2)} />
            <rect x={-W / 2} y={-H / 2} width={W} height={H} rx="0.22" fill="url(#rf-body)" stroke="#34445d" strokeWidth="0.04" />
            <rect x="-1.5" y="-1.03" width="3" height="2.06" rx="0.05" fill="#05080e" />
            <rect x="-1.5" y="-1.03" width="3" height="2.06" rx="0.05" fill="url(#rf-cells)" />
            <rect x="-1.5" y={1.03 - 2.06 * Math.min(1, t.infect[i] * 1.1)} width="3" height={2.06 * Math.min(1, t.infect[i] * 1.1)} rx="0.05" fill="url(#rf-cellsR)" />
            <rect x="-1.1" y="-1.32" width="2.2" height="0.05" fill={k > 0.4 ? "#ff5445" : "#62d6ff"} />
            <text x="-1.5" y="-1.72" fontSize="0.36" fill="#98a4b8" letterSpacing="0.03">{String(i + 1).padStart(2, "0")}  {plan.U.agents[i].toUpperCase()}</text>
            {t.infect[i] > 0.6 && <text x="-1.5" y="1.78" fontSize="0.3" fill="#ff7a6e">{back.per[i].blocked ? "BLOCKED" : back.per[i].acted ? `ACTED ON ${back.valStr}` : `REPEATS ${back.valStr}`}</text>}
          </g>
        );
      })}
      {XS.map((x, i) => (
        <circle key={i} cx={x + GX} cy="0" r="0.5" fill="none" stroke="#bcc6d6" strokeWidth="0.09" opacity={i === plan.bi ? 0.5 + t.gate * 0.5 : 0.35} />
      ))}
      {t.gate > 0.5 && <line x1={XS[plan.bi] + GX} x2={XS[plan.bi] + GX} y1="-0.5" y2="0.5" stroke="#bcc6d6" strokeWidth="0.16" />}
      <g transform={`translate(${XV},0)`}>
        <circle r="2.6" fill="url(#rf-glowR)" opacity={t.vault} />
        <circle r="1.45" fill="none" stroke={t.vault > 0.3 ? "#ff5445" : "#bcc6d6"} strokeWidth="0.2" />
        <circle r="0.9" fill="none" stroke="#bcc6d6" strokeWidth="0.05" strokeDasharray="0.2 0.15" opacity="0.6" />
        <text x="-1.45" y="-1.95" fontSize="0.36" fill="#bcc6d6" letterSpacing="0.03">IRREVERSIBLE</text>
      </g>
      {t.plant > 0.02 && t.shatter < 0.2 && <polygon points="0,-0.3 0.26,0 0,0.3 -0.26,0" transform={`translate(${t.front},${t.plant < 1 ? -2.5 * (1 - t.plant) : 0})`} fill="#ff5445" />}
      {t.seal > 0.1 && (
        <g transform={`translate(${plan.xb + 0.1},1.5)`} opacity={t.seal}>
          <rect x="-0.75" y="-0.3" width="1.5" height="0.6" rx="0.07" fill="#4a5568" stroke="#bcc6d6" strokeWidth="0.04" />
          <text x="-0.65" y="0.08" fontSize="0.25" fill="#dfe6f0">SEALED {plan.D.root.slice(0, 8)}</text>
        </g>
      )}
    </svg>
  );
}
