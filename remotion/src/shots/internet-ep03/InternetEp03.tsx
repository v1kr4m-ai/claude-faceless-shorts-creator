import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Captions, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { FONT_BODY, FONT_DISPLAY } from '../../fonts';
import { VO } from './vo.gen';
import { Icon } from '../internet-ep02/icons';

// =============================================================================
// How the Internet Works — episode 3: data travels in packets.
// Every animation starts on a WORD time read from vo.gen.ts (real voice alignment).
// On screen: captions + short labels only.
// Lines: 0 hook, 1 cut, 2 label, 3 routes, 4 out of order, 5 lost, 6 rebuild, 7 payoff.
// =============================================================================
export const compositionConfig = {
  id: 'InternetEp03',
  durationInSeconds: 38,
  fps: 30,
  width: 1080,
  height: 1920,
};
const TOTAL = 38;

const GOLD = '#f5d76e';
const GREEN = '#4db8a8';
const WHITE = '#f5f7fa';
const BLUE = '#5aa9e6';
const RED = '#ff6b6b';
const NAVY = '#0b1d33';
const F = (s: number) => Math.round(s * 30);

// Start time (seconds) of the nth occurrence of a spoken word in a VO line.
const wt = (line: number, word: string, nth = 0): number => {
  const vl = VO[line];
  if (!vl) return 0;
  const w = (vl.words ?? []).filter((x) => x.w === word)[nth];
  return w ? w.start : vl.start;
};

const T = {
  pieces: wt(0, 'pieces'), // hook: cut marks appear on the video bar
  how: wt(0, 'How'), // hook: question mark
  cut: wt(1, 'cut'), // bar splits into five
  packets: wt(1, 'packets'), // each packet pulses
  carries: wt(2, 'carries'), // label card opens
  address: wt(2, 'address'), // address stripe + card row
  sequence: wt(2, 'sequence'), // numbers + card row
  go: wt(3, 'Packets'), // network appears, packets gather at the sender
  travel: wt(3, 'travel'), // packets launch
  different: wt(3, 'different'), // both routes pulse
  routes: wt(3, 'routes'),
  out: wt(4, 'out'), // tray pulses: out of order
  missing: wt(5, 'missing'), // empty slot blinks red
  again: wt(5, 'again'), // packet 3 is sent again
  seqNumbers: wt(6, 'sequence'), // numbers pulse
  put: wt(6, 'put'), // packets slide into order
  inOrder: wt(6, 'order'), // packets merge into the video
  pCut: wt(7, 'Cut'),
  pAddressed: wt(7, 'addressed'),
  pSent: wt(7, 'sent'),
  pReassembled: wt(7, 'reassembled'),
};

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const pulse = (frame: number, at: number, len = 0.4) => Math.sin(Math.PI * prog(frame, F(at), F(at + len)));

type Pt = { x: number; y: number };
const mix = (a: Pt, b: Pt, p: number): Pt => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) });

const N = 5;
const S: Pt = { x: 150, y: 1000 }; // sender (video server)
const R: Pt = { x: 930, y: 1000 }; // receiver (your phone)
const ROUTERS: Pt[] = [
  { x: 540, y: 860 }, // top route
  { x: 540, y: 1140 }, // bottom route
];
const ROW_Y = 450;
const TRAY_Y = ROW_Y; // the video is rebuilt where it started, so the top of the frame is never empty
const LOST = 2; // packet index 2 (sequence 3) goes missing

const route = [0, 1, 0, 1, 0]; // which router each packet goes through
const ARRIVAL_ORDER = [1, 3, 0, 4, LOST]; // packet indexes in the order they arrive
const slotOf = (i: number) => ARRIVAL_ORDER.indexOf(i);
const launch = (i: number) => T.travel + 0.3 + i * 0.3;
const arrive = (i: number) => (i === LOST ? T.again + 0.9 : lerp(T.routes - 0.2, T.out, slotOf(i) / 3));
const LOST_AT = launch(LOST) + 1.2;

