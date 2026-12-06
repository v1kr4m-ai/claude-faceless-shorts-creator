// 3D scenario explainer ("what to do if…" Shorts): one mannequin character acts each line of the narration in a
// lit low-poly world, the camera cuts between angles (POV, wide, side, close, top-down, low, from afar), and bold
// overlays land on the exact spoken word (headline, numbered step, don't, label with a leader line, meter, measure,
// clock). One word of caption at a time. Everything is a pure function of the frame (deterministic renders).
// Props come from Video Studio's scenario_service.py; rendered by scripts/render-3d.mjs <props> <out> Scenario3D.
import React, { useMemo } from 'react';
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { loadFont } from '@remotion/fonts';

const FONT = 'Archivo Black';
loadFont({ family: FONT, url: staticFile('fonts/ArchivoBlack-400.ttf'), weight: '400' });

export type World = 'beach' | 'ocean' | 'city' | 'forest' | 'desert' | 'snow' | 'room' | 'stage';
export type Cam = 'pov' | 'wide' | 'side' | 'close' | 'top' | 'low' | 'far';
export type Act = 'stand' | 'walk' | 'run' | 'swim' | 'float' | 'tread' | 'wave' | 'flail' | 'crouch' | 'sit' | 'lie' | 'point' | 'fall';
export type Dir = 'out' | 'in' | 'left' | 'right';
export type Overlay = { kind: 'head' | 'danger' | 'calm' | 'step' | 'dont' | 'label' | 'meter' | 'measure' | 'clock'; text: string; at: number };
export type Shot = { from: number; dur: number; world: World; cam: Cam; act: Act; arrows?: Dir | ''; overlays: Overlay[] };
export type Word = { w: string; s: number; e: number };
export type ScenarioProps = { shots: Shot[]; words: Word[]; frames: number; width: number; height: number; suit?: string };

const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const S = Math.sin;
const PI = Math.PI;

type W = { sky: [string, string]; ground: string; water?: boolean; shore?: boolean; deep?: boolean };
const WORLDS: Record<World, W> = {
  beach: { sky: ['#1b5aa8', '#c4dcef'], ground: '#dcc8a0', water: true, shore: true },
  ocean: { sky: ['#1b5aa8', '#c4dcef'], ground: '#0d4560', water: true, deep: true },
  city: { sky: ['#3a6db0', '#dbe5ee'], ground: '#6f737b' },
  forest: { sky: ['#3574b5', '#d3e6e6'], ground: '#55703a' },
  desert: { sky: ['#3a83c8', '#f3dfba'], ground: '#d9b57c' },
  snow: { sky: ['#5682b6', '#eaf0f6'], ground: '#eef3f8' },
  room: { sky: ['#e9e2d6', '#e9e2d6'], ground: '#9c7652' },
  stage: { sky: ['#1e6aa2', '#2d8cc0'], ground: '#2a85bb' },
};

// ---------------- the character ----------------

type Pose = { y: number; rx: number; ry: number; rz: number; spine: number; head: number;
  ls: [number, number]; rs: [number, number]; le: number; re: number; lh: [number, number]; rh: [number, number]; lk: number; rk: number };

const BASE: Pose = { y: 0.95, rx: 0, ry: 0, rz: 0, spine: 0, head: 0, ls: [0, 0.12], rs: [0, -0.12], le: -0.15, re: -0.15,
  lh: [0, 0.03], rh: [0, -0.03], lk: 0.05, rk: 0.05 };

