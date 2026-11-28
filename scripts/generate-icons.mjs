import fs from 'node:fs/promises';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = path.resolve(__dirname, '..', 'public', 'icons');

// Precomputed CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, crcInput, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // Filter type 0 (None)
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// SDF primitives in 512x512 virtual canvas space
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdEllipse(px, py, cx, cy, rx, ry) {
  const nx = (px - cx) / rx;
  const ny = (py - cy) / ry;
  const d = Math.hypot(nx, ny);
  return (d - 1) * Math.min(rx, ry);
}

function sdSegment(px, py, ax, ay, bx, by, r) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function sdTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const e0x = bx - ax, e0y = by - ay;
  const e1x = cx - bx, e1y = cy - by;
  const e2x = ax - cx, e2y = ay - cy;
  const v0x = px - ax, v0y = py - ay;
  const v1x = px - bx, v1y = py - by;
  const v2x = px - cx, v2y = py - cy;

  const pq0x = v0x - e0x * clamp01((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y));
  const pq0y = v0y - e0y * clamp01((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y));
  const pq1x = v1x - e1x * clamp01((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y));
  const pq1y = v1y - e1y * clamp01((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y));
  const pq2x = v2x - e2x * clamp01((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y));
  const pq2y = v2y - e2y * clamp01((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y));

  const s = Math.sign(e0x * e2y - e0y * e2x);
  const d0 = pq0x * pq0x + pq0y * pq0y;
  const s0 = s * (v0x * e0y - v0y * e0x);
  const d1 = pq1x * pq1x + pq1y * pq1y;
  const s1 = s * (v1x * e1y - v1y * e1x);
  const d2 = pq2x * pq2x + pq2y * pq2y;
  const s2 = s * (v2x * e2y - v2y * e2x);

  const minD = Math.min(d0, d1, d2);
  const minS = Math.min(s0, s1, s2);
  return -Math.sqrt(minD) * Math.sign(minS);
}

function sdStar4(px, py, cx, cy, r) {
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  const d = (dx + dy - r) * 0.7071;
  const pinch = Math.min(dx, dy) * 2.2 + Math.max(dx, dy) - r;
  return Math.max(d, pinch * 0.55);
}

function blendOver(dst, sr, sg, sb, sa) {
  if (sa <= 0) return;
  const a = sa > 1 ? 1 : sa;
  const inv = 1 - a;
  dst[0] = sr * a + dst[0] * inv;
  dst[1] = sg * a + dst[1] * inv;
  dst[2] = sb * a + dst[2] * inv;
  dst[3] = a + dst[3] * inv;
}

function paintSDF(dst, dist, aa, r, g, b, opacity = 1) {
  const cov = clamp01(0.5 - dist / aa) * opacity;
  blendOver(dst, r, g, b, cov);
}

const GRID_COLORS = [
  [253, 224, 224], [251, 240, 196], [224, 242, 222],
  [220, 238, 248], [253, 224, 224], [251, 240, 196],
  [224, 242, 222], [220, 238, 248], [253, 224, 224],
];

