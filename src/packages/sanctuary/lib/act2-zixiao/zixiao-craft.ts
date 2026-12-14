import * as THREE from 'three';
import type { LandmarkInfo } from '../../../topography';
import type { SanctuaryMaterials } from '../craft/materials';
import { onMingArchKitReady } from '../craft/ming-arch-kit';

/**
 * Museum-Grade Procedural PBR Maps & Sculptural Ming Craftsmanship for Act 2 (紫霄崇台):
 *   1. Carved Ming Bluestone Imperial Cloud-Dragon Ramp (`云龙丹陛`) PBR diffuse/normal/rough
 *   2. Carved Bluestone Courtyard Balustrade Relief Panels (`须弥雕石栏板`) PBR
 *   3. Antique Ming Cast-Bronze Patina, Verdigris & Embossed 「紫霄宫」 Inscription PBR
 *   4. Sculpted 48-seg Lathe + Concave Curved 6-Sided Ming Pagoda Bronze Censer (`紫霄宝鼎`)
 *   5. Minimalist Rectilinear Ming Bronze-and-Amber Courtyard Bollard Lanterns
 */

export interface PbrThreeMapSet {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
}

export type CenserIncenseUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
};

export type CenserEmberUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uBoost: THREE.IUniform<number>;
};

export type CenserIncenseShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserIncenseUniforms;
};

export type CenserEmberShaderMat = THREE.ShaderMaterial & {
  uniforms: CenserEmberUniforms;
};

export interface BuildMingBronzeCenserOptions {
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly slateMat: THREE.Material;
  readonly stoneMat: THREE.Material;
  readonly censerInfo: LandmarkInfo;
  readonly interactables?: THREE.Object3D[];
  readonly maxAniso?: number;
}

export interface MingBronzeCenserResult {
  readonly group: THREE.Group;
  readonly incenseMat: CenserIncenseShaderMat;
  readonly emberMat: CenserEmberShaderMat;
  readonly hitMesh: THREE.Mesh;
}

export interface BuildMingCourtyardLanternOptions {
  readonly darkBronzeMat: THREE.Material;
  readonly bronzeMat: THREE.Material;
  readonly basaltMat: THREE.Material;
  readonly amberMat: THREE.Material;
}

export interface BuildMingCloisterWingsOptions {
  readonly plazaGroup: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly wingLen: number;
  readonly wingMidZ: number;
  readonly materials: SanctuaryMaterials;
  readonly basaltMat: THREE.Material;
  readonly darkBronzeMat: THREE.Material;
  readonly amberLanternMat: THREE.Material;
  readonly carvedBalMat: THREE.Material;
}

