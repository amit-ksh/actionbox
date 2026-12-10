// Renders PWA icons from design/assets/actionbox-mark.svg (T-19). Usage: node scripts/make-icons.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync("design/assets/actionbox-mark.svg");
const paper = { r: 0xeb, g: 0xe9, b: 0xe9, alpha: 1 };
async function icon(size, pad, out) {
  const inner = Math.round(size * (1 - pad * 2));
  const mark = await sharp(svg, { density: 512 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: paper } })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toFile(out);
}
await icon(192, 0.08, "public/icons/icon-192.png");
await icon(512, 0.08, "public/icons/icon-512.png");
await icon(512, 0.2, "public/icons/icon-maskable-512.png");
await icon(180, 0.1, "public/icons/apple-touch-icon.png");
console.log("icons written");
