/**
 * Regenerates every raster brand icon from public/logo.svg:
 *   node scripts/generate-icons.mjs
 *
 * - app/icon.png, app/favicon.ico, public/icons/icon-{192,512}.png and
 *   public/logo.png keep the rounded square (transparent corners).
 * - app/apple-icon.png and the maskable PWA icon are full-bleed squares:
 *   iOS and Android apply their own mask, so rounded corners would show
 *   as a blue frame. The maskable icon keeps the letters in the 80% safe zone.
 */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync("public/logo.svg", "utf8");
const square = svg.replace(/ rx="[^"]*"/, "");
const maskable = square.replace(
  /<path /,
  '<path transform="translate(7.2 7.2) scale(0.8)" ',
);

/** Renders an SVG string to a PNG buffer of size x size. */
const png = (source, size) =>
  sharp(Buffer.from(source), { density: Math.max(72, (72 * size) / 72) * 2 })
    .resize(size, size)
    .png()
    .toBuffer();

/** An .ico holding PNG images (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e); // width
    header.writeUInt8(size >= 256 ? 0 : size, e + 1); // height
    header.writeUInt16LE(1, e + 4); // color planes
    header.writeUInt16LE(32, e + 6); // bits per pixel
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((img) => img.data)]);
}

const outputs = [
  ["app/icon.png", svg, 192],
  ["app/apple-icon.png", square, 180],
  ["public/icons/icon-192.png", svg, 192],
  ["public/icons/icon-512.png", svg, 512],
  ["public/icons/icon-maskable-512.png", maskable, 512],
  ["public/logo.png", svg, 512],
];
for (const [file, source, size] of outputs) {
  writeFileSync(file, await png(source, size));
  console.log("wrote", file);
}

const favicon = await Promise.all(
  [16, 32, 48].map(async (size) => ({ size, data: await png(svg, size) })),
);
writeFileSync("app/favicon.ico", ico(favicon));
console.log("wrote app/favicon.ico");
