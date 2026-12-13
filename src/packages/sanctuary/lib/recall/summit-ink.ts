import type { MemoryFlags, MemoryKind, MemorySelection, MemoryStats } from '../../../topography';

/**
 * Summit Recall Real-Photo Memory Profile, Architectural Gold-Blueprint Painter,
 * and Submerged 44m Celestial Mountain Astrolabe Base (#32 Anime Rework — Style A).
 */

export type RecallWingKind = MemoryKind | 'nanyan' | 'cloudsea';

export interface RecallWingSpec {
  readonly kind: RecallWingKind;
  readonly url: string | null;
  readonly uvCrop?: readonly [number, number, number, number];
  readonly shortPhrase: string;
  readonly label: string;
}

export interface SummitRecallProfile {
  readonly key: string;
  readonly left: RecallWingSpec;
  readonly right: RecallWingSpec;
  readonly epigraph: string;
  readonly squirrel: boolean;
}

const MEMORY_ASSETS: Record<RecallWingKind, RecallWingSpec> = {
  beams: {
    kind: 'beams',
    url: null, // Rendered at high resolution via paintMortiseBlueprint()
    shortPhrase: '亲解五云十二梁',
    label: '一柱十二梁 · 榫卯营造',
  },
  sleeve: {
    kind: 'sleeve',
    url: '/real_v7/official/wudang_kungfu_fuchen.webp',
    shortPhrase: '曾观孤崖太极势',
    label: '孤崖太极 · 拂尘清风',
  },
  cloud: {
    kind: 'cloud',
    url: '/real_v7/official/zixiao_taichi_dawn.webp',
    shortPhrase: '曾拨紫霄云幕',
    label: '紫霄拨云 · 晨练太极',
  },
  wall: {
    kind: 'wall',
    url: '/real_v7/photos/taizipo_a.webp',
    shortPhrase: '曾立九曲丹墙',
    label: '太子坡 · 九曲黄河墙',
  },
  roof: {
    kind: 'roof',
    url: '/real_v7/photos/zixiao_panorama.webp',
    shortPhrase: '曾仰紫霄重檐',
    label: '紫霄宫 · 孔雀蓝琉璃',
  },
  nanyan: {
    kind: 'nanyan',
    url: '/real_v7/photos/nanyan_palace.webp',
    shortPhrase: '曾探南岩绝壁',
    label: '南岩宫 · 独阳绝壁',
  },
  steps: {
    kind: 'steps',
    url: '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp',
    uvCrop: [0.52, 0.04, 0.46, 0.92], // Pure Ming landscape painting half (excludes white colophon gutter)
    shortPhrase: '循古图拾级入山',
    label: '明·宋旭《武当山图》',
  },
  cloudsea: {
    kind: 'cloudsea',
    url: '/real_v7/official/dayue_taihe_cloudsea.webp',
    shortPhrase: '独观天柱破晓',
    label: '大岳太和 · 云海天柱',
  },
};

function resolveAsset(kind: string | undefined): RecallWingSpec {
  if (kind && Object.prototype.hasOwnProperty.call(MEMORY_ASSETS, kind)) {
    return MEMORY_ASSETS[kind as RecallWingKind];
  }
  return MEMORY_ASSETS.steps;
}

/**
 * Derive a dual-wing personalized recall profile + concise 1-line Song epigraph
 * from the visitor's real journey snapshot and selectMemory() output.
 */
