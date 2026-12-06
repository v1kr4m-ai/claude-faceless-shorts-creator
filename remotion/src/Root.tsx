import React from 'react';
import { Composition } from 'remotion';
import { shots } from './registry.gen';
import { Opener3D, OpenerProps } from './three/Opener3D';
import { Scenario3D, ScenarioProps } from './three/Scenario3D';

// Every shot file exports `compositionConfig` + a default component. gen-registry.mjs
// discovers them into registry.gen. This maps each to a <Composition>.
export const RemotionRoot: React.FC = () => {
  return (
    <>
      {shots.map(({ Comp, config }) => (
        <Composition
          key={config.id}
          id={config.id}
          component={Comp as React.FC}
          durationInFrames={Math.max(1, Math.round(config.durationInSeconds * config.fps))}
          fps={config.fps}
          width={config.width}
          height={config.height}
        />
      ))}
      {/* Video Studio's 3D opener: size and length come from the render's input props */}
      <Composition
        id="Opener3D"
        component={Opener3D as unknown as React.FC}
        durationInFrames={180}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ title: 'Kerala', subtitle: 'Backwaters', world: 'city', color: '#ff8a3d', seconds: 6 } as OpenerProps}
        calculateMetadata={({ props }) => {
          const p = props as OpenerProps & { width?: number; height?: number };
          return { durationInFrames: Math.round((p.seconds || 6) * 30), width: p.width ?? 1920, height: p.height ?? 1080 };
        }}
      />
      {/* Video Studio's 3D scenario explainer: shots, word times, length and size come from the input props */}
      <Composition
        id="Scenario3D"
        component={Scenario3D as unknown as React.FC}
        durationInFrames={90}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ shots: [{ from: 0, dur: 90, world: 'beach', cam: 'wide', act: 'tread', arrows: 'out', overlays: [] }], words: [], frames: 90, width: 1080, height: 1920 } as ScenarioProps}
        calculateMetadata={({ props }) => {
          const p = props as ScenarioProps;
          return { durationInFrames: Math.max(1, Math.round(p.frames)), width: p.width ?? 1080, height: p.height ?? 1920 };
        }}
      />
    </>
  );
};