function hash2(x: number, y: number): number {
  let h = Math.imul((x * 1024) | 0, 374761393) ^ Math.imul((y * 1024) | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
}

function vnoise(x: number, y: number, px: number, py: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((iy % py) + py) % py;
  const y1 = (y0 + 1) % py;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy;
}

function buildNormalCanvasFromHeight(
  hBuf: Float32Array,
  W: number,
  H: number,
  strength: number,
  wrapX = true,
  wrapY = true,
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const ym = wrapY ? (y - 1 + H) % H : Math.max(0, y - 1);
    const yp = wrapY ? (y + 1) % H : Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xm = wrapX ? (x - 1 + W) % W : Math.max(0, x - 1);
      const xp = wrapX ? (x + 1) % W : Math.min(W - 1, x + 1);
      const dx = ((hBuf[y * W + xp] ?? 0) - (hBuf[y * W + xm] ?? 0)) * strength;
      const dy = ((hBuf[yp * W + x] ?? 0) - (hBuf[ym * W + x] ?? 0)) * strength;
      const inv = 1.0 / Math.hypot(-dx, -dy, 1.0);
      const idx = (y * W + x) * 4;
      img.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function toTex(
  cv: HTMLCanvasElement,
  srgb: boolean,
  maxAniso = 4,
  repeat = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = maxAniso;
  return t;
}

function createBlankMapSet(srgbColor: [number, number, number]): PbrThreeMapSet {
  const mk = (rgba: [number, number, number, number], srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: mk([...srgbColor, 255], true),
    normalMap: mk([128, 128, 255, 255], false),
    roughnessMap: mk([220, 220, 220, 255], false),
  };
}

/* ============================================================================
   1. CARVED MING IMPERIAL CLOUD-DRAGON RAMP (`云龙丹陛`) PBR MAPS
   ============================================================================ */
export function makeDanbiDragonReliefMaps(maxAniso = 4): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([188, 182, 172]);
  }
  const W = 512;
  const H = 1024;
  const relCv = document.createElement('canvas');
  relCv.width = W;
  relCv.height = H;
  const rCtx = relCv.getContext('2d');
  if (!rCtx) return createBlankMapSet([188, 182, 172]);

  // Deep recessed carved bed
  rCtx.fillStyle = '#242424';
  rCtx.fillRect(0, 0, W, H);

  // Sculpted double Ming marble border molding (外框线脚)
  rCtx.strokeStyle = '#dcdcdc';
  rCtx.lineWidth = 28;
  rCtx.strokeRect(18, 18, W - 36, H - 36);
  rCtx.strokeStyle = '#606060';
  rCtx.lineWidth = 6;
  rCtx.strokeRect(36, 36, W - 72, H - 72);
  rCtx.strokeStyle = '#c4c4c4';
  rCtx.lineWidth = 10;
  rCtx.strokeRect(48, 48, W - 96, H - 96);

  // Corner Ming key-fret scrolls (四角回纹)
  rCtx.strokeStyle = '#d2d2d2';
  rCtx.lineWidth = 6;
  const cornerSpecs: readonly (readonly [number, number, number, number])[] = [
    [66, 66, 1, 1],
    [W - 66, 66, -1, 1],
    [66, H - 66, 1, -1],
    [W - 66, H - 66, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of cornerSpecs) {
    rCtx.beginPath();
    rCtx.moveTo(cx, cy + sy * 48);
    rCtx.lineTo(cx, cy);
    rCtx.lineTo(cx + sx * 48, cy);
    rCtx.lineTo(cx + sx * 48, cy + sy * 24);
    rCtx.lineTo(cx + sx * 24, cy + sy * 24);
    rCtx.stroke();
  }

  // Sculpted Imperial Sea-Waves & Sacred Peaks (海水江崖) at bottom & top
  rCtx.lineCap = 'round';
  for (let row = 0; row < 4; row++) {
    const by = H - 84 - row * 30;
    const ty = 84 + row * 30;
    rCtx.strokeStyle = row % 2 === 0 ? '#d8d8d8' : '#b2b2b2';
    rCtx.lineWidth = 10;
    for (let k = 0; k < 5; k++) {
      const ax = 96 + k * 80;
      rCtx.beginPath();
      rCtx.arc(ax, by, 36, Math.PI, 0, false);
      rCtx.stroke();
      rCtx.beginPath();
      rCtx.arc(ax, ty, 36, 0, Math.PI, false);
      rCtx.stroke();
    }
  }
  // Central rocky cliff peak rising from sea waves at bottom
  rCtx.fillStyle = '#cfcfcf';
  rCtx.beginPath();
  rCtx.moveTo(W * 0.5, H - 220);
  rCtx.lineTo(W * 0.5 - 56, H - 96);
  rCtx.lineTo(W * 0.5 + 56, H - 96);
  rCtx.closePath();
  rCtx.fill();

  // Dense interlocking Ming ruyi cloud scrolls (祥云卷草)
  const drawCloudScroll = (cx: number, cy: number, sc: number, flip: number): void => {
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.scale(flip * sc, sc);
    rCtx.strokeStyle = '#bcbcbc';
    rCtx.lineWidth = 14;
    rCtx.beginPath();
    rCtx.moveTo(-66, 26);
    rCtx.bezierCurveTo(-36, -26, 20, -34, 44, -8);
    rCtx.bezierCurveTo(64, 16, 32, 38, 8, 22);
    rCtx.bezierCurveTo(-8, 12, 8, -8, 24, 0);
    rCtx.stroke();
    rCtx.strokeStyle = '#e4e4e4';
    rCtx.lineWidth = 6;
    rCtx.beginPath();
    rCtx.arc(26, 4, 20, 0, Math.PI * 1.5);
    rCtx.stroke();
    rCtx.restore();
  };

  for (let i = 0; i < 5; i++) {
    const cy = 200 + i * 155;
    drawCloudScroll(138, cy, 0.94, 1);
    drawCloudScroll(W - 138, cy, 0.94, -1);
  }

  // Monumental High-Relief S-Coiled Imperial Ming Cloud Dragon (盘龙浮雕) + Flaming Pearl (火珠)!
  rCtx.strokeStyle = '#e8e8e8';
  rCtx.lineWidth = 34;
  rCtx.beginPath();
  rCtx.moveTo(W * 0.5 - 12, H - 255);
  rCtx.bezierCurveTo(W * 0.22, H - 340, W * 0.78, H - 440, W * 0.5, H * 0.52);
  rCtx.bezierCurveTo(W * 0.22, H * 0.42, W * 0.78, H * 0.3, W * 0.5, 250);
  rCtx.stroke();
  // Raised dragon dorsal spine ridge
  rCtx.strokeStyle = '#ffffff';
  rCtx.lineWidth = 12;
  rCtx.beginPath();
  rCtx.moveTo(W * 0.5 - 12, H - 255);
  rCtx.bezierCurveTo(W * 0.22, H - 340, W * 0.78, H - 440, W * 0.5, H * 0.52);
  rCtx.bezierCurveTo(W * 0.22, H * 0.42, W * 0.78, H * 0.3, W * 0.5, 250);
  rCtx.stroke();

  // Dragon head medallion & outstretched clawed limbs
  rCtx.fillStyle = '#ececec';
  rCtx.beginPath();
  rCtx.ellipse(W * 0.5, 245, 58, 42, 0, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.strokeStyle = '#dadada';
  rCtx.lineWidth = 14;
  for (const [lx, ly, sx] of [
    [W * 0.34, 345, -1],
    [W * 0.66, 460, 1],
    [W * 0.34, 620, -1],
    [W * 0.66, 725, 1],
  ] as const) {
    rCtx.beginPath();
    rCtx.moveTo(W * 0.5 + sx * 24, ly);
    rCtx.quadraticCurveTo(lx, ly - 18, lx + sx * 42, ly + 22);
    rCtx.stroke();
  }
  // Sacred Flaming Pearl (火珠) crowning above dragon head
  rCtx.fillStyle = '#f8f8f8';
  rCtx.beginPath();
  rCtx.arc(W * 0.5, 168, 28, 0, Math.PI * 2);
  rCtx.fill();
  rCtx.strokeStyle = '#d4d4d4';
  rCtx.lineWidth = 7;
  rCtx.beginPath();
  rCtx.arc(W * 0.5, 168, 42, 0, Math.PI * 2);
  rCtx.stroke();

  const relData = rCtx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([188, 182, 172]);

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const carve = (relData[idx] ?? 0) / 255.0;
      const grain = vnoise(u * 18, v * 36, 18, 36) * 0.55 + vnoise(u * 54, v * 108, 54, 108) * 0.45;
      const h = carve * 0.82 + grain * 0.18;
      hBuf[y * W + x] = h;

      // Pale weathered sunlit Hanbaiyu marble crests + crisp shadowed carved crevices!
      const ao = 0.46 + 0.54 * carve;
      const tone = (0.88 + (grain - 0.5) * 0.16) * ao;
      dImg.data[idx] = Math.min(255, Math.max(0, Math.round(224 * tone)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(217 * tone)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(204 * tone)));
      dImg.data[idx + 3] = 255;

      const rv = Math.min(
        255,
        Math.max(198, Math.round((0.94 - carve * 0.12 + (0.5 - grain) * 0.06) * 255)),
      );
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 6.4, false, false);

  return {
    map: toTex(diffCv, true, maxAniso, false),
    normalMap: toTex(norCv, false, maxAniso, false),
    roughnessMap: toTex(rghCv, false, maxAniso, false),
  };
}

/* ============================================================================
   2. CARVED MING BLUESTONE BALUSTRADE PANEL (`须弥雕石栏板`) PBR MAPS
   ============================================================================ */
export function makeCarvedBalustradeMaps(maxAniso = 4): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([76, 90, 100]);
  }
  const W = 256;
  const H = 128;
  const relCv = document.createElement('canvas');
  relCv.width = W;
  relCv.height = H;
  const ctx = relCv.getContext('2d');
  if (!ctx) return createBlankMapSet([76, 90, 100]);

  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = '#9c9c9c';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.5, 42, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34, H * 0.5);
  ctx.lineTo(W * 0.5 - 48, H * 0.5);
  ctx.moveTo(W * 0.5 + 48, H * 0.5);
  ctx.lineTo(W - 34, H * 0.5);
  ctx.stroke();

  const relData = ctx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([76, 90, 100]);

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const carve = (relData[idx] ?? 0) / 255.0;
      const grain = vnoise(u * 16, v * 8, 16, 8) * 0.6 + vnoise(u * 48, v * 24, 48, 24) * 0.4;
      hBuf[y * W + x] = carve * 0.74 + grain * 0.26;
      const ao = 0.52 + 0.48 * carve;
      const t = (0.88 + (grain - 0.5) * 0.14) * ao;
      dImg.data[idx] = Math.min(255, Math.round(218 * t));
      dImg.data[idx + 1] = Math.min(255, Math.round(211 * t));
      dImg.data[idx + 2] = Math.min(255, Math.round(198 * t));
      dImg.data[idx + 3] = 255;
      const rv = Math.min(255, Math.max(208, Math.round((0.95 - carve * 0.09) * 255)));
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 4.6, true, false);
  return {
    map: toTex(diffCv, true, maxAniso, true),
    normalMap: toTex(norCv, false, maxAniso, true),
    roughnessMap: toTex(rghCv, false, maxAniso, true),
  };
}

