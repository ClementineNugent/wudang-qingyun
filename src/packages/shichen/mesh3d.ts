/**
 * Wudang Craft Atelier — 3D Gilded-Edge Shichen Postcard Exhibit on Walnut Easel
 * Isolated Three.js secondary entry point for the Cultural Vitrine.
 */

import * as THREE from 'three';
import { DEFAULT_MOTIF, V7_MOTIFS } from './lib/shichen-data';
import { computeDaoistTimestamp } from './lib/daoist-calendar';
import { renderPostcardBack, renderPostcardFront } from './lib/postcard-renderer';
import type { PostcardExhibitUserData, ShichenConfig } from './lib/types';

export type { PostcardExhibitUserData } from './lib/types';

export interface LiveShichenState {
  readonly motifId?: string | null;
  readonly sealChar?: string | null;
}

function markOwned<T extends THREE.Material>(mat: T): T {
  mat.userData = { ...(mat.userData ?? {}), shopOwned: true };
  return mat;
}

export function buildPostcardConfig(
  motifId: string,
  unlockedWonders: readonly string[] = [],
  timestampMs: number = Date.now(),
  sealCharOverride: string | null = null,
): ShichenConfig {
  const motif = V7_MOTIFS.find((m) => m.id === motifId) ?? DEFAULT_MOTIF;
  const nowDate = new Date(timestampMs);
  const daoist = computeDaoistTimestamp(nowDate, motif.hexChar);
  return {
    motif,
    edition: motif,
    paletteId: motif.paletteId,
    stampId: motif.stampId,
    altitude: motif.alt || 1612,
    hexChar: motif.hexChar,
    hexName: motif.hexName,
    mountainTitle: motif.mountainTitle,
    memoryLine: `武当造物 · 《${motif.fullTitle}》鎏金花笺概念展品，承《黄帝内经》昼夜百刻时辰与四境云岚。`,
    sealChar: sealCharOverride || motif.hexChar,
    unlockedWonders: Array.isArray(unlockedWonders) ? [...unlockedWonders] : [],
    daoist,
    sealTimestampMs: timestampMs,
    postmarkTilt: -0.17,
  };
}

export function create3DPostcardExhibit(
  motifId: string,
  getUnlockedWonders?: (() => readonly string[]) | null,
  onTextureRedrawn?: (() => void) | null,
  getLiveShichenState: (() => LiveShichenState | null) | null = null,
): THREE.Group {
  const group = new THREE.Group();
  let disposed = false;
  let paintSeq = 0;
  let currentMotifId = motifId;

  const walnutMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b2518,
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
    }),
  );
  const brassInlayMat = markOwned(
    new THREE.MeshStandardMaterial({
      color: 0xd9b366,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );

  const easelBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.56), walnutMat);
  easelBase.position.set(0, 0.07, 0);
  easelBase.castShadow = true;
  easelBase.receiveShadow = true;

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.16), walnutMat);
  frontLip.position.set(0, 0.17, 0.2);
  const backLip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.16), walnutMat);
  backLip.position.set(0, 0.17, -0.2);
  const frontBrassBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.016, 0.016), brassInlayMat);
  frontBrassBar.position.set(0, 0.07, 0.284);
  group.add(easelBase, frontLip, backLip, frontBrassBar);

  let frontCv: HTMLCanvasElement | null = null;
  let backCv: HTMLCanvasElement | null = null;
  let frontTex: THREE.CanvasTexture | null = null;
  let backTex: THREE.CanvasTexture | null = null;

  if (typeof document !== 'undefined') {
    frontCv = document.createElement('canvas');
    frontCv.width = 1440;
    frontCv.height = 960;
    backCv = document.createElement('canvas');
    backCv.width = 1440;
    backCv.height = 960;

    frontTex = new THREE.CanvasTexture(frontCv);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = 8;
    backTex = new THREE.CanvasTexture(backCv);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = 8;
  }

  const notifyRedrawn = () => {
    if (!disposed && typeof onTextureRedrawn === 'function') onTextureRedrawn();
  };

  const paintBoth = (mId: string) => {
    if (disposed) return;
    const seq = ++paintSeq;
    currentMotifId = mId;
    if (!frontCv || !backCv || !frontTex || !backTex) return;

    const wonders = typeof getUnlockedWonders === 'function' ? getUnlockedWonders() : [];
    const liveSt = typeof getLiveShichenState === 'function' ? getLiveShichenState() : null;
    const sealOverride =
      liveSt && liveSt.sealChar && (!liveSt.motifId || liveSt.motifId === mId)
        ? liveSt.sealChar
        : null;
    const cfg = buildPostcardConfig(mId, wonders, Date.now(), sealOverride);

    const activeFrontCv = frontCv;
    const activeBackCv = backCv;
    const activeFrontTex = frontTex;
    const activeBackTex = backTex;

    renderPostcardFront(activeFrontCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
      renderPostcardFront(activeFrontCv, cfg);
      activeFrontTex.needsUpdate = true;
      notifyRedrawn();
    });
    renderPostcardBack(activeBackCv, cfg, (img) => {
      if (!img || disposed || seq !== paintSeq) return;
      renderPostcardBack(activeBackCv, cfg);
      activeBackTex.needsUpdate = true;
      notifyRedrawn();
    });
    activeFrontTex.needsUpdate = true;
    activeBackTex.needsUpdate = true;
    notifyRedrawn();
  };

  paintBoth(motifId);

  if (
    typeof document !== 'undefined' &&
    document.fonts &&
    typeof document.fonts.load === 'function'
  ) {
    Promise.allSettled([
      document.fonts.load('400 32px "WudangSerif"'),
      document.fonts.load('600 32px "WudangSerif"'),
      document.fonts.load('400 32px "WudangKai"'),
    ]).then(() => {
      if (!disposed) paintBoth(currentMotifId);
    });
  }

  const edgeGoldMat = markOwned(
    new THREE.MeshStandardMaterial({
      color: 0xdfb96a,
      roughness: 0.24,
      metalness: 0.88,
      emissive: 0x3b2608,
      emissiveIntensity: 0.16,
    }),
  );
  const frontMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.42,
      clearcoatRoughness: 0.24,
    }),
  );
  const backMat = markOwned(
    new THREE.MeshPhysicalMaterial({
      map: backTex,
      color: 0xd6d0c4,
      roughness: 0.82,
      metalness: 0.0,
      clearcoat: 0.0,
    }),
  );

  const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.58, 0.052), [
    edgeGoldMat,
    edgeGoldMat,
    edgeGoldMat,
    edgeGoldMat,
    frontMat,
    backMat,
  ]);
  cardMesh.position.set(0, 0.94, 0.01);
  cardMesh.rotation.x = -0.055;
  cardMesh.castShadow = true;
  cardMesh.receiveShadow = true;
  group.add(cardMesh);

  const userData: PostcardExhibitUserData = {
    isPostcardExhibit: true,
    updateMotif: paintBoth,
    repaint: () => {
      if (!disposed) paintBoth(currentMotifId);
    },
    markDisposed: () => {
      disposed = true;
      paintSeq += 1;
    },
  };
  group.userData = userData;
  return group;
}
