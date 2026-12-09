import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { ArchivalPhoto, CollageBoard, Cutout, EASE_INOUT, Grain, LabelChip, Layer, PaperBG, RubberStamp, SerifStatement, SketchArrow, VOX } from '../../lib/collage';
import { Captions } from '../../lib/shorts';
import { FONT_BODY } from '../../fonts';
import { VO } from './vo.gen';

// "The flood that made Kochi", longer cut with data, satellite pictures and drone video. Sources and picture credits: vox-shorts/vox-3-kochi-data/script.md.
export const compositionConfig = { id: 'Vox3Kochi', durationInSeconds: 69.5, fps: 30, width: 1080, height: 1920 };

const W = 1080;
const H = 1920;
const asset = (f: string) => staticFile(`projects/vox-2-kochi/layers/${f}`);

// 1700s Dutch chart, 1000 px wide, centred; points are fractions of the picture.
const MAPH = (1000 * 2400) / 1914;
const pt = (fx: number, fy: number) => ({ x: 40 + fx * 1000, y: 960 - MAPH / 2 + fy * MAPH });
const OLD = pt(0.666, 0.633); // Cranganoor, beside old Muziris
const NEW = pt(0.668, 0.673); // Couchin

// Global frames, from the real word times in beats.json.
const CAM = [
  { f: 0, x: 540, y: 960, z: 1 },
  { f: 130, x: 540, y: 960, z: 1.05 },
  { f: 195, x: OLD.x - 20, y: OLD.y - 60, z: 1.9 },
  { f: 305, x: OLD.x - 20, y: OLD.y - 60, z: 1.95 },
  { f: 335, x: 540, y: 960, z: 1 },
  { f: 735, x: 540, y: 960, z: 1.04 },
  { f: 775, x: OLD.x, y: OLD.y + 30, z: 2.5 },
  { f: 1010, x: OLD.x, y: OLD.y + 34, z: 2.6 },
  { f: 1050, x: 540, y: 960, z: 1 },
  { f: 2084, x: 540, y: 960, z: 1.03 },
];

const Fade: React.FC<{ out: number; children: React.ReactNode }> = ({ out, children }) => {
  const f = useCurrentFrame();
  return <div style={{ opacity: interpolate(f, [out - 14, out], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>{children}</div>;
};
const Scene: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={from} durationInFrames={to - from} layout="none"><Fade out={to - from - 1}>{children}</Fade></Sequence>
);
const TITLE = [{ t: 'The' }, { t: 'flood', hl: true }, { t: 'that' }, { t: 'made' }, { t: 'Kochi' }];

const lerp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { easing: EASE_INOUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

const VideoPrint: React.FC<{ src: string; caption: string; x: number; y: number; w: number; rotate?: number }> = ({ src, caption, x, y, w, rotate = -1.5 }) => (
  <Layer x={x} y={y} w={w} rotate={rotate} depth={0.05}>
    <div style={{ background: VOX.cream, padding: w * 0.035, boxShadow: '0 16px 34px rgba(40,28,12,0.3)' }}>
      <OffthreadVideo muted src={src} style={{ width: '100%', display: 'block' }} />
      <div style={{ fontFamily: FONT_BODY, fontSize: 34, fontWeight: 500, color: VOX.inkSoft, paddingTop: w * 0.028 }}>{caption}</div>
    </div>
  </Layer>
);

// One cargo, four quarters: the last one slides out red as the customs share.
const TaxBar: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const p = lerp(f, at, at + 16);
  return (
    <Layer x={540} y={1330} w={900} at={0} enter="rise" drift={0.4}>
      <div style={{ display: 'flex', gap: 8 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ flex: 1, height: 96, background: i === 3 && p > 0 ? VOX.red : VOX.ink, opacity: i === 3 ? 1 : 0.82, transform: i === 3 ? `translateY(${-p * 22}px)` : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT_BODY, fontWeight: 600, fontSize: 40, color: VOX.cream }}>
            {i === 3 && p > 0 ? '25% tax' : ''}
          </div>
        ))}
      </div>
    </Layer>
  );
};