// act -> joint angles at global time T (seconds) and shot-local time lt. Arm forward = -x, knee bend = +x,
// left limbs sit on +x and raise outward with +z (the character faces +z).
function pose(act: Act, T: number, lt: number, w: W): Pose {
  const water = !!w.water;
  const deep = !!w.deep;
  if (deep && (act === 'stand' || act === 'walk' || act === 'run' || act === 'crouch' || act === 'sit')) act = 'tread';
  const p: Pose = { ...BASE, ls: [...BASE.ls], rs: [...BASE.rs], lh: [...BASE.lh], rh: [...BASE.rh] };
  const groundHips = water ? 0 : 0.95;  // in shallow water the feet are on the sea bed: waist deep
  p.y = groundHips + 0.012 * S(T * 2.2);
  p.spine = 0.02 * S(T * 2.2);
  const treadY = -0.72 + 0.05 * S(T * 3);
  switch (act) {
    case 'walk': case 'run': {
      const run = act === 'run';
      const ph = T * 2 * PI * (run ? 1.45 : 0.95);
      const a = run ? 0.85 : 0.42;
      p.lh[0] = -a * S(ph); p.rh[0] = a * S(ph);
      p.lk = 0.15 + (run ? 1.3 : 0.6) * Math.max(0, S(ph + PI * 0.5));
      p.rk = 0.15 + (run ? 1.3 : 0.6) * Math.max(0, S(ph + PI * 1.5));
      p.ls[0] = (run ? 0.8 : 0.38) * S(ph); p.rs[0] = -(run ? 0.8 : 0.38) * S(ph);
      p.le = p.re = run ? -1.4 : -0.3;
      p.spine = run ? 0.28 : 0.05;
      p.y += (run ? 0.07 : 0.03) * Math.abs(S(ph));
      break;
    }
    case 'swim': {
      const ph = T * 2 * PI * 0.75;
      p.y = water ? -0.08 : 0.25; p.rx = PI / 2; p.ry = 0.35 * S(ph);
      p.ls = [ph % (2 * PI), 0.15]; p.rs = [(ph + PI) % (2 * PI), -0.15]; p.le = p.re = -0.25;
      p.lh[0] = 0.25 * S(ph * 3); p.rh[0] = -0.25 * S(ph * 3); p.lk = p.rk = 0.2; p.head = -0.35;
      break;
    }
    case 'float': case 'lie': {
      const fl = act === 'float';
      p.y = water ? -0.04 + 0.035 * S(T * 1.4) : 0.13; p.rx = -PI / 2; p.rz = fl ? 0.04 * S(T * 1.1) : 0;
      p.ls = [0, fl ? 1.35 + 0.08 * S(T * 1.4) : 0.15]; p.rs = [0, fl ? -1.35 - 0.08 * S(T * 1.4) : -0.15];
      p.le = p.re = -0.1; p.lh = [0, fl ? 0.32 : 0.05]; p.rh = [0, fl ? -0.32 : -0.05]; p.lk = p.rk = 0.08;
      break;
    }
    case 'tread': case 'flail': {
      p.y = water ? treadY : groundHips;
      if (act === 'tread') {
        p.ls = [-0.35, 0.75 + 0.3 * S(T * 4)]; p.rs = [-0.35, -0.75 - 0.3 * S(T * 4)]; p.le = p.re = -0.6;
        p.lh[0] = -0.45 + 0.4 * S(T * 3); p.rh[0] = -0.45 + 0.4 * S(T * 3 + PI);
        p.lk = 0.8 + 0.4 * S(T * 3 + 1); p.rk = 0.8 + 0.4 * S(T * 3 + 1 + PI);
      } else {
        p.ls = [-1.6 + 1.3 * S(T * 7), 1.0 + 0.7 * S(T * 5)]; p.rs = [-1.6 + 1.3 * S(T * 7 + 2), -1.0 - 0.7 * S(T * 5 + 1)];
        p.le = -0.4 + 0.3 * S(T * 6); p.re = -0.4 + 0.3 * S(T * 6 + 1); p.head = -0.25 + 0.15 * S(T * 6);
        p.lh[0] = -0.6 + 0.5 * S(T * 6); p.rh[0] = -0.6 + 0.5 * S(T * 6 + PI); p.lk = p.rk = 0.9; p.spine = -0.1;
      }
      break;
    }
    case 'wave': {
      p.y = water ? treadY : groundHips;
      p.ls = [-0.35, 0.75 + 0.3 * S(T * 4)]; p.le = -0.6;
      p.rs = [0, -2.75 + 0.3 * S(T * 8)]; p.re = -0.15 * S(T * 8);
      if (water) { p.lh[0] = -0.45 + 0.4 * S(T * 3); p.rh[0] = -0.45 + 0.4 * S(T * 3 + PI); p.lk = p.rk = 0.8; }
      break;
    }
    case 'crouch':
      p.lh[0] = p.rh[0] = -1.35; p.lk = p.rk = 2.0; p.spine = 0.45; p.y = groundHips - 0.36;
      p.ls[0] = p.rs[0] = -0.7; p.le = p.re = -0.6;
      break;
    case 'sit':
      p.y = water ? -0.6 : 0.15; p.lh = [-1.5, 0.12]; p.rh = [-1.5, -0.12]; p.lk = p.rk = 0.25; p.spine = -0.12;
      p.ls = [0.5, 0.2]; p.rs = [0.5, -0.2]; p.le = p.re = 0;
      break;
    case 'point':
      p.rs = [-1.5, -0.05]; p.re = 0; p.head = -0.05;
      break;
    case 'fall': {
      const k = clamp01(lt / 0.9);
      const e = 1 - (1 - k) * (1 - k);
      p.rx = -e * PI / 2; p.y = groundHips - e * (water ? 0.9 : 0.8);
      p.ls = [-2.2 + 0.4 * S(T * 9), 0.6]; p.rs = [-2.2 + 0.4 * S(T * 9 + 1), -0.6]; p.lh[0] = -0.5 * e; p.rh[0] = -0.3 * e;
      break;
    }
    default: break;
  }
  return p;
}

const SKIN = '#dba383';
const Limb: React.FC<{ r: number; len: number; color: string }> = ({ r, len, color }) => (
  <mesh position={[0, -len / 2 - r * 0.4, 0]} castShadow>
    <capsuleGeometry args={[r, len, 6, 14]} />
    <meshStandardMaterial color={color} roughness={0.75} />
  </mesh>
);

