import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { BigTitle, Captions, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { FONT_BODY, FONT_DISPLAY } from '../../fonts';
import { VO } from './vo.gen';

// =============================================================================
// How the Internet Works — episode 1: What is the internet, really?
// Timings follow the voice (beats.json): hook 0.4, steps 5/11/17, payoff 30.
// =============================================================================
export const compositionConfig = {
  id: 'InternetEp01',
  durationInSeconds: 40,
  fps: 30,
  width: 1080,
  height: 1920,
};

const GOLD = '#f5d76e';
const GREEN = '#4db8a8';
const WHITE = '#f5f7fa';
const BLUE = '#5aa9e6';
const F = (s: number) => Math.round(s * 30);

// Three networks and the points where they meet
const NETS = [
  { x: 190, y: 1000, label: 'Your home' },
  { x: 540, y: 880, label: 'Provider' },
  { x: 890, y: 1000, label: 'Server' },
];
const MEET = { x: 540, y: 1140 };

const Step: React.FC<{ n: number; text: string; at: number; y: number }> = ({ n, text, at, y }) => {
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
        border: `3px solid ${GOLD}`,
        borderRadius: 24,
        padding: '18px 26px',
        fontFamily: FONT_BODY,
        color: WHITE,
        fontSize: 34,
        lineHeight: 1.2,
      }}
    >
      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, color: GOLD, marginRight: 12 }}>{n}</span>
      {text}
    </div>
  );
};

// The network diagram: clusters, links, and a packet crossing from home to server.
const Diagram: React.FC = () => {
  const frame = useCurrentFrame();
  const linkOpacity = prog(frame, F(11), F(12.5));
  const packetT = prog(frame, F(19), F(26));
  // path: home -> meeting point -> server
  const px = packetT < 0.5
    ? NETS[0].x + (MEET.x - NETS[0].x) * (packetT * 2)
    : MEET.x + (NETS[2].x - MEET.x) * ((packetT - 0.5) * 2);
  const py = packetT < 0.5
    ? NETS[0].y + (MEET.y - NETS[0].y) * (packetT * 2)
    : MEET.y + (NETS[2].y - MEET.y) * ((packetT - 0.5) * 2);
  const packetOpacity = prog(frame, F(19), F(19.5)) * (1 - prog(frame, F(26), F(26.5)));

  return (
    <AbsoluteFill>
      <svg width="1080" height="1920" style={{ position: 'absolute', left: 0, top: 0 }}>
        {NETS.map((n) => (
          <line key={n.label} x1={n.x} y1={n.y} x2={MEET.x} y2={MEET.y} stroke={BLUE} strokeWidth={5} opacity={linkOpacity} />
        ))}
        <circle cx={MEET.x} cy={MEET.y} r={20} fill={GOLD} opacity={linkOpacity} />
        {NETS.map((n) => (
          <g key={`cluster-${n.label}`} opacity={prog(frame, F(5), F(6))}>
            <circle cx={n.x} cy={n.y} r={92} fill="rgba(90,169,230,0.12)" stroke={BLUE} strokeWidth={3} />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              return <circle key={i} cx={n.x + Math.cos(a) * 52} cy={n.y + Math.sin(a) * 52} r={9} fill={WHITE} />;
            })}
          </g>
        ))}
        <circle cx={px} cy={py} r={16} fill={GREEN} opacity={packetOpacity} />
      </svg>
      {NETS.map((n) => (
        <div
          key={`label-${n.label}`}
          style={{
            position: 'absolute',
            left: n.x - 120,
            top: n.y + 110,
            width: 240,
            textAlign: 'center',
            fontFamily: FONT_BODY,
            fontWeight: 600,
            fontSize: 30,
            color: WHITE,
            opacity: prog(frame, F(5), F(6)),
          }}
        >
          {n.label}
        </div>
      ))}
    </AbsoluteFill>
  );
};

const Main: React.FC = () => {
  const frame = useCurrentFrame();
  const payoffOpacity = prog(frame, F(30), F(31));
  return (
    <AbsoluteFill>
      <Kicker text="HOW THE INTERNET WORKS · 1/18" at={F(4.8)} until={F(35.5)} />
      <Step n={1} text="Your home, your provider and a server each run their own network." at={5.0} y={250} />
      <Step n={2} text="Those networks connect at shared meeting points." at={11.0} y={430} />
      <Step n={3} text="Any device can reach any other through that web of links." at={17.0} y={610} />
      <Diagram />
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: 1290,
          textAlign: 'center',
          fontFamily: FONT_DISPLAY,
          fontWeight: 700,
          fontSize: 48,
          color: GREEN,
          opacity: payoffOpacity,
        }}
      >
        A network of networks
      </div>
    </AbsoluteFill>
  );
};

const InternetEp01: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: '#0b1d33' }}>
      <ShortsBackdrop base="#0b1d33" glow="#18375c" />
      <Sequence from={0} durationInFrames={F(36)}>
        <Main />
      </Sequence>
      <Sequence from={0} durationInFrames={F(4.8)}>
        <AbsoluteFill style={{ background: 'rgba(11,29,51,0.94)' }}>
          <BigTitle
            lines={[
              { text: 'WHAT IS THE', color: '#ffffff' },
              { text: 'INTERNET?', color: GOLD },
            ]}
            subtitle="not one thing: a network of networks"
          />
        </AbsoluteFill>
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default InternetEp01;