export function buildSummitRecallProfile(
  stats: Partial<MemoryStats> | null | undefined,
  flags: MemoryFlags | null | undefined,
  memory: Partial<MemorySelection> | null | undefined,
): SummitRecallProfile {
  const primary = resolveAsset(memory?.kind);
  const primaryKind = primary.kind;
  const dwell = stats?.dwellByWindow ?? {};
  const wonders = stats?.unlockedWonders ?? [];
  const stops = stats?.stops ?? [];

  let wallSec = 0;
  let roofSec = 0;
  let nanyanSec = 0;
  for (const stop of stops) {
    const w = dwell[stop.id] ?? 0;
    if (stop.motifId === 'taizipo_redwall') wallSec += w;
    else if (stop.motifId === 'zixiao_music') roofSec += w;
    else if (stop.motifId === 'nanyan_cliff') nanyanSec += w;
  }

  // Pick a distinct complementary memory for the right curved water-silk wing
  const candidates: Array<{ readonly kind: RecallWingKind; readonly score: number }> = [];
  if (primaryKind !== 'beams' && flags?.beamsOpened) {
    candidates.push({ kind: 'beams', score: 20 + (dwell['twelve_beams'] ?? 0) });
  }
  if (primaryKind !== 'sleeve' && flags?.masterSeen) {
    candidates.push({ kind: 'sleeve', score: 18 + (dwell['taiji_master'] ?? 0) });
  }
  if (primaryKind !== 'cloud' && wonders.includes('taiji_cloud')) {
    candidates.push({ kind: 'cloud', score: 16 + (dwell['taiji_cloud'] ?? 0) });
  }
  if (primaryKind !== 'nanyan' && (wonders.includes('feishu_nanyan') || nanyanSec > 0.6)) {
    candidates.push({
      kind: 'nanyan',
      score: 12 + nanyanSec + (wonders.includes('feishu_nanyan') ? 8 : 0),
    });
  }
  if (primaryKind !== 'roof' && roofSec > 0.6) {
    candidates.push({ kind: 'roof', score: 8 + roofSec });
  }
  if (primaryKind !== 'wall' && wallSec > 0.6) {
    candidates.push({ kind: 'wall', score: 8 + wallSec });
  }
  candidates.sort((a, b) => b.score - a.score);

  const topCandidate = candidates[0];
  const secondaryKind: RecallWingKind = topCandidate
    ? topCandidate.kind
    : primaryKind === 'steps'
      ? 'cloudsea'
      : primaryKind === 'roof'
        ? 'cloudsea'
        : 'steps';
  const secondary = MEMORY_ASSETS[secondaryKind] ?? MEMORY_ASSETS.cloudsea;

  // Compose a restrained 10-16 character museum epigraph reflecting actual journey
  let epigraph: string;
  if (memory?.squirrel) {
    epigraph =
      primaryKind === 'steps'
        ? '循云阶而上 · 邂逅绝壁灵鼯'
        : `${primary.shortPhrase} · 邂逅绝壁灵鼯`;
  } else if (candidates.length > 0) {
    epigraph = `${primary.shortPhrase} · ${secondary.shortPhrase}`;
  } else if (primaryKind !== 'steps') {
    epigraph = `${primary.shortPhrase} · 独观天柱破晓`;
  } else {
    epigraph = '越玄岳千六百米 · 独观天柱破晓';
  }

  return {
    key: `${primary.kind}|${secondary.kind}|${memory?.squirrel ? '1' : '0'}`,
    left: primary,
    right: secondary,
    epigraph,
    squirrel: Boolean(memory?.squirrel),
  };
}

/**
 * High-craft 1024x640 Song architectural gold-line blueprint of 「一柱十二梁」
 * (mortise-tenon radial elevation + cross-section geometry on celadon-xuan silk).
 */
