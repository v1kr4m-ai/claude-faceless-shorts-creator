import React from 'react';
import { AbsoluteFill, Easing, Sequence, useCurrentFrame } from 'remotion';
import {
  BigTitle,
  Captions,
  Kicker,
  PauseCard,
  ProgressBar,
  ShortsBackdrop,
  StatChip,
  prog,
} from '../../lib/shorts';
import { Arrow, BoardMove, ChessBoard, Highlight, START_FEN, fenBoard, sqCenter } from '../../lib/chess';
import { FONT_MONO } from '../../fonts';
import { VO } from './vo.gen';

// =============================================================================
// COMPOSITION CONFIG
// =============================================================================
export const compositionConfig = {
  id: 'Short13Italian',
  durationInSeconds: 40,
  fps: 30,
  width: 1080,
  height: 1920,
};

// =============================================================================
// STYLE CONSTANTS
// =============================================================================
const GOLD = '#f5d76e';
const RED = '#e8879f';
const GREEN = '#4db8a8';
const GRAY = '#8b949e';
const EASE_INOUT = Easing.bezier(0.37, 0, 0.63, 1);

// Board geometry (shared by hook / main / loop so the loop lands on the hook frame)
const B = { size: 940, x: 70, y: 470 } as const;
const PAD = Math.round((B.size / 8) * 0.16);
const SQ = B.size / 8;

// Position after 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 (the hook / loop look)
const ITALIAN_FEN = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R';

// Main scene mounts at global 4.0s (frame 120). Local frame = global*30 - 120.
const MAIN_FROM = 120;
const G = (globalSec: number) => Math.round(globalSec * 30) - MAIN_FROM;

// Move timeline, matched to the real voice word times (see vo.gen.ts)
const MOVES: BoardMove[] = [
  { from: 'e2', to: 'e4', at: G(5.2), dur: 12 },   // "Pawn to e4" (word @5.39)
  { from: 'e7', to: 'e5', at: G(7.5), dur: 12 },   // "Black answers e5" (word @7.78)
  { from: 'g1', to: 'f3', at: G(10.0) },           // "Knight to f3" (word @10.13)
  { from: 'b8', to: 'c6', at: G(14.2) },           // "knight to c6" (word @14.41)
  { from: 'f1', to: 'c4', at: G(17.0) },           // "Bishop to c4" (word @17.09)
  { from: 'f8', to: 'c5', at: G(21.7) },           // "bishop to c5" (word @21.91)
];

const HIGHLIGHTS: Highlight[] = [
  { sq: 'f7', color: GOLD, at: G(24.9), until: 1000 },
  { sq: 'e8', color: RED, at: G(28.2), until: 1000 },
];

const ARROWS: Arrow[] = [
  { from: 'c4', to: 'f7', color: RED, at: G(17.5), until: 1000 },
];

// Hook/loop look: arrow + highlight already on at frame 0 (hook rule)
const HOOK_ARROWS: Arrow[] = [{ from: 'c4', to: 'f7', color: RED, at: -8 }];
const HOOK_HIGHLIGHTS: Highlight[] = [{ sq: 'f7', color: RED, at: -8 }];

// Small notation tag above a square ("Bc4", "Bc5") — same style as the template's MoveTag
const SquareTag: React.FC<{ sq: string; text: string; color: string; at: number; until: number }> = ({
  sq,
  text,
  color,
  at,
  until,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, at + 9);
  const out = 1 - prog(frame, until - 8, until);
  const o = p * out;
  if (o <= 0.01) return null;
  const c = sqCenter(sq, B.size);
  return (
    <div
      style={{
        position: 'absolute',
        left: B.x + PAD + c.x,
        top: B.y + PAD + c.y - SQ * 0.95,
        transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * p})`,
        opacity: o,
        fontFamily: FONT_MONO,
        fontWeight: 700,
        fontSize: 44,
        color: '#0f1216',
        background: color,
        borderRadius: 12,
        padding: '6px 18px',
        boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
      }}
    >
      {text}
    </div>
  );
};

// Hook and loop share one look so the loop's last frame lands on the hook's frame 0.
const HookScene: React.FC<{ mode: 'settle' | 'grow'; subtitle: string }> = ({ mode, subtitle }) => {
  const frame = useCurrentFrame();
  const scale =
    mode === 'settle'
      ? 1.06 - 0.06 * EASE_INOUT(prog(frame, 0, 28))
      : 1.0 + 0.06 * EASE_INOUT(prog(frame, 0, 132));
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})` }}>
      <BigTitle
        lines={[
          { text: 'THE ITALIAN', color: '#ffffff' },
          { text: 'GAME', color: GOLD },
        ]}
        subtitle={subtitle}
        warm={mode === 'settle'}
      />
      <ChessBoard
        size={B.size}
        x={B.x}
        y={B.y}
        board={fenBoard(ITALIAN_FEN)}
        highlights={HOOK_HIGHLIGHTS}
        arrows={HOOK_ARROWS}
      />
    </AbsoluteFill>
  );
};

// Persistent board era: opening moves → pause → weak square. One board, one timeline.
const MainScene: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeOut = 1 - prog(frame, G(34.6), G(35.0));
  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      <Kicker text="THE OPENING" at={G(4.8)} until={G(20.4)} />
      <Kicker text="WEAK SQUARE" color={RED} at={G(24.9)} until={G(34.5)} />

      <ChessBoard
        size={B.size}
        x={B.x}
        y={B.y}
        board={fenBoard(START_FEN)}
        moves={MOVES}
        highlights={HIGHLIGHTS}
        arrows={ARROWS}
      />

      <SquareTag sq="c4" text="Bc4" color={GOLD} at={G(17.0)} until={G(21.5)} />
      <SquareTag sq="c5" text="Bc5" color={GREEN} at={G(21.7)} until={G(24.5)} />

      <StatChip label="White" value="bishop c4 aims at f7" color={RED} x={70} y={280} at={G(17.0)} />
      <StatChip label="Black" value="king is the only guard" color={GOLD} x={570} y={280} at={G(27.6)} />

      {/* local frames: global 22.2–24.8s */}
      <Sequence from={G(22.2)} durationInFrames={78}>
        <PauseCard durSec={2.6} title="PAUSE" subtitle="which square is weak?" />
      </Sequence>
    </AbsoluteFill>
  );
};

const LoopScene: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: prog(frame, 0, 12) }}>
      <HookScene mode="grow" subtitle="the weak square never moves" />
    </AbsoluteFill>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================
const Short13Italian: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: '#0f1216' }}>
      <ShortsBackdrop />
      {/* hook: global 0–4.0s */}
      <Sequence from={0} durationInFrames={MAIN_FROM}>
        <HookScene mode="settle" subtitle="3 moves. one target." />
      </Sequence>
      {/* main: global 4.0–34.8s */}
      <Sequence from={MAIN_FROM} durationInFrames={1044 - MAIN_FROM}>
        <MainScene />
      </Sequence>
      {/* loop: global 34.8–40s, lands on the hook look */}
      <Sequence from={1044} durationInFrames={156}>
        <LoopScene />
      </Sequence>
      <Captions lines={VO} y={1500} accent={GOLD} />
      <ProgressBar color={GOLD} />
    </AbsoluteFill>
  );
};

export default Short13Italian;
