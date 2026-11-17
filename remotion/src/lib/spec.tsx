// Spec-driven short: renders a list of simple scenes (see tools/build_spec.py).
// Scene types: hook, number, compare, points, flow, ring, statement.
// Frames inside a <Sequence> are LOCAL (start at 0 for each scene).
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { BigTitle, Captions, EASE_OUT, Kicker, ProgressBar, ShortsBackdrop, prog } from './shorts';
import type { VoLine } from './shorts';

export type SpecScene = {
  type: string;
  from: number; // frames, global
  dur: number; // frames
  kicker?: string;
  color?: string;
  title?: string[];
  sub?: string;
  text?: string[];
  value?: number;
  label?: string;
  unit?: string;
  percent?: number;
  bars?: { label: string; value: number }[];
  items?: string[];
  stamp?: string;
};

const GOLD = '#f5d76e';
const TEAL = '#4db8a8';
const ORANGE = '#e8a958';
const PINK = '#e07a9a';
const CYCLE = [ORANGE, TEAL, PINK, GOLD];
const FONT = 'Inter, system-ui, sans-serif';

const colorOf = (s: SpecScene, i = 0) => s.color || CYCLE[i % CYCLE.length];

const StampText: React.FC<{ text?: string; y?: number }> = ({ text, y = 1130 }) => {
  const frame = useCurrentFrame();
  if (!text) return null;
  const p = EASE_OUT(prog(frame, 40, 54));
  return (
    <div style={{ position: 'absolute', top: y, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 110, color: GOLD, opacity: p, transform: `scale(${0.85 + 0.15 * p})` }}>
      {text}
    </div>
  );
};

const Hook: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame() + 24; // warm: fully composed at frame 0
  const pulse = 1 + 0.025 * Math.sin(frame / 14);
  const c = colorOf(s);
  const lines = (s.title && s.title.length ? s.title : ['']).map((t, i) => ({ text: t, color: i === 0 ? '#ffffff' : GOLD }));
  return (
    <>
      <BigTitle warm lines={lines} subtitle={s.sub} />
      <div style={{ position: 'absolute', left: 540 - 230, top: 900 - 230, width: 460, height: 460, borderRadius: '50%', transform: `scale(${pulse})`, background: `radial-gradient(circle at 35% 30%, #ffffff55, ${c} 50%, ${c}55)`, boxShadow: `0 0 90px ${c}77` }} />
    </>
  );
};

const NumberScene: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const c = colorOf(s);
  const n = Math.round((s.value ?? 0) * EASE_OUT(prog(frame, 8, Math.max(40, s.dur * 0.6))));
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={c} /> : null}
      <div style={{ position: 'absolute', top: 560, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, color: '#fff' }}>
        <div style={{ fontSize: 300, fontWeight: 800, color: c, lineHeight: 1 }}>
          {n.toLocaleString('en-US')}
          <span style={{ fontSize: 120 }}>{s.unit ?? ''}</span>
        </div>
        <div style={{ fontSize: 56, letterSpacing: 8, marginTop: 24 }}>{(s.label ?? '').toUpperCase()}</div>
      </div>
      <StampText text={s.stamp} y={1160} />
    </>
  );
};

const Compare: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const bars = (s.bars ?? []).slice(0, 4);
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={GOLD} /> : null}
      {bars.map((b, i) => {
        const w = 800 * (b.value / max) * EASE_OUT(prog(frame, i * 14, i * 14 + 24));
        return (
          <div key={i} style={{ position: 'absolute', top: 430 + i * 190, left: 140, fontFamily: FONT, color: '#fff' }}>
            <div style={{ fontSize: 44, marginBottom: 12 }}>{b.label} · {b.value.toLocaleString('en-US')}{s.unit && b.value !== 1 ? ' ' + s.unit : ''}</div>
            <div style={{ width: Math.max(4, w), height: 76, borderRadius: 14, background: CYCLE[i % CYCLE.length] }} />
          </div>
        );
      })}
      <StampText text={s.stamp} y={430 + bars.length * 190 + 30} />
    </>
  );
};

