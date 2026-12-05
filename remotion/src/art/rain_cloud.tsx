import React from 'react';
import { interpolate } from 'remotion';

const TAU = Math.PI * 2;
const DROP = 'M0,-20 C5,-8 10,0 10,7 A10,10 0 0 1 -10,7 C-10,0 -5,-8 0,-20Z';

export default function Art({ frame, dur, color }: { frame: number; dur: number; color: string }) {
  const t = dur > 0 ? frame / dur : 0;
  const cloudX = (tt: number) => 540 + 46 * Math.sin(TAU * tt);
  const cx = cloudX(t);
  const swell = 1 + 0.035 * Math.sin(TAU * 2 * t);
  const bob = 6 * Math.sin(TAU * 3 * t);
  const groundY = 700;
  const baseY = 330;

  const puffs = [
    { x: -190, y: 40, r: 80 },
    { x: -100, y: -20, r: 110 },
    { x: 20, y: -60, r: 135 },
    { x: 140, y: -10, r: 105 },
    { x: 215, y: 45, r: 75 },
  ];

  const drops = Array.from({ length: 16 }, (_, i) => {
    const k = i % 2 === 0 ? 2 : 3;
    const off = (i * 0.618) % 1;
    const p = (t * k + off) % 1;
    const spawnT = t - p / k;
    const lane = -170 + (i * 340) / 15 + 8 * Math.sin(i * 7.3);
    const x = cloudX(spawnT) + lane;
    return { i, p, x };
  });

  return (
    <svg viewBox="0 0 1080 760" width="1080" height="760">
      <defs>
        <linearGradient id="cloudTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9aa3b2" />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor="#2b3445" />
        </linearGradient>
        <linearGradient id="cloudBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor="#1f2633" />
        </linearGradient>
        <radialGradient id="glow" cx="0.4" cy="0.3" r="0.6">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="drop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dbe7ff" />
          <stop offset="1" stopColor={color} />
        </linearGradient>
        <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={cx} cy={groundY + 8} rx={300} ry={26} fill="url(#shadow)" />

      {drops.map(({ i, p, x }) => {
        const fallEnd = 0.78;
        if (p < fallEnd) {
          const q = p / fallEnd;
          const y = baseY + 10 + q * q * (groundY - baseY - 18);
          const stretch = 0.8 + q * 1.1;
          const squeeze = 1 - q * 0.3;
          const op = interpolate(q, [0, 0.12, 1], [0, 0.95, 0.95]);
          return (
            <path
              key={i}
              d={DROP}
              fill="url(#drop)"
              opacity={op}
              transform={`translate(${x} ${y}) scale(${0.85 * squeeze} ${0.85 * stretch})`}
            />
          );
        }
        const s = (p - fallEnd) / (1 - fallEnd);
        const op = interpolate(s, [0, 1], [0.8, 0]);
        return (
          <g key={i} opacity={op}>
            <ellipse cx={x} cy={groundY} rx={8 + s * 42} ry={2 + s * 8} fill="none" stroke={color} strokeWidth={3 - s * 2} />
            <ellipse cx={x} cy={groundY} rx={4 + s * 22} ry={1 + s * 4} fill="none" stroke="#9fb4dc" strokeWidth={2} />
            <circle cx={x - 6 - s * 18} cy={groundY - 4 - Math.sin(s * Math.PI) * 22} r={3 * (1 - s)} fill="url(#drop)" />
            <circle cx={x + 6 + s * 18} cy={groundY - 4 - Math.sin(s * Math.PI) * 18} r={3 * (1 - s)} fill="url(#drop)" />
          </g>
        );
      })}

      <g transform={`translate(${cx} ${230 + bob}) scale(${swell})`}>
        {puffs.map((pf, j) => (
          <circle
            key={j}
            cx={pf.x}
            cy={pf.y + 3 * Math.sin(TAU * (t * 2 + j * 0.2))}
            r={pf.r * (1 + 0.02 * Math.sin(TAU * (t * 2 + j * 0.3)))}
            fill="url(#cloudTop)"
          />
        ))}
        <rect x={-240} y={40} width={480} height={70} rx={35} fill="url(#cloudBase)" />
        <circle cx={-40} cy={-90} r={80} fill="url(#glow)" />
        <circle cx={130} cy={-40} r={55} fill="url(#glow)" />
        <path d="M-210,98 Q0,118 210,98" stroke="#1a202b" strokeOpacity="0.25" strokeWidth={6} fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