const Character: React.FC<{ p: Pose; pos: THREE.Vector3; suit: string; hideHead?: boolean }> = ({ p, pos, suit, hideHead }) => {
  const arm = (side: 1 | -1, sh: [number, number], el: number) => (
    <group position={[0.215 * side, 0.5, 0]} rotation={[sh[0], 0, sh[1]]}>
      <Limb r={0.056} len={0.2} color={suit} />
      <group position={[0, -0.29, 0]} rotation={[el, 0, 0]}>
        <Limb r={0.05} len={0.18} color={suit} />
        <mesh position={[0, -0.29, 0]} castShadow><sphereGeometry args={[0.052, 14, 10]} /><meshStandardMaterial color={SKIN} roughness={0.6} /></mesh>
      </group>
    </group>
  );
  const leg = (side: 1 | -1, hip: [number, number], kn: number) => (
    <group position={[0.1 * side, -0.02, 0]} rotation={[hip[0], 0, hip[1]]}>
      <Limb r={0.078} len={0.29} color={suit} />
      <group position={[0, -0.45, 0]} rotation={[kn, 0, 0]}>
        <Limb r={0.062} len={0.3} color={suit} />
        <mesh position={[0, -0.47, 0.05]} castShadow><boxGeometry args={[0.1, 0.07, 0.24]} /><meshStandardMaterial color="#2b2b30" roughness={0.6} /></mesh>
      </group>
    </group>
  );
  return (
    <group position={[pos.x, pos.y, pos.z]}>
      <group rotation={[p.rx, p.ry, p.rz]}>
        <mesh position={[0, 0.02, 0]} castShadow scale={[1.25, 0.8, 0.85]}><sphereGeometry args={[0.135, 18, 12]} /><meshStandardMaterial color={suit} roughness={0.75} /></mesh>
        {leg(1, p.lh, p.lk)}
        {leg(-1, p.rh, p.rk)}
        <group position={[0, 0.04, 0]} rotation={[p.spine, 0, 0]}>
          <mesh position={[0, 0.3, 0]} castShadow scale={[1.18, 1, 0.78]}><capsuleGeometry args={[0.16, 0.3, 6, 16]} /><meshStandardMaterial color={suit} roughness={0.75} /></mesh>
          <mesh position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.05, 0.055, 0.09, 12]} /><meshStandardMaterial color={SKIN} roughness={0.6} /></mesh>
          {!hideHead && <group position={[0, 0.62, 0]} rotation={[p.head, 0, 0]}>
            <mesh position={[0, 0.12, 0]} castShadow scale={[0.92, 1.08, 1]}><sphereGeometry args={[0.115, 24, 18]} /><meshStandardMaterial color={SKIN} roughness={0.55} /></mesh>
            <mesh position={[0, 0.15, -0.012]} rotation={[-0.35, 0, 0]} scale={[0.96, 1, 1.02]}>
              <sphereGeometry args={[0.122, 24, 16, 0, 2 * PI, 0, PI * 0.5]} /><meshStandardMaterial color="#3b2618" roughness={0.9} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[0.04 * s, 0.135, 0.103]}><sphereGeometry args={[0.013, 8, 6]} /><meshStandardMaterial color="#1c1410" /></mesh>)}
            <mesh position={[0, 0.105, 0.112]}><sphereGeometry args={[0.016, 8, 6]} /><meshStandardMaterial color={SKIN} /></mesh>
          </group>}
          {arm(1, p.ls, p.le)}
          {arm(-1, p.rs, p.re)}
        </group>
      </group>
    </group>
  );
};

// where the character is: worlds keep them near the origin, walking / running / swimming carries them toward +z
function place(act: Act, lt: number, p: Pose): THREE.Vector3 {
  const speed = act === 'run' ? 3.2 : act === 'walk' ? 1.2 : act === 'swim' ? 0.7 : 0;
  return new THREE.Vector3(0, p.y, speed * lt - (speed ? 1.5 : 0));
}

// ---------------- cameras ----------------

type CamPose = { pos: THREE.Vector3; target: THREE.Vector3; up: THREE.Vector3; fov: number };
function camFor(cam: Cam, C: THREE.Vector3, horizontal: number, lt: number, w: W): CamPose {
  const up = new THREE.Vector3(0, 1, 0);
  // horizontal: 0 upright, 1 prone (head toward +z), -1 on the back (head toward -z)
  const body = C.clone().add(new THREE.Vector3(0, horizontal ? 0 : 0.45, horizontal * 0.3));
  const head = C.clone().add(new THREE.Vector3(0, horizontal ? 0.1 : 0.75, horizontal * 0.6));
  let pos: THREE.Vector3, target = body, fov = 45;
  switch (cam) {
    case 'pov':  // upright in water: over the shoulder at water level (a true POV there shows only sea)
      if (w.water && !horizontal) { pos = head.clone().add(new THREE.Vector3(0.35, 0.22, -1.0 + lt * 0.05)); target = head.clone().add(new THREE.Vector3(0, -0.15, 3)); fov = 62; break; }
      pos = head.clone().add(new THREE.Vector3(0, 0.05, 0.22)); target = pos.clone().add(new THREE.Vector3(0, -0.5 + lt * 0.02, 1)); fov = 72; break;
    case 'side': pos = body.clone().add(new THREE.Vector3(5.2, 0.7, 1.4 - lt * 0.18)); fov = 38; break;
    case 'close': pos = head.clone().add(new THREE.Vector3(0.5, horizontal ? 1.1 : 0.15, 2.0 - lt * 0.1)); target = head; fov = 34; break;
    case 'top': pos = C.clone().add(new THREE.Vector3(0, 10.5 - lt * 0.3, 0)); up.set(0, 0, -1); fov = 48; target = C.clone(); break;
    case 'low': pos = body.clone().add(new THREE.Vector3(1.4, -0.6, 3.2 - lt * 0.12)); target = head; fov = 46; break;
    case 'far': pos = C.clone().add(new THREE.Vector3(2.5, 2.1, 15 - lt * 0.35)); fov = 28; break;
    default: { const a = 0.45 + lt * 0.035; pos = body.clone().add(new THREE.Vector3(Math.sin(a) * 9, 3.1, Math.cos(a) * 9)); fov = 44; }
  }
  if (w.water && cam !== 'top') pos.y = Math.max(pos.y, 0.3);
  if (!w.water) pos.y = Math.max(pos.y, 0.25);
  return { pos, target, up, fov };
}