function sampleIconPixel(x, y, aa, fullBleed) {
  const dst = [0, 0, 0, 0];

  // Purple backdrop gradient
  const t = clamp01(y / 512);
  const bgR = 107 * (1 - t) + 75 * t;
  const bgG = 91 * (1 - t) + 59 * t;
  const bgB = 240 * (1 - t) + 196 * t;

  if (fullBleed) {
    dst[0] = bgR;
    dst[1] = bgG;
    dst[2] = bgB;
    dst[3] = 1;
  } else {
    const bgD = sdRoundedBox(x, y, 256, 256, 256, 256, 112);
    paintSDF(dst, bgD, aa, bgR, bgG, bgB);
    const rimD = Math.abs(sdRoundedBox(x, y, 256, 256, 242, 242, 100)) - 2;
    paintSDF(dst, rimD, aa, 255, 255, 255, 0.2);
  }

  // Scale foreground motif cleanly inside safe zone for maskable / iOS full-bleed icons
  const scale = fullBleed ? 0.78 : 1.0;
  const px = 256 + (x - 256) / scale;
  const py = 256 + (y - 256) / scale;
  const sAA = aa / scale;

  // Sparkles
  paintSDF(dst, sdStar4(px, py, 60, 81, 24), sAA, 255, 224, 102);
  paintSDF(dst, sdStar4(px, py, 448, 85, 19), sAA, 255, 224, 102);
  paintSDF(dst, sdStar4(px, py, 62, 303, 15), sAA, 255, 224, 102, 0.9);
  paintSDF(dst, sdStar4(px, py, 454, 291, 17), sAA, 255, 224, 102, 0.9);

  // White grid card + border
  const cardD = sdRoundedBox(px, py, 256, 234, 170, 158, 34);
  paintSDF(dst, cardD - 4, sAA, 59, 44, 156);
  paintSDF(dst, cardD, sAA, 255, 255, 255);

  // 3x3 pastel cells
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = 147 + c * 109;
      const cy = 133 + r * 101;
      const cellD = sdRoundedBox(px, py, cx, cy, 49, 45, 14);
      const [cr, cg, cb] = GRID_COLORS[r * 3 + c];
      paintSDF(dst, cellD, sAA, cr, cg, cb);
    }
  }

  // Top-center golden crown + pink paw in (0,1)
  const crownBase = sdRoundedBox(px, py, 256, 114, 21, 7, 3);
  const crownPeakL = sdTriangle(px, py, 235, 115, 232, 99, 248, 112);
  const crownPeakC = sdTriangle(px, py, 244, 113, 256, 95, 268, 113);
  const crownPeakR = sdTriangle(px, py, 264, 112, 280, 99, 277, 115);
  const crownD = Math.min(crownBase, crownPeakL, crownPeakC, crownPeakR);
  paintSDF(dst, crownD - 2.2, sAA, 93, 58, 26);
  paintSDF(dst, crownD, sAA, 255, 198, 26);

  paintSDF(dst, sdEllipse(px, py, 256, 152, 13.5, 9.5), sAA, 244, 126, 142);
  paintSDF(dst, sdCircle(px, py, 239, 136, 5.2), sAA, 244, 126, 142);
  paintSDF(dst, sdCircle(px, py, 250, 130, 5.2), sAA, 244, 126, 142);
  paintSDF(dst, sdCircle(px, py, 262, 130, 5.2), sAA, 244, 126, 142);
  paintSDF(dst, sdCircle(px, py, 273, 136, 5.2), sAA, 244, 126, 142);

  // Subtle side cell cat silhouettes
  paintSDF(dst, sdCircle(px, py, 147, 153, 19), sAA, 239, 165, 165, 0.55);
  paintSDF(dst, sdTriangle(px, py, 129, 148, 127, 126, 144, 139), sAA, 239, 165, 165, 0.55);
  paintSDF(dst, sdTriangle(px, py, 165, 148, 167, 126, 150, 139), sAA, 239, 165, 165, 0.55);

  paintSDF(dst, sdCircle(px, py, 365, 153, 19), sAA, 106, 199, 139, 0.55);
  paintSDF(dst, sdTriangle(px, py, 347, 148, 345, 126, 362, 139), sAA, 106, 199, 139, 0.55);
  paintSDF(dst, sdTriangle(px, py, 383, 148, 385, 126, 368, 139), sAA, 106, 199, 139, 0.55);

  // Peeking Calico Cat
  // Ears (Left orange, Right dark brown)
  const earL = sdTriangle(px, py, 138, 320, 124, 196, 218, 256);
  paintSDF(dst, earL - 7, sAA, 93, 58, 26);
  paintSDF(dst, earL, sAA, 244, 147, 62);
  paintSDF(dst, sdTriangle(px, py, 148, 294, 140, 224, 194, 262), sAA, 248, 180, 190);

  const earR = sdTriangle(px, py, 374, 320, 388, 196, 294, 256);
  paintSDF(dst, earR - 7, sAA, 93, 58, 26);
  paintSDF(dst, earR, sAA, 78, 58, 53);
  paintSDF(dst, sdTriangle(px, py, 364, 294, 372, 224, 318, 262), sAA, 248, 180, 190);

  // Head outline + base white face
  const headD = sdEllipse(px, py, 256, 368, 130, 118);
  paintSDF(dst, headD - 7.5, sAA, 93, 58, 26);
  paintSDF(dst, headD, sAA, 255, 253, 249);

  // Calico patches clipped to inside headD
  if (headD < sAA) {
    const headMask = clamp01(0.5 - headD / sAA);
    const patchL = sdEllipse(px, py, 166, 296, 74, 72);
    const patchR = sdEllipse(px, py, 346, 296, 74, 72);
    paintSDF(dst, patchL, sAA, 244, 147, 62, headMask);
    paintSDF(dst, patchR, sAA, 78, 58, 53, headMask);
  }

  // Cheek blushes
  paintSDF(dst, sdEllipse(px, py, 164, 404, 22, 12), sAA, 248, 180, 190, 0.78);
  paintSDF(dst, sdEllipse(px, py, 348, 404, 22, 12), sAA, 248, 180, 190, 0.78);

  // Eyes + catchlights
  for (const ex of [198, 314]) {
    paintSDF(dst, sdEllipse(px, py, ex, 368, 24, 28), sAA, 59, 33, 11);
    paintSDF(dst, sdEllipse(px, py, ex, 372, 17, 19), sAA, 110, 61, 19);
    paintSDF(dst, sdCircle(px, py, ex - 8, 357, 8.8), sAA, 255, 255, 255);
    paintSDF(dst, sdCircle(px, py, ex + 9, 377, 4), sAA, 255, 255, 255, 0.9);
  }

  // Pink nose + cute mouth
  paintSDF(dst, sdTriangle(px, py, 241, 392, 271, 392, 256, 408), sAA, 244, 126, 142);
  paintSDF(dst, sdSegment(px, py, 236, 418, 246, 425, 3.6), sAA, 93, 58, 26);
  paintSDF(dst, sdSegment(px, py, 246, 425, 256, 414, 3.6), sAA, 93, 58, 26);
  paintSDF(dst, sdSegment(px, py, 256, 414, 266, 425, 3.6), sAA, 93, 58, 26);
  paintSDF(dst, sdSegment(px, py, 266, 425, 276, 418, 3.6), sAA, 93, 58, 26);

  // Two white paws at bottom edge
  for (const pawX of [182, 330]) {
    const pawD = sdEllipse(px, py, pawX, 474, 44, 27);
    paintSDF(dst, pawD - 7, sAA, 93, 58, 26);
    paintSDF(dst, pawD, sAA, 255, 255, 255);
    paintSDF(dst, sdSegment(px, py, pawX - 12, 466, pawX - 12, 488, 2.8), sAA, 216, 195, 180);
    paintSDF(dst, sdSegment(px, py, pawX + 12, 466, pawX + 12, 488, 2.8), sAA, 216, 195, 180);
  }

  // Clip everything cleanly to outer rounded frame when not fullBleed
  if (!fullBleed) {
    const frameMask = clamp01(0.5 - sdRoundedBox(x, y, 256, 256, 256, 256, 112) / aa);
    dst[3] *= frameMask;
  }

  return dst;
}