export function paintMortiseBlueprint(canvas: HTMLCanvasElement): void {
  const w = canvas.width || 1024;
  const h = canvas.height || 640;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D context unavailable');

  g.clearRect(0, 0, w, h);
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#132836');
  bg.addColorStop(0.5, '#1d3c4d');
  bg.addColorStop(1, '#10222e');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Subtle architectural drafting grid & concentric Song compass circles
  g.strokeStyle = 'rgba(205, 236, 248, 0.12)';
  g.lineWidth = 1;
  for (let x = 64; x < w; x += 64) {
    g.beginPath();
    g.moveTo(x, 36);
    g.lineTo(x, h - 36);
    g.stroke();
  }
  for (let y = 64; y < h; y += 64) {
    g.beginPath();
    g.moveTo(48, y);
    g.lineTo(w - 48, y);
    g.stroke();
  }

  const cx = w * 0.5;
  const cy = h * 0.5;
  for (const r of [112, 186, 252] as const) {
    g.beginPath();
    g.setLineDash(r === 186 ? [6, 8] : []);
    g.strokeStyle = r === 186 ? 'rgba(235, 209, 151, 0.34)' : 'rgba(205, 236, 248, 0.20)';
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([]);

  // Central monumental timber column (一柱)
  const colGrad = g.createLinearGradient(cx - 28, 0, cx + 28, 0);
  colGrad.addColorStop(0, '#2a4f5e');
  colGrad.addColorStop(0.45, '#d8f1fa');
  colGrad.addColorStop(1, '#1d3947');
  g.fillStyle = 'rgba(18, 42, 56, 0.85)';
  g.fillRect(cx - 26, 72, 52, h - 144);
  g.strokeStyle = colGrad;
  g.lineWidth = 2.6;
  g.strokeRect(cx - 26, 72, 52, h - 144);

  // 12 interlocking radial-staggered Ming mortise-tenon beams (十二梁)
  const tiers = [
    { y: -162, lenL: 265, lenR: 290, thick: 22, gold: true },
    { y: -110, lenL: 340, lenR: 230, thick: 20, gold: false },
    { y: -56, lenL: 295, lenR: 355, thick: 24, gold: true },
    { y: 2, lenL: 372, lenR: 325, thick: 26, gold: false },
    { y: 58, lenL: 318, lenR: 365, thick: 22, gold: true },
    { y: 114, lenL: 255, lenR: 280, thick: 20, gold: false },
  ] as const;
  for (const tr of tiers) {
    const yy = cy + tr.y;
    const x0 = cx - tr.lenL;
    const bw = tr.lenL + tr.lenR;
    // Soft translucent timber body
    g.fillStyle = tr.gold ? 'rgba(232, 202, 138, 0.16)' : 'rgba(195, 234, 248, 0.12)';
    g.fillRect(x0, yy - tr.thick * 0.5, bw, tr.thick);
    // Outer precision wireframe
    g.strokeStyle = tr.gold ? 'rgba(244, 218, 160, 0.90)' : 'rgba(218, 244, 255, 0.78)';
    g.lineWidth = tr.gold ? 2.4 : 1.9;
    g.strokeRect(x0, yy - tr.thick * 0.5, bw, tr.thick);
    // Stepped mortise-tenon teeth & hardwood wedge pins at center column
    g.strokeStyle = '#fff8e2';
    g.lineWidth = 2.0;
    g.strokeRect(cx - 42, yy - tr.thick * 0.34, 84, tr.thick * 0.68);
    // End-cap brackets & diagonal cantilever struts
    for (const ex of [x0 + 18, x0 + bw - 18] as const) {
      g.beginPath();
      g.moveTo(ex, yy - tr.thick * 0.5);
      g.lineTo(ex, yy + tr.thick * 0.5);
      g.stroke();
    }
  }

  // Diagonal cantilevered eave struts (斜撑) framing the upper tiers
  g.strokeStyle = 'rgba(238, 212, 154, 0.65)';
  g.lineWidth = 2.0;
  for (const sd of [-1, 1] as const) {
    g.beginPath();
    g.moveTo(cx + sd * 26, cy + 165);
    g.lineTo(cx + sd * 245, cy - 165);
    g.moveTo(cx + sd * 26, cy + 95);
    g.lineTo(cx + sd * 315, cy - 58);
    g.stroke();
  }

  // Subtle top-right blueprint calligraphy mark
  g.fillStyle = 'rgba(242, 232, 200, 0.85)';
  g.font = '600 22px "Noto Serif SC", "Songti SC", serif';
  g.textAlign = 'right';
  g.fillText('五云楼 · 一柱十二梁榫卯构', w - 64, 72);
  g.fillStyle = 'rgba(205, 236, 248, 0.55)';
  g.font = '400 13px sans-serif';
  g.fillText('MORTISE-TENON ELEVATION · 600M', w - 64, 96);
}

/**
 * Fallback / base 512x512 submerged celestial astrolabe & layered Song mountain ridge
 * texture painted into the 44m Sky-Mirror water uniform `uInk`.
 */
export function paintInk(
  canvas: HTMLCanvasElement,
  kind: string = 'steps',
  _squirrel: boolean = false,
): void {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D context unavailable');
  const S = canvas.width || 512;
  g.clearRect(0, 0, S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  // Radial Song-celadon mountain silhouettes & celestial astrolabe rings (seamless on 44m pool!)
  const radBg = g.createRadialGradient(cx, cy, S * 0.04, cx, cy, S * 0.5);
  radBg.addColorStop(0, 'rgba(180, 230, 248, 0.16)');
  radBg.addColorStop(0.55, 'rgba(34, 82, 104, 0.28)');
  radBg.addColorStop(1, 'rgba(14, 34, 46, 0.0)');
  g.fillStyle = radBg;
  g.fillRect(0, 0, S, S);

  // Delicate concentric Daoist celestial rings & 8-direction azimuth ticks
  const rings: ReadonlyArray<readonly [number, number, number[]]> = [
    [0.16, 0.42, []],
    [0.29, 0.3, [4, 7]],
    [0.41, 0.36, []],
    [0.47, 0.22, [2, 6]],
  ];
  for (const [frac, alpha, dash] of rings) {
    g.save();
    g.beginPath();
    g.setLineDash(dash);
    g.strokeStyle =
      frac === 0.29 ? `rgba(235, 210, 152, ${alpha})` : `rgba(212, 240, 252, ${alpha})`;
    g.lineWidth = frac === 0.41 ? 1.6 : 1.1;
    g.arc(cx, cy, S * frac, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = S * (major ? 0.37 : 0.395);
    const r1 = S * 0.435;
    g.beginPath();
    g.strokeStyle = major ? 'rgba(235, 210, 152, 0.52)' : 'rgba(205, 236, 248, 0.28)';
    g.lineWidth = major ? 1.5 : 0.9;
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }

  // Layered flowing Song mountain ridges circling the outer rim (never childish blocks!)
  const layers = kind === 'beams' ? 3 : 2;
  for (let li = 0; li < layers; li++) {
    g.beginPath();
    const baseR = S * (0.24 + li * 0.085);
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      const ridge =
        Math.sin(a * 5 + li * 1.9) * 14 +
        Math.cos(a * 9 - li * 2.4) * 8 +
        Math.sin(a * 13 + li) * 4;
      const r = baseR + ridge;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.strokeStyle = li === 0 ? 'rgba(220, 244, 255, 0.34)' : 'rgba(235, 210, 152, 0.26)';
    g.lineWidth = 1.4;
    g.stroke();
  }
}