const CameraRig: React.FC<{ c: CamPose }> = ({ c }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.fov = c.fov; camera.near = 0.05; camera.far = 900;
  camera.position.copy(c.pos); camera.up.copy(c.up); camera.lookAt(c.target);
  camera.updateProjectionMatrix();
  return null;
};

function project(c: CamPose, pt: THREE.Vector3, width: number, height: number): [number, number] {
  const cam = new THREE.PerspectiveCamera(c.fov, width / height, 0.05, 900);
  cam.position.copy(c.pos); cam.up.copy(c.up); cam.lookAt(c.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const v = pt.clone().project(cam);
  return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height];
}

// ---------------- worlds ----------------

const Sky: React.FC<{ top: string; bottom: string }> = ({ top, bottom }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vp; void main(){ float h = clamp(vp.y*1.6, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.7)), 1.0); }',
  }), [top, bottom]);
  return <mesh material={mat}><sphereGeometry args={[800, 32, 16]} /></mesh>;
};

const Tree: React.FC<{ x: number; z: number; s: number; snow?: boolean }> = ({ x, z, s, snow }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.12, 0.18, 1.6, 8]} /><meshStandardMaterial color="#5b3d26" /></mesh>
    <mesh position={[0, 2.2, 0]} castShadow><coneGeometry args={[1.1, 2.2, 9]} /><meshStandardMaterial color={snow ? '#d9e6e8' : '#2f5b2a'} flatShading /></mesh>
    <mesh position={[0, 3.2, 0]} castShadow><coneGeometry args={[0.8, 1.7, 9]} /><meshStandardMaterial color={snow ? '#eef5f6' : '#376a30'} flatShading /></mesh>
  </group>
);

const Palm: React.FC<{ x: number; z: number; s: number; lean: number }> = ({ x, z, s, lean }) => (
  <group position={[x, 0.15, z]} scale={s} rotation={[0, 0, lean]}>
    <mesh position={[0, 2, 0]} castShadow><cylinderGeometry args={[0.1, 0.16, 4, 8]} /><meshStandardMaterial color="#7a5a3c" /></mesh>
    {Array.from({ length: 7 }, (_, i) => (
      <mesh key={i} position={[0, 4, 0]} rotation={[0.9, (i / 7) * 2 * PI, 0]} castShadow>
        <boxGeometry args={[0.35, 0.04, 2.2]} /><meshStandardMaterial color="#3e6b2c" />
      </mesh>
    ))}
  </group>
);

const Rock: React.FC<{ p: [number, number, number]; s: [number, number, number]; c?: string }> = ({ p, s, c = '#9a8466' }) => (
  <mesh position={p} scale={s}><dodecahedronGeometry args={[1, 1]} /><meshStandardMaterial color={c} flatShading roughness={1} /></mesh>
);

