/**
 * Summit Recall Walk Kinematics & Memory Selection (#32).
 * Route progress only — never altitude, camera position, or inspect `viewP`.
 */
import { clamp } from './math';

export const VIEW = 0.92;
export const HIT = 0.95;
export const CLEAR = 0.97;
export const SEAL = 0.99;

export const SUMMIT_STATIONS: readonly [number, number, number, number] = Object.freeze([
  VIEW,
  HIT,
  0.96,
  SEAL,
]);

export type MemoryKind = 'steps' | 'beams' | 'sleeve' | 'cloud' | 'wall' | 'roof';

export interface MemoryStopRef {
  readonly id: string;
  readonly motifId: string;
}

export interface MemoryStats {
  readonly stops: readonly MemoryStopRef[];
  readonly dwellByWindow: Readonly<Record<string, number>>;
  readonly unlockedWonders: readonly string[];
}

export interface MemoryFlags {
  readonly masterSeen?: boolean;
  readonly beamsOpened?: boolean;
  readonly beamsExploded?: boolean;
}

export interface MemorySelection {
  readonly kind: MemoryKind;
  readonly squirrel: boolean;
}

export interface SummitWalkStatePort {
  targetP: number;
  currentP: number;
  inspecting?: unknown;
}

export interface SummitWalkController {
  wheel(dy: number, now: number): boolean;
  key(direction: number, page: boolean, repeat: boolean): boolean;
  drive(delta: number, fresh: boolean, page?: boolean): boolean;
  tick(seconds: number): boolean;
  reset(now: number): void;
}

/**
 * Select the primary Summit Recall memory motif and squirrel apparition flag
 * from visitor dwell weights, unlocked wonders, and interactive flags.
 */
export function selectMemory(stats: MemoryStats, flags: MemoryFlags): MemorySelection {
  let wall = 0;
  let roof = 0;
  for (const stop of stats.stops) {
    const weight = stats.dwellByWindow[stop.id] || 0;
    if (stop.motifId === 'taizipo_redwall') wall += weight;
    if (stop.motifId === 'zixiao_music') roof += weight;
  }
  const wonders = stats.unlockedWonders;
  const taiji = Boolean(flags.masterSeen) || wonders.includes('taiji_cloud');
  const beamSec = stats.dwellByWindow['twelve_beams'] || 0;
  const taiSec =
    (stats.dwellByWindow['taiji_master'] || 0) + (stats.dwellByWindow['taiji_cloud'] || 0);
  let kind: MemoryKind = 'steps';
  if (flags.beamsOpened && (!taiji || beamSec >= taiSec)) kind = 'beams';
  else if (taiji) kind = flags.masterSeen ? 'sleeve' : 'cloud';
  else if (Math.max(wall, roof) > 0.6) kind = wall >= roof ? 'wall' : 'roof';
  return { kind, squirrel: wonders.includes('feishu_nanyan') };
}

/**
 * Shared by pointer, wheel and keyboard. Input beyond the lead cap is discarded.
 * Keys may aim for a station, but do not get an exemption from the speed limit.
 */
export function createSummitWalk(
  state: SummitWalkStatePort,
  reduced = false,
): SummitWalkController {
  let station: number | null = null;
  let lastWheel = -Infinity;
  let wheelStarted = 0;
  let strength = 0;
  let ignoreWheel = false;

  function reset(now: number): void {
    station = null;
    if (state.currentP >= VIEW && state.currentP <= SEAL) state.targetP = state.currentP;
    lastWheel = now;
    ignoreWheel = true;
  }

  function drive(delta: number, fresh: boolean, page = false): boolean {
    const p = state.currentP;
    const forward = delta > 0;
    if (delta === 0) return false;
    if (p >= SEAL && forward) return fresh;
    if (p === VIEW && forward && !fresh && station === null && state.targetP <= VIEW) return false;
    if (reduced && !fresh) return false;
    station = null;
    if (p <= VIEW && (!forward || p < VIEW)) {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, 0, VIEW);
      return false;
    }
    if (page || reduced) {
      const list = forward ? SUMMIT_STATIONS : [...SUMMIT_STATIONS].reverse();
      station = list.find((n) => (forward ? n > p : n < p)) ?? null;
      state.targetP = reduced ? (station ?? p) : p;
    } else {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, Math.max(VIEW, p - 0.01), Math.min(SEAL, p + 0.006));
    }
    return false;
  }

  function wheel(dy: number, now: number): boolean {
    const fresh = now - lastWheel >= 140;
    const amount = Math.abs(dy);
    if (fresh) {
      ignoreWheel = false;
      wheelStarted = now;
      strength = amount;
    }
    lastWheel = now;
    if (!dy || ignoreWheel) return false;
    if (state.currentP < VIEW || (state.currentP === VIEW && dy < 0)) {
      strength = Math.max(strength, amount);
      const lead = 0.031;
      const d = clamp(dy, -90, 90) * 0.00015;
      const goal =
        state.currentP >= 0.9 && (state.targetP - state.currentP) * d < 0
          ? state.currentP
          : state.targetP;
      state.targetP = clamp(
        goal + d,
        Math.max(0, state.currentP - lead),
        Math.min(VIEW, state.currentP + lead),
      );
      return false;
    }
    const pushing =
      !reduced &&
      state.currentP === VIEW &&
      now - wheelStarted >= 250 &&
      amount >= Math.max(12, strength * 0.85);
    strength = Math.max(strength, amount);
    return drive(clamp(dy, -90, 90) * 0.0001, fresh || pushing);
  }

  function key(direction: number, page: boolean, repeat: boolean): boolean {
    if (repeat && (page || reduced || state.currentP === VIEW || state.currentP === SEAL)) {
      return false;
    }
    const local = state.currentP >= VIEW && !(state.currentP === VIEW && direction < 0);
    return drive(direction * (local ? 0.006 : page ? 0.08 : 0.035), !repeat, page);
  }

  function tick(seconds: number): boolean {
    const p = state.currentP;
    // Finish landing exactly, so the next gesture never depends on a float asymptote.
    const landing = state.targetP === VIEW && p >= VIEW - 0.005;
    if ((!landing && p < VIEW) || p > SEAL || state.targetP < VIEW) {
      station = null;
      return false;
    }
    if (reduced) {
      state.currentP = state.targetP;
      station = null;
      return true;
    }
    if (station !== null) state.targetP = clamp(station, p - 0.01, p + 0.006);
    const dt = clamp(seconds, 0, 0.1);
    const maxRate = p < HIT ? 0.035 : p < CLEAR ? 0.017 : 0.025;
    const next =
      p + clamp((state.targetP - p) * (1 - Math.exp(-16 * dt)), -0.06 * dt, maxRate * dt);
    state.currentP = Math.abs(next - state.targetP) < 0.0001 ? state.targetP : next;
    if (state.currentP === station) station = null;
    return true;
  }

  return { wheel, key, drive, tick, reset };
}
