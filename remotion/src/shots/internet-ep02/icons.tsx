import React from 'react';

// Tabler outline icons (MIT), pinned @tabler/icons 3.19.0. Source: media/library/icons/tabler/
const PATHS: Record<string, string[]> = {
  'device-mobile': [
    'M6 5a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-14z',
    'M11 4h2',
    'M12 17v.01',
  ],
  server: [
    'M3 4m0 3a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z',
    'M3 12m0 3a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z',
    'M7 8l0 .01',
    'M7 16l0 .01',
  ],
  router: [
    'M3 13m0 2a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z',
    'M17 17l0 .01',
    'M13 17l0 .01',
    'M15 13l0 -2',
    'M11.75 8.75a4 4 0 0 1 6.5 0',
    'M8.5 6.5a8 8 0 0 1 13 0',
  ],
  mail: ['M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10z', 'M3 7l9 6l9 -6'],
  'question-mark': [
    'M8 8a3.5 3 0 0 1 3.5 -3h1a3.5 3 0 0 1 3.5 3a3 3 0 0 1 -2 3a3 4 0 0 0 -2 4',
    'M12 19l0 .01',
  ],
};

export const iconNames = Object.keys(PATHS);

export const Icon: React.FC<{ name: string; size: number; color: string; stroke?: number }> = ({
  name,
  size,
  color,
  stroke = 1.6,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {(PATHS[name] ?? []).map((d, i) => (
      <path key={i} d={d} />
    ))}
  </svg>
);
