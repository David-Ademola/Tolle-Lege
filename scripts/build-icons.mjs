// Renders the app icons and splash image from the Chi-Rho on Home
// (CHI_RHO in src/components/icons.tsx), with ImageMagick (`magick`).
//
//   node scripts/build-icons.mjs
//
// Rerun after changing the drawing, then rebuild the native app.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const images = join(root, 'assets/images');

const source = readFileSync(join(root, 'src/components/icons.tsx'), 'utf8');
const path = /const CHI_RHO =\s*'([^']+)'/.exec(source)?.[1];
if (!path) throw new Error('CHI_RHO not found in src/components/icons.tsx');

/** The drawing's own size (its viewBox). */
const GLYPH = { w: 236, h: 230 };
const PARCHMENT = '#EDE3CB';
const GILT = '#9C7A2E';

/** An SVG of `size` px with the Chi-Rho `share` of the width wide, centred, over an optional background. */
function svg(size, share, color, background) {
  const scale = (size * share) / GLYPH.w;
  const x = (size - GLYPH.w * scale) / 2;
  const y = (size - GLYPH.h * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''}
  <g transform="translate(${x} ${y}) scale(${scale})"><path d="${path}" fill="${color}" fill-rule="evenodd"/></g>
</svg>`;
}

const outputs = [
  // Launcher icon (older Android) and store icon: full square; the launcher rounds the corners.
  { file: 'icon.png', svg: svg(1024, 0.7, GILT, PARCHMENT) },
  // Adaptive icon: the drawing within the safe zone, so circle and squircle masks don't clip the wreath.
  { file: 'android-icon-background.png', svg: svg(512, 0, GILT, PARCHMENT) },
  { file: 'android-icon-foreground.png', svg: svg(512, 0.56, GILT) },
  // Android 13+ themed icons tint this.
  { file: 'android-icon-monochrome.png', svg: svg(432, 0.56, '#FFFFFF') },
  // Splash image, shown on parchment (and on dark brown in dark mode).
  { file: 'splash-icon.png', svg: svg(512, 0.96, GILT) },
];

const work = mkdtempSync(join(tmpdir(), 'icons-'));
try {
  for (const o of outputs) {
    const input = join(work, `${o.file}.svg`);
    writeFileSync(input, o.svg);
    // Drawn at four times the size, then scaled down, for smooth edges.
    const size = /width="(\d+)"/.exec(o.svg)[1];
    execFileSync('magick', [
      '-background',
      'none',
      '-density',
      '288',
      `MSVG:${input}`,
      '-resize',
      `${size}x${size}`,
      '-depth',
      '8',
      join(images, o.file),
    ]);
    console.log(`icons: assets/images/${o.file}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
