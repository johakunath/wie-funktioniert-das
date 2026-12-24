/** Render the PNG app icons from public/icons/icon.svg. Usage: node scripts/make-icons.mjs */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/icons');
const svg = await readFile(path.join(dir, 'icon.svg'));

for (const size of [192, 512]) {
  await sharp(svg, { density: 300 }).resize(size, size).png().toFile(path.join(dir, `icon-${size}.png`));
}

// Maskable icons are cropped to a circle or squircle by the launcher: full-bleed
// background, artwork scaled into the central safe zone.
const inner = await sharp(svg, { density: 300 }).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#DCE1E2' } })
  .composite([{ input: inner, gravity: 'centre' }])
  .png()
  .toFile(path.join(dir, 'icon-maskable-512.png'));
console.log('icons written');
