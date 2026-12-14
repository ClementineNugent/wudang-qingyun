import * as THREE from 'three';
import {
  TERRACE2_Y as DEFAULT_TERRACE2_Y,
  TERRACE3_Y as DEFAULT_TERRACE3_Y,
} from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import type { Acts34HelpersPort, Acts34SharedCraft } from './shared-craft';

/**
 * acts34/act3-nanyan.ts — Zixiao Rear Courtyard, 14-Step Stairway 2,
 * and Act 3 Nanyan Cliff Mirror Gallery (南岩绝壁 · 1050M · 龙头香).
 *
 * All heavy Act 3 assets (/models/nanyan_cliff_pine.glb, quartzite PBR maps,
 * Dragon-Head Incense, HeXi Caihua, & Wudang canyon cliff/peak panoramas) are
 * strictly deferred behind idempotent ensureAct3AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface BuildAct3NanyanOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly helpers?: Acts34HelpersPort;
  readonly TERRACE2_Y?: number;
  readonly TERRACE3_Y?: number;
  readonly interactables?: THREE.Object3D[];
}

export interface Act3NanyanUpdateOptions {
  readonly nanyanMix?: number;
  readonly mistGateMix?: number;
}

export interface Act3NanyanController {
  readonly dragonArtifactGroup: THREE.Group;
  triggerDragonIncense(): void;
  ensureAct3AssetsLoaded(): void;
  setFarHidden(): void;
  update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    camZ: number,
    options?: Act3NanyanUpdateOptions,
  ): void;
}

interface DeferredPhotoBinding {
  readonly url: string;
  readonly mat: THREE.ShaderMaterial;
}

interface CliffMistRibbon {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly baseX: number;
  readonly baseOp: number;
  readonly phase: number;
}

export function buildAct3Nanyan({
  root,
  shared,
  helpers = {},
  TERRACE2_Y = DEFAULT_TERRACE2_Y,
  TERRACE3_Y = DEFAULT_TERRACE3_Y,
  interactables = [],
}: BuildAct3NanyanOptions): Act3NanyanController {
  const {
    timberMat,
    baseFogColor,
    darkBronzeMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3PeacockEaveMats,
    act3AntiqueBronzeMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    ensureAct3CraftTexturesLoaded,
    addSculptedKarstCrag,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeCutoutCliffMat,
    makeRealCloudPuffMat,
  } = shared;
  const { makeMingCurvedEaveGeo } = helpers;
  const woodMat = timberMat ?? darkBronzeMat;

  /* ==========================================================================
     1. ZIXIAO REAR SUNLIT MOUNTAIN COURTYARD (紫霄后庭云台, z = -103.5 -> -108.8, y = 5.32m)
        + MONOTONIC 14-STEP CLOUD STAIRWAY (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
        Weathered mossy Ming dressed ashlar stone steps & parapets (zero garish gold stripes!)
     ========================================================================== */
  const ZIXIAO_REAR_Y = TERRACE2_Y + 1.72; // 5.32m — flush with Zixiao Main Hall sanctuary floor!
  const REAR_DECK_Z0 = -103.52;
  const STAIR2_Z0 = -108.8;
  const STAIR2_Z1 = -121.2;

  const rearDeckLen = REAR_DECK_Z0 - STAIR2_Z0;
  const rearDeckMidZ = (REAR_DECK_Z0 + STAIR2_Z0) * 0.5;
  addBox(root, 11.0, 0.34, rearDeckLen, act3AshlarMat, 0, ZIXIAO_REAR_Y - 0.17, rearDeckMidZ, {
    receiveShadow: true,
  });
  addBox(root, 10.8, 0.72, rearDeckLen, act3DarkAshlarMat, 0, ZIXIAO_REAR_Y - 0.68, rearDeckMidZ);

  for (const sd of [-1, 1] as const) {
    // Dressed stone side parapets & return walls cleanly docked into Stairway 2 newels
    addBox(root, 0.28, 0.62, rearDeckLen, act3AshlarMat, sd * 5.25, ZIXIAO_REAR_Y + 0.31, rearDeckMidZ);
    addBox(
      root,
      0.34,
      0.07,
      rearDeckLen + 0.04,
      act3VoussoirMat,
      sd * 5.25,
      ZIXIAO_REAR_Y + 0.655,
      rearDeckMidZ,
    );
    addBox(root, 2.03, 0.62, 0.28, act3AshlarMat, sd * 4.105, ZIXIAO_REAR_Y + 0.31, STAIR2_Z0 + 0.12);
    addBox(
      root,
      2.01,
      0.07,
      0.34,
      act3VoussoirMat,
      sd * 4.095,
      ZIXIAO_REAR_Y + 0.655,
      STAIR2_Z0 + 0.12,
    );

    for (const pz of [-104.6, -106.7, -108.65] as const) {
      addBox(root, 0.26, 0.82, 0.26, act3DarkAshlarMat, sd * 5.25, ZIXIAO_REAR_Y + 0.41, pz);
      addBox(root, 0.32, 0.07, 0.32, act3VoussoirMat, sd * 5.25, ZIXIAO_REAR_Y + 0.855, pz);
    }
    buildMinimalLantern(sd * 3.55, ZIXIAO_REAR_Y + 0.02, STAIR2_Z0 + 0.42, 0.82, true);
  }

  // 14 Broad Monotonic Mossy Stone Cloud Steps (z = -108.8 -> -121.2, y = +5.32m -> +9.20m)
  const STEP2_COUNT = 14;
  const step2Run = (STAIR2_Z0 - STAIR2_Z1) / STEP2_COUNT;
  const step2Rise = (TERRACE3_Y - ZIXIAO_REAR_Y) / STEP2_COUNT;

  for (let i = 0; i < STEP2_COUNT; i++) {
    const yTop = ZIXIAO_REAR_Y + (i + 1) * step2Rise;
    const zMid = STAIR2_Z0 - (i + 0.5) * step2Run;
    const stepH = step2Rise + 0.48;
    addBox(root, 5.6, stepH, step2Run + 0.04, act3AshlarMat, 0, yTop - stepH * 0.5, zMid, {
      receiveShadow: true,
    });
    if (i === 4 || i === 8) {
      for (const sd of [-1, 1] as const) {
        addBox(root, 0.15, 0.78, 0.15, darkBronzeMat, sd * 2.94, yTop + 0.39, zMid);
        addBox(root, 0.2, 0.05, 0.2, act3VoussoirMat, sd * 2.94, yTop + 0.8, zMid);
      }
    }
  }

  const s2Len = Math.hypot(STAIR2_Z0 - STAIR2_Z1, TERRACE3_Y - ZIXIAO_REAR_Y);
  const s2Ang = Math.atan2(TERRACE3_Y - ZIXIAO_REAR_Y, STAIR2_Z0 - STAIR2_Z1);
  const s2YMid = (ZIXIAO_REAR_Y + TERRACE3_Y) * 0.5;
  const s2ZMid = (STAIR2_Z0 + STAIR2_Z1) * 0.5;

  const s2SpineGrp = new THREE.Group();
  s2SpineGrp.position.set(0, s2YMid - 0.86, s2ZMid);
  s2SpineGrp.rotation.x = s2Ang;
  s2SpineGrp.add(new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.48, s2Len - 0.12), act3DarkAshlarMat));
  root.add(s2SpineGrp);

  addSculptedKarstCrag(root, {
    cx: 0.0,
    cz: -112.4,
    rx: 4.1,
    rz: 2.7,
    yTop: ZIXIAO_REAR_Y - 0.85,
    yBot: 1.0,
    segs: 18,
    tiers: 7,
    seed: 31.4,
    taperPow: 1.05,
  });
  addSculptedKarstCrag(root, {
    cx: 0.0,
    cz: -118.4,
    rx: 4.3,
    rz: 2.7,
    yTop: ZIXIAO_REAR_Y + 1.05,
    yBot: 1.2,
    segs: 18,
    tiers: 7,
    seed: 35.9,
    taperPow: 1.08,
  });

  for (const sd of [-1, 1] as const) {
    addBox(root, 0.26, 0.36, s2Len - 0.12, act3AshlarMat, sd * 2.94, s2YMid + 0.06, s2ZMid - 0.04, {
      rotX: s2Ang,
    });
    addBox(
      root,
      0.06,
      0.036,
      s2Len - 0.1,
      act3AntiqueBronzeMat,
      sd * 2.94,
      s2YMid + 0.78,
      s2ZMid - 0.03,
      { rotX: s2Ang },
    );
    addBox(root, 0.34, 0.86, 0.34, act3AshlarMat, sd * 2.94, ZIXIAO_REAR_Y + 0.43, STAIR2_Z0 + 0.04);
    addBox(root, 0.4, 0.07, 0.4, act3VoussoirMat, sd * 2.94, ZIXIAO_REAR_Y + 0.895, STAIR2_Z0 + 0.04);
    addBox(root, 0.36, 0.86, 0.36, act3AshlarMat, sd * 2.94, TERRACE3_Y + 0.43, STAIR2_Z1 - 0.06);
    addBox(root, 0.42, 0.07, 0.42, act3VoussoirMat, sd * 2.94, TERRACE3_Y + 0.895, STAIR2_Z1 - 0.06);
  }

  // Dry bluestone entry threshold apron at top of Stairway 2 bridging into mirrorTerrace3 (-121.55)
  addBox(root, 11.6, 0.28, 0.56, act3AshlarMat, 0.08, TERRACE3_Y + 0.015, STAIR2_Z1 - 0.16, {
    receiveShadow: true,
  });

  /* ==========================================================================
     2. ACT 3: NANYAN CLIFF MIRROR GALLERY (南岩绝壁 · 1050M, y = +9.2m)
        Aged Mottled Ming Cinnabar Gallery Wall + Glossy Peacock-Turquoise Eaves
        + Mossy Ashlar Walkways & Cliff Parapet + Dragon Head Incense Shrine
        + Soaring Sunlit Wudang Karst Canyon Cliffs & Gnarled Cliff Pines!
     ========================================================================== */
  const ACT3_Z0 = -121.2;
  const ACT3_Z1 = -162.0;
  const ACT3_LEN = ACT3_Z0 - ACT3_Z1; // 40.8m
  const ACT3_ZMID = (ACT3_Z0 + ACT3_Z1) * 0.5; // -141.6

  // Right Aged Mottled Ming Cinnabar Gallery Wall (x = +6.1, inner face +5.76 matching WINDOWS[6..9])
  addBox(root, 0.68, 5.25, ACT3_LEN, act3CrimsonWallMat, 6.1, TERRACE3_Y + 2.62, ACT3_ZMID, {
    castShadow: true,
    receiveShadow: true,
  });
  // Weathered mossy dressed ashlar stone base dado + carved coping strip
  addBox(root, 0.78, 0.62, ACT3_LEN + 0.1, act3AshlarMat, 6.08, TERRACE3_Y + 0.3, ACT3_ZMID, {
    receiveShadow: true,
  });
  addBox(root, 0.82, 0.08, ACT3_LEN + 0.12, act3VoussoirMat, 6.07, TERRACE3_Y + 0.63, ACT3_ZMID);

  // Glossy Peacock-Turquoise Glazed Curved Eaves + Exposed Dark-Cedar Beam & Rafters!
  if (typeof makeMingCurvedEaveGeo === 'function') {
    addBox(root, 0.88, 0.18, ACT3_LEN + 0.12, woodMat, 6.02, TERRACE3_Y + 5.2, ACT3_ZMID);
    // Subtle dark-cedar cornice band beneath rafters (replaces garish floating orange-gold wire!)
    addBox(root, 0.1, 0.12, ACT3_LEN, woodMat, 5.74, TERRACE3_Y + 5.02, ACT3_ZMID);

    // Batched exposed dark-cedar eave rafters along entire 41m gallery overhang
    const galRafters: THREE.Mesh[] = [];
    const galRafGeo = new THREE.BoxGeometry(1.18, 0.065, 0.065);
    for (let z = ACT3_Z0 - 0.4; z >= ACT3_Z1 + 0.4; z -= 0.72) {
      const rf = new THREE.Mesh(galRafGeo, woodMat);
      rf.position.set(5.68, TERRACE3_Y + 5.22, z);
      rf.rotation.z = 0.24;
      galRafters.push(rf);
    }
    addMergedByMaterial(root, galRafters, { castShadow: false, receiveShadow: true });

    const nyEaveIn = new THREE.Mesh(
      makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 1.18, 0.54, 0.065, 0.09, -1),
      act3PeacockEaveMats as unknown as THREE.Material[],
    );
    nyEaveIn.position.set(6.1, TERRACE3_Y + 5.26, ACT3_ZMID);
    nyEaveIn.castShadow = true;
    nyEaveIn.receiveShadow = true;
    const nyEaveOut = new THREE.Mesh(
      makeMingCurvedEaveGeo(ACT3_LEN + 0.5, 0.8, 0.54, 0.05, 0.09, 1),
      act3PeacockEaveMats as unknown as THREE.Material[],
    );
    nyEaveOut.position.set(6.1, TERRACE3_Y + 5.26, ACT3_ZMID);
    root.add(nyEaveIn, nyEaveOut);
    // Sculpted glazed ceramic main roof ridge (zero bright yellow top line!)
    addBox(root, 0.18, 0.15, ACT3_LEN + 0.5, act3PeacockTileMat, 6.1, TERRACE3_Y + 5.84, ACT3_ZMID);
  } else {
    addBox(root, 1.08, 0.24, ACT3_LEN + 0.3, act3PeacockTileMat, 6.02, TERRACE3_Y + 5.34, ACT3_ZMID);
  }

  // Architectural mossy stone bay pilasters framing WINDOWS[6..9] at z = -129, -139, -148.5, -156.5
  for (const pz of [-124.2, -134.0, -143.8, -152.6, -160.6] as const) {
    addBox(root, 0.2, 5.04, 0.28, act3AshlarMat, 5.77, TERRACE3_Y + 2.52, pz, {
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Right & Left weathered mossy dressed stone walkways flanking mirrorTerrace3 (end strictly at z=-161.95!)
  const nanyanWalkLen = 41.04;
  const nanyanWalkMidZ = -141.43;
  addBox(root, 1.44, 0.28, nanyanWalkLen, act3AshlarMat, 5.04, TERRACE3_Y + 0.02, nanyanWalkMidZ, {
    receiveShadow: true,
  });
  addBox(root, 1.44, 0.28, nanyanWalkLen, act3AshlarMat, -4.88, TERRACE3_Y + 0.02, nanyanWalkMidZ, {
    receiveShadow: true,
  });
  // Chiseled dressed stone pool-edge curbs grounding both walkways cleanly into the mirror pool
  addBox(root, 0.2, 0.06, nanyanWalkLen, act3VoussoirMat, 4.38, TERRACE3_Y + 0.14, nanyanWalkMidZ);
  addBox(root, 0.2, 0.06, nanyanWalkLen, act3VoussoirMat, -4.22, TERRACE3_Y + 0.14, nanyanWalkMidZ);

  // Grounded dark-ashlar cliff cornice beneath Terrace 3
  addBox(root, 12.2, 0.56, ACT3_LEN + 0.6, act3DarkAshlarMat, 0.35, TERRACE3_Y - 0.38, ACT3_ZMID);

  // Monumental multi-tiered organic Nanyan karst precipice crags cradling Terrace 3
  const nanyanCliffSpecs = [
    {
      cx: -4.4,
      cz: -123.6,
      rx: 2.55,
      rz: 2.8,
      yTop: TERRACE3_Y - 0.62,
      yBot: 2.0,
      segs: 26,
      tiers: 10,
      seed: 41.2,
      rectPow: 1.75,
      skewX: -0.75,
    },
    {
      cx: 4.9,
      cz: -123.4,
      rx: 2.65,
      rz: 2.9,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.8,
      segs: 26,
      tiers: 10,
      seed: 43.7,
      rectPow: 1.75,
      skewX: 0.8,
    },
    {
      cx: -6.8,
      cz: -125.0,
      rx: 2.1,
      rz: 2.6,
      yTop: TERRACE3_Y - 1.55,
      yBot: 1.6,
      segs: 24,
      tiers: 9,
      seed: 44.3,
      rectPow: 1.65,
      skewX: -1.1,
    },
    {
      cx: 7.2,
      cz: -124.8,
      rx: 2.2,
      rz: 2.8,
      yTop: TERRACE3_Y - 1.42,
      yBot: 1.5,
      segs: 24,
      tiers: 9,
      seed: 44.9,
      rectPow: 1.65,
      skewX: 1.15,
    },
    {
      cx: 0.2,
      cz: -126.2,
      rx: 5.8,
      rz: 4.6,
      yTop: TERRACE3_Y - 0.64,
      yBot: 1.2,
      segs: 26,
      tiers: 9,
      seed: 45.1,
      rectPow: 2.1,
    },
    {
      cx: -6.0,
      cz: -133.2,
      rx: 3.2,
      rz: 6.8,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.2,
      segs: 26,
      tiers: 10,
      seed: 47.9,
      rectPow: 1.8,
      skewX: -1.0,
    },
    {
      cx: -6.4,
      cz: -144.6,
      rx: 3.4,
      rz: 4.4,
      yTop: TERRACE3_Y - 0.52,
      yBot: 1.0,
      segs: 26,
      tiers: 10,
      seed: 51.3,
      rectPow: 1.75,
      skewX: -1.15,
    },
    {
      cx: -5.8,
      cz: -155.4,
      rx: 3.1,
      rz: 6.6,
      yTop: TERRACE3_Y - 0.58,
      yBot: 1.4,
      segs: 26,
      tiers: 10,
      seed: 54.6,
      rectPow: 1.8,
      skewX: -0.9,
    },
    // Prominent sunlit mossy karst rocky ledge jutting directly beside Yitianmen's left shoulder (matches act3_target_a!)
    {
      cx: -8.1,
      cz: -161.2,
      rx: 2.35,
      rz: 2.45,
      yTop: TERRACE3_Y + 1.48,
      yBot: 2.2,
      segs: 22,
      tiers: 9,
      seed: 57.1,
      rectPow: 1.62,
      skewX: -0.85,
    },
    {
      cx: 6.5,
      cz: -136.5,
      rx: 3.8,
      rz: 11.8,
      yTop: TERRACE3_Y - 0.56,
      yBot: 1.2,
      segs: 26,
      tiers: 9,
      seed: 58.2,
      rectPow: 1.9,
      skewX: 0.9,
    },
    {
      cx: 6.5,
      cz: -152.5,
      rx: 3.8,
      rz: 9.8,
      yTop: TERRACE3_Y - 0.56,
      yBot: 1.4,
      segs: 26,
      tiers: 9,
      seed: 61.8,
      rectPow: 1.9,
      skewX: 0.9,
    },
  ];
  for (const nc of nanyanCliffSpecs) addSculptedKarstCrag(root, nc);

  // Blender-Sculpted Ancient Song Cliffside Pine (`南岩栖松`, exact Feishu perch saddle at world (-7.65, TERRACE3_Y + 1.88, -135.75))!
  addSculptedKarstCrag(root, {
    cx: -7.35,
    cz: -135.8,
    rx: 1.4,
    rz: 1.45,
    yTop: TERRACE3_Y - 0.12,
    yBot: TERRACE3_Y - 3.4,
    segs: 22,
    tiers: 8,
    seed: 66.2,
    rectPow: 1.65,
    skewX: -0.45,
  });
  const feishuPinePerch = new THREE.Group();
  feishuPinePerch.name = 'NanyanFeishuPinePerch';
  feishuPinePerch.position.set(-5.95, TERRACE3_Y - 0.1, -135.8);
  root.add(feishuPinePerch);

  // Second sculpted cliffside gnarled pine perched right on the rocky outcrop beside Yitianmen's left shoulder (matches act3_target_a!)
  const yitianmenPineAnchor = new THREE.Group();
  yitianmenPineAnchor.name = 'YitianmenCliffPine';
  yitianmenPineAnchor.position.set(-7.25, TERRACE3_Y + 0.75, -161.2);
  yitianmenPineAnchor.rotation.y = 0.56;
  yitianmenPineAnchor.scale.setScalar(1.06);
  root.add(yitianmenPineAnchor);

  const nanyanPineUniforms = { uTime: { value: 0 } };

  function loadDeferredNanyanPine(): void {
    const pineLoader = createWudangGltfLoader();
    pineLoader.load(
      '/models/nanyan_cliff_pine.glb',
      (gltf) => {
        if (!gltf || !gltf.scene) return;
        gltf.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.castShadow = obj.name.includes('Bark');
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m || !(m instanceof THREE.MeshStandardMaterial)) continue;
            const mn = m.name || '';
            if (mn.includes('Needles')) {
              m.side = THREE.DoubleSide;
              m.alphaTest = 0.36;
              m.transparent = false;
              m.depthWrite = true;
              m.envMapIntensity = 0.38;
              m.roughness = 0.8;
              m.metalness = 0.0;
              m.vertexColors = true;
              if (m.map) {
                m.map.wrapS = THREE.ClampToEdgeWrapping;
                m.map.wrapT = THREE.ClampToEdgeWrapping;
                m.map.anisotropy = 4;
              }
              m.onBeforeCompile = (shader) => {
                shader.uniforms.uPineTime = nanyanPineUniforms.uTime;
                shader.vertexShader = shader.vertexShader
                  .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
                  .replace(
                    '#include <begin_vertex>',
                    `#include <begin_vertex>
                     float swayW = clamp(uv.y, 0.0, 1.0);
                     swayW *= swayW;
                     float ph = position.x * 0.95 + position.z * 0.75 + position.y * 1.15;
                     transformed.x += sin(uPineTime * 1.50 + ph) * 0.024 * swayW;
                     transformed.y += cos(uPineTime * 1.18 + ph * 1.3) * 0.014 * swayW;`,
                  );
              };
              m.customProgramCacheKey = () => 'wudang_nanyan_pine_needles_v5';
              m.needsUpdate = true;
              continue;
            }
            m.envMapIntensity = 0.24;
            m.roughness = 0.92;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.normalScale) m.normalScale.set(1.3, 1.3);
            m.needsUpdate = true;
          }
        });
        feishuPinePerch.add(gltf.scene);
        // Reuse the same loaded GPU mesh buffers for the gnarled cliffside pine jutting out beside Yitianmen!
        const shoulderPineClone = gltf.scene.clone(true);
        yitianmenPineAnchor.add(shoulderPineClone);
      },
      undefined,
      () => {
        const perchBarkMat = new THREE.MeshStandardMaterial({
          color: 0x2c2119,
          roughness: 0.92,
          metalness: 0.02,
        });
        const boughCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.08, 0.12, 0.0),
          new THREE.Vector3(-0.75, 1.1, -0.06),
          new THREE.Vector3(-1.7, 1.92, 0.05),
          new THREE.Vector3(-2.65, 2.15, 0.18),
        ]);
        feishuPinePerch.add(
          new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 16, 0.12, 8, false), perchBarkMat),
        );
      },
    );
  }

  // Open Left Cliffside Mossy Dressed Stone Parapet (EXACT top surface = TERRACE3_Y + 0.7375 & post tops = +1.04 for Feishu perch!)
  for (const [segLen, segZ] of [
    [20.8, -131.6],
    [14.8, -154.6],
  ] as const) {
    addBox(root, 0.26, 0.52, segLen, act3AshlarMat, -5.5, TERRACE3_Y + 0.4, segZ, {
      castShadow: true,
      receiveShadow: true,
    });
    // Chiseled dressed stone parapet coping (center +0.69875, height 0.0775 -> top = EXACT TERRACE3_Y + 0.7375!)
    addBox(root, 0.34, 0.0775, segLen + 0.02, act3VoussoirMat, -5.5, TERRACE3_Y + 0.69875, segZ, {
      receiveShadow: true,
    });
  }
  for (const pz of [-124.0, -133.0, -142.0, -147.2, -155.0, -160.0] as const) {
    addBox(root, 0.32, 0.84, 0.32, act3AshlarMat, -5.5, TERRACE3_Y + 0.54, pz, {
      castShadow: true,
      receiveShadow: true,
    });
    // Carved stone post cap (center +1.00, height 0.08 -> top = EXACT TERRACE3_Y + 1.04!)
    addBox(root, 0.38, 0.08, 0.38, act3VoussoirMat, -5.5, TERRACE3_Y + 1.0, pz);
  }

  // Cantilevered Cliffside Mossy Stone Viewing Balcony strictly OUTSIDE nanyanWalkL (x in [-7.13, -5.59])
  addBox(root, 1.54, 0.28, 5.24, act3AshlarMat, -6.36, TERRACE3_Y + 0.02, -144.6, {
    receiveShadow: true,
  });
  addBox(root, 2.84, 0.68, 5.04, act3DarkAshlarMat, -5.7, TERRACE3_Y - 0.46, -144.6);

  // Warm Glowing Wall-Bracket Palace Lantern Sconces flanking artworks along Right Cinnabar Gallery (matches act3_target_a!)
  for (const lz of [-143.8, -152.6, -153.8, -159.2] as const) {
    buildMinimalLantern(5.44, TERRACE3_Y + 3.52, lz, 0.92, false, 1);
  }
  const teaGlowLight = new THREE.PointLight(0xffcb88, 0.0, 11.0, 1.45);
  teaGlowLight.position.set(4.4, TERRACE3_Y + 2.85, -154.0);
  (root.parent ?? root).add(teaGlowLight);

  /* --------------------------------------------------------------------------
     2B. ARCHITECTURAL CLIFF VIEWING SHRINE: 「两仪殿绝壁石窟洞窗 · 天下第一龙头香」
         Weathered mossy carved stone arch voussoirs + keystone + aged mottled
         cinnabar plaster + glossy 3D barrel-tile peacock-turquoise roof + muted
         antique-bronze Chiwen + luminous sunlit curling incense smoke!
     -------------------------------------------------------------------------- */
  const dragonArtifactGroup = new THREE.Group();
  dragonArtifactGroup.name = 'NanyanDragonIncense';
  dragonArtifactGroup.position.set(-5.48, TERRACE3_Y + 2.0, -144.6);
  dragonArtifactGroup.rotation.y = 0.36;
  root.add(dragonArtifactGroup);

  const DRAGON_WALL_W = 2.82;
  const DRAGON_WALL_Y0 = -1.12;
  const DRAGON_WALL_Y1 = 1.96;
  const DRAGON_OPEN_RX = 0.8;
  const DRAGON_OPEN_Y0 = -0.96;
  const DRAGON_ARCH_Y = 0.62;
  const DRAGON_ARCH_RY = 0.7;
  const DRAGON_WALL_D = 0.38;

  // 1) Stepped Mossy Weathered Ashlar Sumeru Foundation rooted solidly into cantilevered balcony
  addBox(dragonArtifactGroup, 2.98, 0.74, 0.84, act3DarkAshlarMat, 0, -1.96, -0.16, {
    castShadow: true,
    receiveShadow: true,
  });
  addBox(dragonArtifactGroup, 2.8, 0.28, 0.68, act3AshlarMat, 0, -1.45, -0.16, {
    receiveShadow: true,
  });
  addBox(dragonArtifactGroup, 3.04, 0.22, 0.88, act3VoussoirMat, 0, -1.21, -0.16, {
    castShadow: true,
    receiveShadow: true,
  });

  // 2) Real 3D Punched Aged Mottled Ming Cinnabar Viewing Wall (ExtrudeGeometry with elliptical arch hole)
  const dWallShape = new THREE.Shape();
  dWallShape.moveTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y0);
  dWallShape.lineTo(DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.lineTo(-DRAGON_WALL_W * 0.5, DRAGON_WALL_Y1);
  dWallShape.closePath();

  const dArchHole = new THREE.Path();
  dArchHole.moveTo(-DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.lineTo(-DRAGON_OPEN_RX, DRAGON_ARCH_Y);
  dArchHole.absellipse(0, DRAGON_ARCH_Y, DRAGON_OPEN_RX, DRAGON_ARCH_RY, Math.PI, 0, true, 0);
  dArchHole.lineTo(DRAGON_OPEN_RX, DRAGON_OPEN_Y0);
  dArchHole.closePath();
  dWallShape.holes.push(dArchHole);

  const dWallGeo = new THREE.ExtrudeGeometry(dWallShape, {
    depth: DRAGON_WALL_D,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 32,
  });
  dWallGeo.translate(0, 0, -DRAGON_WALL_D + 0.02);
  const dWallMesh = new THREE.Mesh(dWallGeo, act3CrimsonWallMat);
  dWallMesh.castShadow = true;
  dWallMesh.receiveShadow = true;
  dragonArtifactGroup.add(dWallMesh);

  // 3) Carved 3D Weathered Mossy Stone Jamb Quoins, 15 Radial Beveled Arch Voussoirs, Keystone & Corner Quoins
  const shrineStoneParts: THREE.Mesh[] = [];
  const pushShrineBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotZ = 0,
  ): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotZ) m.rotation.z = rotZ;
    shrineStoneParts.push(m);
  };

  for (const sd of [-1, 1] as const) {
    const jx = sd * (DRAGON_OPEN_RX + 0.09);
    // Stepped stone jamb backing + alternating carved stone jamb quoins
    pushShrineBox(0.22, 1.66, 0.44, act3AshlarMat, jx, -0.15, -0.16);
    pushShrineBox(0.28, 0.22, 0.52, act3DarkAshlarMat, jx, -1.0, -0.16);
    pushShrineBox(0.3, 0.13, 0.52, act3VoussoirMat, jx, DRAGON_ARCH_Y + 0.02, -0.16);
    for (let q = 0; q < 5; q++) {
      const qy = -0.82 + q * 0.3;
      const isLong = q % 2 === 0;
      pushShrineBox(
        isLong ? 0.26 : 0.21,
        0.26,
        isLong ? 0.49 : 0.46,
        act3VoussoirMat,
        sd * (DRAGON_OPEN_RX + (isLong ? 0.11 : 0.085)),
        qy,
        -0.16,
      );
    }
    // Outer corner stone quoins framing the crimson plaster shrine wall
    pushShrineBox(
      0.16,
      DRAGON_WALL_Y1 - DRAGON_WALL_Y0,
      0.44,
      act3AshlarMat,
      sd * (DRAGON_WALL_W * 0.5 - 0.04),
      (DRAGON_WALL_Y0 + DRAGON_WALL_Y1) * 0.5,
      -0.16,
    );
  }

  // Recessed dark-ashlar inner cave soffit arch ring sealing any hairline seam cleanly
  const dSoffitShape = new THREE.Shape();
  dSoffitShape.absellipse(
    0,
    DRAGON_ARCH_Y,
    DRAGON_OPEN_RX + 0.08,
    DRAGON_ARCH_RY + 0.08,
    0,
    Math.PI,
    false,
    0,
  );
  dSoffitShape.absellipse(
    0,
    DRAGON_ARCH_Y,
    DRAGON_OPEN_RX - 0.025,
    DRAGON_ARCH_RY - 0.025,
    Math.PI,
    0,
    true,
    0,
  );
  dSoffitShape.closePath();
  const dSoffitGeo = new THREE.ExtrudeGeometry(dSoffitShape, {
    depth: 0.44,
    bevelEnabled: false,
    curveSegments: 28,
  });
  dSoffitGeo.translate(0, 0, -0.37);
  shrineStoneParts.push(new THREE.Mesh(dSoffitGeo, act3DarkAshlarMat));

  // 15 Sculpted 3D Beveled Radial Stone Arch Voussoirs + Projecting Carved Keystone (replaces smooth black ring & orange stripe!)
  const dVoussoirCount = 15;
  const dBandH = 0.18;
  const dKeyIdx = Math.floor(dVoussoirCount / 2);
  for (let i = 0; i < dVoussoirCount; i++) {
    const t0 = Math.PI - (i / dVoussoirCount) * Math.PI;
    const t1 = Math.PI - ((i + 1) / dVoussoirCount) * Math.PI;
    const theta = (t0 + t1) * 0.5;
    const isKey = i === dKeyIdx;

    const midRx = DRAGON_OPEN_RX + dBandH * 0.48;
    const midRy = DRAGON_ARCH_RY + dBandH * 0.48;
    const vx = Math.cos(theta) * midRx;
    const vy = DRAGON_ARCH_Y + Math.sin(theta) * midRy;
    const nx = Math.cos(theta) / midRx;
    const ny = Math.sin(theta) / midRy;
    const rotZ = Math.atan2(ny, nx) - Math.PI * 0.5;

    const cIn = Math.hypot(
      (Math.cos(t1) - Math.cos(t0)) * DRAGON_OPEN_RX,
      (Math.sin(t1) - Math.sin(t0)) * DRAGON_ARCH_RY,
    );
    const cOut = Math.hypot(
      (Math.cos(t1) - Math.cos(t0)) * (DRAGON_OPEN_RX + dBandH),
      (Math.sin(t1) - Math.sin(t0)) * (DRAGON_ARCH_RY + dBandH),
    );
    const bh = isKey ? dBandH + 0.08 : dBandH + (i % 2 === 0 ? 0.025 : -0.01);
    const bd = isKey ? 0.52 : 0.47 + (i % 2 === 0 ? 0.018 : 0.0);

    const vShape = new THREE.Shape();
    vShape.moveTo(-cIn * 0.44, -bh * 0.5);
    vShape.lineTo(cIn * 0.44, -bh * 0.5);
    vShape.lineTo(cOut * (isKey ? 0.54 : 0.47), bh * 0.5);
    vShape.lineTo(-cOut * (isKey ? 0.54 : 0.47), bh * 0.5);
    vShape.closePath();
    const vGeo = new THREE.ExtrudeGeometry(vShape, {
      depth: bd,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    vGeo.translate(0, 0, -bd * 0.5);
    const vMesh = new THREE.Mesh(vGeo, act3VoussoirMat);
    vMesh.position.set(vx, vy + (isKey ? 0.025 : 0), -0.155);
    vMesh.rotation.z = rotZ;
    shrineStoneParts.push(vMesh);
  }

  // Carved weathered stone balustrade window sill (ZERO bright yellow lines!)
  pushShrineBox(DRAGON_OPEN_RX * 2 + 0.24, 0.2, 0.54, act3VoussoirMat, 0, -1.015, -0.145);
  pushShrineBox(DRAGON_OPEN_RX * 2 + 0.14, 0.04, 0.05, act3DarkAshlarMat, 0, -0.905, 0.08);
  addMergedByMaterial(dragonArtifactGroup, shrineStoneParts, {
    castShadow: true,
    receiveShadow: true,
  });

  // Upper Aged Bronze Frieze Plaque ("两仪殿 · 龙头香") nestled cleanly between keystone and eave beam
  const dragonPlaqueMat = makePlaqueMaterial('两仪殿 · 龙头香', '元延祐年 · 凌空石龙', {
    bg: '#1f1813',
    border: '#bfa05e',
    fg: '#f3e7cf',
    subFg: 'rgba(218, 190, 134, 0.84)',
  });
  addBox(dragonArtifactGroup, 1.24, 0.34, 0.04, act3AntiqueBronzeMat, 0, 1.71, 0.045);
  addBox(dragonArtifactGroup, 1.16, 0.29, 0.055, dragonPlaqueMat, 0, 1.71, 0.058);

  // 4) Bespoke Glossy Peacock-Turquoise 3D Barrel-Tile Ming Shrine Roof + Muted Patinated Bronze Chiwen!
  const shrineRoofGrp = new THREE.Group();
  shrineRoofGrp.position.set(0, 2.04, -0.16);
  const sRoofW = 3.5;
  const sHalfSpanZ = 0.68;
  const sRise = 0.44;
  const shrineRoofParts: THREE.Mesh[] = [];
  const pushRoofMesh = (m: THREE.Mesh): void => {
    shrineRoofParts.push(m);
  };

  // Dark cedar structural eave beam & exposed rafters
  const sBeam = new THREE.Mesh(new THREE.BoxGeometry(sRoofW - 0.35, 0.16, sHalfSpanZ * 1.15), woodMat);
  sBeam.position.set(0, -0.06, 0);
  pushRoofMesh(sBeam);
  for (let i = 0; i <= 10; i++) {
    const rx = -sRoofW * 0.46 + (i / 10) * (sRoofW * 0.92);
    const raf = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, sHalfSpanZ * 1.88), woodMat);
    raf.position.set(rx, 0.005, 0);
    pushRoofMesh(raf);
  }
  if (typeof makeMingCurvedEaveGeo === 'function') {
    for (const dirX of [1, -1] as const) {
      const sGeo = makeMingCurvedEaveGeo(sRoofW, sHalfSpanZ, sRise, 0.085, 0.095, dirX);
      const sMesh = new THREE.Mesh(sGeo, act3PeacockEaveMats as unknown as THREE.Material[]);
      sMesh.rotation.y = -Math.PI / 2;
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      shrineRoofGrp.add(sMesh);
    }
  } else {
    const fallbackRoof = new THREE.Mesh(
      new THREE.BoxGeometry(sRoofW, 0.2, sHalfSpanZ * 1.8),
      act3PeacockTileMat,
    );
    fallbackRoof.position.y = 0.1;
    pushRoofMesh(fallbackRoof);
  }
  // Real 3D cylindrical peacock-turquoise barrel-tile ribs (筒瓦) + round eave drip-tile ends (瓦当) gleaming in Shot A!
  const sRibCount = 15;
  const sSlopeAng = Math.atan2(sRise, sHalfSpanZ);
  const sSlopeLen = Math.hypot(sRise, sHalfSpanZ);
  for (let i = 0; i <= sRibCount; i++) {
    const rx = -sRoofW * 0.48 + (i / sRibCount) * (sRoofW * 0.96);
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.044, sSlopeLen * 0.96, 6),
      act3PeacockTileMat,
    );
    rib.position.set(rx, sRise * 0.44 + 0.04, sHalfSpanZ * 0.5);
    rib.rotation.x = Math.PI * 0.5 - sSlopeAng * 0.86;
    pushRoofMesh(rib);
    // Round glazed ceramic drip tile-end (瓦当) along front eave lip
    const wd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.06, 8),
      act3PeacockTileMat,
    );
    wd.position.set(rx, 0.045, sHalfSpanZ + 0.01);
    wd.rotation.x = Math.PI * 0.5;
    pushRoofMesh(wd);
  }
  // Sculpted peacock-turquoise main ridge + muted weathered antique-bronze top crest
  const sRidge = new THREE.Mesh(new THREE.BoxGeometry(sRoofW + 0.16, 0.15, 0.19), act3PeacockTileMat);
  sRidge.position.set(0, sRise + 0.05, 0);
  const sRidgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(sRoofW + 0.22, 0.06, 0.12),
    act3AntiqueBronzeMat,
  );
  sRidgeCap.position.set(0, sRise + 0.145, 0);
  pushRoofMesh(sRidge);
  pushRoofMesh(sRidgeCap);
  addMergedByMaterial(shrineRoofGrp, shrineRoofParts, { castShadow: true, receiveShadow: true });

  // Sculpted Muted Antique-Bronze Dragon Chiwen Finials (NOT cartoon bright yellow — upgraded via ming_arch_kit.glb!)
  const shrineChiwenPairs: Array<{ mesh: THREE.Mesh; sd: -1 | 1 }> = [];
  const sChiwenX = sRoofW * 0.5 - 0.04;
  for (const sd of [-1, 1] as const) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.16), act3AntiqueBronzeMat);
    cw.position.set(sd * (sChiwenX + 0.04), sRise + 0.24, 0);
    cw.rotation.z = sd * -0.25;
    cw.castShadow = true;
    shrineRoofGrp.add(cw);
    shrineChiwenPairs.push({ mesh: cw, sd });
  }
  onMingArchKitReady((kit) => {
    for (const { mesh, sd } of shrineChiwenPairs) {
      swapGeometrySafe(mesh, kit.chiwen);
      mesh.position.set(sd * sChiwenX, sRise + 0.14, 0);
      mesh.rotation.set(0, sd === 1 ? 0 : Math.PI, 0);
      mesh.scale.setScalar(0.92);
    }
  });
  dragonArtifactGroup.add(shrineRoofGrp);

  // 5) Opaque Dark Basalt Back Seal + Warm Sunlit Trompe-l'oeil Real-Photo Parallax Window
  const DRAGON_PLANE_W = 1.98;
  const DRAGON_PLANE_H = 2.54;
  const DRAGON_PLANE_Y = 0.21;
  addBox(dragonArtifactGroup, 2.22, 2.7, 0.09, act3DarkAshlarMat, 0, DRAGON_PLANE_Y, -0.375, {
    castShadow: true,
    receiveShadow: true,
  });

  const dragonPhotoMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uTime: { value: 0 },
      uPulse: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
      uCamLocal: { value: new THREE.Vector3(0, 0.2, 4.5) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position + vec3(0.0, 0.21, -0.315);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCamLocal;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vLocal;

      void main() {
        // Exact 1:1 aspect-matched inner crop framing the Yuan stone dragon & tripod bronze censer
        vec2 baseUv = vec2(
          0.495 + (vUv.x - 0.5) * 0.544,
          mix(0.04, 0.91, vUv.y)
        );

        vec3 vDir = normalize(uCamLocal - vLocal);
        vec2 raySlope = vDir.xy / max(abs(vDir.z), 0.42);
        float depthWeight = mix(0.009, 0.032, smoothstep(0.14, 0.80, vUv.y));
        vec2 pShift = clamp(-raySlope * depthWeight, vec2(-0.022, -0.022), vec2(0.022, 0.022));
        vec2 uv = clamp(baseUv + pShift, vec2(0.242, 0.015), vec2(0.748, 0.965));

        vec3 tex = texture2D(uMap, uv).rgb;
        // Rich warm bronze & sunlit cliff valley filmic contrast (eliminates pale flat cold cast!)
        vec3 graded = pow(max(tex, vec3(0.001)), vec3(1.14)) * vec3(1.08, 1.01, 0.90);
        float sweep = sin(vUv.x * 3.14159 - uTime * 0.22 + vUv.y * 1.1) * 0.5 + 0.5;
        vec3 col = graded * (0.94 + 0.06 * sweep + uPulse * 0.14);

        // Architectural stone-cave reveal Ambient Occlusion hugging the arched opening perimeter
        float lx = vLocal.x;
        float ly = vLocal.y;
        float dxEdge = 0.80 - abs(lx);
        float botEdge = ly - (-0.96);
        float archNormX = clamp(lx / 0.80, -0.999, 0.999);
        float archCeiling = 0.62 + 0.70 * sqrt(max(0.0, 1.0 - archNormX * archNormX));
        float topEdge = archCeiling - ly;
        float cavityDist = min(dxEdge, min(botEdge, topEdge));
        float cavityAo = mix(0.46, 1.0, smoothstep(-0.02, 0.24, cavityDist));
        col *= cavityAo;

        float dist = length(cameraPosition - vW);
        float effD = min(uFogDensity, 0.0052);
        float fd = effD * 0.26 * dist;
        col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.28));
        col += vec3(0.18, 0.13, 0.05) * uPulse * (0.35 + 0.65 * vUv.y);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(dragonPhotoMat);

  const dragonCanvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_PLANE_W, DRAGON_PLANE_H),
    dragonPhotoMat,
  );
  dragonCanvasMesh.position.set(0, DRAGON_PLANE_Y, -0.315);
  dragonArtifactGroup.add(dragonCanvasMesh);

  // 6) Dual-Layer Luminous Sunlit Curling 3D GLSL Incense Smoke (matches act3_target_a delicate sunlit wisps!)
  const makeIncenseSmokeMat = (
    baseOpacity = 0.44,
    spreadStart = 0.036,
    spreadEnd = 0.24,
  ): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float y = vUv.y;
          // Dual interwoven delicate sunlit incense tendrils curling upward
          float sway1 = sin(y * 5.8 - uTime * 1.15) * (0.04 + 0.14 * y)
                      + sin(y * 11.4 - uTime * 1.85) * (0.015 + 0.045 * y);
          float sway2 = cos(y * 4.9 - uTime * 0.92 + 1.4) * (0.035 + 0.12 * y)
                      + sin(y * 13.2 - uTime * 1.65 + 2.1) * (0.012 + 0.038 * y);
          float spread = mix(${spreadStart.toFixed(3)}, ${spreadEnd.toFixed(3)}, y);
          float dx1 = (vUv.x - 0.48 - sway1) / max(spread * 0.56, 0.015);
          float dx2 = (vUv.x - 0.54 - sway2) / max(spread * 0.48, 0.015);
          float filament = exp(-(dx1 * dx1)) * 0.72 + exp(-(dx2 * dx2)) * 0.58;
          float n1 = vnoise(vec2(vUv.x * 5.6, y * 6.8 - uTime * 0.72));
          float n2 = vnoise(vec2(vUv.x * 11.2 + 2.3, y * 12.0 - uTime * 1.05));
          float wispTex = 0.45 + 0.35 * n1 + 0.20 * n2;
          float env = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.62, 1.0, y));
          float alpha = filament * env * wispTex * (${baseOpacity.toFixed(3)} + 0.34 * uBoost);
          vec3 col = mix(vec3(0.94, 0.95, 0.96), vec3(1.0, 0.90, 0.68), 0.36 + 0.42 * uBoost);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

  const incenseSmokeMat = makeIncenseSmokeMat(0.64, 0.036, 0.25);
  const dragonFarSmokeMat = makeIncenseSmokeMat(0.42, 0.028, 0.19);

  const smokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.6), incenseSmokeMat);
  smokeRibbon.position.set(-0.01, 0.36, -0.09);
  smokeRibbon.rotation.x = -0.1;
  const farSmokeRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.95), dragonFarSmokeMat);
  farSmokeRibbon.position.set(-0.04, 1.12, -0.23);
  dragonArtifactGroup.add(smokeRibbon, farSmokeRibbon);

  // Clickable bounding plane preserving exact `kind: 'dragon'` hook across the entire archway
  const dragonHit = new THREE.Mesh(
    new THREE.PlaneGeometry(DRAGON_WALL_W + 0.2, DRAGON_WALL_Y1 - DRAGON_WALL_Y0 + 0.4),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  dragonHit.position.set(0, 0.42, 0.12);
  dragonHit.userData = { kind: 'dragon' };
  dragonArtifactGroup.add(dragonHit);
  interactables.push(dragonHit);

  dragonArtifactGroup.updateMatrixWorld(true);
  const _dragonCamLocal = new THREE.Vector3();

  let dragonPulse = 0.0;
  function triggerDragonIncense(): void {
    dragonPulse = 1.0;
  }

  /* --------------------------------------------------------------------------
     2C. SOARING SUNLIT WUDANG KARST CANYON CLIFFS, CLIFF PINES & MISTY VALLEY PEAKS
         Frames BOTH the left chasm AND towers dramatically behind the right red
         gallery wall (matching act3_target_a.jpg!) while screening out distant
         Act 4 rim geometry and staying 100% hidden once the climber enters Act 4!
         ALL textures strictly deferred inside ensureAct3AssetsLoaded()!
     -------------------------------------------------------------------------- */
  const act3DeferredPhotoBindings: DeferredPhotoBinding[] = [
    { url: '/gallery_real/nanyan_dragon.webp', mat: dragonPhotoMat },
  ];

  const act3BackdropGroup = new THREE.Group();
  act3BackdropGroup.name = 'Act3KarstCanyonBackdrops';
  root.add(act3BackdropGroup);

  const canyonCutoutSpecs: ReadonlyArray<{
    readonly url: string;
    readonly pos: readonly [number, number, number];
    readonly rotY: number;
    readonly w: number;
    readonly h: number;
    readonly flipX?: boolean;
    readonly warmTint?: readonly [number, number, number];
    readonly fogScale?: number;
    readonly op?: number;
    readonly mistBaseY?: number;
    readonly mistTopY?: number;
    readonly swayAmp?: number;
    readonly order?: number;
  }> = [
    // 1. TOWERING SUNLIT KARST CLIFF WALL directly behind the Right Red Gallery Roof (rises dramatically into upper-right sky — natural rocky left drop-off!)
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [15.4, TERRACE3_Y + 11.6, -153.5],
      rotY: -0.66,
      w: 28.0,
      h: 21.8,
      flipX: true,
      warmTint: [1.02, 0.98, 0.9],
      fogScale: 0.18,
      op: 0.98,
      mistBaseY: 0.0,
      mistTopY: 0.14,
      order: -1,
    },
    // Receding second right cliff shoulder extending into the upper-right valley behind the gallery
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [21.5, TERRACE3_Y + 12.2, -170.5],
      rotY: -0.42,
      w: 32.0,
      h: 22.5,
      flipX: true,
      warmTint: [0.94, 0.96, 0.96],
      fogScale: 0.34,
      op: 0.92,
      mistBaseY: 0.02,
      mistTopY: 0.24,
      order: -2,
    },
    // Gnarled pine crown peeking right above the right gallery eave beside Yitianmen
    {
      url: '/real_v7/zixiao_diorama/zixiao_cypress_r.webp',
      pos: [10.4, TERRACE3_Y + 8.4, -162.8],
      rotY: -0.28,
      w: 7.2,
      h: 10.2,
      warmTint: [0.92, 0.96, 0.9],
      fogScale: 0.26,
      op: 0.9,
      mistBaseY: 0.0,
      mistTopY: 0.18,
      swayAmp: 0.08,
      order: -1,
    },
    // 2. DRAMATIC LEFT CHASM KARST CLIFFS & GNARLED PINES (natural rocky right drop-off framing misty chasm!)
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-16.2, TERRACE3_Y + 7.2, -155.5],
      rotY: 0.46,
      w: 27.0,
      h: 19.0,
      flipX: false,
      warmTint: [0.96, 0.97, 0.94],
      fogScale: 0.3,
      op: 0.94,
      mistBaseY: 0.04,
      mistTopY: 0.26,
      order: -1,
    },
    // Second deeper left canyon cliff framing the misty gorge to the left of Yitianmen
    {
      url: '/real_v7/zixiao_diorama/wudang_canyon_cliff.webp',
      pos: [-22.8, TERRACE3_Y + 7.4, -166.5],
      rotY: 0.34,
      w: 29.0,
      h: 19.2,
      flipX: false,
      warmTint: [0.92, 0.95, 0.95],
      fogScale: 0.38,
      op: 0.9,
      mistBaseY: 0.05,
      mistTopY: 0.3,
      order: -2,
    },
    // Gnarled green cliff pine accent hugging Yitianmen's left rocky cliff outcrop
    {
      url: '/real_v7/zixiao_diorama/zixiao_cypress_l.webp',
      pos: [-8.8, TERRACE3_Y + 4.4, -162.4],
      rotY: 0.26,
      w: 5.8,
      h: 7.4,
      warmTint: [0.9, 0.96, 0.88],
      fogScale: 0.24,
      op: 0.88,
      mistBaseY: 0.0,
      mistTopY: 0.2,
      swayAmp: 0.08,
      order: -1,
    },
    // 3. RECEDING MISTY WUDANG KARST MOUNTAIN PEAKS filling deep left & right valleys (strictly outside |x| > 6.5!)
    {
      url: '/real_v7/zixiao_diorama/wudang_karst_peaks.webp',
      pos: [-19.2, TERRACE3_Y + 10.6, -182.0],
      rotY: 0.26,
      w: 25.0,
      h: 19.0,
      flipX: false,
      warmTint: [0.9, 0.94, 0.98],
      fogScale: 0.46,
      op: 0.84,
      mistBaseY: 0.08,
      mistTopY: 0.36,
      order: -3,
    },
    {
      url: '/real_v7/zixiao_diorama/wudang_karst_peaks.webp',
      pos: [20.5, TERRACE3_Y + 11.0, -183.5],
      rotY: -0.26,
      w: 25.0,
      h: 19.5,
      flipX: true,
      warmTint: [0.92, 0.95, 0.98],
      fogScale: 0.46,
      op: 0.82,
      mistBaseY: 0.08,
      mistTopY: 0.36,
      order: -3,
    },
  ];

  const cutoutMats: THREE.ShaderMaterial[] = [];
  for (const cs of canyonCutoutSpecs) {
    const cMat = makeCutoutCliffMat(photoFallbackTex, {
      flipX: cs.flipX ?? false,
      warmTint: cs.warmTint ?? [1.0, 1.0, 0.96],
      fogScale: cs.fogScale ?? 0.3,
      opacity: cs.op ?? 0.94,
      mistBaseY: cs.mistBaseY ?? 0.02,
      mistTopY: cs.mistTopY ?? 0.24,
      swayAmp: cs.swayAmp ?? 0.0,
    });
    act3DeferredPhotoBindings.push({ url: cs.url, mat: cMat });
    cutoutMats.push(cMat);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(cs.w, cs.h, cs.swayAmp ? 2 : 1, cs.swayAmp ? 6 : 1),
      cMat,
    );
    m.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    m.rotation.y = cs.rotY;
    m.renderOrder = cs.order ?? -2;
    act3BackdropGroup.add(m);
  }

  // Far atmospheric Wudang peak panoramas (preserves dayue_taihe_cloudsea.webp progressive loading contract!)
  const vistaSpecs: ReadonlyArray<{
    readonly url: string;
    readonly pos: readonly [number, number, number];
    readonly rotY: number;
    readonly w: number;
    readonly h: number;
    readonly op: number;
  }> = [
    {
      url: '/real_v7/official/dayue_taihe_cloudsea.webp',
      pos: [-36.5, TERRACE3_Y + 6.8, -150.0],
      rotY: 0.62,
      w: 54.0,
      h: 28.0,
      op: 0.82,
    },
    {
      url: '/real_v7/photos_extra/liuzr_wd_12.webp',
      pos: [-37.0, TERRACE3_Y + 9.4, -180.0],
      rotY: 0.42,
      w: 56.0,
      h: 29.0,
      op: 0.78,
    },
    {
      url: '/real_v7/official/dayue_taihe_cloudsea.webp',
      pos: [34.0, TERRACE3_Y + 8.2, -180.0],
      rotY: -0.42,
      w: 52.0,
      h: 27.0,
      op: 0.74,
    },
  ];

  for (const vp of vistaSpecs) {
    const vMat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: false,
      edgeSoftX: 0.26,
      edgeSoftY: 0.24,
      topAlphaSoft: 0.34,
      warmTint: [0.94, 0.97, 1.0],
      fogScale: 0.24,
      opacity: vp.op,
      depthWrite: false,
      skyKeyStrength: 0.76,
      skyKeyMinY: 0.52,
    });
    act3DeferredPhotoBindings.push({ url: vp.url, mat: vMat });
    const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vp.w, vp.h), vMat);
    vMesh.position.set(vp.pos[0], vp.pos[1], vp.pos[2]);
    vMesh.rotation.y = vp.rotY;
    vMesh.renderOrder = -4;
    act3BackdropGroup.add(vMesh);
  }

  // Luminous sunlit morning valley mist ribbons drifting softly through the left canyon chasm & flanking Yitianmen
  const cliffMistRibbons: CliffMistRibbon[] = [];
  const ribbonSpecs: ReadonlyArray<
    readonly [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  > = [
    [-20.5, TERRACE3_Y - 0.4, -124.0, 24.0, 9.0, 0.12, 0, 0.58, -999.0, -7.2, -999.0],
    [-23.5, TERRACE3_Y + 1.4, -140.0, 26.0, 10.2, 0.08, 2, 0.56, -999.0, -7.4, -999.0],
    [-19.0, TERRACE3_Y + 0.8, -155.5, 22.0, 9.2, -0.06, 1, 0.62, -999.0, -7.0, -999.0],
    [-17.5, TERRACE3_Y - 1.0, -112.0, 18.0, 6.8, 0.06, 3, 0.48, -999.0, -6.8, -999.0],
    [18.5, TERRACE3_Y + 4.8, -148.0, 22.0, 8.0, -0.14, 0, 0.4, -999.0, 999.0, 6.6],
    // Soft luminous mountain mist hugging the lower flanks outside 一天门 (kept completely clear of stairs!)
    [-13.8, TERRACE3_Y + 1.8, -165.8, 16.0, 6.4, 0.22, 2, 0.54, TERRACE3_Y - 0.4, -6.2, -999.0],
    [14.6, TERRACE3_Y + 2.4, -166.2, 16.0, 6.4, -0.22, 3, 0.46, TERRACE3_Y - 0.2, 999.0, 6.2],
    [-10.8, TERRACE3_Y + 1.6, -165.2, 10.5, 4.6, 0.18, 0, 0.44, TERRACE3_Y - 0.2, -5.8, -999.0],
    [10.8, TERRACE3_Y + 2.0, -165.4, 10.5, 4.6, -0.18, 1, 0.4, TERRACE3_Y - 0.2, 999.0, 5.8],
    [-12.4, TERRACE3_Y + 3.4, -170.4, 13.0, 5.4, 0.14, 1, 0.42, TERRACE3_Y + 1.8, -5.6, -999.0],
    [12.8, TERRACE3_Y + 3.6, -170.8, 13.0, 5.4, -0.14, 2, 0.4, TERRACE3_Y + 1.8, 999.0, 5.6],
    // Valley mist veils screening distant Act 4 rim flanks outside Yitianmen in Shot A (strictly outside |x| > 4.6!)
    [-9.2, TERRACE3_Y + 5.6, -174.6, 12.5, 5.6, 0.12, 0, 0.62, TERRACE3_Y + 2.2, -4.6, -999.0],
    [9.4, TERRACE3_Y + 5.8, -174.8, 12.5, 5.6, -0.12, 3, 0.6, TERRACE3_Y + 2.2, 999.0, 4.6],
  ];

  for (const [mx, my, mz, mw, mh, rotY, texIdx, op, floorY, clipRightX, clipLeftX] of ribbonSpecs) {
    const tex = puffTexs[texIdx % puffTexs.length] ?? photoFallbackTex;
    const mat = makeRealCloudPuffMat(tex, {
      baseOpacity: op,
      warmDawn: 0.24,
      floorY,
      clipRightX,
      clipLeftX,
    });
    registerPuffUniform(texIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    fogAwareMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    m.position.set(mx, my, mz);
    m.rotation.y = rotY;
    root.add(m);
    cliffMistRibbons.push({ mesh: m, mat, baseX: mx, baseOp: op, phase: mz * 0.11 });
  }

  // Deep valley TRUE 3D vertex-displaced cloud-sea drifting below the Nanyan 1050M cliff chasm!
  const nanyanCloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uNanyanMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        float env = 1.0 - smoothstep(0.45, 1.0, r);
        float w1 = sin(p.x * 0.085 + uTime * 0.26) * cos(p.y * 0.075 - uTime * 0.20);
        float w2 = sin((p.x + p.y) * 0.14 - uTime * 0.34) * 0.5;
        float disp = (w1 * 0.65 + w2 * 0.35) * 2.4 * env;
        p.z += disp;
        vWaveH = disp * 0.42;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uNanyanMix;
      varying vec2 vUv;
      varying vec3 vW;
      varying float vWaveH;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        vec2 uv1 = vW.xz * 0.015 + vec2(uTime * 0.005, -uTime * 0.003);
        vec2 uv2 = vW.xz * 0.028 - vec2(uTime * 0.003, uTime * 0.004);
        float lum = texture2D(uMap, uv1).r * 0.65 + texture2D(uMap, uv2).r * 0.35;
        float billows = clamp(smoothstep(0.28, 0.84, lum) + vWaveH * 0.26, 0.0, 1.0);
        vec3 col = mix(vec3(0.42, 0.49, 0.54), vec3(0.96, 0.96, 0.94), billows);
        float edge = 1.0 - smoothstep(0.45, 0.98, r);
        float a = edge * (0.36 + 0.54 * billows) * (0.25 + 0.75 * uNanyanMix);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  registerCloudSeaUniform(
    nanyanCloudSeaMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
  );
  const nanyanCloudSea = new THREE.Mesh(
    new THREE.PlaneGeometry(148, 148, 56, 56),
    nanyanCloudSeaMat,
  );
  nanyanCloudSea.rotation.x = -Math.PI / 2;
  nanyanCloudSea.position.set(-28.0, TERRACE3_Y - 4.8, -142.0);
  nanyanCloudSea.visible = false;
  root.add(nanyanCloudSea);

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act3AssetsLoaded = false;
  function ensureAct3AssetsLoaded(): void {
    if (act3AssetsLoaded) return;
    act3AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    ensureAct3CraftTexturesLoaded();
    loadDeferredNanyanPine();
    for (const item of act3DeferredPhotoBindings) {
      loadDeferredTex(item.url, { srgb: true }, (tex) => {
        if (item.mat.uniforms.uMap) {
          item.mat.uniforms.uMap.value = tex;
        }
      });
    }
  }

  function setFarHidden(): void {
    nanyanCloudSea.visible = false;
    act3BackdropGroup.visible = false;
    teaGlowLight.intensity = 0.0;
  }

  function update(
    t: number,
    dt: number,
    camPos: THREE.Vector3 | null | undefined,
    camZ: number,
    { nanyanMix = 0, mistGateMix = 0 }: Act3NanyanUpdateOptions = {},
  ): void {
    nanyanPineUniforms.uTime.value = t;
    teaGlowLight.intensity = camZ < -118.0 && camZ > -176.0 ? 8.5 : 0.0;

    // Show Act 3 canyon cliff backdrops cleanly throughout Act 2->3 approach & Stairway 3, hide before Act 4 rim!
    act3BackdropGroup.visible = camZ < -78.0 && camZ > -177.5;
    for (const cm of cutoutMats) {
      cm.uniforms.uTime!.value = t;
    }

    // 1. Living Dragon-Head Incense cliff window parallax + dual-layer curling smoke
    if (dragonPulse > 0.001) {
      dragonPulse = Math.max(0, dragonPulse - dt * 0.45);
    }
    dragonPhotoMat.uniforms.uTime!.value = t;
    dragonPhotoMat.uniforms.uPulse!.value = dragonPulse;
    if (camPos && dragonPhotoMat.uniforms.uCamLocal) {
      _dragonCamLocal.copy(camPos);
      dragonArtifactGroup.worldToLocal(_dragonCamLocal);
      (dragonPhotoMat.uniforms.uCamLocal.value as THREE.Vector3).copy(_dragonCamLocal);
    }
    incenseSmokeMat.uniforms.uTime!.value = t;
    incenseSmokeMat.uniforms.uBoost!.value = dragonPulse;
    dragonFarSmokeMat.uniforms.uTime!.value = t + 3.7;
    dragonFarSmokeMat.uniforms.uBoost!.value = dragonPulse;

    // 2. Real photographic cliffside cloud puffs + deep valley cloud-sea gentle drift
    nanyanCloudSeaMat.uniforms.uTime!.value = t;
    nanyanCloudSeaMat.uniforms.uNanyanMix!.value = nanyanMix;
    nanyanCloudSea.visible = camZ < -36.0 && camZ > -192.0;
    for (const rb of cliffMistRibbons) {
      rb.mat.uniforms.uTime!.value = t;
      rb.mat.uniforms.uStrength!.value = rb.baseOp * (0.72 + 0.32 * nanyanMix + 0.16 * mistGateMix);
      rb.mesh.position.x = rb.baseX + Math.sin(t * 0.14 + rb.phase) * 1.85;
    }
  }

  return {
    dragonArtifactGroup,
    triggerDragonIncense,
    ensureAct3AssetsLoaded,
    setFarHidden,
    update,
  };
}