const rowPos = (i: number, spread: number): Pt => ({ x: 540 + (i - 2) * lerp(120, 140, spread), y: ROW_Y });
const trayPos = (slot: number): Pt => ({ x: 540 + (slot - 2) * 130, y: TRAY_Y });
const onRoute = (r: number, p: number): Pt =>
  p < 0.5 ? mix(S, ROUTERS[r] ?? S, p * 2) : mix(ROUTERS[r] ?? S, R, (p - 0.5) * 2);

// Position of packet i at a frame, through every stage of its journey.
const packetPos = (i: number, frame: number): Pt => {
  const spread = easeOut(prog(frame, F(T.cut), F(T.cut + 0.5)));
  const gather = easeInOut(prog(frame, F(T.go), F(T.travel + 0.3)));
  let pos = mix(rowPos(i, spread), S, gather);
  if (i === LOST) {
    if (frame >= F(launch(i)) && frame < F(T.again)) pos = onRoute(route[i] ?? 0, prog(frame, F(launch(i)), F(LOST_AT)) * 0.7);
    if (frame >= F(T.again)) pos = onRoute(1, prog(frame, F(T.again), F(arrive(i))));
  } else if (frame >= F(launch(i))) {
    pos = onRoute(route[i] ?? 0, prog(frame, F(launch(i)), F(arrive(i))));
  }
  if (frame >= F(arrive(i))) {
    pos = mix(R, trayPos(slotOf(i)), easeOut(prog(frame, F(arrive(i)), F(arrive(i) + 0.3))));
    pos = mix(pos, trayPos(i), easeInOut(prog(frame, F(T.put), F(T.put + 0.6))));
    const merge = easeOut(prog(frame, F(T.inOrder), F(T.inOrder + 0.4)));
    pos = mix(pos, { x: 540 + (i - 2) * 110, y: TRAY_Y }, merge);
  }
  return pos;
};

const Packet: React.FC<{ i: number }> = ({ i }) => {
  const frame = useCurrentFrame();
  const pos = packetPos(i, frame);
  const spread = easeOut(prog(frame, F(T.cut), F(T.cut + 0.5)));
  const merge = easeOut(prog(frame, F(T.inOrder), F(T.inOrder + 0.4)));
  const w = lerp(120, 110, spread);
  const h = lerp(100, 84, spread);

  const stripe = prog(frame, F(T.address + i * 0.05), F(T.address + i * 0.05 + 0.25));
  const num = prog(frame, F(T.sequence + i * 0.06), F(T.sequence + i * 0.06 + 0.25)) * (1 - merge);
  const inTray = frame >= F(arrive(i) + 0.3);
  const pop =
    pulse(frame, T.packets + i * 0.06) +
    (inTray ? pulse(frame, T.out) + pulse(frame, T.seqNumbers) : 0) +
    pulse(frame, T.pAddressed, 0.5) * 0.6;

  // the lost packet: turns red and fades, then comes back when it is sent again
  const lostFade = i === LOST ? prog(frame, F(LOST_AT), F(LOST_AT + 0.4)) * (frame < F(T.again) ? 1 : 0) : 0;
  const lostRed = i === LOST && frame >= F(LOST_AT - 0.1) && frame < F(T.again);
  const color = merge > 0.5 ? GREEN : lostRed ? RED : BLUE;

  return (
    <div
      style={{
        position: 'absolute',
        left: pos.x - w / 2,
        top: pos.y - h / 2,
        width: w,
        height: h,
        opacity: 1 - lostFade,
        transform: `scale(${1 + pop * 0.14})`,
        borderRadius: 14 * spread * (1 - merge),
        border: `${lerp(0, 4, spread * (1 - merge))}px solid ${color}`,
        background: merge > 0.5 ? GREEN : lostRed ? 'rgba(255,107,107,0.35)' : `rgba(90,169,230,${lerp(0.75, 0.3, spread)})`,
        boxShadow: pop > 0.05 ? `0 0 ${pop * 28}px ${GOLD}` : 'none',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 14, background: GOLD, opacity: stripe * (1 - merge) }} />
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 44, color: WHITE, opacity: num, marginTop: 8 }}>{i + 1}</div>
    </div>
  );
};