const Scenery: React.FC<{ world: World }> = React.memo(({ world }) => {
  const w = WORLDS[world];
  const r = rand(world.length * 97 + 13);
  const ground = (y: number, c: string) => (
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, y, -100]} receiveShadow><planeGeometry args={[900, 900]} /><meshStandardMaterial color={c} roughness={1} /></mesh>
  );
  if (world === 'beach') return (<>
    {ground(-0.95, '#e6d6b0')}
    <mesh position={[0, -0.4, 40]} receiveShadow rotation={[-0.025, 0, 0]}><boxGeometry args={[400, 1.1, 60]} /><meshStandardMaterial color={w.ground} roughness={1} /></mesh>
    {Array.from({ length: 16 }, (_, i) => <Palm key={i} x={-30 + i * 4 + r() * 2} z={18 + r() * 8} s={0.8 + r() * 0.5} lean={(r() - 0.5) * 0.25} />)}
    {[-9, -3, 4, 11].map((x, i) => (
      <group key={x} position={[x, 0.15, 14 + (i % 2) * 2]}>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.03, 0.03, 1.8, 6]} /><meshStandardMaterial color="#ddd" /></mesh>
        <mesh position={[0, 1.8, 0]} castShadow><coneGeometry args={[1, 0.4, 12]} /><meshStandardMaterial color={['#2bb3b0', '#f2c230', '#e9573f', '#2bb3b0'][i]} /></mesh>
      </group>
    ))}
    <group position={[6, 0.15, 16]}>
      {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z], i) => <mesh key={i} position={[x, 1.2, z]}><boxGeometry args={[0.1, 2.4, 0.1]} /><meshStandardMaterial color="#eee" /></mesh>)}
      <mesh position={[0, 2.9, 0]} castShadow><boxGeometry args={[1.8, 1.1, 1.6]} /><meshStandardMaterial color="#f4f1ea" /></mesh>
      <mesh position={[0, 3.6, 0]}><boxGeometry args={[2.1, 0.12, 1.9]} /><meshStandardMaterial color="#e2483a" /></mesh>
      <mesh position={[0.9, 4.4, 0]}><boxGeometry args={[0.6, 0.35, 0.02]} /><meshStandardMaterial color="#e2483a" /></mesh>
    </group>
    <Rock p={[-120, 0, -240]} s={[70, 26, 30]} /><Rock p={[-70, 0, -250]} s={[40, 14, 24]} /><Rock p={[-150, 9, -230]} s={[30, 12, 20]} c="#4f6e3b" />
  </>);
  if (world === 'ocean') return (<>{ground(-9, '#0b3a52')}<Rock p={[90, 0, -320]} s={[60, 18, 30]} /><Rock p={[60, 6, -330]} s={[30, 10, 20]} c="#4f6e3b" /></>);
  if (world === 'city') return (<>
    {ground(0, '#3c3f45')}
    {[-4.2, 4.2].map((x) => <mesh key={x} position={[x, 0.08, -60]} receiveShadow><boxGeometry args={[2.4, 0.16, 300]} /><meshStandardMaterial color="#a9a9a4" /></mesh>)}
    {Array.from({ length: 24 }, (_, i) => <mesh key={`l${i}`} position={[0, 0.01, 20 - i * 6]} rotation={[-PI / 2, 0, 0]}><planeGeometry args={[0.18, 2.4]} /><meshStandardMaterial color="#e8e2c8" /></mesh>)}
    {Array.from({ length: 44 }, (_, i) => {
      const side = i % 2 ? 1 : -1, h = 6 + r() * 26, wd = 5 + r() * 4;
      return <mesh key={i} position={[side * (8.5 + wd / 2), h / 2, 20 - Math.floor(i / 2) * 9]} castShadow receiveShadow>
        <boxGeometry args={[wd, h, 7.5]} /><meshStandardMaterial color={['#c9c2b6', '#8f9aa6', '#b08a72', '#d9d4ca', '#6e7b88'][i % 5]} roughness={0.85} /></mesh>;
    })}
  </>);
  if (world === 'forest' || world === 'snow') return (<>
    {ground(0, w.ground)}
    {Array.from({ length: 90 }, (_, i) => {
      const a = r() * 2 * PI, d = 5 + r() * 45;
      return <Tree key={i} x={Math.cos(a) * d} z={Math.sin(a) * d - 8} s={0.8 + r() * 0.9} snow={world === 'snow'} />;
    })}
    {world === 'snow' && [[-80, -200], [10, -260], [110, -220]].map(([x, z], i) => (
      <mesh key={i} position={[x, 25, z]}><coneGeometry args={[60, 60, 7]} /><meshStandardMaterial color="#f4f7fb" flatShading /></mesh>))}
  </>);
  if (world === 'desert') return (<>
    {ground(0, w.ground)}
    {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[(r() - 0.5) * 160, -2, -20 - r() * 150]} scale={[18 + r() * 20, 5 + r() * 4, 14]}>
      <sphereGeometry args={[1, 24, 12]} /><meshStandardMaterial color="#d6ad70" roughness={1} /></mesh>)}
    {Array.from({ length: 12 }, (_, i) => <group key={`c${i}`} position={[(r() - 0.5) * 40, 0, -4 - r() * 40]}>
      <mesh position={[0, 1.1, 0]} castShadow><capsuleGeometry args={[0.22, 1.8, 4, 10]} /><meshStandardMaterial color="#4c7a3a" /></mesh>
      <mesh position={[0.35, 1.3, 0]} rotation={[0, 0, -0.5]} castShadow><capsuleGeometry args={[0.13, 0.6, 4, 8]} /><meshStandardMaterial color="#4c7a3a" /></mesh>
    </group>)}
  </>);
  if (world === 'room') return (<>
    {ground(0, w.ground)}
    <mesh position={[0, 2.5, -4]} receiveShadow><boxGeometry args={[14, 5, 0.2]} /><meshStandardMaterial color="#e6ddcf" /></mesh>
    <mesh position={[-6, 2.5, 1]} receiveShadow><boxGeometry args={[0.2, 5, 14]} /><meshStandardMaterial color="#ddd3c3" /></mesh>
    <mesh position={[2.5, 2.6, -3.88]}><planeGeometry args={[2.4, 1.8]} /><meshBasicMaterial color="#bfe0f5" /></mesh>
    <group position={[-3, 0, -2.6]}>
      <mesh position={[0, 0.35, 0]} castShadow><boxGeometry args={[2.6, 0.7, 1]} /><meshStandardMaterial color="#5a6f8c" /></mesh>
      <mesh position={[0, 0.85, -0.4]} castShadow><boxGeometry args={[2.6, 0.9, 0.25]} /><meshStandardMaterial color="#5a6f8c" /></mesh>
    </group>
    <mesh position={[2.6, 0.4, -1.5]} castShadow><boxGeometry args={[1.4, 0.8, 0.8]} /><meshStandardMaterial color="#7a5638" /></mesh>
  </>);
  return ground(0, w.ground);  // stage: endless coloured floor that melts into the backdrop
});

