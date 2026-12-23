// Visual scene library for spec-driven shorts: animated graphics driven by DATA, themed by a mood
// (palette, font, glow, particles, how words arrive) imported from the style library (moods.gen.ts).
// Scene types here: diagram, terminal, cycle, trend, steps, + the mood hook and ambient backdrop.
// Frames inside a <Sequence> are LOCAL. Everything is a pure function of the frame (no timers).
import React from 'react';
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame } from 'remotion';
import * as Lucide from 'lucide-react';
import { MOODS, moodFont } from './moods.gen';
import type { Mood } from './moods.gen';
import { EASE_OUT, Kicker, prog } from './shorts';
import { TerminalWindow } from './terminal';
import type { TermLine } from './terminal';
import type { SpecScene } from './spec';

const BACK = Easing.bezier(0.34, 1.56, 0.64, 1); // overshoot: a premium "settle"
type P = { x: number; y: number };

// ---------- theme ----------
export type Theme = { m: Mood; display: string; body: string; accent: string; accent2: string; text: string; muted: string };
export const themeOf = (name?: string): Theme => {
  const m = MOODS[name || ''] ?? MOODS.chill;
  return {
    m, display: moodFont(m), body: 'Mood-helper, Inter, sans-serif', accent: m.accent,
    accent2: m.particleColor || m.text, text: m.text, muted: 'rgba(255,255,255,0.62)',
  };
};
export const hasMood = (name?: string) => !!name && !!MOODS[name];

// words/labels arrive the way the mood says (bloom, drift, float, punch, slam, glow)
export const arrive = (kind: string, p: number): React.CSSProperties => {
  const e = EASE_OUT(p);
  switch (kind) {
    case 'bloom': return { opacity: e, filter: `blur(${(1 - e) * 14}px)`, transform: `scale(${0.94 + 0.06 * e})` };
    case 'drift': return { opacity: e, filter: `blur(${(1 - e) * 6}px)`, transform: `translateY(${(1 - e) * 22}px)` };
    case 'float': return { opacity: e, transform: `translateY(${(1 - e) * 44}px)` };
    case 'punch': return { opacity: Math.min(1, p * 4), transform: `scale(${1 + (1 - BACK(p)) * -0.0 + (1 - e) * 0.45})` };
    case 'slam': return { opacity: Math.min(1, p * 6), transform: `scale(${1 + (1 - e) * 0.9})` };
    case 'glow': return { opacity: e, filter: `blur(${(1 - e) * 10}px) brightness(${1 + (1 - e) * 0.8})` };
    default: return { opacity: e };
  }
};

// ---------- icons (Lucide line icons) ----------
export const Icon: React.FC<{ name?: string; size: number; color: string; stroke?: number }> = ({ name, size, color, stroke = 1.7 }) => {
  const C = ((Lucide as unknown) as Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>>)[name || ''] || Lucide.Circle;
  return <C size={size} color={color} strokeWidth={stroke} />;
};

