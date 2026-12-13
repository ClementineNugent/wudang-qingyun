/**
 * Pure 3D Shichen Postcard Tactile Spring & Drag-Snap Math
 */

import type { Card3DState, Card3DStepResult } from './types';

export function faceIndexFromAngle(deg: number): number {
  const idx = Math.round(deg / 180);
  return idx === 0 ? 0 : idx;
}

export function isBackFaceIndex(idx: number): boolean {
  return ((idx % 2) + 2) % 2 === 1;
}

export function createCard3DState(): Card3DState {
  return {
    rafId: 0,
    lastTs: 0,
    rotY: 0,
    rotX: 0,
    scale: 1,
    renderRotY: 0,
    renderRotX: 0,
    renderScale: 1,
    targetRotY: 0,
    targetRotX: 0,
    velY: 0,
    velX: 0,
    scaleVel: 0,
    entranceActive: false,
    entranceStartTs: 0,
    entranceDuration: 1.2,
    entranceFromY: -26,
    entranceFromX: 8,
    idlePhase: 0,
    idleBlend: 0,
    hovering: false,
    hoverNX: 0,
    hoverNY: 0,
    hoverCurX: 0,
    hoverCurY: 0,
    pointerDown: false,
    pointerId: null,
    hasDragged: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastMoveTs: 0,
    totalTravel: 0,
    dragVelY: 0,
    lastFaceIdx: 0,
    lastFlipSoundTs: 0,
    sheenX: 0,
    sheenY: 0,
    sheenOp: 0,
  };
}

