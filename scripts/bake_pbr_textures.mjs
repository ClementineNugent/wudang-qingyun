#!/usr/bin/env node
/**
 * Deterministic offline PBR texture baker for 《青云问道 · 武当》.
 *
 * Reproduces the exact procedural heightfield & shading math previously computed
 * on the browser main thread in `materials.js`:
 *   - Chiseled Ming Wudang Bluestone Flagstone (diff, nor, rough)
 *   - Ming Glazed Cylindrical Barrel Tiles:
 *       * Peacock Blue (紫霄宫孔雀蓝筒瓦/板瓦) diff
 *       * Emerald Green (太子坡九曲红墙翠绿琉璃瓦) diff
 *       * Shared tile normal + roughness (identical heightfield across both palettes)
 *
 * Outputs 7 lightweight 384x384 WebP textures into `public/pbr/baked/`.
 * Uses Python Pillow (already installed in the repo's offline pipeline) for WebP encoding.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/pbr/baked');
const SIZE = 384;

function hash2(x, y) {
  let h = Math.imul((x * 1024) | 0, 374761393) ^ Math.imul((y * 1024) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function vnoise(x, y, p) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(((ix % p) + p) % p, ((iy % p) + p) % p);
  const b = hash2((((ix + 1) % p) + p) % p, ((iy % p) + p) % p);
  const c = hash2(((ix % p) + p) % p, (((iy + 1) % p) + p) % p);
  const d = hash2((((ix + 1) % p) + p) % p, (((iy + 1) % p) + p) % p);
  return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy;
}

function bakeNormals(hBuf, S, strength) {
  const out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S;
    const yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S;
      const xp = (x + 1) % S;
      const dx = (hBuf[y * S + xp] - hBuf[y * S + xm]) * strength;
      const dy = (hBuf[yp * S + x] - hBuf[ym * S + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * S + x) * 4;
      out[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function generateBluestone(S) {
  const hBuf = new Float32Array(S * S);
  const diff = new Uint8Array(S * S * 4);
  const rough = new Uint8Array(S * S * 4);
  const rows = 4;
  const cols = 2;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const rowIdx = Math.floor(v * rows);
    const rowF = v * rows - rowIdx;
    const stagger = (rowIdx % 2) * 0.5;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const uStag = (u * cols + stagger) % cols;
      const colIdx = Math.floor(uStag);
      const colF = uStag - colIdx;

      const blockSeed = hash2(colIdx + rowIdx * 7.3, rowIdx * 13.7);
      const jv = Math.min(rowF, 1 - rowF) * rows;
      const jh = Math.min(colF, 1 - colF) * cols;
      const joint = Math.min(1, Math.min(jv, jh) / 0.042);
      const bevel = joint * joint * (3 - 2 * joint);

      const macro =
        vnoise(u * 8, v * 8, 8) * 0.55 +
        vnoise(u * 20, v * 20, 20) * 0.3 +
        vnoise(u * 48, v * 48, 48) * 0.15;
      const chisel = Math.sin((u * 96 + v * 28 + blockSeed * 9.0) * Math.PI * 2) * 0.5 + 0.5;
      const vein = Math.pow(
        Math.max(0, 1 - Math.abs(vnoise(u * 10 + 3, v * 10 + 1, 10) - 0.5) * 9.0),
        2.0,
      );

      hBuf[y * S + x] =
        bevel * (0.64 + 0.22 * macro + 0.08 * chisel + 0.06 * blockSeed) + (1 - bevel) * 0.08;

      const idx = (y * S + x) * 4;
      const baseTone =
        0.72 + (blockSeed - 0.5) * 0.14 + (macro - 0.5) * 0.18 + (chisel - 0.5) * 0.04;
      const jointDark = 0.42 + 0.58 * bevel;
      diff[idx] = Math.min(255, Math.max(0, Math.round((134 * baseTone + vein * 34) * jointDark)));
      diff[idx + 1] = Math.min(
        255,
        Math.max(0, Math.round((146 * baseTone + vein * 36) * jointDark)),
      );
      diff[idx + 2] = Math.min(
        255,
        Math.max(0, Math.round((158 * baseTone + vein * 32) * jointDark)),
      );
      diff[idx + 3] = 255;

      const roughVal = Math.min(
        255,
        Math.max(80, Math.round((0.88 - bevel * 0.3 + (0.5 - macro) * 0.18) * 255)),
      );
      rough[idx] = rough[idx + 1] = rough[idx + 2] = roughVal;
      rough[idx + 3] = 255;
    }
  }
  return { diff, nor: bakeNormals(hBuf, S, 4.2), rough };
}

function generateGlazedTiles(S) {
  const hBuf = new Float32Array(S * S);
  const peacockDiff = new Uint8Array(S * S * 4);
  const emeraldDiff = new Uint8Array(S * S * 4);
  const rough = new Uint8Array(S * S * 4);

  const flutes = 10;
  const courses = 6;
  const barrelHArr = new Float32Array(S);
  const crownGlowArr = new Float32Array(S);
  const fIdxArr = new Int16Array(S);
  const uMicroArr = new Float32Array(S);

  for (let x = 0; x < S; x++) {
    const u = x / S;
    const fIdx = Math.floor(u * flutes);
    const fF = u * flutes - fIdx;
    const distRidge = Math.abs(fF - 0.5) * 2.0;
    let barrelH;
    if (distRidge < 0.52) {
      const t = distRidge / 0.52;
      barrelH = 0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - t * t));
    } else {
      const t = (distRidge - 0.52) / 0.48;
      barrelH = 0.12 + 0.2 * (1 - Math.sin(t * Math.PI));
    }
    barrelHArr[x] = barrelH;
    crownGlowArr[x] = Math.pow(Math.max(0, barrelH), 1.4);
    fIdxArr[x] = fIdx;
    uMicroArr[x] = u * 42 * Math.PI * 2;
  }

  const kilnGrid = new Float32Array(flutes * courses);
  for (let c = 0; c < courses; c++) {
    for (let f = 0; f < flutes; f++) {
      kilnGrid[c * flutes + f] = Math.sin(f * 4.7 + c * 7.3) * 0.5 + 0.5;
    }
  }

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const cIdx = Math.floor(v * courses);
    const cF = v * courses - cIdx;
    const stepLip = Math.min(1, cF / 0.14);
    const lapHeight = 0.18 * (1 - cF) * stepLip;
    const lapAO = 0.62 + 0.38 * Math.min(1, cF / 0.22);
    const vMicro = v * 36 * Math.PI * 2;
    const kilnRowOff = cIdx * flutes;
    const rowBase = y * S;

    for (let x = 0; x < S; x++) {
      const barrelH = barrelHArr[x];
      const crownGlow = crownGlowArr[x];
      const kilnVar = kilnGrid[kilnRowOff + fIdxArr[x]];
      const glazeMicro = Math.sin(uMicroArr[x] + vMicro) * 0.015;
      hBuf[rowBase + x] = barrelH * 0.82 + lapHeight + glazeMicro;

      const idx = (rowBase + x) * 4;
      peacockDiff[idx] = Math.min(
        255,
        Math.max(0, Math.round((10 + crownGlow * 14 + kilnVar * 6) * lapAO)),
      );
      peacockDiff[idx + 1] = Math.min(
        255,
        Math.max(0, Math.round((40 + crownGlow * 44 + kilnVar * 12) * lapAO)),
      );
      peacockDiff[idx + 2] = Math.min(
        255,
        Math.max(0, Math.round((50 + crownGlow * 52 + kilnVar * 10) * lapAO)),
      );
      peacockDiff[idx + 3] = 255;

      emeraldDiff[idx] = Math.min(
        255,
        Math.max(0, Math.round((13 + crownGlow * 20 + kilnVar * 7) * lapAO)),
      );
      emeraldDiff[idx + 1] = Math.min(
        255,
        Math.max(0, Math.round((50 + crownGlow * 58 + kilnVar * 14) * lapAO)),
      );
      emeraldDiff[idx + 2] = Math.min(
        255,
        Math.max(0, Math.round((27 + crownGlow * 32 + kilnVar * 8) * lapAO)),
      );
      emeraldDiff[idx + 3] = 255;

      const rgh = Math.min(
        255,
        Math.max(44, Math.round((0.5 - crownGlow * 0.26 + (1 - lapAO) * 0.16) * 255)),
      );
      rough[idx] = rough[idx + 1] = rough[idx + 2] = rgh;
      rough[idx + 3] = 255;
    }
  }
  return { peacockDiff, emeraldDiff, nor: bakeNormals(hBuf, S, 5.5), rough };
}

function writeWebP(rgbaBytes, size, outPath, { quality = 90, lossless = false } = {}) {
  const py = [
    'import sys',
    'from PIL import Image',
    'raw = sys.stdin.buffer.read()',
    `img = Image.frombytes('RGBA', (${size}, ${size}), raw).convert('RGB')`,
    `img.save(sys.argv[1], format='WEBP', quality=${quality}, lossless=${lossless ? 'True' : 'False'}, method=6)`,
  ].join('\n');
  const res = spawnSync('python3', ['-c', py, outPath], {
    input: Buffer.from(rgbaBytes.buffer, rgbaBytes.byteOffset, rgbaBytes.byteLength),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (res.status !== 0) {
    throw new Error(`Failed encoding ${outPath} (exit ${res.status})`);
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const bluestone = generateBluestone(SIZE);
const tiles = generateGlazedTiles(SIZE);

const outputs = [
  ['bluestone_diff.webp', bluestone.diff, { quality: 90 }],
  ['bluestone_nor.webp', bluestone.nor, { quality: 95 }],
  ['bluestone_rough.webp', bluestone.rough, { quality: 90 }],
  ['glazed_peacock_diff.webp', tiles.peacockDiff, { quality: 92 }],
  ['glazed_emerald_diff.webp', tiles.emeraldDiff, { quality: 92 }],
  ['glazed_tile_nor.webp', tiles.nor, { quality: 95 }],
  ['glazed_tile_rough.webp', tiles.rough, { quality: 90 }],
];

let total = 0;
for (const [name, data, opts] of outputs) {
  const target = path.join(OUT_DIR, name);
  writeWebP(data, SIZE, target, opts);
  const sz = fs.statSync(target).size;
  total += sz;
  console.log(`[bake_pbr] ${name}: ${(sz / 1024).toFixed(1)} KB (${SIZE}x${SIZE})`);
}
console.log(`[bake_pbr] Baked ${outputs.length} PBR WebP maps (${(total / 1024).toFixed(1)} KB total) -> ${OUT_DIR}`);