// ---------- ambient backdrop: mood gradient + grade + drifting light + particles ----------
const R = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const Particles: React.FC<{ m: Mood; f: number }> = ({ m, f }) => {
  const n = m.particle === 'none' ? 0 : Math.min(70, m.particleN || 24);
  const c = m.particleColor || m.accent;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x0 = R(i, 1) * 1080, sp = 0.4 + R(i, 2) * 1.2, ph = R(i, 3), sz = 0.5 + R(i, 4);
    if (m.particle === 'rain') {
      const y = ((R(i, 5) * 2100 + f * (26 + sp * 14)) % 2100) - 100;
      out.push(<div key={i} style={{ position: 'absolute', left: x0 - y * 0.12, top: y, width: 2, height: 40 + sz * 50, background: c, opacity: 0.22 + 0.2 * ph, transform: 'rotate(7deg)', borderRadius: 2 }} />);
    } else if (m.particle === 'bokeh') {
      const y = 2000 - ((R(i, 5) * 2200 + f * sp * 0.9) % 2200);
      const s = 40 + sz * 90;
      out.push(<div key={i} style={{ position: 'absolute', left: x0 + Math.sin(f / 70 + ph * 9) * 30, top: y, width: s, height: s, borderRadius: '50%', background: `radial-gradient(circle, ${c}55, ${c}00 70%)`, opacity: 0.55 + 0.35 * Math.sin(f / 40 + ph * 6) }} />);
    } else if (m.particle === 'spark') {
      const y = 2000 - ((R(i, 5) * 2200 + f * (1.6 + sp * 2)) % 2200);
      const s = 4 + sz * 7;
      out.push(<div key={i} style={{ position: 'absolute', left: x0 + Math.sin(f / 22 + ph * 9) * 26, top: y, width: s, height: s, borderRadius: '50%', background: c, boxShadow: `0 0 ${s * 2.4}px ${c}`, opacity: 0.4 + 0.5 * Math.abs(Math.sin(f / 9 + ph * 8)) }} />);
    } else if (m.particle === 'square') {
      const y = 2000 - ((R(i, 5) * 2200 + f * sp * 1.4) % 2200);
      const s = 18 + sz * 34;
      out.push(<div key={i} style={{ position: 'absolute', left: x0, top: y, width: s, height: s, border: `2px solid ${c}`, opacity: 0.45, transform: `rotate(${f * sp * 1.2 + ph * 90}deg)` }} />);
    } else {
      const y = 2000 - ((R(i, 5) * 2200 + f * sp * 0.45) % 2200);
      const s = 3 + sz * 4;
      out.push(<div key={i} style={{ position: 'absolute', left: x0 + Math.sin(f / 60 + ph * 9) * 40, top: y, width: s, height: s, borderRadius: '50%', background: c, opacity: 0.25 + 0.4 * Math.abs(Math.sin(f / 30 + ph * 7)) }} />);
    }
  }
  return <AbsoluteFill>{out}</AbsoluteFill>;
};

export const Ambient: React.FC<{ mood?: string }> = ({ mood }) => {
  const f = useCurrentFrame();
  const t = themeOf(mood), m = t.m;
  const ox = Math.sin(f / 110) * 140, oy = Math.cos(f / 130) * 120;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: m.background }} />
      <div style={{ position: 'absolute', left: 140 + ox, top: 420 + oy, width: 820, height: 820, borderRadius: '50%', background: `radial-gradient(circle, ${m.accent}26, ${m.accent}00 68%)` }} />
      <div style={{ position: 'absolute', left: -120 - ox, top: 1050 - oy, width: 760, height: 760, borderRadius: '50%', background: `radial-gradient(circle, ${t.accent2}1c, ${t.accent2}00 68%)` }} />
      <AbsoluteFill style={{ background: m.grade }} />
      <Particles m={m} f={f} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 120% 90% at 50% 50%, transparent 52%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  );
};

// ---------- shared pieces ----------
const glass = (t: Theme, glow = 0.18): React.CSSProperties => ({
  background: 'linear-gradient(160deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03))',
  border: '1.5px solid rgba(255,255,255,0.16)',
  boxShadow: `0 20px 60px rgba(0,0,0,0.38), 0 0 46px ${t.accent}${Math.round(glow * 255).toString(16).padStart(2, '0')}`,
});

const Label: React.FC<{ t: Theme; text: string; size?: number; p?: number; color?: string; max?: number }> = ({ t, text, size = 40, p = 1, color, max = 300 }) => (
  <div style={{ fontFamily: t.body, fontWeight: 600, fontSize: size, color: color ?? t.text, textAlign: 'center', lineHeight: 1.12, maxWidth: max, ...arrive(t.m.arrive === 'slam' || t.m.arrive === 'punch' ? 'float' : t.m.arrive, p), textShadow: '0 3px 22px rgba(0,0,0,0.6)' }}>{text}</div>
);

