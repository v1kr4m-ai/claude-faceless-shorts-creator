import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Captions, Kicker, ProgressBar, ShortsBackdrop, prog } from '../../lib/shorts';
import { FONT_BODY, FONT_DISPLAY } from '../../fonts';
import { VO } from './vo.gen';
import { Icon } from './icons';

// =============================================================================
// How the Internet Works — episode 2: IP addresses, and IPv4 vs IPv6.
// Every animation starts on a WORD time read from vo.gen.ts (real voice alignment),
// so sync holds if the voice is regenerated. On screen: captions + short labels only.
// Lines: 0 hook, 1 step1, 2 step2, 3 IPv4, 4 ran out, 5 IPv6, 6 payoff.
// =============================================================================
export const compositionConfig = {
  id: 'InternetEp02',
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
const F = (s: number) => Math.round(s * 30);

// Start time (seconds) of the nth occurrence of a spoken word in a VO line.
const wt = (line: number, word: string, nth = 0): number => {
  const vl = VO[line];
  if (!vl) return 0;
  const w = (vl.words ?? []).filter((x) => x.w === word)[nth];
  return w ? w.start : vl.start;
};

const T = {
  where: wt(0, 'where'), // hook: question appears
  address: wt(0, 'address'), // hook: question resolves
  device: wt(1, 'device'), // devices light up
  ip: wt(1, 'IP'), // address tags type out
  network: wt(2, 'network'), // router + links appear
  deliver: wt(2, 'deliver'), // envelope leaves
  ipv4: wt(3, 'IPv4'), // IPv4 panel in
  fourNumbers: wt(3, 'four', 0), // the four boxes pulse
  fourBillion: wt(3, 'four', 1), // counter runs to 4.3 billion
  more: wt(4, 'more'), // usage bar starts filling
  devices: wt(4, 'devices'), // device row pops in
  ran: wt(4, 'ran'), // bar full, turns red
  ipv6: wt(5, 'IPv6'), // IPv6 panel in
  longer: wt(5, 'longer'), // 128-bit bar grows
  every: wt(5, 'every'), // every device turns green
  no: wt(6, 'No'), // payoff: envelope loses its address
  delivery: wt(6, 'delivery'), // payoff: red cross on the path
};

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const typed = (s: string, p: number) => s.slice(0, Math.round(p * s.length));
const commas = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const SENDER = { x: 220, y: 1030, label: 'Your phone', addr: '192.0.2.10' };
const ROUTER = { x: 540, y: 1030 };
const RECEIVER = { x: 860, y: 1030, label: 'Their server', addr: '203.0.113.7' };

// Device icon + label + address tag. Address types out from `ipAt`.
const Node: React.FC<{ x: number; y: number; icon: string; label: string; addr: string; ipAt: number }> = ({
  x,
  y,
  icon,
  label,
  addr,
  ipAt,
}) => {
  const frame = useCurrentFrame();
  const pop = easeOut(prog(frame, 0, F(0.6)));
  const glow = Math.sin(Math.PI * prog(frame, F(T.device), F(T.device + 0.6))) * 0.9;
  const addrP = prog(frame, F(ipAt), F(ipAt + 0.9));
  return (
    <div style={{ position: 'absolute', left: x - 110, top: y - 110, width: 220, opacity: pop, textAlign: 'center' }}>
      <div
        style={{
          width: 180,
          height: 180,
          margin: '0 auto',
          borderRadius: 24,
          background: `rgba(90,169,230,${0.12 + glow * 0.25})`,
          boxShadow: `0 0 ${glow * 36}px ${BLUE}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={120} color={BLUE} stroke={1.4} />
      </div>
      <div style={{ fontFamily: FONT_BODY, fontWeight: 600, fontSize: 28, color: WHITE, marginTop: 12 }}>{label}</div>
      <div
        style={{
          marginTop: 8,
          display: 'inline-block',
          minWidth: 200,
          fontFamily: FONT_DISPLAY,
          fontWeight: 700,
          fontSize: 26,
          color: GOLD,
          border: `3px solid ${GOLD}`,
          borderRadius: 12,
          padding: '4px 12px',
          opacity: addrP > 0 ? 1 : 0,
        }}
      >
        {typed(addr, addrP)}
      </div>
    </div>
  );
};

// Lower diagram: phone -> router -> server, envelope carrying the address.
const Diagram: React.FC = () => {
  const frame = useCurrentFrame();

  const qOpacity = prog(frame, F(T.where), F(T.where + 0.4)) * (1 - prog(frame, F(T.address), F(T.address + 0.4)));
  const routerP = easeOut(prog(frame, F(T.network), F(T.network + 0.5)));
  const linkP = easeOut(prog(frame, F(T.network), F(T.network + 0.6)));

  // envelope hops sender -> router -> server over 1.6 s from "deliver"
  const legP = prog(frame, F(T.deliver), F(T.deliver + 1.6));
  const endX = RECEIVER.x - 170;
  const envX =
    legP < 0.5 ? SENDER.x + (ROUTER.x - SENDER.x) * (legP * 2) : ROUTER.x + (endX - ROUTER.x) * ((legP - 0.5) * 2);
  const envOpacity = prog(frame, F(T.deliver), F(T.deliver + 0.2)) * (1 - prog(frame, F(T.no), F(T.no + 0.3)));
  const trailOn = legP > 0 && legP < 1 ? 1 : 0;
  const trail = [0.45, 0.25, 0.12].map((o, i) => ({ x: envX - (i + 1) * 50, o: o * envOpacity * trailOn }));

  const arrive = prog(frame, F(T.deliver + 1.6), F(T.deliver + 2.5));
  const ringOpacity = (1 - arrive) * prog(frame, F(T.deliver + 1.6), F(T.deliver + 1.7));

  const redIn = prog(frame, F(T.no), F(T.no + 0.4));
  const crossP = prog(frame, F(T.delivery), F(T.delivery + 0.2));
  const crossX = (ROUTER.x + RECEIVER.x) / 2;

  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: SENDER.x - 45, top: SENDER.y - 250, opacity: qOpacity }}>
        <Icon name="question-mark" size={90} color={GOLD} stroke={2} />
      </div>

      <Node x={SENDER.x} y={SENDER.y} icon="device-mobile" label={SENDER.label} addr={SENDER.addr} ipAt={T.ip} />
      <Node x={RECEIVER.x} y={RECEIVER.y} icon="server" label={RECEIVER.label} addr={RECEIVER.addr} ipAt={T.ip + 0.3} />

      <div style={{ position: 'absolute', left: ROUTER.x - 80, top: ROUTER.y - 80, opacity: routerP }}>
        <Icon name="router" size={160} color={GREEN} stroke={1.4} />
      </div>
      <svg width="1080" height="1920" style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={SENDER.x + 100} y1={SENDER.y} x2={ROUTER.x - 90} y2={ROUTER.y} stroke={BLUE} strokeWidth={4} pathLength={1} strokeDasharray={`${linkP} 1`} />
        <line x1={ROUTER.x + 90} y1={ROUTER.y} x2={RECEIVER.x - 100} y2={RECEIVER.y} stroke={BLUE} strokeWidth={4} pathLength={1} strokeDasharray={`${linkP} 1`} />
        <g opacity={crossP}>
          <line x1={crossX - 36} y1={ROUTER.y - 36} x2={crossX + 36} y2={ROUTER.y + 36} stroke={RED} strokeWidth={12} strokeLinecap="round" />
          <line x1={crossX + 36} y1={ROUTER.y - 36} x2={crossX - 36} y2={ROUTER.y + 36} stroke={RED} strokeWidth={12} strokeLinecap="round" />
        </g>
        {trail.map((t, i) => (
          <circle key={i} cx={t.x} cy={SENDER.y} r={12 - i * 2} fill={GREEN} opacity={t.o} />
        ))}
        <circle cx={RECEIVER.x} cy={RECEIVER.y} r={100 + arrive * 70} fill="none" stroke={GREEN} strokeWidth={6} opacity={ringOpacity} />
      </svg>

      {/* green envelope carrying the destination address */}
      <div
        style={{
          position: 'absolute',
          left: envX - 85,
          top: SENDER.y - 150,
          width: 170,
          height: 76,
          borderRadius: 10,
          background: GREEN,
          opacity: envOpacity,
          fontFamily: FONT_BODY,
          fontWeight: 700,
          fontSize: 20,
          color: '#0b1d33',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 24px rgba(77,184,168,0.7)',
        }}
      >
        {`to: ${RECEIVER.addr}`}
      </div>

      {/* red envelope with no address (payoff) */}
      <div
        style={{
          position: 'absolute',
          left: SENDER.x - 85,
          top: SENDER.y - 240,
          width: 170,
          height: 76,
          borderRadius: 10,
          border: `4px solid ${RED}`,
          color: RED,
          opacity: redIn,
          fontFamily: FONT_BODY,
          fontWeight: 700,
          fontSize: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        to: ?
      </div>
    </AbsoluteFill>
  );
};

// Upper panel: IPv4 (four numbers, 4.3 billion, runs out) then IPv6 (longer, enough for all).
const PANEL_X = 130;
const PANEL_W = 820;
const V4_PARTS = ['192', '0', '2', '10'];
const DEVICES = 10;

const Compare: React.FC = () => {
  const frame = useCurrentFrame();
  const panelOut = prog(frame, F(T.no - 0.3), F(T.no));
  const toV6 = prog(frame, F(T.ipv6 - 0.25), F(T.ipv6));
  const v4 = prog(frame, F(T.ipv4), F(T.ipv4 + 0.3)) * (1 - toV6);
  const v6 = prog(frame, F(T.ipv6), F(T.ipv6 + 0.3)) * (1 - panelOut);

  // IPv4: counter and usage bar
  const count = 4_300_000_000 * easeOut(prog(frame, F(T.fourBillion), F(T.fourBillion + 0.9)));
  const countIn = prog(frame, F(T.fourBillion), F(T.fourBillion + 0.2));
  const fill = prog(frame, F(T.more), F(T.ran));
  const full = prog(frame, F(T.ran), F(T.ran + 0.2));
  const barIn = prog(frame, F(T.more - 0.2), F(T.more));

  // IPv6: address types out, 128-bit bar grows
  const v6Typed = typed('2001:db8::10', prog(frame, F(T.ipv6), F(T.ipv6 + 0.7)));
  const grow = easeOut(prog(frame, F(T.longer), F(T.longer + 0.7)));
  const allGreen = (i: number) => prog(frame, F(T.every + i * 0.05), F(T.every + i * 0.05 + 0.2));

  const label: React.CSSProperties = { fontFamily: FONT_BODY, fontWeight: 600, fontSize: 26, color: WHITE };

  return (
    <AbsoluteFill>
      {/* ---------- IPv4 ---------- */}
      <div style={{ position: 'absolute', left: PANEL_X, top: 290, width: PANEL_W, opacity: v4 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 44, color: GOLD }}>IPv4</div>
        <div style={{ display: 'flex', gap: 20, marginTop: 14 }}>
          {V4_PARTS.map((n, i) => {
            const pop = easeOut(prog(frame, F(T.ipv4 + i * 0.12), F(T.ipv4 + i * 0.12 + 0.3)));
            const pulse = Math.sin(Math.PI * prog(frame, F(T.fourNumbers + i * 0.12), F(T.fourNumbers + i * 0.12 + 0.4)));
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: 110,
                  borderRadius: 16,
                  border: `4px solid ${GOLD}`,
                  background: `rgba(245,215,110,${0.08 + pulse * 0.35})`,
                  transform: `scale(${(0.6 + 0.4 * pop) * (1 + pulse * 0.12)})`,
                  opacity: pop,
                  fontFamily: FONT_DISPLAY,
                  fontWeight: 700,
                  fontSize: 60,
                  color: WHITE,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {n}
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 22, opacity: countIn, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 64, color: WHITE, textAlign: 'center' }}>
          {commas(count)}
        </div>
        <div style={{ ...label, textAlign: 'center', opacity: countIn }}>possible addresses</div>
        <div style={{ marginTop: 18, height: 36, borderRadius: 18, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', opacity: barIn }}>
          <div style={{ width: `${fill * 100}%`, height: '100%', background: full > 0 ? RED : GOLD }} />
        </div>
        <div style={{ ...label, marginTop: 8, textAlign: 'right', color: RED, opacity: full }}>all used up</div>
      </div>

      {/* ---------- IPv6 ---------- */}
      <div style={{ position: 'absolute', left: PANEL_X, top: 290, width: PANEL_W, opacity: v6 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 44, color: GREEN }}>IPv6</div>
        <div style={{ marginTop: 14, height: 110, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 84, color: WHITE, textAlign: 'center' }}>
          {v6Typed}
        </div>
        <div style={{ ...label, marginTop: 26 }}>IPv4 · 32 bits</div>
        <div style={{ marginTop: 6, width: PANEL_W / 4, height: 30, borderRadius: 15, background: GOLD }} />
        <div style={{ ...label, marginTop: 16 }}>IPv6 · 128 bits</div>
        <div style={{ marginTop: 6, width: (PANEL_W / 4) * (1 + 3 * grow), height: 30, borderRadius: 15, background: GREEN, boxShadow: `0 0 ${grow * 24}px ${GREEN}` }} />
      </div>

      {/* ---------- device row: pops in on "devices", last three have no address, all green on "every" ---------- */}
      <div style={{ position: 'absolute', left: PANEL_X, top: 720, width: PANEL_W, display: 'flex', justifyContent: 'space-between', opacity: 1 - panelOut }}>
        {Array.from({ length: DEVICES }).map((_, i) => {
          const pop = easeOut(prog(frame, F(T.devices + i * 0.07), F(T.devices + i * 0.07 + 0.25)));
          const noAddr = i >= DEVICES - 3 ? prog(frame, F(T.ran), F(T.ran + 0.2)) : 0;
          const g = allGreen(i);
          const color = g > 0.5 ? GREEN : noAddr > 0.5 ? RED : BLUE;
          return (
            <div key={i} style={{ opacity: pop, transform: `scale(${(0.5 + 0.5 * pop) * (1 + Math.sin(Math.PI * g) * 0.25)})` }}>
              <Icon name="device-mobile" size={64} color={color} stroke={1.8} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Main: React.FC = () => (
  <AbsoluteFill>
    <Kicker text="HOW THE INTERNET WORKS · 2/18" at={F(0.4)} until={F(TOTAL - 0.5)} />
    <Compare />
    <Diagram />
  </AbsoluteFill>
);

const InternetEp02: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: '#0b1d33' }}>
      <ShortsBackdrop base="#0b1d33" glow="#18375c" />
      <Sequence from={0} durationInFrames={F(TOTAL)}>
        <Main />
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default InternetEp02;
