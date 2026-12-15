// Erzeugt einfache Platzhalter-Icons (grüner Kreis mit weißem "K") als PNG, ohne Abhängigkeiten.
// Aufruf: node addin/tools/make-icons.mjs <zielordner>

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] || "docs/addin/assets";
const SIZES = [16, 32, 64, 80, 128];
const GREEN = [0x2e, 0x6b, 0x30];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

// Abstand Punkt–Strecke
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Koordinaten in Einheiten 0..1
const K_SEGMENTS = [
  [0.36, 0.26, 0.36, 0.74],
  [0.37, 0.52, 0.66, 0.26],
  [0.43, 0.46, 0.67, 0.74],
];

function render(size) {
  const SS = 4; // Supersampling für weiche Kanten
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let circle = 0, letter = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const u = (x + (sx + 0.5) / SS) / size, v = (y + (sy + 0.5) / SS) / size;
          if (Math.hypot(u - 0.5, v - 0.5) <= 0.48) {
            circle++;
            if (K_SEGMENTS.some((s) => distSeg(u, v, ...s) <= 0.065)) letter++;
          }
        }
      const n = SS * SS;
      const a = circle / n, l = circle ? letter / circle : 0;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = Math.round(GREEN[0] + (255 - GREEN[0]) * l);
      raw[o + 1] = Math.round(GREEN[1] + (255 - GREEN[1]) * l);
      raw[o + 2] = Math.round(GREEN[2] + (255 - GREEN[2]) * l);
      raw[o + 3] = Math.round(255 * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bittiefe
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(outDir, { recursive: true });
for (const s of SIZES) writeFileSync(join(outDir, `icon-${s}.png`), render(s));
console.log(`Icons ${SIZES.join("/")} px → ${outDir}`);
