// Brand font system, loaded from LOCAL files in media/fonts/ (no internet needed at render time).
// The woff2 files are the Google Fonts latin subsets that @remotion/google-fonts fetched before.
// Source list and re-download steps: media/fonts/README.md.
import { staticFile } from 'remotion';
import { loadFont } from '@remotion/fonts';

const load = (family: string, file: string, weight: string) =>
  loadFont({ family, url: staticFile(`fonts/${file}`), weight, style: 'normal' });

// Each family name is registered once per weight below; components use these strings.
export const FONT_DISPLAY = 'Space Grotesk';
export const FONT_BODY = 'Inter';
export const FONT_MONO = 'JetBrains Mono';
// serif for the Claude Code wordmark clone (close match to the app's serif)
export const FONT_SERIF = 'Spectral';
// heavy editorial serif for the vox collage engine's headlines
export const FONT_EDITORIAL = 'Source Serif 4';

load(FONT_DISPLAY, 'SpaceGrotesk-500.woff2', '500');
load(FONT_DISPLAY, 'SpaceGrotesk-600.woff2', '600');
load(FONT_DISPLAY, 'SpaceGrotesk-700.woff2', '700');
load(FONT_BODY, 'Inter-400.woff2', '400');
load(FONT_BODY, 'Inter-500.woff2', '500');
load(FONT_BODY, 'Inter-600.woff2', '600');
load(FONT_MONO, 'JetBrainsMono-400.woff2', '400');
load(FONT_MONO, 'JetBrainsMono-500.woff2', '500');
load(FONT_MONO, 'JetBrainsMono-700.woff2', '700');
load(FONT_SERIF, 'Spectral-500.woff2', '500');
load(FONT_SERIF, 'Spectral-600.woff2', '600');
load(FONT_EDITORIAL, 'SourceSerif4-600.woff2', '600');
load(FONT_EDITORIAL, 'SourceSerif4-700.woff2', '700');
load(FONT_EDITORIAL, 'SourceSerif4-900.woff2', '900');
