// Spec-driven short: renders a list of simple scenes (see tools/build_spec.py).
// Scene types: hook, number, compare, points, flow, ring, statement.
// Any scene can add `art`: an animated drawing (src/art/<name>.tsx, written by Video Studio's Director) shown with it.
// A `host` drawing stays on screen for the whole video; `cues` (tools/cues.py) fire on spoken words: the camera
// zooms into a part, colour flows through it, element tiles / name tags / pictures pop up beside it.
// Frames inside a <Sequence> are LOCAL (start at 0 for each scene).
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { BigTitle, Captions, EASE_INOUT, EASE_OUT, Kicker, ProgressBar, ShortsBackdrop, prog } from './shorts';
import type { VoLine } from './shorts';
import { ART } from '../art/registry';
import { Ambient, CycleScene, DiagramScene, MoodHook, PhotoScene, StepsScene, TableScene, TerminalScene, TrendScene, hasMood, themeOf } from './visuals';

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
  art?: string;
  art_pos?: 'top' | 'center' | 'bottom';
  mood?: string;
  icon?: string;
  nodes?: { icon: string; label: string }[];
  links?: { from: number; to: number; label?: string; tunnel?: boolean }[];
  lines?: { text: string; kind?: string }[];
  series?: { label: string; value: number }[];
  cards?: { icon: string; label: string }[];
  header?: string[];
  rows?: (string | number)[][];
  image?: string; // photo scene: a file under media/ (public root)
  caption?: string;
};

const TEAL = '#4db8a8';
const ORANGE = '#e8a958';
const PINK = '#e07a9a';
const FONT = 'Inter, system-ui, sans-serif';
// the active look; SpecShort sets it from the mood before anything renders (default = the original look)
const THEME = { accent: '#f5d76e', font: FONT, cycle: [ORANGE, TEAL, PINK, '#f5d76e'] as string[] };

const colorOf = (s: SpecScene, i = 0) => s.color || THEME.cycle[i % THEME.cycle.length];

const StampText: React.FC<{ text?: string; y?: number }> = ({ text, y = 1130 }) => {
  const frame = useCurrentFrame();
  if (!text) return null;
  const p = EASE_OUT(prog(frame, 40, 54));
  return (
    <div style={{ position: 'absolute', top: y, left: 0, right: 0, textAlign: 'center', fontFamily: THEME.font, fontWeight: 800, fontSize: 110, color: THEME.accent, opacity: p, transform: `scale(${0.85 + 0.15 * p})` }}>
      {text}
    </div>
  );
};