const NodeBox: React.FC<{ at: Pt; icon: string; label: string }> = ({ at, icon, label }) => {
  const frame = useCurrentFrame();
  const pop = easeOut(prog(frame, 0, F(0.6)));
  return (
    <div style={{ position: 'absolute', left: at.x - 110, top: at.y - 75, width: 220, textAlign: 'center', opacity: pop }}>
      <div
        style={{
          width: 150,
          height: 150,
          margin: '0 auto',
          borderRadius: 22,
          background: 'rgba(90,169,230,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={100} color={BLUE} stroke={1.4} />
      </div>
      <div style={{ fontFamily: FONT_BODY, fontWeight: 600, fontSize: 26, color: WHITE, marginTop: 10 }}>{label}</div>
    </div>
  );
};

const Scene: React.FC = () => {
  const frame = useCurrentFrame();

  // hook
  const marks = prog(frame, F(T.pieces), F(T.pieces + 0.3)) * (1 - prog(frame, F(T.cut), F(T.cut + 0.2)));
  const play = 1 - prog(frame, F(T.cut - 0.2), F(T.cut));
  const q = prog(frame, F(T.how), F(T.how + 0.3)) * (1 - prog(frame, F(T.cut - 0.3), F(T.cut)));

  // label card (line 2)
  const card = prog(frame, F(T.carries), F(T.carries + 0.3)) * (1 - prog(frame, F(T.go - 0.3), F(T.go)));
  const rowTo = prog(frame, F(T.address), F(T.address + 0.3));
  const rowSeq = prog(frame, F(T.sequence), F(T.sequence + 0.3));

  // network (line 3)
  const net = easeOut(prog(frame, F(T.go), F(T.go + 0.5)));
  const linkW = 4 + pulse(frame, T.different, 0.6) * 6 + pulse(frame, T.pSent, 0.6) * 6;

  // lost marker, tray, final video
  const lostPos = onRoute(route[LOST] ?? 0, 0.7);
  const lostX = prog(frame, F(LOST_AT), F(LOST_AT + 0.2)) * (1 - prog(frame, F(LOST_AT + 0.9), F(LOST_AT + 1.3)));
  const tray = prog(frame, F(T.routes - 0.5), F(T.routes - 0.2)) * (1 - prog(frame, F(T.put), F(T.put + 0.3)));
  const missing = frame >= F(T.missing) && frame < F(arrive(LOST) + 0.3);
  const blink = missing ? 0.5 + 0.5 * Math.sin((frame - F(T.missing)) / 3) : 0;
  const done = prog(frame, F(T.inOrder + 0.3), F(T.inOrder + 0.7));
  const cutFlash = pulse(frame, T.pCut, 0.5);
  const glow = pulse(frame, T.pReassembled, 0.8);
  const sweep = prog(frame, F(T.pReassembled), F(T.pReassembled + 2.5));

  const cardRow: React.CSSProperties = { fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 40, color: WHITE, display: 'flex', gap: 18 };
  const cardKey: React.CSSProperties = { color: GOLD, width: 110 };

  return (
    <AbsoluteFill>
      <NodeBox at={S} icon="server" label="Video server" />
      <NodeBox at={R} icon="device-mobile" label="Your phone" />

      {/* routes */}
      <svg width="1080" height="1920" style={{ position: 'absolute', left: 0, top: 0 }}>
        {ROUTERS.map((rt, k) => (
          <g key={k}>
            <line x1={S.x + 80} y1={S.y} x2={rt.x - 65} y2={rt.y} stroke={BLUE} strokeWidth={linkW} pathLength={1} strokeDasharray={`${net} 1`} />
            <line x1={rt.x + 65} y1={rt.y} x2={R.x - 80} y2={R.y} stroke={BLUE} strokeWidth={linkW} pathLength={1} strokeDasharray={`${net} 1`} />
          </g>
        ))}
        {/* connector from packet 3 to its label card */}
        <line x1={540} y1={ROW_Y + 46} x2={540} y2={580} stroke={GOLD} strokeWidth={4} opacity={card} />
        {/* lost marker */}
        <g opacity={lostX}>
          <line x1={lostPos.x - 34} y1={lostPos.y - 34} x2={lostPos.x + 34} y2={lostPos.y + 34} stroke={RED} strokeWidth={11} strokeLinecap="round" />
          <line x1={lostPos.x + 34} y1={lostPos.y - 34} x2={lostPos.x - 34} y2={lostPos.y + 34} stroke={RED} strokeWidth={11} strokeLinecap="round" />
        </g>
        {/* tray slots */}
        {Array.from({ length: N }).map((_, s) => {
          const p = trayPos(s);
          const isMissing = s === N - 1 && missing;
          return (
            <rect
              key={s}
              x={p.x - 58}
              y={p.y - 45}
              width={116}
              height={90}
              rx={14}
              fill={isMissing ? `rgba(255,107,107,${0.25 * blink})` : 'none'}
              stroke={isMissing ? RED : 'rgba(255,255,255,0.35)'}
              strokeWidth={3}
              strokeDasharray="10 8"
              opacity={tray}
            />
          );
        })}
      </svg>
      {ROUTERS.map((rt, k) => (
        <div key={k} style={{ position: 'absolute', left: rt.x - 55, top: rt.y - 55, opacity: net }}>
          <Icon name="router" size={110} color={GREEN} stroke={1.5} />
        </div>
      ))}

      {/* hook question */}
      <div style={{ position: 'absolute', left: 540 - 60, top: 1000 - 60, opacity: q }}>
        <Icon name="question-mark" size={120} color={GOLD} stroke={2} />
      </div>

      {/* label card for packet 3 */}
      <div
        style={{
          position: 'absolute',
          left: 250,
          top: 580,
          width: 580,
          padding: '22px 30px',
          boxSizing: 'border-box',
          borderRadius: 20,
          border: `4px solid ${GOLD}`,
          background: 'rgba(11,29,51,0.92)',
          opacity: card,
          transform: `scale(${0.85 + 0.15 * card})`,
        }}
      >
        <div style={{ ...cardRow, opacity: rowTo }}>
          <span style={cardKey}>TO</span>
          <span>203.0.113.7</span>
        </div>
        <div style={{ ...cardRow, opacity: rowSeq, marginTop: 10 }}>
          <span style={cardKey}>SEQ</span>
          <span>3 of 5</span>
        </div>
      </div>

      {Array.from({ length: N }).map((_, i) => (
        <Packet key={i} i={i} />
      ))}

      {/* cut marks on the whole video (hook) */}
      {[1, 2, 3, 4].map((k) => (
        <div key={k} style={{ position: 'absolute', left: 240 + k * 120 - 2, top: ROW_Y - 50, width: 4, height: 100, background: NAVY, opacity: marks }} />
      ))}
      {/* play triangle on the whole video (hook) */}
      <div style={{ position: 'absolute', left: 540 - 22, top: ROW_Y - 30, opacity: play, borderLeft: `52px solid ${WHITE}`, borderTop: '30px solid transparent', borderBottom: '30px solid transparent' }} />

      {/* rebuilt video in the tray: play triangle, cut flash, playback sweep */}
      <div style={{ position: 'absolute', left: 540 - 275, top: TRAY_Y - 42, width: 550, height: 84, opacity: done, boxShadow: `0 0 ${20 + glow * 50}px ${GREEN}`, transform: `scale(${1 + glow * 0.06})` }}>
        {[1, 2, 3, 4].map((k) => (
          <div key={k} style={{ position: 'absolute', left: k * 110 - 2, top: 0, width: 4, height: 84, background: NAVY, opacity: cutFlash }} />
        ))}
        <div style={{ position: 'absolute', left: 275 - 18, top: 42 - 24, borderLeft: `42px solid ${NAVY}`, borderTop: '24px solid transparent', borderBottom: '24px solid transparent' }} />
        <div style={{ position: 'absolute', left: 0, bottom: 0, height: 10, width: `${sweep * 100}%`, background: GOLD }} />
      </div>
    </AbsoluteFill>
  );
};

const InternetEp03: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <ShortsBackdrop base={NAVY} glow="#18375c" />
      <Sequence from={0} durationInFrames={F(TOTAL)}>
        <AbsoluteFill>
          <Kicker text="HOW THE INTERNET WORKS · 3/18" at={F(0.4)} until={F(TOTAL - 0.5)} />
          <Scene />
        </AbsoluteFill>
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default InternetEp03;