// Container volume at the Kochi terminal, bars from zero.
const PORT = [{ y: '2023-24', v: 754237, c: VOX.inkSoft }, { y: '2024-25', v: 834665, c: VOX.teal }];
const PortBars: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  return (
    <Layer x={540} y={1200} w={920} at={0} enter="rise" drift={0.3}>
      <div style={{ background: VOX.cream, padding: '30px 36px', boxShadow: '0 12px 28px rgba(40,28,12,0.28)', fontFamily: FONT_BODY, color: VOX.ink }}>
        <div style={{ fontSize: 34, fontWeight: 600, marginBottom: 18 }}>Containers a year (20-foot units)</div>
        {PORT.map((b, i) => {
          const p = lerp(f, at + i * 16, at + i * 16 + 30);
          return (
            <div key={b.y} style={{ display: 'flex', alignItems: 'center', marginTop: 14, fontSize: 34, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              <div style={{ width: 160, whiteSpace: 'nowrap' }}>{b.y}</div>
              <div style={{ width: (b.v / 834665) * 490 * p, height: 58, background: b.c }} />
              <div style={{ marginLeft: 16 }}>{Math.round(b.v * p).toLocaleString('en-US')}</div>
            </div>
          );
        })}
      </div>
    </Layer>
  );
};

const Vox3Kochi: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: VOX.paper }}>
    <CollageBoard cam={CAM}>
      <PaperBG src={asset('paper.png')} w={W} h={H} />

      <Scene from={0} to={155}>
        <SerifStatement x={540} y={420} w={940} at={-60} size={96} words={TITLE} />
        <Cutout src={asset('boats.png')} x={540} y={1000} w={820} at={0} enter="none" rotate={-3} depth={0.08} shadow={3} />
        <LabelChip x={540} y={690} at={85} text="One city lost, one city born" kicker="1341" accent={VOX.red} size={32} />
      </Scene>

      <Scene from={138} to={332}>
        <Layer x={540} y={960} w={1000} enter="fade" drift={0}>
          <Img src={asset('map.jpg')} style={{ width: '100%', display: 'block', filter: 'saturate(0.8) brightness(1.08)' }} />
        </Layer>
      </Scene>
      <Scene from={198} to={325}>
        <LabelChip x={OLD.x + 100} y={OLD.y - 62} text="Muziris" kicker="pepper port" accent={VOX.red} size={21} depth={0} />
        <SketchArrow id="old" d={`M ${OLD.x + 34} ${OLD.y - 40} Q ${OLD.x + 10} ${OLD.y - 28} ${OLD.x} ${OLD.y - 6}`} vb={{ w: W, h: H }} at={8} dur={12} color={VOX.red} width={3} />
        <Sequence from={79} layout="none">
          <Cutout src={asset('pepper.png')} x={OLD.x - 150} y={OLD.y + 20} w={200} enter="pop" depth={0.05} sticker={3} />
        </Sequence>
      </Scene>

      <Scene from={322} to={628}>
        <ArchivalPhoto src={asset('papyrus.jpg')} x={370} y={690} w={600} at={6} rotate={-3} treatment="none" caption="Muziris papyrus, 2nd century" />
        <ArchivalPhoto src={asset('romanship.png')} x={800} y={580} w={430} at={90} enter="slide-r" rotate={4} treatment="none" caption="Merchant ship, 2nd century" z={2} />
        <SerifStatement x={540} y={1170} w={960} at={150} size={82} backing z={3} words={[{ t: '9 million', hl: true }, { t: 'sesterces' }]} />
        <Sequence from={222} layout="none"><TaxBar at={28} /></Sequence>
      </Scene>

      <Scene from={622} to={762}>
        <VideoPrint src={asset('river.mp4')} x={540} y={880} w={920} caption="Backwaters in Kerala today, filmed by drone" />
        <SerifStatement x={540} y={330} w={700} at={31} size={150} backing words={[{ t: '1341', hl: true }]} />
      </Scene>

      <Scene from={745} to={1045}>
        <Layer x={540} y={960} w={1000} enter="fade" drift={0}>
          <Img src={asset('map.jpg')} style={{ width: '100%', display: 'block', filter: 'saturate(0.8) brightness(1.08)' }} />
        </Layer>
      </Scene>
      <Scene from={765} to={835}>
        {[0, 1, 2].map((i) => (
          <SketchArrow key={i} id={`w${i}`} d={`M ${OLD.x + 130} ${OLD.y + 4 + i * 13} Q ${OLD.x + 70} ${OLD.y - 12 + i * 13} ${OLD.x + 10} ${OLD.y + i * 8}`} vb={{ w: W, h: H }} at={i * 5} dur={18} color={VOX.teal} width={5} />
        ))}
      </Scene>
      <Scene from={820} to={1030}>
        <RubberStamp text="Silted up" x={OLD.x - 10} y={OLD.y - 40} at={17} size={24} rotate={-8} depth={0} />
        <LabelChip x={OLD.x + 100} y={OLD.y - 62} text="Muziris" kicker="old harbour" accent={VOX.red} size={19} depth={0} />
        <Sequence from={128} layout="none">
          <LabelChip x={NEW.x + 110} y={NEW.y + 62} text="A new harbour" kicker="further south" accent={VOX.teal} size={18} rotate={1.5} depth={0} />
          <SketchArrow id="new" d={`M ${NEW.x + 30} ${NEW.y + 46} Q ${NEW.x + 8} ${NEW.y + 34} ${NEW.x + 2} ${NEW.y + 8}`} vb={{ w: W, h: H }} at={6} dur={12} color={VOX.teal} width={3} />
        </Sequence>
      </Scene>

      <Scene from={1035} to={1325}>
        <ArchivalPhoto src={asset('cochin1663.jpg')} x={540} y={830} w={900} rotate={-2} depth={0.05} caption="Cochin in 1663, Dutch engraving" />
      </Scene>
      <Scene from={1084} to={1162}>
        <SerifStatement x={540} y={330} w={900} at={20} size={110} backing words={[{ t: 'Kochi', hl: true }]} />
      </Scene>
      <Scene from={1159} to={1325}>
        <RubberStamp text="Unproven" x={540} y={800} at={101} size={96} z={5} />
        <SerifStatement x={540} y={330} w={960} at={6} size={74} backing words={[{ t: 'No' }, { t: 'eyewitness', hl: true }, { t: 'account' }]} />
      </Scene>

      <Scene from={1315} to={1412}>
        <ArchivalPhoto src={asset('nets.jpg')} x={540} y={880} w={960} rotate={1.5} treatment="none" caption="Fort Kochi. Photo: Vyacheslav Argenberg, CC BY 4.0" />
      </Scene>

      <Scene from={1404} to={1665}>
        <ArchivalPhoto src={asset('sat_feb.jpg')} x={285} y={900} w={490} at={4} enter="slide-l" rotate={-1.5} treatment="none" caption="6 February 2018" />
        <ArchivalPhoto src={asset('sat_aug.jpg')} x={795} y={900} w={490} at={43} enter="slide-r" rotate={1.5} treatment="none" caption="22 August 2018" />
        <SerifStatement x={540} y={370} w={980} at={68} size={80} backing words={[{ t: 'Worst' }, { t: 'flood' }, { t: 'since' }, { t: '1924', hl: true }]} />
        <LabelChip x={540} y={1330} at={100} text="NASA Earth Observatory / Copernicus" kicker="Seen from space" accent={VOX.teal} size={28} />
        <SketchArrow id="lake" d="M 560 1010 Q 620 900 715 905" vb={{ w: W, h: H }} at={189} dur={16} color={VOX.red} width={8} />
      </Scene>

      <Scene from={1658} to={1885}>
        <ArchivalPhoto src={asset('terminal.jpg')} x={540} y={640} w={860} rotate={-1.5} treatment="none" caption="Kochi container terminal. Photo: BgbwikiV4, CC BY 4.0" />
        <Sequence from={70} layout="none"><PortBars at={20} /></Sequence>
      </Scene>

      <Scene from={1876} to={1972}>
        <VideoPrint src={asset('boats.mp4')} x={540} y={900} w={960} caption="Kerala's fishing boats, filmed by drone" rotate={1.5} />
      </Scene>
      <Sequence from={1962} layout="none">
        <SerifStatement x={540} y={420} w={940} at={4} size={96} words={TITLE} />
        <Cutout src={asset('boats.png')} x={540} y={1000} w={820} at={2} rotate={-3} depth={0.08} shadow={3} />
      </Sequence>
    </CollageBoard>
    <Grain opacity={0.055} />
    <Captions lines={VO} y={1500} size={56} plate />
  </AbsoluteFill>
);

export default Vox3Kochi;