const Hook: React.FC<{ s: SpecScene; orb?: boolean }> = ({ s, orb = true }) => {
  const frame = useCurrentFrame() + 24; // warm: fully composed at frame 0
  const pulse = 1 + 0.025 * Math.sin(frame / 14);
  const c = colorOf(s);
  const lines = (s.title && s.title.length ? s.title : ['']).map((t, i) => ({ text: t, color: i === 0 ? '#ffffff' : THEME.accent }));
  return (
    <>
      <BigTitle warm lines={lines} subtitle={s.sub} />
      {orb && <div style={{ position: 'absolute', left: 540 - 230, top: 900 - 230, width: 460, height: 460, borderRadius: '50%', transform: `scale(${pulse})`, background: `radial-gradient(circle at 35% 30%, #ffffff55, ${c} 50%, ${c}55)`, boxShadow: `0 0 90px ${c}77` }} />}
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
      <div style={{ position: 'absolute', top: 560, left: 0, right: 0, textAlign: 'center', fontFamily: THEME.font, color: '#fff' }}>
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
      {s.kicker ? <Kicker text={s.kicker} color={THEME.accent} /> : null}
      {bars.map((b, i) => {
        const w = 800 * (b.value / max) * EASE_OUT(prog(frame, i * 14, i * 14 + 24));
        return (
          <div key={i} style={{ position: 'absolute', top: 430 + i * 190, left: 140, fontFamily: THEME.font, color: '#fff' }}>
            <div style={{ fontSize: 44, marginBottom: 12 }}>{b.label} · {b.value.toLocaleString('en-US')}{s.unit && b.value !== 1 ? ' ' + s.unit : ''}</div>
            <div style={{ width: Math.max(4, w), height: 76, borderRadius: 14, background: THEME.cycle[i % THEME.cycle.length] }} />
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
      {s.kicker ? <Kicker text={s.kicker} color={THEME.accent} /> : null}
      {items.map((t, i) => {
        const p = EASE_OUT(prog(frame, 10 + i * gap, 10 + i * gap + 14));
        return (
          <div key={i} style={{ position: 'absolute', top: 360 + i * 190, left: 90, right: 90, display: 'flex', alignItems: 'center', gap: 32, opacity: p, transform: `translateX(${(1 - p) * -60}px)`, fontFamily: THEME.font, color: '#fff' }}>
            <div style={{ width: 96, height: 96, borderRadius: '50%', background: THEME.cycle[i % THEME.cycle.length], color: '#101418', fontSize: 52, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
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
      {s.kicker ? <Kicker text={s.kicker} color={THEME.accent} /> : null}
      {items.map((t, i) => {
        const p = EASE_OUT(prog(frame, 8 + i * gap, 8 + i * gap + 14));
        const top = 330 + i * 195;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', top, left: 160, right: 160, height: 120, borderRadius: 24, background: THEME.cycle[i % THEME.cycle.length], color: '#101418', fontFamily: THEME.font, fontSize: 52, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: p, transform: `scale(${0.9 + 0.1 * p})`, textAlign: 'center', padding: '0 24px' }}>{t}</div>
            {i < items.length - 1 ? <div style={{ position: 'absolute', top: top + 118, left: 0, right: 0, textAlign: 'center', fontSize: 64, color: '#fff', opacity: p, fontFamily: THEME.font }}>↓</div> : null}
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
      <div style={{ position: 'absolute', top: 600, left: 0, right: 0, textAlign: 'center', fontFamily: THEME.font, color: '#fff' }}>
        <div style={{ fontSize: 220, fontWeight: 800, color: c, lineHeight: 1 }}>{Math.round(pct * p)}%</div>
      </div>
      <div style={{ position: 'absolute', top: 1090, left: 0, right: 0, textAlign: 'center', fontFamily: THEME.font, color: '#fff', fontSize: 48, letterSpacing: 6 }}>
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
      {s.kicker ? <Kicker text={s.kicker} color={THEME.accent} /> : null}
      <div style={{ position: 'absolute', top: 520, left: 70, right: 70, textAlign: 'center', fontFamily: THEME.font, fontWeight: 800, textTransform: 'uppercase', lineHeight: 1.12 }}>
        {lines.map((t, i) => {
          const p = EASE_OUT(prog(frame, i * 12, i * 12 + 16));
          return <div key={i} style={{ fontSize: 112, color: i === lines.length - 1 && lines.length > 1 ? THEME.accent : '#fff', opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>{t}</div>;
        })}
      </div>
    </>
  );
};

// An animated drawing over the scene, in a 1080x760 box (top leaves the middle for the scene's own text).
const artTop = (s: SpecScene) => (s.art_pos === 'bottom' ? 1000 : s.art_pos === 'center' ? 620 : 400);
const ArtLayer: React.FC<{ s: SpecScene }> = ({ s }) => {
  const frame = useCurrentFrame();
  const Art = s.art ? ART[s.art] : undefined;
  if (!Art) return null;
  return (
    <div style={{ position: 'absolute', left: 0, top: artTop(s), width: 1080, height: 760, opacity: Math.min(1, frame / 8) }}>
      <Art frame={frame} dur={s.dur} color={colorOf(s)} />
    </div>
  );
};

const SceneView: React.FC<{ s: SpecScene; host: boolean }> = ({ s, host }) => (
  <>
    {host ? (
      // a host drawing owns the lower half: the scene's own graphic shrinks into the upper half
      <AbsoluteFill style={{ transform: `scale(${COMPACT})`, transformOrigin: '540px 40px' }}><SceneBody s={s} host /></AbsoluteFill>
    ) : <SceneBody s={s} host={false} />}
    <ArtLayer s={s} />
  </>
);

const SceneBody: React.FC<{ s: SpecScene; host: boolean }> = ({ s, host }) => {
  switch (s.type) {
    case 'hook': return hasMood(s.mood) ? <MoodHook s={s} t={themeOf(s.mood)} /> : <Hook s={s} orb={!host} />;
    case 'diagram': return <DiagramScene s={s} t={themeOf(s.mood)} />;
    case 'terminal': return <TerminalScene s={s} t={themeOf(s.mood)} />;
    case 'cycle': return <CycleScene s={s} t={themeOf(s.mood)} />;
    case 'trend': return <TrendScene s={s} t={themeOf(s.mood)} />;
    case 'steps': return <StepsScene s={s} t={themeOf(s.mood)} />;
    case 'table': return <TableScene s={s} t={themeOf(s.mood)} />;
    case 'photo': return <PhotoScene s={s} t={themeOf(s.mood)} />;
    case 'number': return <NumberScene s={s} />;
    case 'compare': return <Compare s={s} />;
    case 'points': return <Points s={s} />;
    case 'flow': return <Flow s={s} />;
    case 'ring': return <Ring s={s} />;
    default: return <Statement s={s} />;
  }
};

// ---------- cues: visuals on the spoken word ----------
export type Cue = {
  kind: string; at: number; end: number; sc: number; target?: string; pts?: number[][]; host?: boolean;
  color?: string; text?: string; sub?: string; icon?: string; style?: string; slot?: number; n?: number;
};
const COMPACT = 0.75;
const HOST_TOP = 730;
const HOST_S = 0.94;
const CAM_C = { x: 540, y: 820 };  // where a zoomed part is brought to
type P = { x: number; y: number };
const env = (f: number, c: Cue, a = 8, b = 12) => Math.max(0, Math.min(prog(f, c.at, c.at + a), 1 - prog(f, c.end - b, c.end)));
const toScreen = (c: Cue, [x, y]: number[], scenes: SpecScene[]): P =>
  c.host ? { x: 540 + (x - 540) * HOST_S, y: HOST_TOP + y * HOST_S } : { x, y: artTop(scenes[c.sc] ?? ({} as SpecScene)) + y };

type Cam = { s: number; a: P; t: P; shake: P };
const camera = (f: number, cues: Cue[], scenes: SpecScene[]): Cam => {
  let best: Cam = { s: 1, a: CAM_C, t: { x: 0, y: 0 }, shake: { x: 0, y: 0 } };
  let k = 0;
  for (const c of cues) {
    if (c.kind !== 'zoom' || !c.pts?.length || f < c.at || f > c.end) continue;
    const e = EASE_INOUT(env(f, c, 12, 16));
    if (e <= k) continue;
    k = e;
    const a = toScreen(c, c.pts[0], scenes);
    best = { s: 1 + 0.7 * e, a, t: { x: (CAM_C.x - a.x) * e, y: (CAM_C.y - a.y) * e }, shake: best.shake };
  }
  const sh = Math.max(0, ...cues.filter((c) => c.kind === 'shake' && f >= c.at && f <= c.end).map((c) => 1 - prog(f, c.at, c.end)));
  best.shake = { x: Math.sin(f * 2.1) * 16 * sh, y: Math.cos(f * 2.7) * 11 * sh };
  return best;
};
const camPoint = (cam: Cam, p: P): P => ({ x: cam.a.x + (p.x - cam.a.x) * cam.s + cam.t.x + cam.shake.x, y: cam.a.y + (p.y - cam.a.y) * cam.s + cam.t.y + cam.shake.y });

const TILE: Record<string, string> = { Cu: '#d9844a', Fe: '#8f99a6', Au: '#f2c230', Ag: '#cfd6df', Zn: '#a7b4c2', Al: '#c5ccd6', Pb: '#6f7a88', Pt: '#e5e4e2', Hg: '#b8c4d0', Ni: '#b9b29a', Sn: '#bfc5c9' };
const SLOTS_HOST: P[] = [{ x: 650, y: 760 }, { x: 40, y: 760 }, { x: 650, y: 1150 }, { x: 40, y: 1150 }];
const SLOTS_FREE: P[] = [{ x: 650, y: 1240 }, { x: 40, y: 1240 }, { x: 650, y: 1050 }, { x: 40, y: 1050 }];

const PopCard: React.FC<{ c: Cue; f: number; slot: P; right: boolean }> = ({ c, f, slot, right }) => {
  const e = env(f, c, 10, 10);
  const inP = EASE_OUT(prog(f, c.at, c.at + 12));
  const float = Math.sin((f - c.at) * 0.1) * 5;
  const box: React.CSSProperties = {
    position: 'absolute', left: slot.x, top: slot.y, width: 390, opacity: e, fontFamily: THEME.font,
    transform: `translate(${(1 - inP) * (right ? 60 : -60)}px, ${float}px) scale(${0.7 + 0.3 * inP})`,
    transformOrigin: right ? 'left center' : 'right center',
  };
  if (c.style === 'icon') {
    const bounce = Math.abs(Math.sin((f - c.at) * 0.18)) * 18 * (1 - prog(f, c.at + 30, c.at + 60));
    return (
      <div style={{ ...box, textAlign: 'center' }}>
        <div style={{ fontSize: 150, lineHeight: 1, transform: `translateY(${-bounce}px) rotate(${Math.sin((f - c.at) * 0.15) * 6}deg)`, filter: 'drop-shadow(0 10px 24px rgba(0,0,0,0.5))' }}>{c.icon}</div>
        {c.text ? <div style={{ marginTop: 8, fontSize: 44, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: 2, textShadow: '0 3px 20px rgba(0,0,0,.7)' }}>{c.text}</div> : null}
      </div>
    );
  }
  const tile = c.style === 'element' ? TILE[c.icon ?? ''] ?? '#7fa8ff' : '';
  const shine = prog(f, c.at + 6, c.at + 30);
  return (
    <div style={{ ...box, display: 'flex', alignItems: 'center', gap: 22, padding: 18, borderRadius: 30, background: 'rgba(14,18,26,0.9)', border: '2px solid rgba(255,255,255,0.14)', boxShadow: `0 18px 50px rgba(0,0,0,0.45), 0 0 40px ${tile || THEME.accent}33` }}>
      {tile ? (
        <div style={{ position: 'relative', width: 150, height: 150, flexShrink: 0, borderRadius: 20, overflow: 'hidden', background: `linear-gradient(145deg, #ffffffaa, ${tile} 35%, ${tile} 70%, #00000055)`, color: '#14181f' }}>
          <div style={{ position: 'absolute', top: 10, left: 14, fontSize: 26, fontWeight: 700 }}>{c.n}</div>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 76, fontWeight: 800 }}>{c.icon}</div>
          <div style={{ position: 'absolute', top: 0, bottom: 0, width: 60, left: -80 + shine * 260, background: 'linear-gradient(90deg, transparent, #ffffffcc, transparent)', transform: 'skewX(-20deg)' }} />
        </div>
      ) : c.icon ? <div style={{ fontSize: 84, lineHeight: 1 }}>{c.icon}</div> : null}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 50, fontWeight: 800, color: '#fff', lineHeight: 1.05 }}>{c.text}</div>
        {c.sub ? <div style={{ fontSize: 30, marginTop: 8, color: tile || THEME.accent, textTransform: 'uppercase', letterSpacing: 2 }}>{c.sub}</div> : null}
      </div>
    </div>
  );
};

const CueOverlay: React.FC<{ cues: Cue[]; scenes: SpecScene[]; cam: Cam; host: boolean; f: number }> = ({ cues, scenes, cam, host, f }) => {
  const live = cues.filter((c) => f >= c.at && f <= c.end);
  const slots = host ? SLOTS_HOST : SLOTS_FREE;
  return (
    <AbsoluteFill>
      {live.map((c, i) => {
        const pts = (c.pts ?? []).map((p) => camPoint(cam, toScreen(c, p, scenes)));
        if (c.kind === 'pulse') {
          return <svg key={i} width={1080} height={1920} style={{ position: 'absolute' }}>{pts.map((p, k) => [0, 14].map((d) => {
            const r = prog(f, c.at + d + k * 2, c.at + d + k * 2 + 24);
            return r > 0 && r < 1 ? <circle key={`${k}-${d}`} cx={p.x} cy={p.y} r={14 + r * 80 * cam.s} fill="none" stroke={c.color ?? THEME.accent} strokeWidth={6 * (1 - r)} opacity={1 - r} /> : null;
          }))}</svg>;
        }
        if (c.kind === 'count') {
          const gap = Math.min(...pts.map((p, k) => Math.min(...pts.filter((_, j) => j !== k).map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
          const sz = Math.max(34, Math.min(50, gap * 0.92));
          return <React.Fragment key={i}>{pts.map((p, k) => {
            const t0 = c.at + k * 5;
            const pin = EASE_OUT(prog(f, t0, t0 + 8));
            if (pin <= 0) return null;
            const o = 1 - prog(f, c.end - 10, c.end);
            return (
              <div key={k} style={{ position: 'absolute', left: p.x - sz / 2, top: p.y - sz / 2, width: sz, height: sz, borderRadius: sz / 2, background: THEME.accent, color: '#141820', fontFamily: THEME.font, fontWeight: 800, fontSize: sz * 0.6, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: o, transform: `scale(${pin * (1 + 0.3 * (1 - prog(f, t0 + 4, t0 + 12)))})`, boxShadow: `0 0 0 ${8 * (1 - prog(f, t0, t0 + 14))}px ${THEME.accent}55, 0 6px 18px rgba(0,0,0,.4)` }}>{k + 1}</div>
            );
          })}</React.Fragment>;
        }
        if (c.kind === 'flow') {
          const e = env(f, c, 6, 14);
          return <AbsoluteFill key={i} style={{ background: `radial-gradient(ellipse 70% 45% at 50% ${host ? 58 : 45}%, ${c.color}${Math.round(e * 70).toString(16).padStart(2, '0')}, transparent 70%)` }} />;
        }
        if (c.kind === 'flash') {
          return <AbsoluteFill key={i} style={{ background: '#fff', opacity: 0.6 * (1 - prog(f, c.at, c.at + 8)) }} />;
        }
        if (c.kind === 'pop') {
          const slot = slots[(c.slot ?? 0) % slots.length];
          const right = slot.x > 540;
          const e = env(f, c, 10, 10);
          const lead = pts[0];
          const from = { x: right ? slot.x : slot.x + 390, y: slot.y + 90 };
          const grow = EASE_OUT(prog(f, c.at + 4, c.at + 16));
          return (
            <React.Fragment key={i}>
              {lead ? <svg width={1080} height={1920} style={{ position: 'absolute', opacity: e }}>
                <line x1={from.x} y1={from.y} x2={from.x + (lead.x - from.x) * grow} y2={from.y + (lead.y - from.y) * grow} stroke="#ffffffaa" strokeWidth={4} strokeDasharray="10 8" />
                <circle cx={lead.x} cy={lead.y} r={10 * grow} fill={THEME.accent} />
              </svg> : null}
              <PopCard c={c} f={f} slot={slot} right={right} />
            </React.Fragment>
          );
        }
        return null;
      })}
    </AbsoluteFill>
  );
};

// The host drawing, plus a colour flowing through its silhouette while a flow cue plays.
const HostLayer: React.FC<{ name: string; cues: Cue[]; color: string; total: number }> = ({ name, cues, color, total }) => {
  const f = useCurrentFrame();
  const Art = ART[name];
  if (!Art) return null;
  const focus: Record<string, number> = {};
  for (const c of cues) {
    if (!c.target || f < c.at || f > c.end) continue;
    focus[c.target] = Math.max(focus[c.target] ?? 0, env(f, c, 6, 14));
  }
  const flows = cues.filter((c) => c.kind === 'flow' && f >= c.at && f <= c.end);
  const box: React.CSSProperties = { position: 'absolute', left: 0, top: HOST_TOP, width: 1080, height: 760, transform: `scale(${HOST_S})`, transformOrigin: '540px 0px' };
  return (
    <>
      <div style={{ ...box, opacity: Math.min(1, f / 10) }}><Art frame={f} dur={total} color={color} focus={focus} /></div>
      {flows.map((c, i) => {
        const id = `cue-tint-${c.at}`;
        const sweep = ((f - c.at) % 36) / 36 * 160 - 30;  // a band of colour runs head to arm tips
        return (
          <div key={i} style={{ ...box, opacity: 0.8 * env(f, c, 6, 14), mixBlendMode: 'screen', WebkitMaskImage: `linear-gradient(180deg, transparent ${sweep - 28}%, #000 ${sweep}%, transparent ${sweep + 28}%)`, maskImage: `linear-gradient(180deg, transparent ${sweep - 28}%, #000 ${sweep}%, transparent ${sweep + 28}%)` }}>
            <svg width={0} height={0} style={{ position: 'absolute' }}><filter id={id}><feFlood floodColor={c.color ?? '#3a8dff'} /><feComposite in2="SourceAlpha" operator="in" /></filter></svg>
            <div style={{ filter: `url(#${id}) drop-shadow(0 0 24px ${c.color ?? '#3a8dff'})` }}><Art frame={f} dur={total} color={color} focus={focus} /></div>
          </div>
        );
      })}
    </>
  );
};

const Stage: React.FC<{ scenes: SpecScene[]; cues: Cue[]; host: string; loopFrames: number; totalFrames: number }> = ({ scenes, cues, host, loopFrames, totalFrames }) => {
  const f = useCurrentFrame();
  const cam = camera(f, cues, scenes);
  const hostColor = host ? (scenes[0]?.color ?? '#ff7f8e') : '';
  return (
    <>
      <AbsoluteFill style={{ transformOrigin: `${cam.a.x}px ${cam.a.y}px`, transform: `translate(${cam.t.x + cam.shake.x}px, ${cam.t.y + cam.shake.y}px) scale(${cam.s})` }}>
        {scenes.map((s, i) => (
          <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.dur)}>
            <SceneView s={s} host={!!host} />
          </Sequence>
        ))}
        {loopFrames > 0 && scenes.length > 0 ? (
          <Sequence from={totalFrames - loopFrames} durationInFrames={loopFrames}>
            <SceneView s={{ ...scenes[0], art: undefined }} host={!!host} />
          </Sequence>
        ) : null}
        {host ? <HostLayer name={host} cues={cues} color={hostColor} total={totalFrames} /> : null}
      </AbsoluteFill>
      <CueOverlay cues={cues} scenes={scenes} cam={cam} host={!!host} f={f} />
    </>
  );
};

export const SpecShort: React.FC<{ scenes: SpecScene[]; cues?: Cue[]; host?: string; vo: VoLine[]; loopFrames: number; totalFrames: number }> = ({ scenes, cues = [], host = '', vo, loopFrames, totalFrames }) => {
  const mood = scenes[0]?.mood;
  const on = hasMood(mood);
  if (on) {
    const t = themeOf(mood);
    THEME.accent = t.accent;
    THEME.font = t.display;
    THEME.cycle = [t.accent, t.accent2, t.text, t.accent];
  }
  const th = themeOf(mood);
  return (
    <AbsoluteFill>
      {on ? <Ambient mood={mood} /> : <ShortsBackdrop />}
      <Stage scenes={scenes} cues={cues} host={host} loopFrames={loopFrames} totalFrames={totalFrames} />
      {on ? <Captions lines={vo} y={1500} plate={!!host} accent={th.accent} font={th.body} upper={th.m.upper} /> : <Captions lines={vo} y={1500} plate={!!host} />}
      <ProgressBar color={on ? th.accent : undefined} />
    </AbsoluteFill>
  );
};