// ---------- hook: mood title + glowing icon medallion ----------
export const MoodHook: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame() + 24; // warm: fully composed at frame 0
  const lines = (s.title && s.title.length ? s.title : ['']).slice(0, 2);
  const pulse = 1 + 0.022 * Math.sin(f / 15);
  const sz = Math.min(t.m.size, lines.some((l) => l.length > 14) ? 92 : 118);
  return (
    <>
      <div style={{ position: 'absolute', top: 200, left: 50, right: 50, textAlign: 'center', fontFamily: t.display, fontWeight: t.m.weight, fontStyle: t.m.italic ? 'italic' : 'normal', fontSize: sz, lineHeight: 1.08, textTransform: t.m.upper ? 'uppercase' : 'none', color: t.text, textShadow: t.m.glow ? t.m.glow.replace(/0 0 (\d+)px/, '0 0 $1px') : 'none' }}>
        {lines.map((l, i) => <div key={i} style={{ color: i === 1 ? t.accent : t.text, ...arrive(t.m.arrive, prog(f, i * 6, i * 6 + 16)) }}>{l}</div>)}
      </div>
      {s.sub ? <div style={{ position: 'absolute', top: 200 + lines.length * sz * 1.15 + 20, left: 80, right: 80, textAlign: 'center', fontFamily: t.body, fontSize: 40, color: t.muted }}>{s.sub}</div> : null}
      <div style={{ position: 'absolute', left: 540 - 220, top: 930 - 220, width: 440, height: 440, borderRadius: '50%', transform: `scale(${pulse})`, ...glass(t, 0.3), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'absolute', inset: -34, borderRadius: '50%', border: `2px solid ${t.accent}55`, transform: `rotate(${f * 0.6}deg)`, borderTopColor: t.accent }} />
        <div style={{ position: 'absolute', inset: -78, borderRadius: '50%', border: `1.5px dashed ${t.accent2}44`, transform: `rotate(${-f * 0.4}deg)` }} />
        <Icon name={s.icon || 'Sparkles'} size={210} color={t.accent} stroke={1.3} />
      </div>
    </>
  );
};

// ---------- diagram: nodes + links with data packets travelling (networks, processes, supply chains) ----------
const VX = 330; // x of the icons in a vertical diagram (labels run to their right)
const place = (n: number): P[] => {
  if (n <= 3) { // portrait canvas: a short flow reads best top to bottom
    const gap = n === 2 ? 440 : 390, y0 = 800 - ((n - 1) * gap) / 2;
    return Array.from({ length: n }, (_, i) => ({ x: VX, y: y0 + i * gap }));
  }
  const cols = n === 4 ? 2 : Math.min(n, 3);
  const rows = Math.ceil(n / cols);
  const xs = cols === 1 ? [540] : cols === 2 ? [320, 760] : [200, 540, 880];
  const gap = 410, y0 = 800 - ((rows - 1) * gap) / 2;
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols), c = i % cols;
    return { x: xs[r % 2 === 0 ? c : cols - 1 - c], y: y0 + r * gap };
  });
};

