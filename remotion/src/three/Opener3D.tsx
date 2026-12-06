// Cinematic 3D opener for Video Studio: a camera flies through a lit world, then the title lands.
// Worlds: city (neon towers in fog), mountains (ridges at dawn), space (planet and stars), ocean (rolling waves).
// Rendered on the GPU through @remotion/three; everything is a pure function of the frame (deterministic).
import React, { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

export type OpenerProps = { title: string; subtitle?: string; world: 'city' | 'mountains' | 'space' | 'ocean'; color: string; seconds: number };

// small deterministic random, so every render of the same opener is identical
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const City: React.FC<{ t: number; color: string }> = ({ t, color }) => {
  const towers = useMemo(() => {
    const r = rand(7);
    return Array.from({ length: 140 }, () => {
      const side = r() < 0.5 ? -1 : 1;
      return { x: side * (6 + r() * 18), z: -10 - r() * 130, h: 3 + r() * 16, w: 1.2 + r() * 2.4, lit: r() };
    });
  }, []);
  return (
    <>
      <color attach="background" args={['#0a0f1e']} />
      <fog attach="fog" args={['#0a0f1e', 10, 90]} />
      <ambientLight intensity={0.25} />
      <pointLight position={[0, 6, -t * 40 - 10]} intensity={60} color={color} distance={40} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -60]}>
        <planeGeometry args={[60, 160]} />
        <meshStandardMaterial color="#0b0d14" metalness={0.8} roughness={0.25} />
      </mesh>
      {towers.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.w]} />
          <meshStandardMaterial color="#10131c" emissive={b.lit > 0.75 ? color : '#26324d'} emissiveIntensity={b.lit > 0.75 ? 0.45 : 0.12} />
        </mesh>
      ))}
    </>
  );
};

const Mountains: React.FC<{ t: number; color: string }> = ({ color }) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(200, 200, 160, 160);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const ridge = Math.abs(Math.sin(x * 0.05) * Math.cos(y * 0.04)) * 14 + Math.sin(x * 0.17 + y * 0.11) * 3 + Math.sin(x * 0.5) * Math.cos(y * 0.43);
      p.setZ(i, Math.max(0, ridge - (Math.abs(x) < 6 ? 8 : 0)));  // a valley for the camera to fly along
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <>
      <color attach="background" args={['#d9b48f']} />
      <fog attach="fog" args={['#d9b48f', 20, 140]} />
      <hemisphereLight args={['#ffd9b0', '#2a2f3a', 0.9]} />
      <directionalLight position={[-30, 20, -80]} intensity={2.2} color={color} />
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, -80]}>
        <meshStandardMaterial color="#5c6b5a" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[-20, 12, -170]}><sphereGeometry args={[8, 32, 32]} /><meshBasicMaterial color="#ffe6c0" /></mesh>
    </>
  );
};

const Space: React.FC<{ t: number; color: string }> = ({ t, color }) => {
  const stars = useMemo(() => {
    const r = rand(11), pos = new Float32Array(3000 * 3);
    for (let i = 0; i < pos.length; i += 3) { pos[i] = (r() - 0.5) * 300; pos[i + 1] = (r() - 0.5) * 300; pos[i + 2] = -r() * 300; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
  }, []);
  return (
    <>
      <ambientLight intensity={0.08} />
      <directionalLight position={[20, 10, 10]} intensity={2.5} color="#ffffff" />
      <points geometry={stars}><pointsMaterial size={0.6} color="#dfe8ff" sizeAttenuation /></points>
      <mesh position={[10, -4, -60]} rotation={[0.3, t * 0.6, 0.1]}>
        <sphereGeometry args={[14, 64, 64]} />
        <meshStandardMaterial color={color} roughness={0.7} emissive={color} emissiveIntensity={0.08} />
      </mesh>
      <mesh position={[10, -4, -60]} rotation={[1.2, 0, 0.2]}>
        <ringGeometry args={[18, 26, 96]} />
        <meshBasicMaterial color="#d8c8a8" side={THREE.DoubleSide} transparent opacity={0.45} />
      </mesh>
    </>
  );
};

const Ocean: React.FC<{ t: number; color: string }> = ({ t, color }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(220, 220, 140, 140), []);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sin(x * 0.12 + t * 4) * 0.7 + Math.cos(y * 0.09 + t * 3) * 0.9 + Math.sin((x + y) * 0.3 + t * 6) * 0.15);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <>
      <color attach="background" args={['#2a3550']} />
      <fog attach="fog" args={['#2a3550', 20, 170]} />
      <hemisphereLight args={['#9fd4ff', '#06131c', 1.2]} />
      <directionalLight position={[0, 8, -60]} intensity={3} color={color} />
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -80]}>
        <meshStandardMaterial color="#0d3b55" metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0, 7, -120]}><sphereGeometry args={[8, 32, 32]} /><meshBasicMaterial color={color} fog={false} /></mesh>
    </>
  );
};

export const Opener3D: React.FC<OpenerProps> = ({ title, subtitle, world, color }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const Scene = { city: City, mountains: Mountains, space: Space, ocean: Ocean }[world] ?? City;
  const land = durationInFrames * 0.55;  // the title arrives a little after the middle
  const p = interpolate(frame, [land, land + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const sub = interpolate(frame, [land + 14, land + 34], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const vertical = height > width;
  return (
    <AbsoluteFill style={{ background: '#000', opacity: out }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 55, near: 0.1, far: 400 }}>
        <CameraFromFrame t={t} world={world} />
        <Scene t={t} color={color} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,.65))' }} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '0 8%' }}>
        <div style={{ fontFamily: 'Space Grotesk, Inter, sans-serif', fontWeight: 700, color: '#fff', letterSpacing: '0.04em',
          fontSize: vertical ? 120 : 140, lineHeight: 1.02, opacity: p, transform: `scale(${1.25 - 0.25 * p})`, filter: `blur(${(1 - p) * 14}px)`,
          textShadow: `0 0 40px ${color}88, 0 4px 30px rgba(0,0,0,.6)` }}>{title}</div>
        {subtitle && <div style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500, color, fontSize: vertical ? 40 : 44, marginTop: 24,
          letterSpacing: '0.3em', textTransform: 'uppercase', opacity: sub }}>{subtitle}</div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// drives the default camera of the canvas from the frame
const CameraFromFrame: React.FC<{ t: number; world: OpenerProps['world'] }> = ({ t, world }) => {
  const camera = useThree((s) => s.camera);
  const e = Easing.out(Easing.cubic)(t);
  const z = -e * (world === 'space' ? 30 : 45);
  const y = world === 'mountains' ? 5 + e * 6 : world === 'ocean' ? 3.5 + e * 2 : world === 'space' ? e * 3 : 2 + e * 4;
  camera.position.set(Math.sin(t * 1.4) * 0.6, y, z + 8);
  camera.rotation.set(-0.04 - e * 0.05, Math.sin(t * 0.9) * 0.05, 0);
  camera.updateProjectionMatrix();
  return null;
};