function renderIcon(size, fullBleed) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = 512 / size;
  const aa = Math.max(1.0, scale * 1.15);

  // 2x2 supersampling for crisp edges
  const offsets = [0.25, 0.75];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0, gSum = 0, bSum = 0, aSum = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const sx = (x + ox) * scale;
          const sy = (y + oy) * scale;
          const p = sampleIconPixel(sx, sy, aa, fullBleed);
          rSum += p[0] * p[3];
          gSum += p[1] * p[3];
          bSum += p[2] * p[3];
          aSum += p[3];
        }
      }
      const a = aSum / 4;
      const idx = (y * size + x) * 4;
      if (a > 0.001) {
        rgba[idx] = Math.round(clamp01(rSum / aSum / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01(gSum / aSum / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01(bSum / aSum / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(a) * 255);
      } else {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }

  return encodePNG(size, size, rgba);
}

async function main() {
  await fs.mkdir(ICONS_DIR, { recursive: true });
  const specs = [
    { file: 'icon-192.png', size: 192, fullBleed: false },
    { file: 'icon-512.png', size: 512, fullBleed: false },
    { file: 'icon-maskable-512.png', size: 512, fullBleed: true },
    { file: 'apple-touch-icon.png', size: 180, fullBleed: true },
  ];

  for (const spec of specs) {
    const png = renderIcon(spec.size, spec.fullBleed);
    const outPath = path.join(ICONS_DIR, spec.file);
    await fs.writeFile(outPath, png);
    console.log(`Generated ${spec.file} (${spec.size}x${spec.size}, ${png.length} bytes)`);
  }
}

main();
