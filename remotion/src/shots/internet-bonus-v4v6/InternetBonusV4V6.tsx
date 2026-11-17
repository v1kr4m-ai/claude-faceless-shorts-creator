import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Captions, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { FONT_BODY, FONT_DISPLAY } from '../../fonts';
import { VO } from './vo.gen';
import { Icon } from '../internet-ep02/icons';

// =============================================================================
// Bonus short: IPv4 vs IPv6, side by side.
// Every animation starts on a WORD time read from vo.gen.ts (real voice alignment).
// On screen: captions + short labels only.
// Lines: 0 hook, 1 v4, 2 count, 3 v6, 4 size, 5 nat, 6 payoff.
// =============================================================================
export const compositionConfig = {
  id: 'InternetBonusV4V6',
  durationInSeconds: 45,
  fps: 30,
  width: 1080,
  height: 1920,
};
const TOTAL = 45;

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
  hookV4: wt(0, 'IPv4'),
  hookV6: wt(0, 'IPv6'),
  v4Name: wt(1, 'IPv4'),
  bits4: wt(1, 'bits'),
  numbers: wt(1, 'numbers'),
  billion: wt(2, 'billion'),
  ranOut: wt(2, 'ran'),
  v6Name: wt(3, 'IPv6'),
  bits6: wt(3, 'bits'),
  colons: wt(3, 'colons'),
  thirty: wt(4, 'thirty-eight'),
  nat: wt(5, 'NAT'),
  v6Need: wt(5, 'IPv6'),
  room: wt(6, 'room'),
};

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const typed = (s: string, p: number) => s.slice(0, Math.round(p * s.length));
const commas = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pulse = (frame: number, at: number, len = 0.4) => Math.sin(Math.PI * prog(frame, F(at), F(at + len)));

// Two columns
const COL4 = { x: 60, w: 440, color: GOLD };
const COL6 = { x: 580, w: 440, color: GREEN };
const TOP = 300;

