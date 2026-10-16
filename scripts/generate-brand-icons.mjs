/** Rebuild favicon/PWA icons from the canonical 512x512 SVG. Uses Next's installed sharp. */
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const svg = await readFile("public/brand/islamiclib-mark.svg");
await Promise.all([192, 512].map((size) => sharp(svg).resize(size, size).png().toFile(`public/brand/icon-${size}.png`)));
// Maskable / Apple icons use an opaque square with the symbol inside the safe zone.
const mask = Buffer.from(svg.toString().replace(/rx="\d+"/g, 'rx="0"').replace(/<rect x="9"[^>]*\/>/, ""));
await sharp(mask).resize(512, 512).png().toFile("public/brand/icon-maskable-512.png");
await sharp(mask).resize(180, 180).png().toFile("app/apple-icon.png");
const sizes = [16, 32, 48, 256];
const pngs = await Promise.all(sizes.map((size) => sharp(svg).resize(size, size).png().toBuffer()));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + i * 16;
  header[at] = header[at + 1] = size === 256 ? 0 : size;
  header.writeUInt16LE(1, at + 4); header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(pngs[i].length, at + 8); header.writeUInt32LE(offset, at + 12);
  offset += pngs[i].length;
});
await writeFile("app/favicon.ico", Buffer.concat([header, ...pngs]));
console.log("Updated favicon, Apple touch icon, and 192/512px PWA icons.");