export const DiagramScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const nodes = (s.nodes ?? []).slice(0, 5);
  const pts = place(nodes.length);
  const step = Math.max(12, Math.min(22, Math.floor((s.dur - 40) / Math.max(1, nodes.length))));
  const links = (s.links && s.links.length ? s.links : nodes.slice(1).map((_, i) => ({ from: i, to: i + 1 }))).filter((l) => nodes[l.from] && nodes[l.to]);
  const R0 = 104;
  const vertical = nodes.length <= 3;
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0 }}>
        <defs>
          <filter id="glow"><feGaussianBlur stdDeviation="7" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {links.map((l, k) => {
          const a = pts[l.from], b = pts[l.to];
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
          const ux = dx / len, uy = dy / len;
          const A = { x: a.x + ux * R0, y: a.y + uy * R0 }, B = { x: b.x - ux * R0, y: b.y - uy * R0 };
          const L = Math.hypot(B.x - A.x, B.y - A.y);
          const t0 = (l.to) * step + 6;
          const draw = EASE_OUT(prog(f, t0, t0 + 18));
          if (draw <= 0) return null;
          const tun = !!l.tunnel;
          const ex = A.x + (B.x - A.x) * draw, ey = A.y + (B.y - A.y) * draw;
          const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
          return (
            <g key={k}>
              {tun ? <line x1={A.x} y1={A.y} x2={ex} y2={ey} stroke={t.accent} strokeOpacity={0.2} strokeWidth={46} strokeLinecap="round" /> : null}
              {tun ? <line x1={A.x} y1={A.y} x2={ex} y2={ey} stroke={t.accent} strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" filter="url(#glow)" /> : null}
              <line x1={A.x} y1={A.y} x2={ex} y2={ey} stroke={tun ? '#ffffff' : t.muted} strokeWidth={tun ? 3 : 4} strokeLinecap="round" strokeDasharray={tun ? '4 18' : '14 12'} strokeDashoffset={-f * (tun ? 1.6 : 0.8)} opacity={tun ? 0.9 : 0.7} />
              {[0, 0.5].map((off) => {
                const q = (((f - t0 - 18) / 46 + off) % 1 + 1) % 1;
                if (f < t0 + 18) return null;
                return <circle key={off} cx={A.x + (B.x - A.x) * q} cy={A.y + (B.y - A.y) * q} r={tun ? 13 : 10} fill={t.accent} filter="url(#glow)" opacity={Math.sin(q * Math.PI)} />;
              })}
              {l.label && draw > 0.95 ? (
                <foreignObject x={vertical ? VX + 135 : mid.x - 150} y={vertical ? mid.y - 34 : mid.y - (Math.abs(uy) > 0.6 ? 0 : 74)} width={vertical ? 540 : 300} height={70}>
                  <div style={{ display: 'flex', justifyContent: vertical ? 'flex-start' : 'center' }}>
                    <div style={{ fontFamily: t.body, fontWeight: 600, fontSize: 30, color: tun ? '#101418' : t.text, background: tun ? t.accent : 'rgba(10,14,20,0.78)', border: `1.5px solid ${t.accent}88`, padding: '8px 22px', borderRadius: 999, opacity: prog(f, t0 + 16, t0 + 26) }}>{l.label}</div>
                  </div>
                </foreignObject>
              ) : null}
            </g>
          );
        })}
      </svg>
      {nodes.map((n, i) => {
        const p0 = i * step, p = prog(f, p0, p0 + 18);
        const e = BACK(p);
        const float = Math.sin(f / 26 + i * 2) * 6;
        if (vertical) {
          return (
            <div key={i} style={{ position: 'absolute', left: pts[i].x - 104, top: pts[i].y - 104 + float, width: 900, height: 208, display: 'flex', alignItems: 'center', gap: 40, opacity: Math.min(1, p * 2.5), transform: `scale(${0.6 + 0.4 * e})`, transformOrigin: '104px 104px' }}>
              <div style={{ width: 208, height: 208, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...glass(t, 0.22) }}>
                <Icon name={n.icon} size={104} color={t.accent} />
              </div>
              <div style={{ textAlign: 'left', opacity: prog(f, p0 + 6, p0 + 22), transform: `translateX(${(1 - EASE_OUT(prog(f, p0 + 6, p0 + 22))) * 30}px)` }}>
                <div style={{ fontFamily: t.body, fontWeight: 600, fontSize: 52, color: t.text, lineHeight: 1.1, textShadow: '0 3px 22px rgba(0,0,0,0.6)', maxWidth: 560 }}>{n.label}</div>
              </div>
            </div>
          );
        }
        return (
          <div key={i} style={{ position: 'absolute', left: pts[i].x - 160, top: pts[i].y - 104, width: 320, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: Math.min(1, p * 2.5), transform: `translateY(${float}px) scale(${0.5 + 0.5 * e})` }}>
            <div style={{ width: 208, height: 208, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', ...glass(t, 0.22) }}>
              <Icon name={n.icon} size={104} color={t.accent} />
            </div>
            <div style={{ marginTop: 22 }}><Label t={t} text={n.label} size={42} p={prog(f, p0 + 6, p0 + 22)} /></div>
          </div>
        );
      })}
    </>
  );
};

// ---------- terminal: commands typed out, output appearing ----------
export const TerminalScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const lines = (s.lines ?? []).slice(0, 6);
  const CPS = 0.8;
  let cur = 14;
  const tl: TermLine[] = lines.map((l, i) => {
    const isCmd = (l.kind ?? (i % 2 === 0 ? 'cmd' : 'out')) === 'cmd';
    const at = cur;
    cur += isCmd ? Math.ceil(l.text.length / CPS) + 14 : 16;
    return { text: l.text, kind: isCmd ? 'cmd' : (l.kind === 'ok' ? 'ok' : 'out'), at, type: isCmd, cps: CPS, gap: isCmd && i > 0 ? 14 : 0 };
  });
  const rows = lines.reduce((a, l) => a + Math.max(1, Math.ceil((l.text.length + 4) / 36)), 0);
  const h = Math.min(1000, 150 + rows * 62 + lines.length * 16);
  const top = Math.max(300, 830 - h / 2);
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <TerminalWindow box={{ x: 40, y: top, w: 1000, h }} lines={tl} title={s.label || 'terminal'} promptPath="~" fontSize={40} lineH={58} pad={40} />
    </>
  );
};