const Column: React.FC<{ x: number; w: number; color: string; name: string; at: number }> = ({ x, w, color, name, at }) => {
  const frame = useCurrentFrame();
  const p = easeOut(prog(frame, F(at), F(at + 0.5)));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: TOP,
        width: w,
        height: 1000,
        borderRadius: 26,
        border: `4px solid ${color}`,
        background: 'rgba(255,255,255,0.03)',
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px)`,
      }}
    >
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 64, color, textAlign: 'center', marginTop: 24 }}>{name}</div>
    </div>
  );
};

// Bits bar: width is proportional to bit count (32 vs 128), grows on the word "bits".
const BitsBar: React.FC<{ x: number; w: number; bits: number; color: string; at: number; label: string }> = ({ x, w, bits, color, at, label }) => {
  const frame = useCurrentFrame();
  const g = easeOut(prog(frame, F(at), F(at + 0.7)));
  return (
    <div style={{ position: 'absolute', left: x, top: TOP + 150, width: w - 40, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 28, color: '#fff' }}>
      <div>{label}</div>
      <div style={{ marginTop: 10, height: 34, borderRadius: 17, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <div style={{ width: `${(bits / 128) * 100 * g}%`, height: '100%', background: color }} />
      </div>
    </div>
  );
};

const Compare: React.FC = () => {
  const frame = useCurrentFrame();

  // Hook: both names appear, then columns are drawn at their names.
  const hookIn = prog(frame, F(T.hookV4), F(T.hookV4 + 0.3));

  // IPv4 column
  const v4Typed = typed('192.0.2.10', prog(frame, F(T.numbers), F(T.numbers + 0.8)));
  const count4 = 4294967296 * easeOut(prog(frame, F(T.billion), F(T.billion + 1)));
  const count4In = prog(frame, F(T.billion), F(T.billion + 0.2));
  const ranStamp = prog(frame, F(T.ranOut), F(T.ranOut + 0.2));
  const phones4In = prog(frame, F(T.nat - 0.5), F(T.nat));
  const v4NatOn = prog(frame, F(T.nat), F(T.nat + 0.4));

  // IPv6 column
  const v6Typed = typed('2001:db8::10', prog(frame, F(T.colons), F(T.colons + 0.8)));
  const count6In = prog(frame, F(T.thirty), F(T.thirty + 0.3));
  const check = prog(frame, F(T.room), F(T.room + 0.3));
  const v6Tags = prog(frame, F(T.v6Need), F(T.v6Need + 0.3));

  return (
    <AbsoluteFill>
      {/* column frames */}
      <div style={{ opacity: hookIn }}>
        <Column x={COL4.x} w={COL4.w} color={COL4.color} name="IPv4" at={T.hookV4} />
        <Column x={COL6.x} w={COL6.w} color={COL6.color} name="IPv6" at={T.hookV6} />
      </div>

      {/* rows: bits */}
      <BitsBar x={COL4.x + 20} w={COL4.w} bits={32} color={GOLD} at={T.bits4} label="32 bits" />
      <BitsBar x={COL6.x + 20} w={COL6.w} bits={128} color={GREEN} at={T.bits6} label="128 bits" />

      {/* row: addresses */}
      <div style={{ position: 'absolute', left: COL4.x + 20, top: TOP + 280, width: COL4.w - 40, textAlign: 'center', opacity: count4In }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 46, color: WHITE }}>{commas(count4)}</div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 24, color: '#cfd8e3' }}>addresses</div>
      </div>
      <div style={{ position: 'absolute', left: COL6.x + 20, top: TOP + 280, width: COL6.w - 40, textAlign: 'center', opacity: count6In }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 46, color: WHITE }}>3.4 × 10³⁸</div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 24, color: '#cfd8e3' }}>addresses</div>
      </div>

      {/* ran out stamp */}
      <div
        style={{
          position: 'absolute',
          left: COL4.x + 60,
          top: TOP + 395,
          width: COL4.w - 120,
          textAlign: 'center',
          fontFamily: FONT_DISPLAY,
          fontWeight: 700,
          fontSize: 44,
          color: RED,
          border: `5px solid ${RED}`,
          borderRadius: 14,
          padding: '6px 0',
          opacity: ranStamp,
          transform: `rotate(-6deg) scale(${0.8 + 0.2 * ranStamp})`,
        }}
      >
        RAN OUT
      </div>

      {/* row: example format */}
      <div style={{ position: 'absolute', left: COL4.x + 20, top: TOP + 520, width: COL4.w - 40, textAlign: 'center', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 40, color: GOLD }}>
        {v4Typed}
      </div>
      <div style={{ position: 'absolute', left: COL6.x + 20, top: TOP + 520, width: COL6.w - 40, textAlign: 'center', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 40, color: GREEN }}>
        {v6Typed}
      </div>

      {/* row: NAT (IPv4 phones share one router; IPv6 each phone has its own tag) */}
      <div style={{ position: 'absolute', left: COL4.x, top: TOP + 640, width: COL4.w, display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap', opacity: phones4In }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{ opacity: 1 - v4NatOn * 0.85, transform: `translate(${v4NatOn * (220 - i * 20)}px, ${v4NatOn * (60 + i * 6)}px)` }}>
            <Icon name="device-mobile" size={58} color={BLUE} stroke={1.8} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: COL4.x + COL4.w / 2 - 50, top: TOP + 760, opacity: v4NatOn }}>
        <Icon name="router" size={100} color={GREEN} stroke={1.5} />
      </div>
      <div style={{ position: 'absolute', left: COL6.x, top: TOP + 640, width: COL6.w, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: v6Tags }}>
        {['2001:db8::1', '2001:db8::2', '2001:db8::3'].map((a, i) => (
          <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: prog(frame, F(T.v6Need + i * 0.2), F(T.v6Need + i * 0.2 + 0.3)) }}>
            <Icon name="device-mobile" size={50} color={GREEN} stroke={1.8} />
            <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 28, color: GREEN }}>{a}</span>
          </div>
        ))}
      </div>

      {/* payoff check on IPv6 */}
      <div style={{ position: 'absolute', left: COL6.x + COL6.w / 2 - 40, top: TOP + 1000, opacity: check, transform: `scale(${0.6 + 0.4 * easeOut(check)})` }}>
        <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5l10 -10" />
        </svg>
      </div>
      <div style={{ position: 'absolute', left: COL6.x, width: COL6.w, top: TOP + 1095, textAlign: 'center', opacity: check, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 40, color: GREEN }}>
        room to spare
      </div>
    </AbsoluteFill>
  );
};

const InternetBonusV4V6: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: NAVY }}>
      <ShortsBackdrop base={NAVY} glow="#18375c" />
      <Sequence from={0} durationInFrames={F(TOTAL)}>
        <AbsoluteFill>
          <Kicker text="IPv4 vs IPv6" at={F(0.4)} until={F(TOTAL - 0.5)} />
          <Compare />
        </AbsoluteFill>
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default InternetBonusV4V6;
