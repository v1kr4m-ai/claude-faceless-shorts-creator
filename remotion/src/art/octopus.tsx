import React from 'react';
import { interpolate } from 'remotion';

// A friendly octopus host. It idles (bobs, blinks, waves) and acts out the narration through `focus`:
// heart -> three hearts beat behind an x-ray mantle; blood -> blue blood flows from the hearts into the arms;
// brain -> nine brains light up (one central, one in each arm); gill -> gills flutter; arm -> arms wave wide;
// eye -> eyes widen; body -> a happy squash and stretch.
export const anchors = {
  "heart": [[540, 222], [474, 252], [606, 252]],
  "blood": [540, 250],
  "brain": [[540, 168], [376, 520], [423, 520], [470, 520], [516, 520], [564, 520], [610, 520], [657, 520], [704, 520]],
  "arm": [[330, 600], [390, 600], [450, 600], [510, 600], [570, 600], [630, 600], [690, 600], [750, 600]],
  "gill": [[420, 300], [660, 300]],
  "eye": [[488, 318], [592, 318]],
  "body": [540, 270]
};

const HEART = 'M0,9 C-20,-6 -13,-24 0,-13 C13,-24 20,-6 0,9Z';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export default function Art({ frame, color, focus = {} }: { frame: number; dur: number; color: string; focus?: Record<string, number> }) {
  const f = (k: string) => Math.max(0, Math.min(1, focus[k] ?? 0));
  const heart = f('heart'), blood = f('blood'), brain = f('brain'), gill = f('gill'), arm = f('arm'), eye = f('eye'), body = f('body');
  const xray = Math.max(heart, blood * 0.8, brain * 0.5);
  const bob = Math.sin(frame * 0.07) * 10;
  const breathe = 1 + 0.015 * Math.sin(frame * 0.09) + body * 0.06 * Math.sin(frame * 0.5);
  const blink = Math.abs(Math.sin(frame * 0.035)) > 0.988 ? 0.12 : 1;
  const beat = (k: number) => 1 + (0.12 + heart * 0.3) * Math.max(0, Math.sin(frame * (0.32 + heart * 0.25) - k * 0.9)) ** 4;
  const wave = 1 + arm * 1.4;

  // arms: base on the skirt, tip near the arm anchors
  const arms = Array.from({ length: 8 }, (_, i) => {
    const bx = 435 + i * 30, tx = 330 + i * 60;
    const s = Math.sin(frame * 0.11 + i * 0.85) * 18 * wave, s2 = Math.sin(frame * 0.14 + i * 1.3) * 14 * wave;
    return { d: `M${bx},392 C${bx + (tx - bx) * 0.3 + s},470 ${tx - s2},540 ${tx + s},${600 + s2 * 0.3}`, mid: [bx + (tx - bx) * 0.55 + s * 0.4, 520] };
  });

  return (
    <svg viewBox="0 0 1080 760" width="1080" height="760">
      <defs>
        <radialGradient id="oc-body" cx="40%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="38%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.9" />
        </radialGradient>
        <radialGradient id="oc-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={540} cy={690} rx={230} ry={22} fill="#000" opacity={0.25} />
      <g transform={`translate(0,${bob}) translate(540,400) scale(${breathe},${2 - breathe}) translate(-540,-400)`}>
        {/* arms with suckers */}
        {arms.map((a, i) => <path key={i} d={a.d} stroke={color} strokeWidth={30} strokeLinecap="round" fill="none" />)}
        {arms.map((a, i) => <path key={'s' + i} d={a.d} stroke="#fff" strokeOpacity={0.3} strokeWidth={7} strokeDasharray="2 20" strokeLinecap="round" fill="none" />)}
        {/* blue blood running down every arm */}
        {blood > 0.02 && arms.map((a, i) => (
          <path key={'b' + i} d={a.d} stroke="#5fb4ff" strokeWidth={8} strokeLinecap="round" fill="none" opacity={blood}
            strokeDasharray="26 34" strokeDashoffset={-frame * 6} />
        ))}
        {/* nerve sparks between the central brain and each arm brain */}
        {brain > 0.02 && arms.map((a, i) => (
          <path key={'n' + i} d={a.d} stroke="#ffe86b" strokeWidth={4} fill="none" opacity={brain * 0.9}
            strokeDasharray="6 40" strokeDashoffset={frame * 5 + i * 9} />
        ))}
        {/* gills */}
        {[[-1, 420], [1, 660]].map(([dir, x]) => (
          <g key={x} transform={`translate(${x},300) rotate(${dir * (8 + gill * 14 * Math.sin(frame * 0.6))})`} opacity={0.55 + gill * 0.45}>
            {[0, 1, 2].map((k) => <ellipse key={k} cx={dir * (10 + k * 10)} cy={-18 + k * 18} rx={18 + gill * 8} ry={9} fill={gill > 0.1 ? '#ff9db0' : color} stroke="#fff" strokeOpacity={0.4} />)}
          </g>
        ))}
        {/* skirt + mantle (goes see-through when the inside is talked about) */}
        <ellipse cx={540} cy={385} rx={128} ry={58} fill={color} />
        <ellipse cx={540} cy={265} rx={152} ry={168} fill="url(#oc-body)" opacity={1 - xray * 0.55} />
        <ellipse cx={540} cy={265} rx={152} ry={168} fill="none" stroke="#fff" strokeOpacity={0.15 + xray * 0.5} strokeWidth={4} strokeDasharray={xray > 0.05 ? '10 8' : undefined} />
        <ellipse cx={486} cy={170} rx={42} ry={22} fill="#fff" opacity={0.35 * (1 - xray)} transform="rotate(-25 486 170)" />
        {/* vessels from the hearts */}
        {blood > 0.02 && ['M540,222 C540,300 500,340 470,390', 'M540,222 C540,300 580,340 610,390', 'M474,252 C450,270 430,290 420,300', 'M606,252 C630,270 650,290 660,300'].map((d, k) => (
          <path key={k} d={d} stroke="#5fb4ff" strokeWidth={9} fill="none" strokeLinecap="round" opacity={blood} strokeDasharray="18 16" strokeDashoffset={-frame * 5} />
        ))}
        {/* three hearts: the big one feeds the body, the two small ones the gills */}
        {anchors.heart.map(([x, y], k) => (
          <g key={k} transform={`translate(${x},${y}) scale(${(k ? 1.25 : 1.7) * beat(k) * (0.85 + heart * 0.3)})`} opacity={0.12 + Math.max(heart, blood * 0.6) * 0.88}>
            <circle r={26} fill="url(#oc-glow)" opacity={heart * 0.6} />
            <path d={HEART} fill={blood > heart ? '#5fb4ff' : '#ff4f72'} />
            <ellipse cx={-6} cy={-9} rx={3.5} ry={2.2} fill="#fff" opacity={0.8} />
          </g>
        ))}
        {/* nine brains */}
        {[anchors.brain[0], ...arms.map((a) => a.mid)].map(([x, y], k) => {
          const g = brain * (0.55 + 0.45 * Math.sin(frame * 0.45 - k * 0.8));
          return (
            <g key={'br' + k} opacity={0.1 + brain * 0.9}>
              <circle cx={x} cy={y} r={(k ? 16 : 30) + g * 14} fill="url(#oc-glow)" opacity={g * 0.7} />
              <ellipse cx={x} cy={y} rx={k ? 9 : 22} ry={k ? 7 : 15} fill="#ffd84d" />
              {!k && <path d={`M${x - 14},${y} q7,-9 14,0 q7,9 14,0`} stroke="#c99a00" strokeWidth={3} fill="none" />}
            </g>
          );
        })}
        {/* face */}
        {anchors.eye.map(([x, y]) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={26 + eye * 8} ry={(30 + eye * 10) * blink} fill="#fff" />
            <ellipse cx={x + 4} cy={y + 4} rx={13 - eye * 3} ry={(16 - eye * 3) * blink} fill="#1d2340" />
            <circle cx={x + 9} cy={y - 3} r={4 * blink} fill="#fff" />
          </g>
        ))}
        <ellipse cx={450} cy={360} rx={18} ry={9} fill="#ff8fb1" opacity={0.55} />
        <ellipse cx={630} cy={360} rx={18} ry={9} fill="#ff8fb1" opacity={0.55} />
        <path d={`M512,362 Q540,${382 + body * 10 + interpolate(heart, [0, 1], [0, 6], clamp)} 568,362`} stroke="#1d2340" strokeWidth={6} strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