const Water: React.FC<{ T: number; deep?: boolean }> = ({ T, deep }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(500, 500, 120, 120), []);
  const pa = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i);
    pa.setZ(i, S(x * 0.35 + T * 1.6) * 0.03 + S(y * 0.5 - T * 2.1) * 0.045 + S((x + y) * 1.3 + T * 3) * 0.012);
  }
  pa.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} rotation={[-PI / 2, 0, 0]} position={[0, 0, -230]}>
      <meshStandardMaterial color={deep ? '#1d76a6' : '#2a8fc6'} transparent opacity={deep ? 0.66 : 0.5} roughness={0.08} metalness={0.2} depthWrite={false} />
    </mesh>
  );
};

// white foam bands rolling to the shore; a rip leaves a calm dark gap in them
const Foam: React.FC<{ T: number; rip: boolean }> = ({ T, rip }) => {
  const r = rand(5);
  const bands = Array.from({ length: 7 }, (_, i) => -4 - i * 5 + ((T * 1.4) % 5));
  return (<>
    {rip && <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.02, -20]}><planeGeometry args={[4.6, 52]} /><meshBasicMaterial color="#0f3d5c" transparent opacity={0.28} depthWrite={false} /></mesh>}
    {bands.map((z, i) => {
      const op = 0.55 * clamp01((z + 34) / 10) * clamp01((6 - z) / 3);
      // broken, uneven patches of foam (not clean stripes); a rip channel stays clear
      return Array.from({ length: 26 }, (_, k) => {
        const x = -24 + k * 1.85 + (r() - 0.5) * 1.2;
        if (rip && Math.abs(x) < 2.6) return null;
        return <mesh key={`${i}-${k}`} rotation={[-PI / 2, 0, r() * 0.3 - 0.15]} position={[x, 0.035, z + (r() - 0.5) * 0.7]} scale={[0.7 + r() * 1.1, 0.16 + r() * 0.22, 1]}>
          <circleGeometry args={[1, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={op * (0.5 + r() * 0.5)} depthWrite={false} />
        </mesh>;
      });
    })}
  </>);
};

// open sea: scattered small whitecaps that drift and fade, so deep water never reads as a flat sheet
const Whitecaps: React.FC<{ T: number }> = ({ T }) => {
  const r = rand(17);
  return (<>{Array.from({ length: 140 }, (_, i) => {
    const x = (r() - 0.5) * 70, z = 8 - r() * 90, ph = r() * 6, life = (T * 0.35 + ph) % 1;
    return <mesh key={i} rotation={[-PI / 2, 0, r() * PI]} position={[x, 0.05, z + T * 0.6 % 2]} scale={[0.25 + r() * 0.45, 0.05 + r() * 0.07, 1]}>
      <circleGeometry args={[1, 9]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4 * Math.sin(life * PI)} depthWrite={false} />
    </mesh>;
  })}</>);
};

const ARROW = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.12, -0.5); s.lineTo(0.12, -0.5); s.lineTo(0.12, 0.05); s.lineTo(0.32, 0.05); s.lineTo(0, 0.5); s.lineTo(-0.32, 0.05); s.lineTo(-0.12, 0.05); s.closePath();
  return new THREE.ShapeGeometry(s);
})();

// flow arrows on the water / ground, moving the way the narration says things move
const Arrows: React.FC<{ dir: Dir; C: THREE.Vector3; T: number; y: number }> = ({ dir, C, T, y }) => {
  const v = { out: [0, -1], in: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  const ang = Math.atan2(-v[0], -v[1]);  // shape points +y; on the floor that is -z
  const span = 14, gap = 2.2;
  const lanes = dir === 'out' || dir === 'in' ? [0] : [-1.5, 1.5];
  return (<>
    {lanes.flatMap((lane) => Array.from({ length: Math.ceil(span / gap) }, (_, i) => {
      const d = ((i * gap + T * 1.8) % span) - span / 2;
      const op = 0.9 * clamp01(1 - Math.abs(d) / (span / 2)) * 1.4;
      const x = C.x + v[0] * d + (v[0] ? 0 : lane), z = C.z + v[1] * d + (v[1] ? 0 : lane);
      return <mesh key={`${lane}-${i}`} geometry={ARROW} position={[x, y, z]} rotation={[-PI / 2, 0, ang]} scale={0.9}>
        <meshBasicMaterial color="#ffb36b" transparent opacity={Math.min(0.9, op)} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>;
    }))}
  </>);
};

// ---------------- 2D overlays ----------------

const outline = (r: number, c = '#121212') => Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * 2 * PI;
  return `${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 ${c}`;
}).join(',') + `, 0 ${r + 4}px ${r * 2}px rgba(0,0,0,.35)`;

