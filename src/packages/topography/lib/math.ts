/**
 * Pure scalar math primitives shared across Layer 0 topography modules.
 */

export function clamp(value: number, min: number, max: number): number {
  return value <= min ? min : value >= max ? max : value;
}

export function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(x: number, edge0: number, edge1: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
