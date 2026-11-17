import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { BigTitle, Captions, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { FONT_BODY, FONT_DISPLAY } from '../../fonts';
import { VO } from './vo.gen';

// =============================================================================
// COMPOSITION CONFIG — BR 45(1) series, episode 1 (HINDI channel)
// Hindi narration (hi-IN-MadhurNeural) under the EN ep-01 visuals. On-screen
// captions and cards stay English. Beat times follow the Hindi voice:
// hook 0.4–7.46, step1 7.76–16.3, step2 16.6–22.12, step3 22.42–28.4, payoff 28.7–36.11.
// Explainer for BR 45(1) Ch 1, section 0102. Own wording; no book text reproduced.
// =============================================================================
export const compositionConfig = {
  id: 'Br45Ep01FourQuestionsHi',
  durationInSeconds: 40,
  fps: 30,
  width: 1080,
  height: 1920,
};

const GOLD = '#f5d76e';
const RED = '#e8879f';
const GREEN = '#4db8a8';
const WHITE = '#f5f7fa';

// Times below are in seconds (global). F() converts to frames.
const F = (s: number) => Math.round(s * 30);

// Ship position (centre) and destination
const SHIP = { x: 540, y: 1330 };
const DEST = { x: 880, y: 1230 };
const DANGERS = [
  { x: 250, y: 1190, r: 62 },
  { x: 800, y: 1120, r: 54 },
  { x: 420, y: 1130, r: 46 },
];

// A question card that fades in at `at` and stays on screen.
const Card: React.FC<{ n: string; text: string; color: string; at: number; y: number }> = ({
  n,
  text,
  color,
  at,
  y,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, F(at), F(at) + 9);
  if (p <= 0.01) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 70,
        right: 70,
        top: y,
        opacity: p,
        transform: `translateY(${(1 - p) * 40}px)`,
        background: 'rgba(255,255,255,0.06)',
        border: `3px solid ${color}`,
        borderRadius: 24,
        padding: '18px 26px',
        fontFamily: FONT_BODY,
        color: WHITE,
      }}
    >
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 36, color }}>{n}</div>
      <div style={{ fontSize: 34, marginTop: 6, lineHeight: 1.2 }}>{text}</div>
    </div>
  );
};

// Simple ship: a hull and a bridge. Turns away from the danger at the end.
const Ship: React.FC = () => {
  const frame = useCurrentFrame();
  const turn = 65 * prog(frame, F(29.8), F(32.5));
  return (
    <div
      style={{
        position: 'absolute',
        left: SHIP.x - 90,
        top: SHIP.y - 45,
        width: 180,
        height: 90,
        transform: `rotate(${turn}deg)`,
        transformOrigin: '50% 50%',
      }}
    >
      <svg width="180" height="90" viewBox="0 0 180 90">
        <path d="M14 46 L166 46 L140 80 L40 80 Z" fill="#e5e7eb" />
        <rect x="72" y="18" width="40" height="28" fill="#e5e7eb" />
        <rect x="84" y="8" width="8" height="12" fill="#e5e7eb" />
      </svg>
    </div>
  );
};

// The sea scene: hidden dangers appear, the destination is marked, the route is drawn.
const SeaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const destOpacity = prog(frame, F(16.6), F(17.4));
  const dangerOpacity = prog(frame, F(17), F(18));
  const routeOpacity = prog(frame, F(22.4), F(23.5));

  return (
    <AbsoluteFill>
      <svg width="1080" height="1920" style={{ position: 'absolute', left: 0, top: 0 }}>
        {DANGERS.map((d, i) => (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r={d.r}
            fill={`rgba(232,135,159,${0.18 * dangerOpacity})`}
            stroke={RED}
            strokeWidth={4}
            strokeDasharray="10 10"
            opacity={dangerOpacity}
          />
        ))}
        <line
          x1={SHIP.x}
          y1={SHIP.y}
          x2={DEST.x}
          y2={DEST.y}
          stroke={GOLD}
          strokeWidth={6}
          strokeDasharray="18 14"
          opacity={routeOpacity}
        />
        <circle cx={DEST.x} cy={DEST.y} r={22} fill={GOLD} opacity={destOpacity} />
      </svg>
      <Ship />
    </AbsoluteFill>
  );
};

const Main: React.FC = () => {
  const frame = useCurrentFrame();
  const alarm = prog(frame, F(28.7), F(29.6));
  return (
    <AbsoluteFill>
      <Kicker text="THE NAVIGATOR'S PROBLEM" at={F(7.4)} until={F(37)} />
      <Card n="1 · WHERE AM I?" text="Find your own position on a featureless sea." color={WHITE} at={7.8} y={260} />
      <Card n="2 · WHERE TO, AND WHICH DANGERS?" text="Set the destination, and find the hidden dangers between." color={GOLD} at={16.6} y={450} />
      <Card n="3 · HOW DO I GET THERE?" text="Plan the route from here to the destination." color={GOLD} at={22.4} y={640} />
      <Card n="4 · AM I SAFE?" text="Ask it at every stage, not just once." color={GREEN} at={22.8} y={830} />
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: 990,
          textAlign: 'center',
          fontFamily: FONT_DISPLAY,
          fontWeight: 700,
          fontSize: 46,
          color: alarm > 0.5 ? RED : GREEN,
          opacity: prog(frame, F(22.8), F(23.8)),
        }}
      >
        {alarm > 0.5 ? 'NO: ACT AT ONCE' : 'YES: SAFE'}
      </div>
      <SeaScene />
    </AbsoluteFill>
  );
};

const Br45Ep01FourQuestionsHi: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: '#0b3c5d' }}>
      <ShortsBackdrop base="#0b3c5d" glow="#1d5a85" />
      {/* main: 0–38 s. Its clock starts at 0 so every time in this file is global. */}
      <Sequence from={0} durationInFrames={F(38)}>
        <Main />
      </Sequence>
      {/* hook title on top: 0–7.4 s (Hindi hook line) */}
      <Sequence from={0} durationInFrames={F(7.4)}>
        <AbsoluteFill style={{ background: 'rgba(11,60,93,0.92)' }}>
          <BigTitle
            lines={[
              { text: 'FOUR', color: '#ffffff' },
              { text: 'QUESTIONS', color: GOLD },
            ]}
            subtitle="every voyage, from a dinghy to a warship"
          />
        </AbsoluteFill>
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default Br45Ep01FourQuestionsHi;