const TONE = { head: '#ffd23a', danger: '#ff4b2b', calm: '#55b8ff' } as const;

const Badge: React.FC<{ good: boolean; size: number }> = ({ good, size }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{ flex: 'none', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.4))' }}>
    <circle cx="20" cy="20" r="18" fill={good ? '#2fbf57' : '#e8402c'} stroke="#fff" strokeWidth="3" />
    {good ? <path d="M11 20.5l6 6 12-13" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      : <path d="M13 13l14 14M27 13L13 27" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />}
  </svg>
);

const OverlayView: React.FC<{ o: Overlay; frame: number; end: number; anchor: [number, number]; W: number; H: number }> = ({ o, frame, end, anchor, W, H }) => {
  const { fps } = useVideoConfig();
  const k = spring({ frame: frame - o.at, fps, config: { damping: 11, stiffness: 190, mass: 0.7 } });
  const op = clamp01((frame - o.at) / 3);
  const u = W / 1080;
  const text = o.text.toUpperCase();
  if (o.kind === 'head' || o.kind === 'danger' || o.kind === 'calm') {
    const size = (text.length > 14 ? 84 : text.length > 9 ? 100 : 118) * u;
    return <div style={{ position: 'absolute', top: H * 0.085, width: '100%', textAlign: 'center', opacity: op, transform: `scale(${0.55 + 0.45 * k})`,
      fontFamily: FONT, fontSize: size, color: TONE[o.kind], textShadow: outline(7 * u), letterSpacing: 1 * u, lineHeight: 1.05, padding: `0 ${40 * u}px` }}>{text}</div>;
  }
  if (o.kind === 'step' || o.kind === 'dont') {
    return <div style={{ position: 'absolute', top: H * 0.19, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 18 * u,
      opacity: op, transform: `translateX(${(1 - k) * -60 * u}px)` }}>
      <Badge good={o.kind === 'step'} size={72 * u} />
      <span style={{ fontFamily: FONT, fontSize: (text.length > 18 ? 54 : 64) * u, color: '#fff', textShadow: outline(5 * u) }}>{text}</span>
    </div>;
  }
  if (o.kind === 'meter') {
    const left = 1 - clamp01((frame - o.at) / Math.max(1, end - o.at - 6));
    return <div style={{ position: 'absolute', top: H * 0.205, left: '50%', width: 420 * u, transform: `translateX(-50%) scale(${0.7 + 0.3 * k})`, opacity: op, textAlign: 'center' }}>
      <div style={{ fontFamily: FONT, fontSize: 30 * u, color: '#fff', textShadow: outline(3 * u), marginBottom: 10 * u }}>{text}</div>
      <div style={{ height: 34 * u, borderRadius: 20 * u, background: '#141414', border: `${4 * u}px solid #141414`, overflow: 'hidden' }}>
        <div style={{ width: `${Math.max(4, left * 100)}%`, height: '100%', borderRadius: 16 * u, background: left > 0.35 ? '#ff5a2c' : '#ff2b2b' }} /></div>
    </div>;
  }
  if (o.kind === 'clock') {
    const ang = (frame - o.at) * 9;
    return <div style={{ position: 'absolute', top: H * 0.27, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: op, transform: `scale(${0.6 + 0.4 * k})` }}>
      <svg width={130 * u} height={130 * u} viewBox="0 0 40 40" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,.4))' }}>
        <circle cx="20" cy="20" r="17" fill="#fff" stroke="#141414" strokeWidth="3" />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1="20" y1="5.5" x2="20" y2="7.5" stroke="#141414" strokeWidth="1.4" transform={`rotate(${i * 30} 20 20)`} />)}
        <line x1="20" y1="20" x2="20" y2="9" stroke="#e8402c" strokeWidth="2" strokeLinecap="round" transform={`rotate(${ang} 20 20)`} />
        <circle cx="20" cy="20" r="2" fill="#141414" />
      </svg>
      <div style={{ fontFamily: FONT, fontSize: 40 * u, color: TONE.head, textShadow: outline(4 * u), marginTop: 14 * u }}>{text}</div>
    </div>;
  }
  const [ax, ay] = anchor;
  if (o.kind === 'measure') {
    const y = Math.min(H * 0.6, Math.max(H * 0.3, ay));
    const half = W * 0.3 * k;
    return <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: op }}>
      <div style={{ position: 'absolute', left: W / 2 - half, top: y, width: half * 2, height: 9 * u, background: '#f6ebc8', boxShadow: '0 2px 6px rgba(0,0,0,.45)' }} />
      {[-1, 1].map((s) => <div key={s} style={{ position: 'absolute', left: W / 2 + s * half - 4.5 * u, top: y - 28 * u, width: 9 * u, height: 66 * u, background: '#f6ebc8', boxShadow: '0 2px 6px rgba(0,0,0,.45)' }} />)}
      <div style={{ position: 'absolute', top: y - 92 * u, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 52 * u, color: TONE.head, textShadow: outline(5 * u) }}>{text}</div>
    </div>;
  }
  // label: a tag up and to the side of the character, with a leader line down to them
  const side = ax > W * 0.55 ? -1 : 1;
  const tx = Math.min(W * 0.82, Math.max(W * 0.18, ax + side * 210 * u)), ty = Math.max(H * 0.14, ay - 300 * u);
  const ex = tx + (ax - tx) * k, ey = ty + 30 * u + (ay - ty - 30 * u) * k;
  return <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: op }}>
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      <line x1={tx} y1={ty + 30 * u} x2={ex} y2={ey} stroke="#141414" strokeWidth={8 * u} strokeLinecap="round" />
      <line x1={tx} y1={ty + 30 * u} x2={ex} y2={ey} stroke="#ff5a3a" strokeWidth={4 * u} strokeLinecap="round" />
      <circle cx={ex} cy={ey} r={9 * u} fill="#fff" stroke="#141414" strokeWidth={4 * u} />
    </svg>
    <div style={{ position: 'absolute', left: tx, top: ty - 22 * u, transform: `translateX(-50%) scale(${0.6 + 0.4 * k})`, fontFamily: FONT, fontSize: 46 * u,
      color: '#ff5a3a', textShadow: outline(4.5 * u, '#fff'), whiteSpace: 'nowrap' }}>{text}</div>
  </div>;
};