/* ============================================================================
   3. ANTIQUE CAST MING BRONZE PATINA + EMBOSSED 「紫霄宫」 INSCRIPTION PBR
   ============================================================================ */
function makeMingBronzeCenserMaps(maxAniso = 4): PbrThreeMapSet {
  if (typeof document === 'undefined') {
    return createBlankMapSet([64, 50, 34]);
  }
  const W = 512;
  const H = 256;
  const relCv = document.createElement('canvas');
  relCv.width = W;
  relCv.height = H;
  const ctx = relCv.getContext('2d');
  if (!ctx) return createBlankMapSet([64, 50, 34]);

  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 44, W, 6);
  ctx.fillRect(0, 74, W, 5);
  ctx.fillRect(0, 178, W, 6);
  ctx.fillRect(0, 204, W, 5);

  ctx.strokeStyle = '#bcbcbc';
  ctx.lineWidth = 2.4;
  for (let x = 4; x < W; x += 24) {
    ctx.strokeRect(x, 53, 18, 17);
    ctx.strokeRect(x + 4, 57, 10, 9);
    ctx.strokeRect(x, 187, 18, 13);
  }
  ctx.fillStyle = '#d8d8d8';
  for (let x = 12; x < W; x += 24) {
    ctx.beginPath();
    ctx.arc(x, 224, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f0f0f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "WudangSerif", "Noto Serif SC", "Songti SC", Georgia, serif';
  for (const cx of [W * 0.25, W * 0.75]) {
    ctx.fillText('紫  霄  宮', cx, 128);
  }

  const relData = ctx.getImageData(0, 0, W, H).data;
  const hBuf = new Float32Array(W * H);
  const diffCv = document.createElement('canvas');
  const rghCv = document.createElement('canvas');
  diffCv.width = rghCv.width = W;
  diffCv.height = rghCv.height = H;
  const dCtx = diffCv.getContext('2d');
  const gCtx = rghCv.getContext('2d');
  if (!dCtx || !gCtx) return createBlankMapSet([64, 50, 34]);

  const dImg = dCtx.createImageData(W, H);
  const gImg = gCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = (y * W + x) * 4;
      const rel = (relData[idx] ?? 0) / 255.0;
      const castGrain =
        vnoise(u * 24, v * 12, 24, 12) * 0.55 + vnoise(u * 64, v * 32, 64, 32) * 0.45;
      const patinaNoise = vnoise(u * 10 + 3.1, v * 6 + 1.7, 10, 6);
      hBuf[y * W + x] = rel * 0.8 + castGrain * 0.2;

      const isRelief = Math.max(0, Math.min(1, (rel - 0.42) / 0.48));
      const verdigris =
        (1.0 - isRelief) * Math.max(0, patinaNoise - 0.52) * 1.45 * (0.45 + 0.55 * v);

      let r = 64 + (castGrain - 0.5) * 16;
      let g = 50 + (castGrain - 0.5) * 14;
      let b = 34 + (castGrain - 0.5) * 10;
      r = r * (1 - verdigris) + 62 * verdigris;
      g = g * (1 - verdigris) + 98 * verdigris;
      b = b * (1 - verdigris) + 86 * verdigris;
      r = r * (1 - isRelief) + 188 * isRelief;
      g = g * (1 - isRelief) + 150 * isRelief;
      b = b * (1 - isRelief) + 86 * isRelief;

      dImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      dImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      dImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      dImg.data[idx + 3] = 255;

      const rough = Math.min(
        0.92,
        Math.max(0.24, 0.58 - isRelief * 0.28 + verdigris * 0.26 + (0.5 - castGrain) * 0.12),
      );
      const rv = Math.round(rough * 255);
      gImg.data[idx] = gImg.data[idx + 1] = gImg.data[idx + 2] = rv;
      gImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  gCtx.putImageData(gImg, 0, 0);
  const norCv = buildNormalCanvasFromHeight(hBuf, W, H, 5.2, true, false);
  return {
    map: toTex(diffCv, true, maxAniso, true),
    normalMap: toTex(norCv, false, maxAniso, true),
    roughnessMap: toTex(rghCv, false, maxAniso, true),
  };
}

/* ============================================================================
   4. TRUE CONCAVE CURVED 6-SIDED MING PAGODA ROOF GEOMETRY (六角反宇起翘炉顶)
   ============================================================================ */
function makeCurvedHexPagodaRoofGeo(
  rTop: number,
  rBot: number,
  height: number,
  upkick = 0.085,
  thick = 0.032,
  sides = 6,
): THREE.BufferGeometry {
  const rings = 8;
  const subPerSide = 4;
  const totalCols = sides * subPerSide;
  const pos: number[] = [];
  const idx: number[] = [];

  const evalPt = (col: number, s: number, isBottom: boolean): readonly [number, number, number] => {
    const sideIdx = Math.floor(col / subPerSide);
    const frac = (col % subPerSide) / subPerSide;
    const a0 = (sideIdx / sides) * Math.PI * 2;
    const a1 = ((sideIdx + 1) / sides) * Math.PI * 2;
    const rBase = THREE.MathUtils.lerp(rTop, rBot, s);
    const cornerWeight = Math.pow(Math.abs(frac * 2.0 - 1.0), 1.85);
    const lipT = Math.max(0, (s - 0.58) / 0.42);
    const flare = 1.0 + cornerWeight * lipT * lipT * 0.14;
    const x0 = Math.cos(a0) * rBase * flare;
    const z0 = Math.sin(a0) * rBase * flare;
    const x1 = Math.cos(a1) * rBase * flare;
    const z1 = Math.sin(a1) * rBase * flare;
    const x = x0 + (x1 - x0) * frac;
    const z = z0 + (z1 - z0) * frac;
    const y =
      Math.pow(1.0 - s, 1.85) * height +
      lipT * lipT * upkick * (0.35 + 0.65 * cornerWeight) -
      (isBottom ? thick : 0);
    return [x, y, z];
  };

  const stride = totalCols + 1;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, false));
    }
  }
  const botOff = (rings + 1) * stride;
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    for (let c = 0; c <= totalCols; c++) {
      pos.push(...evalPt(c % totalCols, s, true));
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < totalCols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, b, e, a, e, d);
      const ba = botOff + a;
      const bb = botOff + b;
      const bd = botOff + d;
      const be = botOff + e;
      idx.push(ba, be, bb, ba, bd, be);
    }
  }
  for (let c = 0; c < totalCols; c++) {
    const t0 = rings * stride + c;
    const t1 = t0 + 1;
    const b0 = botOff + t0;
    const b1 = botOff + t1;
    idx.push(t0, t1, b1, t0, b1, b0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   5. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`) + INCENSE WISPS
   ============================================================================ */
export function buildMingBronzeCenser({
  bronzeMat,
  basaltMat,
  slateMat,
  stoneMat,
  censerInfo,
  interactables,
  maxAniso = 4,
}: BuildMingBronzeCenserOptions): MingBronzeCenserResult {
  const group = new THREE.Group();
  group.name = 'ZixiaoBronzeCenser';

  const bronzeMaps = makeMingBronzeCenserMaps(maxAniso);
  const castBronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeMaps.map,
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0xffffff,
    roughness: 0.7,
    metalness: 0.76,
    envMapIntensity: 0.78,
  });
  const darkCastMat = new THREE.MeshStandardMaterial({
    normalMap: bronzeMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: bronzeMaps.roughnessMap,
    color: 0x4b3722,
    roughness: 0.54,
    metalness: 0.72,
    envMapIntensity: 0.45,
  });

  // Pale weathered Hanbaiyu square island pedestal jutting into the mirror pool (kept visible under Blender censer too — ZERO gold rim!)
  const altarPedestal = new THREE.Group();
  altarPedestal.name = 'Censer_Island_Pedestal';
  const altarSquare = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 2.86), stoneMat);
  altarSquare.position.set(0, -0.04, 0.14);
  altarSquare.receiveShadow = true;
  const altarSub = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.16, 2.98), slateMat);
  altarSub.position.set(0, -0.18, 0.14);
  altarSub.receiveShadow = true;
  altarPedestal.add(altarSquare, altarSub);

  const octBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.15, 8), stoneMat);
  octBase.rotation.y = Math.PI / 8;
  octBase.position.y = 0.15;
  octBase.castShadow = true;
  octBase.receiveShadow = true;
  const octWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.09, 8), slateMat);
  octWaist.rotation.y = Math.PI / 8;
  octWaist.position.y = 0.265;
  group.add(altarPedestal, octBase, octWaist);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const legPts = [
      new THREE.Vector3(ca * 0.46, 0.32, sa * 0.46),
      new THREE.Vector3(ca * 0.5, 0.46, sa * 0.5),
      new THREE.Vector3(ca * 0.44, 0.68, sa * 0.44),
      new THREE.Vector3(ca * 0.38, 0.86, sa * 0.38),
    ];
    const legMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(legPts), 14, 0.072, 10, false),
      darkCastMat,
    );
    legMesh.castShadow = true;
    const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.08, 10), basaltMat);
    paw.position.set(ca * 0.46, 0.34, sa * 0.46);
    const kneeRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 14), bronzeMat);
    kneeRing.position.set(ca * 0.47, 0.62, sa * 0.47);
    kneeRing.rotation.x = Math.PI / 2;
    group.add(legMesh, paw, kneeRing);
  }

  const latheProfile = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.28, 0.74),
    new THREE.Vector2(0.46, 0.84),
    new THREE.Vector2(0.55, 0.98),
    new THREE.Vector2(0.57, 1.12),
    new THREE.Vector2(0.53, 1.24),
    new THREE.Vector2(0.45, 1.32),
    new THREE.Vector2(0.43, 1.4),
    new THREE.Vector2(0.51, 1.46),
    new THREE.Vector2(0.49, 1.5),
    new THREE.Vector2(0.41, 1.48),
    new THREE.Vector2(0.39, 1.34),
  ];
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry(latheProfile, 48), castBronzeMat);
  cauldron.rotation.y = Math.PI * 0.5;
  cauldron.castShadow = true;
  cauldron.receiveShadow = true;
  const mouthRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 10, 36), bronzeMat);
  mouthRing.rotation.x = Math.PI / 2;
  mouthRing.position.y = 1.485;
  const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.018, 8, 36), bronzeMat);
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = 1.22;
  group.add(cauldron, mouthRing, shoulderRing);

  for (const sd of [-1, 1] as const) {
    const earPts = [
      new THREE.Vector3(sd * 0.54, 1.06, 0),
      new THREE.Vector3(sd * 0.74, 1.12, 0),
      new THREE.Vector3(sd * 0.76, 1.36, 0),
      new THREE.Vector3(sd * 0.68, 1.54, 0),
      new THREE.Vector3(sd * 0.5, 1.46, 0),
    ];
    const ear = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(earPts), 18, 0.034, 8, false),
      darkCastMat,
    );
    ear.castShadow = true;
    const earBoss = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bronzeMat);
    earBoss.position.set(sd * 0.74, 1.5, 0);
    group.add(ear, earBoss);
  }

  const balRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingBot.rotation.x = Math.PI / 2;
  balRingBot.position.y = 1.53;
  const balRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 6, 24), bronzeMat);
  balRingTop.rotation.x = Math.PI / 2;
  balRingTop.position.y = 1.66;
  group.add(balRingBot, balRingTop);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), darkCastMat);
    sp.position.set(Math.cos(a) * 0.41, 1.595, Math.sin(a) * 0.41);
    group.add(sp);
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.52, 8), darkCastMat);
    col.position.set(cx * 0.38, 1.76, cz * 0.38);
    const ribPts = [
      new THREE.Vector3(cx * 0.24, 2.2, cz * 0.24),
      new THREE.Vector3(cx * 0.48, 2.05, cz * 0.48),
      new THREE.Vector3(cx * 0.72, 2.09, cz * 0.72),
    ];
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 8, 0.013, 6, false),
      bronzeMat,
    );
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), bronzeMat);
    bell.position.set(cx * 0.68, 1.97, cz * 0.68);
    group.add(col, rib, bell);
  }
  const roof1 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.24, 0.66, 0.24, 0.075, 0.028, 6),
    darkCastMat,
  );
  roof1.position.y = 1.99;
  roof1.castShadow = true;
  group.add(roof1);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 6), darkCastMat);
    c2.position.set(cx * 0.21, 2.3, cz * 0.21);
    const rib2Pts = [
      new THREE.Vector3(cx * 0.08, 2.6, cz * 0.08),
      new THREE.Vector3(cx * 0.26, 2.46, cz * 0.26),
      new THREE.Vector3(cx * 0.45, 2.49, cz * 0.45),
    ];
    const rib2 = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib2Pts), 8, 0.01, 6, false),
      bronzeMat,
    );
    group.add(c2, rib2);
  }
  const roof2 = new THREE.Mesh(
    makeCurvedHexPagodaRoofGeo(0.07, 0.41, 0.19, 0.062, 0.022, 6),
    darkCastMat,
  );
  roof2.position.y = 2.42;
  roof2.castShadow = true;
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 12), bronzeMat);
  finialBase.position.y = 2.62;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), bronzeMat);
  finialOrb.scale.set(1.0, 1.45, 1.0);
  finialOrb.position.y = 2.71;
  group.add(roof2, finialBase, finialOrb);

  const emberUniforms: CenserEmberUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
  };
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: emberUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r > 1.0) discard;
        float breath = 0.72 + 0.28 * sin(uTime * 1.65) + uBoost * 0.6;
        float glow = exp(-r * r * 2.8) * breath;
        vec3 col = mix(vec3(0.86, 0.30, 0.08), vec3(1.0, 0.74, 0.34), glow * 0.7);
        gl_FragColor = vec4(col, clamp(glow * 0.78, 0.0, 0.92));
      }
    `,
  }) as CenserEmberShaderMat;

  const emberMesh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), emberMat);
  emberMesh.rotation.x = -Math.PI / 2;
  emberMesh.position.y = 1.44;
  group.add(emberMesh);

  const incenseUniforms: CenserIncenseUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uOpacity: { value: 1.0 },
  };
  const incenseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: incenseUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      uniform float uOpacity;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.04 + vec2(1.7, 3.2); a *= 0.5; }
        return v;
      }
      void main() {
        if (vUv.y <= 0.002 || vUv.y >= 0.998 || vUv.x <= 0.002 || vUv.x >= 0.998) discard;
        float y = clamp(vUv.y, 0.0001, 1.0);
        // Organic silky backlit curling incense tendrils drifting gently right & upward (delicate wisps, never thick white cotton!)
        float drift = y * y * 0.22 + y * 0.09;
        float s1 = sin(y * 9.2 - uTime * 1.05 + 0.5) * (0.032 + 0.13 * y) + drift;
        float s2 = cos(y * 7.1 - uTime * 0.84 + 2.1) * (0.028 + 0.15 * y) + drift * 0.78 - 0.05;
        float s3 = sin(y * 12.6 - uTime * 1.28 + 3.4) * (0.018 + 0.10 * y) + drift * 1.12 + 0.04;
        float w1 = mix(0.014, 0.072, y);
        float w2 = mix(0.018, 0.092, y);
        float w3 = mix(0.012, 0.062, y);
        float n1 = fbm(vec2(vUv.x * 5.6 + s1 * 2.8, y * 6.4 - uTime * 0.46));
        float n2 = fbm(vec2(vUv.x * 10.2 - s2 * 2.4, y * 10.4 - uTime * 0.68));
        float d1 = (vUv.x - 0.45 - s1) / max(w1, 0.006);
        float d2 = (vUv.x - 0.49 - s2) / max(w2, 0.006);
        float d3 = (vUv.x - 0.41 - s3) / max(w3, 0.006);
        float f1 = exp(-(d1 * d1));
        float f2 = exp(-(d2 * d2)) * 0.72;
        float f3 = exp(-(d3 * d3)) * 0.54;
        float wispMask = smoothstep(0.24, 0.84, n1 * 0.62 + n2 * 0.38);
        float filaments = (f1 + f2 + f3) * wispMask;
        float dPlume = (vUv.x - 0.46 - drift * 0.90) / mix(0.042, 0.16, y);
        float plume = exp(-(dPlume * dPlume)) * smoothstep(0.32, 0.88, n1) * 0.18;
        float core = filaments + plume;
        float edgeX = smoothstep(0.02, 0.18, vUv.x) * smoothstep(0.02, 0.18, 1.0 - vUv.x);
        float vertFade = smoothstep(0.04, 0.22, y) * (1.0 - smoothstep(0.46, 0.98, y));
        float alpha = core * edgeX * vertFade * (0.34 + 0.32 * uBoost) * uOpacity;
        if (!(alpha >= 0.006)) discard;
        float rimLit = smoothstep(0.24, 0.84, n2);
        vec3 col = mix(vec3(0.82, 0.85, 0.88), vec3(1.0, 0.96, 0.88), 0.44 + 0.40 * rimLit + 0.16 * uBoost);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as CenserIncenseShaderMat;

  const wispA = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 3.85), incenseMat);
  wispA.position.set(0.16, 3.75, 0);
  wispA.renderOrder = 5;
  const wispB = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 3.85), incenseMat);
  wispB.position.set(0.16, 3.75, 0);
  wispB.rotation.y = Math.PI * 0.44;
  wispB.renderOrder = 5;
  group.add(wispA, wispB);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.96, 2.85, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.45;
  hitMesh.userData = { kind: 'zixiao_censer', info: censerInfo };
  group.add(hitMesh);
  if (Array.isArray(interactables)) interactables.push(hitMesh);

  return { group, incenseMat, emberMat, hitMesh };
}

