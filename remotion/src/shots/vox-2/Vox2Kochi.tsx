import React from 'react';
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { ArchivalPhoto, CollageBoard, Cutout, Grain, LabelChip, Layer, PaperBG, RubberStamp, SerifStatement, SketchArrow, VOX } from '../../lib/collage';
import { Captions } from '../../lib/shorts';
import { VO } from './vo.gen';

// "The flood that made Kochi". Pictures are public domain / CC0 (Wikimedia Commons) plus the owner's drone frame; see script.md.
export const compositionConfig = { id: 'Vox2Kochi', durationInSeconds: 40.5, fps: 30, width: 1080, height: 1920 };

const W = 1080;
const H = 1920;
const asset = (f: string) => staticFile(`projects/vox-2-kochi/layers/${f}`);

// Global frames, from the real word times in beats.json.
const CUE = { pepper: 140, muziris: 200, bowl: 277, flood: 318, year: 348, periyar: 392, burst: 449, silt: 500, opened: 607, kochi: 668, became: 750, doubt: 818, stamp: 862, today: 985, boats: 1084 } as const;

// 1700s Dutch chart, 1000 px wide, centred; points are fractions of the picture.
const MAPH = (1000 * 2400) / 1914;
const pt = (fx: number, fy: number) => ({ x: 40 + fx * 1000, y: 960 - MAPH / 2 + fy * MAPH });
const OLD = pt(0.666, 0.633); // Cranganoor, beside old Muziris
const NEW = pt(0.668, 0.673); // Couchin

const CAM = [
  { f: 0, x: 540, y: 960, z: 1 },
  { f: 130, x: 540, y: 960, z: 1.05 },
  { f: 200, x: OLD.x - 20, y: OLD.y - 60, z: 1.9 },
  { f: 318, x: OLD.x - 20, y: OLD.y - 60, z: 1.95 },
  { f: 400, x: OLD.x, y: OLD.y + 30, z: 2.5 },
  { f: 655, x: OLD.x, y: OLD.y + 34, z: 2.6 },
  { f: 700, x: 540, y: 960, z: 1 },
  { f: 1214, x: 540, y: 960, z: 1.03 },
];

const Fade: React.FC<{ out: number; children: React.ReactNode }> = ({ out, children }) => {
  const f = useCurrentFrame();
  return <div style={{ opacity: interpolate(f, [out - 14, out], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>{children}</div>;
};
const Scene: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={from} durationInFrames={to - from} layout="none"><Fade out={to - from - 1}>{children}</Fade></Sequence>
);
const TITLE = [{ t: 'The' }, { t: 'flood', hl: true }, { t: 'that' }, { t: 'made' }, { t: 'Kochi' }];

const Vox2Kochi: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: VOX.paper }}>
    <CollageBoard cam={CAM}>
      <PaperBG src={asset('paper.png')} w={W} h={H} />

      <Scene from={0} to={155}>
        <SerifStatement x={540} y={420} w={940} at={-60} size={96} words={TITLE} />
        <Cutout src={asset('boats.png')} x={540} y={1000} w={820} at={0} enter="none" rotate={-3} depth={0.08} shadow={3} />
        <LabelChip x={540} y={690} at={92} text="One city lost, one city born" kicker="1341" accent={VOX.red} size={32} />
      </Scene>

      <Scene from={CUE.pepper} to={690}>
        <Layer x={540} y={960} w={1000} at={0} enter="fade" drift={0}>
          <Img src={asset('map.jpg')} style={{ width: '100%', display: 'block', filter: 'saturate(0.8) brightness(1.08)' }} />
        </Layer>
      </Scene>
      <Scene from={CUE.muziris} to={665}>
        <LabelChip x={OLD.x + 100} y={OLD.y - 62} at={0} text="Muziris" kicker="pepper port" accent={VOX.red} size={21} depth={0} />
        <SketchArrow id="old" d={`M ${OLD.x + 34} ${OLD.y - 40} Q ${OLD.x + 10} ${OLD.y - 28} ${OLD.x} ${OLD.y - 6}`} vb={{ w: W, h: H }} at={8} dur={12} color={VOX.red} width={3} />
      </Scene>
      <Scene from={CUE.bowl} to={330}>
        <Cutout src={asset('pepper.png')} x={OLD.x - 150} y={OLD.y + 20} w={200} at={0} enter="pop" depth={0.05} sticker={3} />
      </Scene>
      <Scene from={CUE.year} to={500}>
        <SerifStatement x={OLD.x - 100} y={OLD.y - 110} w={240} at={0} size={58} backing depth={0} words={[{ t: '1341', hl: true }]} />
        <Sequence from={CUE.burst - CUE.year} layout="none">
          {[0, 1, 2].map((i) => (
            <SketchArrow key={i} id={`w${i}`} d={`M ${OLD.x + 130} ${OLD.y + 4 + i * 13} Q ${OLD.x + 70} ${OLD.y - 12 + i * 13} ${OLD.x + 10} ${OLD.y + i * 8}`} vb={{ w: W, h: H }} at={i * 5} dur={18} color={VOX.teal} width={5} />
          ))}
        </Sequence>
      </Scene>
      <Scene from={CUE.silt} to={665}>
        <RubberStamp text="Silted up" x={OLD.x - 10} y={OLD.y - 40} at={17} size={24} rotate={-8} depth={0} />
        <Sequence from={CUE.opened - CUE.silt} layout="none">
          <LabelChip x={NEW.x + 110} y={NEW.y + 62} at={0} text="A new harbour" kicker="further south" accent={VOX.teal} size={18} rotate={1.5} depth={0} />
          <SketchArrow id="new" d={`M ${NEW.x + 30} ${NEW.y + 46} Q ${NEW.x + 8} ${NEW.y + 34} ${NEW.x + 2} ${NEW.y + 8}`} vb={{ w: W, h: H }} at={6} dur={12} color={VOX.teal} width={3} />
        </Sequence>
      </Scene>

      <Scene from={CUE.kochi} to={1000}>
        <ArchivalPhoto src={asset('cochin1663.jpg')} x={540} y={830} w={900} at={0} rotate={-2} depth={0.05} caption="Cochin in 1663, Dutch engraving" />
      </Scene>
      <Scene from={CUE.became} to={825}>
        <SerifStatement x={540} y={330} w={900} at={0} size={110} backing words={[{ t: 'Kochi', hl: true }]} />
      </Scene>
      <Scene from={CUE.doubt} to={1000}>
        <RubberStamp text="Unproven" x={540} y={800} at={CUE.stamp - CUE.doubt} size={96} z={5} />
        <SerifStatement x={540} y={330} w={940} at={6} size={74} backing words={[{ t: 'No' }, { t: 'eyewitness', hl: true }, { t: 'account' }]} />
      </Scene>

      <Sequence from={CUE.today} layout="none">
        <SerifStatement x={540} y={420} w={940} at={8} size={96} words={TITLE} />
        <Cutout src={asset('boats.png')} x={540} y={1000} w={820} at={4} rotate={-3} depth={0.08} shadow={3} />
        <Sequence from={CUE.boats - CUE.today} layout="none">
          <LabelChip x={540} y={690} at={0} text="Kerala's fishing boats, 2026" kicker="Today" accent={VOX.teal} size={32} />
        </Sequence>
      </Sequence>
    </CollageBoard>
    <Grain opacity={0.055} />
    <Captions lines={VO} y={1500} size={56} plate />
  </AbsoluteFill>
);

export default Vox2Kochi;