// ---------- cycle: a loop of stages with a light travelling round it ----------
export const CycleScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const nodes = (s.nodes ?? []).slice(0, 5);
  const n = nodes.length || 1;
  const C = { x: 540, y: 800 }, RAD = 330;
  const ang = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pos = (i: number): P => ({ x: C.x + Math.cos(ang(i)) * RAD, y: C.y + Math.sin(ang(i)) * RAD });
  const step = Math.max(10, Math.min(18, Math.floor((s.dur - 40) / n)));
  const rev = Math.max(80, 36 * n);
  const startF = n * step + 10;
  const th = -Math.PI / 2 + (((f - startF) / rev) % 1 + 1) % 1 * Math.PI * 2;
  const live = f > startF;
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <defs><filter id="g2"><feGaussianBlur stdDeviation="8" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
        <circle cx={C.x} cy={C.y} r={RAD} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={3} strokeDasharray="6 14" strokeDashoffset={-f * 0.5} />
        {live ? <circle cx={C.x + Math.cos(th) * RAD} cy={C.y + Math.sin(th) * RAD} r={16} fill={t.accent} filter="url(#g2)" /> : null}
      </svg>
      {s.label ? <div style={{ position: 'absolute', left: C.x - 220, top: C.y - 60, width: 440, textAlign: 'center', fontFamily: t.display, fontSize: 64, fontWeight: t.m.weight, color: t.text, textTransform: t.m.upper ? 'uppercase' : 'none', lineHeight: 1.05, textShadow: t.m.glow || 'none', ...arrive(t.m.arrive, prog(f, 4, 22)) }}>{s.label}</div> : null}
      {nodes.map((nd, i) => {
        const p0 = i * step, p = prog(f, p0, p0 + 18);
        const P0 = pos(i);
        const d = live ? Math.abs(((th - ang(i)) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) : Math.PI;
        const near = Math.max(0, 1 - d / 0.9);
        return (
          <div key={i} style={{ position: 'absolute', left: P0.x - 150, top: P0.y - 82, width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: Math.min(1, p * 2.5), transform: `scale(${(0.5 + 0.5 * BACK(p)) * (1 + 0.1 * near)})` }}>
            <div style={{ width: 164, height: 164, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', ...glass(t, 0.18 + 0.4 * near) }}>
              <Icon name={nd.icon} size={80} color={near > 0.3 ? '#ffffff' : t.accent} />
            </div>
            <div style={{ marginTop: 14 }}><Label t={t} text={nd.label} size={36} p={prog(f, p0 + 6, p0 + 22)} max={280} /></div>
          </div>
        );
      })}
    </>
  );
};

// ---------- trend: a line that draws itself across labelled points ----------
export const TrendScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const ser = (s.series ?? []).slice(0, 7);
  const X0 = 130, X1 = 950, Y0 = 520, Y1 = 1130;
  const vals = ser.map((d) => d.value);
  const lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
  const pt = (i: number): P => ({ x: ser.length < 2 ? 540 : X0 + ((X1 - X0) * i) / (ser.length - 1), y: Y1 - ((ser[i].value - lo) / (hi - lo || 1)) * (Y1 - Y0) });
  const P2 = ser.map((_, i) => pt(i));
  const draw = EASE_OUT(prog(f, 8, Math.max(40, s.dur * 0.7)));
  let total = 0;
  const segs = P2.slice(1).map((p, i) => { const l = Math.hypot(p.x - P2[i].x, p.y - P2[i].y); total += l; return l; });
  const d = P2.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const area = `${d} L${P2[P2.length - 1]?.x ?? 0},${Y1} L${P2[0]?.x ?? 0},${Y1} Z`;
  const reach = draw * total;
  let acc = 0;
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <svg width={1080} height={1920} style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={t.accent} stopOpacity={0.4} /><stop offset="100%" stopColor={t.accent} stopOpacity={0} /></linearGradient>
          <filter id="g3"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {[0, 1, 2, 3].map((k) => <line key={k} x1={X0 - 30} x2={X1 + 30} y1={Y0 + ((Y1 - Y0) * k) / 3} y2={Y0 + ((Y1 - Y0) * k) / 3} stroke="rgba(255,255,255,0.10)" strokeWidth={2} />)}
        <path d={area} fill="url(#ar)" opacity={draw} />
        <path d={d} fill="none" stroke={t.accent} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${total} ${total}`} strokeDashoffset={total * (1 - draw)} filter="url(#g3)" />
        {P2.map((p, i) => {
          if (i > 0) acc += segs[i - 1];
          const shown = reach >= acc - 0.5;
          const pop = prog(reach, acc - 4, acc + 40);
          return shown ? <circle key={i} cx={p.x} cy={p.y} r={16 * BACK(pop)} fill="#101418" stroke={t.accent} strokeWidth={6} /> : null;
        })}
      </svg>
      {(() => {
        let a2 = 0;
        return ser.map((dp, i) => {
          if (i > 0) a2 += segs[i - 1];
          const pop = prog(reach, a2 - 4, a2 + 50);
          return (
            <React.Fragment key={i}>
              <div style={{ position: 'absolute', left: P2[i].x - 90, top: P2[i].y - 84, width: 180, textAlign: 'center', fontFamily: t.display, fontWeight: 700, fontSize: 46, color: t.text, opacity: pop, transform: `translateY(${(1 - pop) * 16}px)`, textShadow: '0 3px 18px rgba(0,0,0,0.7)' }}>{dp.value.toLocaleString('en-US')}{s.unit && i === ser.length - 1 ? ` ${s.unit}` : ''}</div>
              <div style={{ position: 'absolute', left: P2[i].x - 90, top: Y1 + 30, width: 180, textAlign: 'center', fontFamily: t.body, fontSize: 30, color: t.muted }}>{dp.label}</div>
            </React.Fragment>
          );
        });
      })()}
    </>
  );
};

// ---------- steps: icon cards joined by a line with a light running down it ----------
export const StepsScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const cards = (s.cards ?? []).slice(0, 4);
  const step = Math.max(14, Math.min(26, Math.floor((s.dur - 30) / Math.max(1, cards.length))));
  const H = 210, G = 70, top0 = 830 - ((cards.length * H + (cards.length - 1) * G) / 2);
  const ys = cards.map((_, i) => top0 + i * (H + G));
  const run = ((f - cards.length * step) / 50) % 1;
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      {cards.map((c, i) => {
        const p0 = i * step, p = prog(f, p0, p0 + 18);
        return (
          <React.Fragment key={i}>
            {i < cards.length - 1 ? (
              <div style={{ position: 'absolute', left: 540 - 2, top: ys[i] + H, width: 4, height: G, background: `linear-gradient(180deg, ${t.accent}, ${t.accent}55)`, opacity: prog(f, p0 + 14, p0 + 24) }}>
                {f > cards.length * step ? <div style={{ position: 'absolute', left: -6, top: `${Math.max(0, Math.min(1, run)) * 100}%`, width: 16, height: 16, borderRadius: '50%', background: t.accent, boxShadow: `0 0 18px ${t.accent}` }} /> : null}
              </div>
            ) : null}
            <div style={{ position: 'absolute', left: 90, right: 90, top: ys[i], height: H, borderRadius: 40, display: 'flex', alignItems: 'center', gap: 36, padding: '0 40px', opacity: Math.min(1, p * 2), transform: `translateX(${(1 - BACK(p)) * -90}px)`, ...glass(t, 0.16) }}>
              <div style={{ width: 130, height: 130, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${t.accent}22`, border: `2px solid ${t.accent}88` }}>
                <Icon name={c.icon} size={70} color={t.accent} />
              </div>
              <div style={{ fontFamily: t.body, fontWeight: 600, fontSize: 54, color: t.text, lineHeight: 1.1, textShadow: '0 3px 18px rgba(0,0,0,0.6)' }}>{c.label}</div>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------- table: a glass table whose rows arrive one by one (comparisons, forms, prices, specs) ----------