/* ============================================================================
   6. MINIMALIST ARCHITECTURAL MING COURTYARD BOLLARD LANTERN (极简铜框宫灯)
   ============================================================================ */
const lanternHaloMatShared = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vec2 c = (vUv - 0.5) * 2.0;
      float r2 = dot(c, c);
      if (r2 > 1.0) discard;
      float g = exp(-r2 * 3.4) * (1.0 - smoothstep(0.16, 1.0, r2));
      gl_FragColor = vec4(vec3(1.0, 0.64, 0.22), g * 0.34);
    }
  `,
});

const lanternCedarMatShared = new THREE.MeshStandardMaterial({
  color: 0x5c271a,
  roughness: 0.72,
  metalness: 0.06,
  envMapIntensity: 0.24,
});

export function buildMingCourtyardLantern({
  darkBronzeMat,
  bronzeMat,
  amberMat,
}: BuildMingCourtyardLanternOptions): THREE.Group {
  const grp = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), lanternCedarMatShared);
  plinth.position.y = 0.07;
  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), darkBronzeMat);
  plinthCap.position.y = 0.16;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.86, 0.12), lanternCedarMatShared);
  stem.position.y = 0.6;
  stem.castShadow = true;
  const headFallback = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), darkBronzeMat);
  tray.position.y = 1.04;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), amberMat);
  core.position.y = 1.23;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.024), lanternCedarMatShared);
      m.position.set(sx * 0.112, 1.23, sz * 0.112);
      headFallback.add(m);
    }
  }
  const capLower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), darkBronzeMat);
  capLower.position.y = 1.42;
  const capUpper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), darkBronzeMat);
  capUpper.position.y = 1.465;
  const capFinial = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.08), bronzeMat);
  capFinial.position.y = 1.505;
  headFallback.add(tray, core, capLower, capUpper, capFinial);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternHaloMatShared);
  halo.position.set(0, 1.24, 0.14);
  halo.renderOrder = 4;
  grp.add(plinth, plinthCap, stem, headFallback, halo);

  onMingArchKitReady((kit) => {
    headFallback.visible = false;
    const sculpted = new THREE.Group();
    sculpted.position.y = 1.24;
    sculpted.scale.setScalar(1.14);
    const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
    const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberMat);
    sculpted.add(frameMesh, coreMesh);
    grp.add(sculpted);
  });
  return grp;
}

/* ============================================================================
   7. OPEN-AIR EAST & WEST MING COURTYARD PAVING, ENCLOSURE WALLS & LANTERNS
   ============================================================================ */
export function buildMingCloisterWings({
  plazaGroup,
  TERRACE2_Y,
  wingLen,
  wingMidZ,
  materials,
  basaltMat,
  darkBronzeMat,
  amberLanternMat,
  carvedBalMat,
}: BuildMingCloisterWingsOptions): void {
  const { stoneMat, bronzeMat, glazedTileMat, glazedEaveMats, makeMingCurvedEaveGeo } = materials;
  const eaveMats: THREE.Material[] = [...glazedEaveMats];

  // Warm weathered limestone enclosure wall matching act2_target_a courtyard flanking walls!
  const courtyardWallMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: materials.stoneRough,
    color: 0xc2b9aa,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  const poolCurbMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: materials.stoneRough,
    color: 0xcbc3b5,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  for (const sd of [-1, 1] as const) {
    const sideDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.36, wingLen + 0.7), stoneMat);
    sideDeck.position.set(sd * 11.45, TERRACE2_Y - 0.14, wingMidZ);
    sideDeck.receiveShadow = true;
    const retain = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.38, wingLen + 0.7), poolCurbMat);
    retain.position.set(sd * 11.45, TERRACE2_Y - 0.32, wingMidZ);
    plazaGroup.add(sideDeck, retain);

    // Clean pale weathered Hanbaiyu stone pool curb (ZERO garish orange-gold curbGold strip!)
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, wingLen + 0.25), poolCurbMat);
    curb.position.set(sd * 7.22, TERRACE2_Y + 0.05, wingMidZ);
    curb.receiveShadow = true;
    plazaGroup.add(curb);

    // Warm glowing wooden/bronze Ming courtyard bollard lanterns reflecting in the mirror pool (matching act2_target_a!)
    for (const lz of [-76.8, -83.4]) {
      const lan = buildMingCourtyardLantern({
        darkBronzeMat,
        bronzeMat,
        basaltMat,
        amberMat: amberLanternMat,
      });
      lan.position.set(sd * 7.32, TERRACE2_Y + 0.04, lz);
      plazaGroup.add(lan);
    }

    // Traditional weathered limestone courtyard enclosure wall topped with peacock-blue glazed coping eaves (matching act2_target_a left & right walls!)
    const clX = sd * 12.65;
    const clLen = 20.5;
    const clMidZ = -79.2;
    const wallH = 2.65;
    const wallPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, clLen + 0.4), poolCurbMat);
    wallPlinth.position.set(clX, TERRACE2_Y + 0.28, clMidZ);
    wallPlinth.receiveShadow = true;
    const encWall = new THREE.Mesh(new THREE.BoxGeometry(0.44, wallH, clLen), courtyardWallMat);
    encWall.position.set(clX, TERRACE2_Y + wallH * 0.5 + 0.2, clMidZ);
    encWall.castShadow = true;
    encWall.receiveShadow = true;
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, clLen + 0.2), poolCurbMat);
    wallCap.position.set(clX, TERRACE2_Y + wallH + 0.22, clMidZ);
    plazaGroup.add(wallPlinth, encWall, wallCap);

    // Subtle carved dado panels along lower enclosure wall inner face
    const dadoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, clLen - 0.6), carvedBalMat);
    dadoPanel.position.set(clX - sd * 0.24, TERRACE2_Y + 0.62, clMidZ);
    plazaGroup.add(dadoPanel);

    // Peacock-turquoise glazed Ming coping eaves crowning the courtyard enclosure walls
    const eaveIn = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, -sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveIn.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    eaveIn.castShadow = true;
    eaveIn.receiveShadow = true;
    const eaveOut = new THREE.Mesh(
      makeMingCurvedEaveGeo(clLen + 0.8, 0.78, 0.36, 0.05, 0.075, sd),
      eaveMats.length > 0 ? eaveMats : glazedTileMat,
    );
    eaveOut.position.set(clX, TERRACE2_Y + wallH + 0.28, clMidZ);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, clLen + 0.86), glazedTileMat);
    ridge.position.set(clX, TERRACE2_Y + wallH + 0.66, clMidZ);
    plazaGroup.add(eaveIn, eaveOut, ridge);
  }
}
