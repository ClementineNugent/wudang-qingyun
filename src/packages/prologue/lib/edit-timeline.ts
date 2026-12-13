/**
 * Pure edit decisions for 「青绿破云 · 一息入山」 Anime Cinema × Live 3D Prologue.
 * Times are 24 fps film marks; pos 0..3 retains public chapter/seek & audio contracts.
 */

import type {
  CropRect,
  CutState,
  GatePose,
  PrologueChapter,
  PrologueEdit,
  PrologueLayers,
  PrologueManifestRaw,
  PrologueShot,
  PrologueShotId,
} from './types';

export const MANIFEST_URL = '/real_v7/prologue_mix/manifest.json';
export const DISSOLVE_START = 3;
export const MAX_POS = 3.45;
export const HEAD_FRAMES = 48;
export const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const EXPECTED_IDS: readonly PrologueShotId[] = [
  'anime_peaks',
  'anime_master',
  'live_zixiao_3d',
  'anime_summit',
  'anime_mirror',
];

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, x: number): number => a + (b - a) * x;
export const ease = (t: number): number => t * t * (3 - 2 * t);
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const ramp = (a: number, b: number, x: number): number => ease(clamp01((x - a) / (b - a)));

export function tallScreen(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= window.innerHeight;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function localPicture(url: unknown): url is string {
  return typeof url === 'string' && /^\/real_v7\/prologue_mix\/[a-z0-9-]+\.webp$/.test(url);
}

function isVec2(value: unknown): value is readonly [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

function isValidLayers(raw: unknown): raw is PrologueLayers {
  if (!isRecord(raw)) return false;
  const gate = isRecord(raw.gate) ? raw.gate : null;
  const breath = isRecord(raw.breath) ? raw.breath : null;
  const fgPine = isRecord(raw.fgPine) ? raw.fgPine : null;
  const fgPetals = isRecord(raw.fgPetals) ? raw.fgPetals : null;
  return Boolean(
    gate &&
    breath &&
    fgPine &&
    fgPetals &&
    localPicture(gate.src) &&
    localPicture(breath.src) &&
    localPicture(fgPine.src) &&
    localPicture(fgPetals.src),
  );
}

function isValidChapter(
  raw: unknown,
  index: number,
  timelineFrames: number,
): raw is PrologueChapter {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.verse === 'string' &&
    raw.verse.length > 0 &&
    typeof raw.title === 'string' &&
    raw.title.length > 0 &&
    raw.startFrame === (index * timelineFrames) / 4
  );
}

function isValidShot(
  raw: unknown,
  index: number,
  expectedId: PrologueShotId,
  timelineFrames: number,
): raw is PrologueShot {
  if (!isRecord(raw)) return false;
  if (
    raw.id !== expectedId ||
    !localPicture(raw.src) ||
    typeof raw.credit !== 'string' ||
    raw.credit.length === 0 ||
    typeof raw.byline !== 'string' ||
    raw.byline.length === 0 ||
    !isVec2(raw.focus) ||
    !isVec2(raw.zoom) ||
    typeof raw.startFrame !== 'number' ||
    typeof raw.endFrame !== 'number' ||
    raw.startFrame < 0 ||
    !(raw.startFrame < raw.endFrame) ||
    raw.endFrame >= timelineFrames
  ) {
    return false;
  }
  if (
    index < 4 &&
    (!localPicture(raw.field) || !localPicture(raw.portrait) || !localPicture(raw.portraitField))
  ) {
    return false;
  }
  return true;
}

/**
 * Validate and normalize an incoming prologue cinema manifest JSON payload.
 * Returns `null` if any structural, frame-continuity, or local asset invariant fails.
 */
export function readEdit(data: unknown): PrologueEdit | null {
  if (!isRecord(data)) return null;
  const { mode, fps, timelineFrames, chapters, shots, layers, handoffSeconds } = data;
  if (
    mode !== 'anime-cinema-3d' ||
    typeof fps !== 'number' ||
    !(fps > 0) ||
    typeof timelineFrames !== 'number' ||
    !Number.isInteger(timelineFrames) ||
    timelineFrames <= 0 ||
    typeof handoffSeconds !== 'number' ||
    !(handoffSeconds > 0) ||
    !Array.isArray(shots) ||
    shots.length !== 5 ||
    !Array.isArray(chapters) ||
    chapters.length !== 4 ||
    !isValidLayers(layers)
  ) {
    return null;
  }

  for (let i = 0; i < chapters.length; i++) {
    if (!isValidChapter(chapters[i], i, timelineFrames)) return null;
  }

  for (let i = 0; i < EXPECTED_IDS.length; i++) {
    const expectedId = EXPECTED_IDS[i];
    const shot = shots[i];
    if (!expectedId || !isValidShot(shot, i, expectedId, timelineFrames)) return null;
    if (i > 0) {
      const prev = shots[i - 1];
      if (
        !isRecord(prev) ||
        typeof prev.endFrame !== 'number' ||
        typeof prev.startFrame !== 'number'
      ) {
        return null;
      }
      if (shot.startFrame >= prev.endFrame || shot.startFrame <= prev.startFrame) {
        return null;
      }
    }
  }

  const firstShot = shots[0];
  const lastShot = shots[4];
  if (
    !isRecord(firstShot) ||
    !isRecord(lastShot) ||
    firstShot.startFrame !== 0 ||
    lastShot.endFrame !== timelineFrames - 1
  ) {
    return null;
  }

  const rawManifest = data as unknown as PrologueManifestRaw;
  return {
    ...rawManifest,
    duration: timelineFrames / fps,
  };
}

/** Resolve active outgoing/incoming shot indices, ink-wipe progress, and normalized shot u. */
export function cutAt(
  edit: PrologueEdit,
  pos: number,
  hasPlate: (index: number) => boolean = () => true,
  reduced = false,
): CutState {
  const frame = Math.min(edit.timelineFrames - 1, clamp01(pos / 3) * edit.timelineFrames);
  const chapter = Math.min(
    edit.chapters.length - 1,
    Math.floor((frame * edit.chapters.length) / edit.timelineFrames),
  );
  let a = -1;
  let b = -1;
  let blend = 0;

  for (let i = 0; i < edit.shots.length; i++) {
    const shot = edit.shots[i];
    if (!shot || frame < shot.startFrame) continue;
    if (!shot.live3d && !hasPlate(i)) continue;
    const shotA = a >= 0 ? edit.shots[a] : undefined;
    if (a < 0 || !shotA || shotA.endFrame < frame) {
      a = i;
      b = -1;
      blend = 0;
    } else {
      b = i;
      blend = clamp01((frame - shot.startFrame) / (shotA.endFrame + 1 - shot.startFrame));
      if (reduced) blend = blend >= 0.5 ? 1 : 0;
    }
  }

  const primary = blend < 0.5 ? a : b;
  const shotU = (idx: number): number => {
    if (idx < 0) return 0;
    const shot = edit.shots[idx];
    if (!shot) return 0;
    return clamp01((frame - shot.startFrame) / Math.max(1, shot.endFrame + 1 - shot.startFrame));
  };

  return { a, b, primary, blend, frame, chapter, uA: shotU(a), uB: shotU(b) };
}

/** Cinematic non-linear speed-ramped lens crop (handles ultra-wide 21:9 & vertical mobile). */
export function lens(
  shot: PrologueShot,
  frame: number,
  aspect: number,
  plateAspect: number,
  vertical: boolean,
  reduced = false,
): CropRect {
  if (shot.live3d) return [0, 0, 1, 1];
  const t = clamp01((frame - shot.startFrame) / (shot.endFrame + 1 - shot.startFrame));
  const [fx, fy] = vertical && shot.tallFocus ? shot.tallFocus : shot.focus;
  // Cinema speed-ramp: contemplative opening -> decisive rush into the ink-wipe exit
  const glide = mix(easeOut(t), easeInOut(t), 0.55);
  const zoom = reduced ? 1.03 : mix(shot.zoom[0], shot.zoom[1], glide);
  const safeAspect = Math.max(0.01, aspect);
  const safePlateAspect = Math.max(0.01, plateAspect);
  const w = Math.min(1, safeAspect / safePlateAspect) / zoom;
  const h = Math.min(1, safePlateAspect / safeAspect) / zoom;
  const shiftX =
    shot.id === 'anime_peaks'
      ? 0.14
      : shot.id === 'anime_master'
        ? 0.16
        : shot.id === 'anime_summit'
          ? -0.06
          : 0.0;
  const shiftY = shot.id === 'anime_summit' ? -0.1 : shot.id === 'anime_peaks' ? -0.05 : 0.0;
  const ax = reduced ? fx : clamp01(fx + shiftX * glide);
  const ay = reduced ? fy : clamp01(fy + shiftY * glide);
  return [(1 - w) * ax, (1 - h) * ay, w, h];
}

/** Xuanyue Stone Paifang pose during the final mirror-lake arrival and live 3D archway crossing. */
export function gatePose(pos: number, aspect: number, exit: number, reduced = false): GatePose {
  const arrive = reduced ? 1 : ramp(2.62, 2.86, pos);
  const dolly = reduced ? 0.62 : ramp(2.68, 3.06, pos);
  const travel = reduced ? 0 : ease(clamp01(exit));
  const safeAspect = Math.max(0.01, aspect);
  const initialH = Math.min(0.49, safeAspect * 0.66);
  const h = (initialH * (1 + 0.44 * dolly)) / (1 - 0.928 * travel);
  const w = (h * (1160 / 960)) / safeAspect;
  // Matches anime-mirror.webp water horizon cleanly at y = 0.605
  const footing = mix(0.605 + 0.068 * dolly + (1 - arrive) * 0.04, 0.435 + h * 0.77, travel);
  return { w, h, footing, arrive };
}

/** 2.39:1 anamorphic letterbox bar height (normalized 0..0.115 of viewport height), retracting on gate crossing. */
export function cinemaBarHeight(
  pos: number,
  aspect: number,
  crossing: number,
  reduced = false,
): number {
  if (reduced) return 0;
  const targetRatio = 2.35;
  const idealBar =
    aspect < targetRatio
      ? Math.min(0.108, Math.max(0.055, (1 - aspect / targetRatio) * 0.46))
      : 0.048;
  const enter = ramp(0.0, 0.12, pos);
  const retract = 1 - ramp(0.12, 0.88, crossing);
  return idealBar * enter * retract;
}
