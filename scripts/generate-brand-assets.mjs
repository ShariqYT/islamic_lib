/** Generate share art and wordmarks from the canonical, editable SVG mark. */
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const mark = await readFile("public/brand/islamiclib-mark.svg", "utf8");
const inner = mark.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
function icon(x, y, size) { return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512">${inner}</svg>`; }
function wordmark(color) { return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160" viewBox="0 0 640 160">${icon(0, 0, 160)}<text x="184" y="91" font-family="Georgia, serif" font-size="66" letter-spacing="-2" fill="${color}">IslamicLib</text><text x="187" y="124" font-family="Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="4" fill="${color}">LESS NOISE. MORE SOUL.</text></svg>`; }
await writeFile("public/brand/islamiclib-wordmark.svg", wordmark("#1B234B"));
await writeFile("public/brand/islamiclib-wordmark-dark.svg", wordmark("#F5F3E9"));
// The Open Graph PNG is supplied artwork and must not be regenerated here.
const board = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 1600 1100"><defs><clipPath id="board-hero"><rect x="24" y="24" width="1552" height="410" rx="28"/></clipPath></defs><rect width="1600" height="1100" fill="#F5F7FC"/><rect x="24" y="24" width="1552" height="410" rx="28" fill="#11172E"/><circle cx="1260" cy="80" r="300" fill="#5360A8" opacity=".15" clip-path="url(#board-hero)"/>${icon(210, 96, 260)}<text x="515" y="258" fill="#F5F3E9" font-family="Georgia, serif" font-size="128" letter-spacing="-4">IslamicLib</text><path d="M520 313h76" stroke="#D4AF60" stroke-width="2"/><text x="620" y="321" fill="#BEEBD7" font-family="Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="5">LESS NOISE. MORE SOUL.</text><path d="M1070 313h76" stroke="#D4AF60" stroke-width="2"/>
<rect x="24" y="454" width="760" height="252" rx="24" fill="#FFFFFF" stroke="#DAE0EE"/>${icon(80, 500, 150)}<text x="250" y="575" fill="#1B234B" font-family="Georgia, serif" font-size="70" letter-spacing="-2">IslamicLib</text><text x="255" y="615" fill="#5360A8" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="4">LESS NOISE. MORE SOUL.</text>
<rect x="804" y="454" width="772" height="252" rx="24" fill="#1B234B"/>${icon(858, 500, 150)}<text x="1028" y="575" fill="#F5F3E9" font-family="Georgia, serif" font-size="70" letter-spacing="-2">IslamicLib</text><text x="1032" y="615" fill="#BEEBD7" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="4">LESS NOISE. MORE SOUL.</text>
<rect x="24" y="726" width="340" height="340" rx="24" fill="#FFFFFF" stroke="#DAE0EE"/>${icon(94, 770, 200)}<text x="194" y="1016" text-anchor="middle" fill="#5360A8" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="2">APP ICON</text>
<rect x="384" y="726" width="1192" height="340" rx="24" fill="#FFFFFF" stroke="#DAE0EE"/><text x="434" y="784" fill="#1B234B" font-family="Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2">WEBSITE PALETTE</text>
<circle cx="490" cy="875" r="48" fill="#1B234B"/><circle cx="730" cy="875" r="48" fill="#5360A8"/><circle cx="970" cy="875" r="48" fill="#BEEBD7"/><circle cx="1210" cy="875" r="48" fill="#D4AF60"/><circle cx="1450" cy="875" r="48" fill="#F5F3E9" stroke="#D3D8EC"/>
<g fill="#1B234B" font-family="Arial, sans-serif" font-size="16" text-anchor="middle"><text x="490" y="960">Midnight</text><text x="490" y="986">#1B234B</text><text x="730" y="960">Indigo</text><text x="730" y="986">#5360A8</text><text x="970" y="960">Mint</text><text x="970" y="986">#BEEBD7</text><text x="1210" y="960">Gold</text><text x="1210" y="986">#D4AF60</text><text x="1450" y="960">Ivory</text><text x="1450" y="986">#F5F3E9</text></g></svg>`;
await writeFile("public/brand/islamiclib-brand-board.svg", board);
await sharp(Buffer.from(board)).png().toFile("public/brand/islamiclib-brand-board.png");
console.log("Updated wordmarks and brand board (supplied Open Graph image left unchanged).");