const Caption: React.FC<{ words: Word[]; frame: number; W: number; H: number }> = ({ words, frame, W, H }) => {
  let i = -1;
  for (let k = 0; k < words.length && words[k].s <= frame; k++) i = k;
  if (i < 0) return null;
  const w = words[i];
  const next = words[i + 1];
  if (frame > w.e + 10 && (!next || next.s > frame)) return null;
  const word = w.w.replace(/^[^\w']+|[^\w'%$]+$/g, '');
  if (!word) return null;
  const pop = interpolate(frame - w.s, [0, 3], [1.12, 1], { extrapolateRight: 'clamp' });
  const u = W / 1080;
  return <div style={{ position: 'absolute', top: H * 0.66, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 70 * u, color: '#fff',
    textShadow: outline(5.5 * u), transform: `scale(${pop})` }}>{word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()}</div>;
};

// ---------------- the composition ----------------

export const Scenario3D: React.FC<ScenarioProps> = ({ shots, words, suit = '#d9442b' }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const shot = [...shots].reverse().find((s) => s.from <= frame) ?? shots[0];
  const w = WORLDS[shot.world] ?? WORLDS.stage;
  const T = frame / fps, lt = (frame - shot.from) / fps;
  const p = pose(shot.act, T, lt, w);
  const C = place(shot.act, lt, p);
  const horizontal = p.rx > 0.8 ? 1 : p.rx < -0.8 ? -1 : 0;
  const cam = camFor(shot.cam, C, horizontal, lt, w);
  const anchor = project(cam, C.clone().add(new THREE.Vector3(0, horizontal ? 0.05 : 0.7, horizontal * 0.3)), width, height);
  const end = shot.from + shot.dur;
  const sun = C.clone().add(new THREE.Vector3(-8, 14, 6));
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.copy(C);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <ThreeCanvas width={width} height={height} shadows camera={{ fov: 45, near: 0.05, far: 900 }}>
        <CameraRig c={cam} />
        <Sky top={w.sky[0]} bottom={w.sky[1]} />
        <fog attach="fog" args={[w.sky[1], shot.world === 'stage' ? 18 : 60, shot.world === 'stage' ? 60 : 520]} />
        <hemisphereLight args={['#dceeff', '#8a7a62', shot.world === 'room' ? 1.1 : 0.85]} />
        <primitive object={target} />
        <directionalLight position={sun.toArray()} target={target} intensity={2.4} color="#fff3e2" castShadow
          shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12}
          shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-near={1} shadow-camera-far={60} shadow-bias={-0.0004} />
        <Scenery world={shot.world} />
        <Character p={p} pos={C} suit={suit} hideHead={shot.cam === 'pov' && (!w.water || horizontal !== 0)} />
        {w.water && <Water T={T} deep={w.deep} />}
        {w.water && !w.deep && <Foam T={T} rip={shot.arrows === 'out'} />}
        {w.deep && <Whitecaps T={T} />}
        {shot.arrows && <Arrows dir={shot.arrows} C={C} T={T} y={w.water ? 0.06 : 0.03} />}
      </ThreeCanvas>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.28))' }} />
      {shot.overlays.filter((o) => frame >= o.at).map((o, i) => <OverlayView key={i} o={o} frame={frame} end={end} anchor={anchor} W={width} H={height} />)}
      <Caption words={words} frame={frame} W={width} H={height} />
    </AbsoluteFill>
  );
};
