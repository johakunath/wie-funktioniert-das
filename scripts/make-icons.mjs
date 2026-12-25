/** Render the PNG app icons and the browser icon from public/icons/icon.svg. Usage: node scripts/make-icons.mjs */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/icons');
const svg = await readFile(path.join(dir, 'icon.svg'));
const BACKGROUND = '#123038';
const png = (size) => sharp(svg, { density: 300 }).resize(size, size).png();

for (const size of [192, 512]) await png(size).toFile(path.join(dir, `icon-${size}.png`));

// Home screens crop these themselves (circle, squircle, rounded square), and iOS fills see-through corners with
// black: background up to the edge, artwork inside the safe zone.
const full = async (size, art, name) =>
  sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: await png(art).toBuffer(), gravity: 'centre' }])
    .png()
    .toFile(path.join(dir, name));
await full(512, 420, 'icon-maskable-512.png');
await full(180, 176, 'apple-touch-icon.png');

// The icon in the browser's tab, for browsers that do not take the SVG: one file with three sizes.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((size) => png(size).toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
images.forEach((image, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(sizes[i], at);
  head.writeUInt8(sizes[i], at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(image.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
await writeFile(path.join(dir, '../favicon.ico'), Buffer.concat([head, ...images]));
console.log('icons written');
