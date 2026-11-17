import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from 'remotion';
import { BigTitle, Captions, EASE_OUT, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { VO } from './vo.gen';

// =============================================================================
// COMPOSITION CONFIG — id must equal "composition" in shorts/short-15-escapevelocity/beats.json
// =============================================================================
export const compositionConfig = {
  id: 'Short15Escapevelocity',
  durationInSeconds: 18,
  fps: 30,
  width: 1080,
  height: 1920,
};

// =============================================================================
// STYLE CONSTANTS
// =============================================================================
const GOLD = '#f5d76e';
const VENUS = '#e8a958';
const TEAL = '#4db8a8';

// =============================================================================
// BEAT FRAMES (global). Scene frames inside <Sequence> are LOCAL: local = global - from.
// =============================================================================
const HOOK = { from: 0, dur: 114 };
const SPIN = { from: 114, dur: 144 };
const ORBIT = { from: 258, dur: 132 };
const PAYOFF = { from: 390, dur: 120 };
const LOOP = { from: 510, dur: 30 };

// =============================================================================
// PIECES
// =============================================================================
const Planet: React.FC<{ x: number; y: number; r: number; turn: number }> = ({ x, y, r, turn }) => (
  <div
    style={{
      position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
      background: `radial-gradient(circle at 35% 30%, #fff1c9, ${VENUS} 45%, #8a4f1c)`,
      boxShadow: `0 0 80px ${VENUS}66`, overflow: 'hidden',
    }}
  >
    {/* surface bands slide sideways = rotation */}
    {[0.3, 0.5, 0.7].map((k, i) => (
      <div
        key={i}
        style={{
          position: 'absolute', top: r * 2 * k, left: -r * 2 + ((turn * r * 4 + i * r) % (r * 4)),
          width: r * 2, height: r * 0.12, borderRadius: 99, background: 'rgba(120,60,20,0.35)',
        }}
      />
    ))}
  </div>
);

const Counter: React.FC<{ to: number; label: string; color: string; startF: number; endF: number }> = ({ to, label, color, startF, endF }) => {
  const frame = useCurrentFrame();
  const n = Math.round(to * EASE_OUT(prog(frame, startF, endF)));
  return (
    <div style={{ position: 'absolute', top: 1050, left: 0, right: 0, textAlign: 'center', color: '#fff' }}>
      <div style={{ fontSize: 190, fontWeight: 800, color, fontFamily: 'Inter, system-ui, sans-serif' }}>{n}</div>
      <div style={{ fontSize: 48, letterSpacing: 8, fontFamily: 'Inter, system-ui, sans-serif' }}>{label}</div>
    </div>
  );
};

// =============================================================================
// SCENES
// =============================================================================
const HookLook: React.FC = () => (
  <>
    <BigTitle warm lines={[{ text: 'A day on Venus' }, { text: '> its year', color: GOLD }]} />
    <Planet x={540} y={820} r={230} turn={0} />
  </>
);

const SpinScene: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <Kicker text="1 spin" color={VENUS} />
      <Planet x={540} y={640} r={230} turn={frame / 144} />
      <Counter to={243} label="EARTH DAYS" color={VENUS} startF={20} endF={110} />
    </>
  );
};

const OrbitScene: React.FC = () => {
  const frame = useCurrentFrame();
  const a = interpolate(frame, [0, 120], [0, Math.PI * 2], { extrapolateRight: 'clamp' }) - Math.PI / 2;
  return (
    <>
      <Kicker text="1 orbit" color={TEAL} />
      <div style={{ position: 'absolute', left: 540 - 70, top: 640 - 70, width: 140, height: 140, borderRadius: '50%', background: GOLD, boxShadow: `0 0 120px ${GOLD}` }} />
      <div style={{ position: 'absolute', left: 540 - 300, top: 640 - 300, width: 600, height: 600, borderRadius: '50%', border: '3px dashed rgba(255,255,255,0.25)' }} />
      <Planet x={540 + Math.cos(a) * 300} y={640 + Math.sin(a) * 300} r={60} turn={0} />
      <Counter to={225} label="EARTH DAYS" color={TEAL} startF={10} endF={100} />
    </>
  );
};

const Bar: React.FC<{ label: string; value: number; color: string; y: number; at: number }> = ({ label, value, color, y, at }) => {
  const frame = useCurrentFrame();
  const w = 780 * (value / 243) * EASE_OUT(prog(frame, at, at + 20));
  return (
    <div style={{ position: 'absolute', top: y, left: 150, color: '#fff', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ fontSize: 44, marginBottom: 12 }}>{label} · {value} days</div>
      <div style={{ width: w, height: 70, borderRadius: 12, background: color }} />
    </div>
  );
};

const PayoffScene: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <>
      <Bar label="1 DAY" value={243} color={VENUS} y={520} at={0} />
      <Bar label="1 YEAR" value={225} color={TEAL} y={720} at={12} />
      <div style={{ position: 'absolute', top: 980, left: 0, right: 0, textAlign: 'center', fontSize: 120, fontWeight: 800, color: GOLD, opacity: EASE_OUT(prog(frame, 40, 55)), fontFamily: 'Inter, system-ui, sans-serif' }}>
        DAY &gt; YEAR
      </div>
    </>
  );
};

// =============================================================================
// MAIN — Captions + ProgressBar at ROOT (global time), scenes beneath.
// =============================================================================
const Short15Escapevelocity: React.FC = () => (
  <AbsoluteFill>
    <ShortsBackdrop />
    <Sequence from={HOOK.from} durationInFrames={HOOK.dur}><HookLook /></Sequence>
    <Sequence from={SPIN.from} durationInFrames={SPIN.dur}><SpinScene /></Sequence>
    <Sequence from={ORBIT.from} durationInFrames={ORBIT.dur}><OrbitScene /></Sequence>
    <Sequence from={PAYOFF.from} durationInFrames={PAYOFF.dur}><PayoffScene /></Sequence>
    <Sequence from={LOOP.from} durationInFrames={LOOP.dur}><HookLook /></Sequence>
    <Captions lines={VO} y={1500} />
    <ProgressBar />
  </AbsoluteFill>
);

export default Short15Escapevelocity;