export const TableScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const header = (s.header ?? []).slice(0, 4);
  const rows = (s.rows ?? []).slice(0, 6);
  const cols = Math.max(2, header.length);
  const step = Math.max(10, Math.min(24, Math.floor((s.dur - 30) / (rows.length + 1))));
  const size = cols <= 2 ? 50 : cols === 3 ? 40 : 33;
  const pad = 30;
  const cell = (v: string | number, i: number): React.CSSProperties => ({ flex: i === 0 && cols > 2 ? 0.8 : 1, minWidth: 0, fontFamily: i === 0 ? t.display : t.body, fontWeight: i === 0 ? 700 : 500, fontSize: size, lineHeight: 1.15, color: i === 0 ? t.accent : t.text, wordBreak: 'break-word' });
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <div style={{ position: 'absolute', left: 60, right: 60, top: 400, borderRadius: 40, overflow: 'hidden', ...glass(t, 0.2) }}>
        <div style={{ display: 'flex', gap: 24, padding: `${pad}px 44px`, background: `${t.accent}26`, borderBottom: `2px solid ${t.accent}66`, opacity: prog(f, 0, 14) }}>
          {header.map((h, i) => <div key={i} style={{ ...cell(h, 1), flex: i === 0 && cols > 2 ? 0.8 : 1, fontWeight: 800, fontSize: size - 6, textTransform: 'uppercase', letterSpacing: 2, color: t.accent }}>{h}</div>)}
        </div>
        {rows.map((r, ri) => {
          const p0 = (ri + 1) * step, p = prog(f, p0, p0 + 16);
          return (
            <div key={ri} style={{ display: 'flex', gap: 24, padding: `${pad}px 44px`, alignItems: 'center', background: ri % 2 ? 'rgba(255,255,255,0.04)' : 'transparent', borderBottom: ri < rows.length - 1 ? '1px solid rgba(255,255,255,0.10)' : 'none', opacity: Math.min(1, p * 2), transform: `translateX(${(1 - BACK(p)) * 70}px)` }}>
              {r.map((c, ci) => <div key={ci} style={cell(c, ci)}>{String(c)}</div>)}
            </div>
          );
        })}
      </div>
    </>
  );
};