export function stepCard3DPhysics(
  card3D: Card3DState,
  dt: number,
  now: number,
  reduced: boolean,
): Card3DStepResult {
  let renderY = card3D.rotY;
  let renderX = card3D.rotX;
  let renderS = card3D.scale;
  let targetSheenX = 0;
  let targetSheenY = 0;
  let targetSheenOp = 0;
  let keepRunning = !reduced;

  if (card3D.entranceActive) {
    const t = Math.min(
      1,
      Math.max(0, (now - card3D.entranceStartTs) / 1000) / card3D.entranceDuration,
    );
    const ease = 1 - Math.pow(1 - t, 3.6);
    card3D.rotY = card3D.entranceFromY * (1 - ease);
    card3D.rotX = card3D.entranceFromX * (1 - ease);
    card3D.scale = 0.955 + 0.045 * ease;

    const sweep = Math.min(1, t / 0.92);
    const sweepEase = 1 - Math.pow(1 - sweep, 2.2);
    card3D.sheenX = -0.82 + 1.64 * sweepEase;
    card3D.sheenY = -0.32 + 0.64 * sweepEase;
    card3D.sheenOp = Math.sin(Math.PI * sweep) * 0.74;

    if (t >= 1) {
      card3D.entranceActive = false;
      card3D.rotY = 0;
      card3D.rotX = 0;
      card3D.scale = 1;
      card3D.targetRotY = 0;
      card3D.targetRotX = 0;
      card3D.velY = 0;
      card3D.velX = 0;
      card3D.idlePhase = 0;
      card3D.idleBlend = 0;
    }
    return {
      renderY: card3D.rotY,
      renderX: card3D.rotX,
      renderS: card3D.scale,
      keepRunning: true,
    };
  }

  if (card3D.pointerDown) {
    keepRunning = true;
    card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 7);
    const decay = 1 - Math.exp(-12 * dt);
    card3D.hoverCurX -= card3D.hoverCurX * decay;
    card3D.hoverCurY -= card3D.hoverCurY * decay;
    const radY = (renderY * Math.PI) / 180;
    targetSheenX = Math.sin(radY) * 0.78;
    targetSheenY = Math.max(-0.5, Math.min(0.5, -renderX / 22));
    targetSheenOp = card3D.hasDragged ? 0.34 + 0.42 * Math.abs(Math.sin(radY * 1.35)) : 0.48;
  } else {
    const subSteps = Math.min(10, Math.max(1, Math.ceil(dt / 0.014)));
    const h = dt / subSteps;
    for (let i = 0; i < subSteps; i++) {
      card3D.velY += ((card3D.targetRotY - card3D.rotY) * 48 - card3D.velY * 12.2) * h;
      card3D.rotY += card3D.velY * h;
      card3D.velX += ((card3D.targetRotX - card3D.rotX) * 64 - card3D.velX * 14.4) * h;
      card3D.rotX += card3D.velX * h;
      card3D.scaleVel += ((1 - card3D.scale) * 140 - card3D.scaleVel * 20) * h;
      card3D.scale += card3D.scaleVel * h;
    }

    const settledY =
      Math.abs(card3D.targetRotY - card3D.rotY) < 0.22 && Math.abs(card3D.velY) < 0.6;
    const settledX =
      Math.abs(card3D.targetRotX - card3D.rotX) < 0.12 && Math.abs(card3D.velX) < 0.35;
    const settledS = Math.abs(1 - card3D.scale) < 0.001 && Math.abs(card3D.scaleVel) < 0.008;

    if (settledY) {
      const normY = isBackFaceIndex(faceIndexFromAngle(card3D.targetRotY)) ? 180 : 0;
      card3D.rotY = normY;
      card3D.targetRotY = normY;
      card3D.velY = 0;
      card3D.lastFaceIdx = normY === 180 ? 1 : 0;
    }
    if (settledX) {
      card3D.rotX = card3D.targetRotX;
      card3D.velX = 0;
    }
    if (settledS) {
      card3D.scale = 1;
      card3D.scaleVel = 0;
    }

    const isSpinning = Math.abs(card3D.targetRotY - card3D.rotY) > 1.8 || Math.abs(card3D.velY) > 8;
    if (isSpinning || !settledY || !settledX || !settledS) keepRunning = true;

    const hoverLerp = 1 - Math.exp(-9 * dt);
    const wantHoverY = !reduced && card3D.hovering && !isSpinning ? card3D.hoverNX * 15.5 : 0;
    const wantHoverX = !reduced && card3D.hovering && !isSpinning ? -card3D.hoverNY * 10.5 : 0;
    card3D.hoverCurY += (wantHoverY - card3D.hoverCurY) * hoverLerp;
    card3D.hoverCurX += (wantHoverX - card3D.hoverCurX) * hoverLerp;

    if (!reduced && !card3D.hovering && !isSpinning) {
      card3D.idleBlend = Math.min(1, card3D.idleBlend + dt * 1.15);
      card3D.idlePhase += dt;
    } else {
      card3D.idleBlend = Math.max(0, card3D.idleBlend - dt * 4.5);
    }

    renderY =
      card3D.rotY + Math.sin(card3D.idlePhase * 0.78) * 6.0 * card3D.idleBlend + card3D.hoverCurY;
    renderX =
      card3D.rotX +
      Math.sin(card3D.idlePhase * 0.56 + 0.7) * 1.8 * card3D.idleBlend +
      card3D.hoverCurX;
    renderS = card3D.scale;

    if (isSpinning) {
      const radY = (renderY * Math.PI) / 180;
      targetSheenX = Math.sin(radY) * 0.75;
      targetSheenY = -renderX / 24;
      targetSheenOp = 0.28 + 0.44 * Math.abs(Math.sin(radY * 1.3));
    } else if (card3D.hovering && !reduced) {
      targetSheenX = card3D.hoverNX * 1.45;
      targetSheenY = card3D.hoverNY * 1.05;
      targetSheenOp = 0.62;
    } else if (!reduced && card3D.idleBlend > 0.01) {
      targetSheenX = Math.sin(card3D.idlePhase * 0.78) * 0.56;
      targetSheenY = Math.cos(card3D.idlePhase * 0.56 + 0.7) * 0.22;
      targetSheenOp =
        (0.2 + 0.18 * (0.5 + 0.5 * Math.cos(card3D.idlePhase * 0.78))) * card3D.idleBlend;
    }
  }

  const sheenLerp = 1 - Math.exp(-8.5 * dt);
  card3D.sheenX += (targetSheenX - card3D.sheenX) * sheenLerp;
  card3D.sheenY += (targetSheenY - card3D.sheenY) * sheenLerp;
  card3D.sheenOp += (targetSheenOp - card3D.sheenOp) * sheenLerp;

  return { renderY, renderX, renderS, keepRunning };
}

export function computeCardDragRelease(card3D: Card3DState, now: number): number {
  const releaseVel =
    now - card3D.lastMoveTs > 110 ? 0 : Math.max(-960, Math.min(960, card3D.dragVelY));
  let projected = card3D.rotY + releaseVel * 0.2;
  const curIdx = faceIndexFromAngle(card3D.rotY);
  if (faceIndexFromAngle(projected) === curIdx && Math.abs(releaseVel) > 150) {
    const deltaFromBase = card3D.rotY - curIdx * 180;
    if (Math.abs(deltaFromBase) > 22 && Math.sign(deltaFromBase) === Math.sign(releaseVel)) {
      projected = (curIdx + Math.sign(releaseVel)) * 180;
    }
  }
  const snapIdx = faceIndexFromAngle(projected);
  card3D.targetRotY = snapIdx * 180;
  card3D.targetRotX = 0;
  card3D.velY = releaseVel * 0.72;
  card3D.velX = 0;
  card3D.hasDragged = false;
  return snapIdx;
}
