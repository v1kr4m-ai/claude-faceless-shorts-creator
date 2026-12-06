// Video Studio: render the 3D opener with props from a JSON file.
//   node scripts/render-3d.mjs <props.json> <out.mp4> [composition id, default Opener3D]
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [propsFile, out, id = 'Opener3D'] = process.argv.slice(2);
const inputProps = JSON.parse(readFileSync(propsFile, 'utf8'));
const serveUrl = await bundle({ entryPoint: path.join(root, 'src', 'index.ts'), publicDir: path.join(root, '..', 'media') });
const composition = await selectComposition({ serveUrl, id, inputProps });
await renderMedia({
  serveUrl, composition, inputProps, outputLocation: out, codec: 'h264', crf: 18, imageFormat: 'jpeg',
  chromiumOptions: { gl: 'angle' }, timeoutInMilliseconds: 120000, concurrency: Number(process.env.RENDER_CONCURRENCY) || null,
  onProgress: ({ progress }) => process.stdout.write(`progress ${progress.toFixed(3)}\n`),
});
console.log('done', out);