// ---------- photo: a picture in a glass frame with a slow push-in and a caption ----------
export const PhotoScene: React.FC<{ s: SpecScene; t: Theme }> = ({ s, t }) => {
  const f = useCurrentFrame();
  const p = EASE_OUT(prog(f, 0, 22));
  const push = 1.04 + 0.12 * prog(f, 0, Math.max(30, s.dur)); // Ken Burns: slow zoom in
  const drift = 30 * prog(f, 0, Math.max(30, s.dur));
  return (
    <>
      {s.kicker ? <Kicker text={s.kicker} color={t.accent} /> : null}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 290, height: 940, borderRadius: 48, overflow: 'hidden', opacity: p, transform: `scale(${0.95 + 0.05 * p})`, ...glass(t, 0.25) }}>
        {s.image ? <Img src={staticFile(s.image)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${push}) translateX(${-drift}px)` }} /> : null}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 70%, rgba(0,0,0,0.5))' }} />
      </div>
      {s.caption ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1262, textAlign: 'center', opacity: prog(f, 14, 30), transform: `translateY(${(1 - prog(f, 14, 30)) * 20}px)` }}>
          <span style={{ display: 'inline-block', padding: '16px 40px', borderRadius: 999, fontFamily: t.display, fontWeight: 700, fontSize: 52, color: t.text, ...glass(t, 0.3), textShadow: '0 3px 18px rgba(0,0,0,0.6)' }}>{s.caption}</span>
        </div>
      ) : null}
    </>
  );
};