const Points: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const items = (s.items ?? []).slice(0, 5);
  const gap = Math.max(14, Math.floor((s.dur - 20) / Math.max(1, items.length)));
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={GOLD} /> : null}
      {items.map((t, i) => {
        const p = EASE_OUT(prog(frame, 10 + i * gap, 10 + i * gap + 14));
        return (
          <div key={i} style={{ position: 'absolute', top: 360 + i * 190, left: 90, right: 90, display: 'flex', alignItems: 'center', gap: 32, opacity: p, transform: `translateX(${(1 - p) * -60}px)`, fontFamily: FONT, color: '#fff' }}>
            <div style={{ width: 96, height: 96, borderRadius: '50%', background: CYCLE[i % CYCLE.length], color: '#101418', fontSize: 52, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
            <div style={{ fontSize: 54, fontWeight: 600, lineHeight: 1.15 }}>{t}</div>
          </div>
        );
      })}
    </>
  );
};

const Flow: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const items = (s.items ?? []).slice(0, 5);
  const gap = Math.max(14, Math.floor((s.dur - 20) / Math.max(1, items.length)));
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={GOLD} /> : null}
      {items.map((t, i) => {
        const p = EASE_OUT(prog(frame, 8 + i * gap, 8 + i * gap + 14));
        const top = 330 + i * 195;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', top, left: 160, right: 160, height: 120, borderRadius: 24, background: CYCLE[i % CYCLE.length], color: '#101418', fontFamily: FONT, fontSize: 52, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: p, transform: `scale(${0.9 + 0.1 * p})`, textAlign: 'center', padding: '0 24px' }}>{t}</div>
            {i < items.length - 1 ? <div style={{ position: 'absolute', top: top + 118, left: 0, right: 0, textAlign: 'center', fontSize: 64, color: '#fff', opacity: p, fontFamily: FONT }}>↓</div> : null}
          </React.Fragment>
        );
      })}
    </>
  );
};

const Ring: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const c = colorOf(s);
  const pct = Math.max(0, Math.min(100, s.percent ?? 0));
  const p = EASE_OUT(prog(frame, 6, Math.max(30, s.dur * 0.6)));
  const R = 300;
  const C = 2 * Math.PI * R;
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={c} /> : null}
      <svg width={1080} height={900} style={{ position: 'absolute', top: 300, left: 0 }}>
        <circle cx={540} cy={420} r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={46} />
        <circle cx={540} cy={420} r={R} fill="none" stroke={c} strokeWidth={46} strokeLinecap="round" strokeDasharray={`${C * (pct / 100) * p} ${C}`} transform="rotate(-90 540 420)" />
      </svg>
      <div style={{ position: 'absolute', top: 600, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, color: '#fff' }}>
        <div style={{ fontSize: 220, fontWeight: 800, color: c, lineHeight: 1 }}>{Math.round(pct * p)}%</div>
      </div>
      <div style={{ position: 'absolute', top: 1090, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, color: '#fff', fontSize: 48, letterSpacing: 6 }}>
        {(s.label ?? '').toUpperCase()}
      </div>
      <StampText text={s.stamp} y={1190} />
    </>
  );
};

const Statement: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const lines = s.text && s.text.length ? s.text : [''];
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={GOLD} /> : null}
      <div style={{ position: 'absolute', top: 520, left: 70, right: 70, textAlign: 'center', fontFamily: FONT, fontWeight: 800, textTransform: 'uppercase', lineHeight: 1.12 }}>
        {lines.map((t, i) => {
          const p = EASE_OUT(prog(frame, i * 12, i * 12 + 16));
          return <div key={i} style={{ fontSize: 112, color: i === lines.length - 1 && lines.length > 1 ? GOLD : '#fff', opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>{t}</div>;
        })}
      </div>
    </>
  );
};

const SceneView: React.FC<{ s: SpecScene }> = ({ s }) => {
  switch (s.type) {
    case 'hook': return <Hook s={s} />;
    case 'number': return <NumberScene s={s} />;
    case 'compare': return <Compare s={s} />;
    case 'points': return <Points s={s} />;
    case 'flow': return <Flow s={s} />;
    case 'ring': return <Ring s={s} />;
    default: return <Statement s={s} />;
  }
};

export const SpecShort: React.FC<{ scenes: SpecScene[]; vo: VoLine[]; loopFrames: number; totalFrames: number }> = ({ scenes, vo, loopFrames, totalFrames }) => (
  <AbsoluteFill>
    <ShortsBackdrop />
    {scenes.map((s, i) => (
      <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.dur)}>
        <SceneView s={s} />
      </Sequence>
    ))}
    {loopFrames > 0 && scenes.length > 0 ? (
      <Sequence from={totalFrames - loopFrames} durationInFrames={loopFrames}>
        <Hook s={scenes[0]} />
      </Sequence>
    ) : null}
    <Captions lines={vo} y={1500} />
    <ProgressBar />
  </AbsoluteFill>
);
