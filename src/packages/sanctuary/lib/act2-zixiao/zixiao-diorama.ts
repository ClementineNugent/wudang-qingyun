import * as THREE from 'three';
import {
  STAIR_Z1,
  TERRACE2_Y,
  ZIXIAO_CENSER_INFO,
  ZIXIAO_HOTSPOTS,
  type ZixiaoHotspot,
} from '../../../topography';
import type { SanctuaryMaterials, SanctuaryTexLoader } from '../craft/materials';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import { attachZixiaoBlenderAssets } from './zixiao-blender-assets';
import {
  buildMingBronzeCenser,
  buildMingCloisterWings,
  makeCarvedBalustradeMaps,
  makeDanbiDragonReliefMaps,
} from './zixiao-craft';
import { buildZixiaoMountainGateFacade } from './zixiao-gate-facade';
import {
  buildZixiaoHotspotsAndLoupe,
  type ZixiaoHotspotEntry,
  type ZixiaoHotspotInspectPose,
} from './zixiao-hotspots';
import { buildZixiaoPalaceVestibule } from './zixiao-vestibule';

export type ZixiaoHallUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uDepthMap: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uOpacity: THREE.IUniform<number>;
  uPassThrough: THREE.IUniform<number>;
  uSunPulse: THREE.IUniform<number>;
  uInspectMix: THREE.IUniform<number>;
  uInspectDirect: THREE.IUniform<number>;
  uInspectFocusUv: THREE.IUniform<THREE.Vector2>;
  uHallSize: THREE.IUniform<THREE.Vector2>;
};

export type ZixiaoHallShaderMat = THREE.ShaderMaterial & {
  uniforms: ZixiaoHallUniforms;
};

type FoliageOrPeakShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uTime: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
    uFogDensity: THREE.IUniform<number>;
    uFogScale: THREE.IUniform<number>;
    uOpacity: THREE.IUniform<number>;
    uPassThrough: THREE.IUniform<number>;
    uInspectMix: THREE.IUniform<number>;
    uPreArchFog: THREE.IUniform<number>;
    uSwayAmp: THREE.IUniform<number>;
    uIsPeak: THREE.IUniform<number>;
    uFlipX: THREE.IUniform<number>;
  };
};

type MidMistShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uTime: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
    uOpacity: THREE.IUniform<number>;
  };
};

type ValleyPuffShaderMat = THREE.ShaderMaterial & {
  uniforms: {
    uMap: THREE.IUniform<THREE.Texture>;
    uOpacity: THREE.IUniform<number>;
    uFogColor: THREE.IUniform<THREE.Color>;
  };
};

export interface ZixiaoDioramaState {
  readonly inspecting?: { readonly kind?: string } | null;
  readonly act2CurtainVis?: number;
  readonly hoveredObj?: THREE.Object3D | null;
}

export interface BuildZixiaoRoyalPlazaOptions {
  readonly scene: THREE.Scene;
  readonly loadTex?: SanctuaryTexLoader;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
  readonly interactables: THREE.Object3D[];
}

export interface ZixiaoRoyalPlazaUpdateArgs {
  readonly t: number;
  readonly dt: number;
  readonly camera: THREE.Camera;
  readonly curFog: THREE.Color;
  readonly curFogDensity: number;
  readonly state: ZixiaoDioramaState;
}

export interface ZixiaoRoyalPlaza {
  readonly root: THREE.Group;
  readonly hallMesh: THREE.Mesh;
  readonly hallMat: ZixiaoHallShaderMat;
  readonly peakMesh: THREE.Mesh;
  readonly censerGroup: THREE.Group;
  readonly censerPos: THREE.Vector3;
  ensurePreloaded(): void;
  readonly hotspotEntries: readonly ZixiaoHotspotEntry[];
  showDetailForHotspot(
    spot: ZixiaoHotspot,
    options?: { readonly replayInk?: boolean },
  ): ZixiaoHotspotInspectPose | null;
  replayDetailInk(): void;
  triggerCenserPlume(): void;
  update(args: ZixiaoRoyalPlazaUpdateArgs): void;
  dispose(): void;
}

/**
 * Act 2 — 「展」· 紫霄宫皇家崇台 (Open Ming Courtyard + 3D Zixiao Hall Diorama + 展旗峰).
 */
export function buildZixiaoRoyalPlaza({
  scene,
  fogAct1,
  materials,
  interactables,
}: BuildZixiaoRoyalPlazaOptions): ZixiaoRoyalPlaza {
  const { slateWallMat, basaltWallMat, stoneMat, bronzeMat, cloudPuffTexs, cloudSeaRealTex } =
    materials;

  const basaltMat = basaltWallMat || slateWallMat;
  const root = new THREE.Group();
  root.name = 'ZixiaoRoyalPlazaDiorama';
  scene.add(root);

  const T2_Z_START = STAIR_Z1 - 0.68;
  const BASIN_Z_END = -85.35;
  const STEP_Z0 = -85.2;
  const STEP_Z1 = -94.85;
  const STEP_RISE_TOTAL = 1.72;

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f24,
    roughness: 0.4,
    metalness: 0.8,
    envMapIntensity: 1.2,
  });
  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b6,
    emissive: new THREE.Color(0xff9c34),
    emissiveIntensity: 2.8,
    roughness: 0.28,
    metalness: 0.02,
    toneMapped: false,
  });

  const balMaps = makeCarvedBalustradeMaps(4);
  // Keep Scene 1 Zixiao Gate facade balustrade tint untouched for zero Scene 1 regression
  const gateCarvedBalMat = new THREE.MeshStandardMaterial({
    map: balMaps.map,
    normalMap: balMaps.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: balMaps.roughnessMap,
    color: 0x6c7c88,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  // Warm weathered pale Hanbaiyu marble / sunlit Wudang limestone suite for Act 2 3-tier Sumeru plaza & balustrades!
  const hanbaiyuPanelMat = new THREE.MeshStandardMaterial({
    map: materials.balustradeDiff,
    normalMap: materials.balustradeNor,
    normalScale: new THREE.Vector2(1.65, 1.65),
    color: 0xd8d0c3,
    roughness: 0.87,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const hanbaiyuStoneMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: materials.stoneRough,
    color: 0xd4ccc0,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const hanbaiyuWallMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: materials.stoneRough,
    color: 0xb6aea2,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const stairTreadMat = new THREE.MeshStandardMaterial({
    map: materials.stoneDiff,
    normalMap: materials.stoneNor,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: materials.stoneRough,
    color: 0xcbc3b6,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const danbiMaps = makeDanbiDragonReliefMaps(4);
  const danbiMat = new THREE.MeshStandardMaterial({
    map: danbiMaps.map,
    normalMap: danbiMaps.normalMap,
    normalScale: new THREE.Vector2(2.15, 2.15),
    roughnessMap: danbiMaps.roughnessMap,
    color: 0xe2dbd0,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  /* ==========================================================================
     1. EXPANSIVE OPEN-AIR IMPERIAL COURTYARD, SKY-MIRROR CURBS & ENCLOSURE WALLS
     ========================================================================== */
  const plazaGroup = new THREE.Group();
  root.add(plazaGroup);

  const wingLen = T2_Z_START - BASIN_Z_END;
  const wingMidZ = (T2_Z_START + BASIN_Z_END) * 0.5;

  const frontEntryDeck = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.32, 1.55), stoneMat);
  frontEntryDeck.position.set(0, TERRACE2_Y - 0.14, T2_Z_START - 0.36);
  frontEntryDeck.receiveShadow = true;
  plazaGroup.add(frontEntryDeck);

  buildMingCloisterWings({
    plazaGroup,
    TERRACE2_Y,
    wingLen,
    wingMidZ,
    materials,
    basaltMat: hanbaiyuStoneMat,
    darkBronzeMat,
    amberLanternMat,
    carvedBalMat: hanbaiyuPanelMat,
  });

  const gateFacade = buildZixiaoMountainGateFacade({
    plazaGroup: root,
    TERRACE2_Y,
    STAIR_Z1,
    materials,
    fogAct1,
    basaltMat,
    darkBronzeMat,
    amberLanternMat,
    carvedBalMat: gateCarvedBalMat,
  });

  /* ==========================================================================
     2. MONUMENTAL 3-TIER HANBAIYU SUMERU TERRACE, NATURAL STONE STEPS & `云龙丹陛`
     ========================================================================== */
  const STEP_COUNT = 10;
  const stepRun = (STEP_Z0 - STEP_Z1) / STEP_COUNT;
  const stepRise = STEP_RISE_TOTAL / STEP_COUNT;

  const flightW = 4.65 - 1.37;
  const flightMidX = (1.37 + 4.65) * 0.5;
  for (let i = 0; i < STEP_COUNT; i++) {
    const yTop = TERRACE2_Y + (i + 1) * stepRise;
    const zMid = STEP_Z0 - (i + 0.5) * stepRun;
    const riserH = (i + 1) * stepRise + 0.44;
    for (const sd of [-1, 1] as const) {
      // Natural weathered stone vertical riser base
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(flightW, riserH, stepRun + 0.02),
        hanbaiyuWallMat,
      );
      riser.position.set(sd * flightMidX, yTop - 0.072 - riserH * 0.5, zMid - 0.015);
      riser.receiveShadow = true;
      // Slightly overhanging sunlit weathered limestone tread slab casting natural micro-shadow under every step nose (ZERO gold strips!)
      const treadSlab = new THREE.Mesh(
        new THREE.BoxGeometry(flightW + 0.02, 0.076, stepRun + 0.055),
        stairTreadMat,
      );
      treadSlab.position.set(sd * flightMidX, yTop - 0.038, zMid + 0.012);
      treadSlab.castShadow = true;
      treadSlab.receiveShadow = true;
      plazaGroup.add(riser, treadSlab);
    }
  }

  const lotusFinialCoords: Array<readonly [number, number, number]> = [];
  const tierConfigs: readonly {
    readonly zFront: number;
    readonly zBack: number;
    readonly h: number;
  }[] = [
    { zFront: -85.45, zBack: -88.7, h: 0.62 },
    { zFront: -88.7, zBack: -91.85, h: 1.18 },
    { zFront: -91.85, zBack: -95.08, h: STEP_RISE_TOTAL - 0.004 },
  ];
  const BAY_COUNT = 5;
  for (const sd of [-1, 1] as const) {
    for (const tc of tierConfigs) {
      const depth = tc.zFront - tc.zBack;
      const zMid = (tc.zFront + tc.zBack) * 0.5;
      const wTier = 10.45;
      const xMid = sd * (4.9 + wTier * 0.5);

      // Pale weathered Hanbaiyu Sumeru retaining masonry + projecting stone cornice ledge (ZERO bronze strips!)
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wTier, tc.h + 0.4, depth), hanbaiyuWallMat);
      wall.position.set(xMid, TERRACE2_Y + tc.h * 0.5 - 0.2, zMid);
      wall.receiveShadow = true;
      const topSlab = new THREE.Mesh(
        new THREE.BoxGeometry(wTier + 0.06, 0.13, depth + 0.08),
        hanbaiyuStoneMat,
      );
      topSlab.position.set(xMid, TERRACE2_Y + tc.h - 0.035, zMid + 0.02);
      topSlab.castShadow = true;
      topSlab.receiveShadow = true;
      plazaGroup.add(wall, topSlab);

      // Segmented 5-bay carved Hanbaiyu marble balustrades (each bay maps 1:1 to a crisp lotus-cloud relief panel!)
      const balH = 0.56;
      const balY = TERRACE2_Y + tc.h + 0.03;
      const xStart = 5.06;
      const xEnd = 15.16;
      const baySpan = (xEnd - xStart) / BAY_COUNT;
      const bz = tc.zFront - 0.1;

      // Molded lower stone sill (地袱) + beveled upper marble handrail (寻杖)
      const totalBalW = xEnd - xStart;
      const totalMidX = sd * ((xStart + xEnd) * 0.5);
      const sillRail = new THREE.Mesh(
        new THREE.BoxGeometry(totalBalW, 0.08, 0.18),
        hanbaiyuStoneMat,
      );
      sillRail.position.set(totalMidX, balY + 0.04, bz);
      sillRail.receiveShadow = true;
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(totalBalW + 0.04, 0.085, 0.21),
        hanbaiyuStoneMat,
      );
      topRail.position.set(totalMidX, balY + balH + 0.045, bz);
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      plazaGroup.add(sillRail, topRail);

      for (let bi = 0; bi < BAY_COUNT; bi++) {
        const bx = sd * (xStart + (bi + 0.5) * baySpan);
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(baySpan - 0.24, balH - 0.08, 0.11),
          hanbaiyuPanelMat,
        );
        panel.position.set(bx, balY + 0.06 + (balH - 0.08) * 0.5, bz);
        panel.castShadow = true;
        panel.receiveShadow = true;
        plazaGroup.add(panel);
      }

      // Sculpted chamfered Hanbaiyu marble newel posts (望柱) crowned with 8-petal lotus finials!
      for (let pk = 0; pk <= BAY_COUNT; pk++) {
        const px = sd * (xStart + pk * baySpan);
        const postH = balH + 0.24;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, postH, 0.22), hanbaiyuStoneMat);
        post.position.set(px, balY + postH * 0.5, bz);
        post.castShadow = true;
        post.receiveShadow = true;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.25), hanbaiyuStoneMat);
        neck.position.set(px, balY + postH + 0.02, bz);
        plazaGroup.add(post, neck);
        lotusFinialCoords.push([px, balY + postH + 0.04, bz]);
      }
    }
  }

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(28.0, 2.2, 0.36), hanbaiyuStoneMat);
  upperDeck.position.set(0, TERRACE2_Y + STEP_RISE_TOTAL - 1.104, -94.96);
  upperDeck.receiveShadow = true;
  const hallSillPlinthL = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), hanbaiyuStoneMat);
  hallSillPlinthL.position.set(-6.1, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  const hallSillPlinthR = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.65), hanbaiyuStoneMat);
  hallSillPlinthR.position.set(6.1, TERRACE2_Y + STEP_RISE_TOTAL + 0.04, -95.05);
  plazaGroup.add(upperDeck, hallSillPlinthL, hallSillPlinthR);

  // Subtle recessed Ming glazed side-corridor roofs peeking discreetly behind the outer hall wings & framing pines
  const sideWingWallMat = new THREE.MeshStandardMaterial({
    map: materials.plasterDiff,
    normalMap: materials.plasterNor,
    color: 0x56261d,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  for (const sd of [-1, 1] as const) {
    const pavWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.75, 2.0), sideWingWallMat);
    pavWall.position.set(sd * 11.8, TERRACE2_Y + STEP_RISE_TOTAL + 0.85, -99.2);
    const pavEave = new THREE.Mesh(
      materials.makeMingCurvedEaveGeo(3.4, 1.28, 0.56, 0.1, 0.085, 1),
      [...materials.glazedEaveMats],
    );
    pavEave.rotation.y = -Math.PI * 0.5;
    pavEave.position.set(sd * 11.8, TERRACE2_Y + STEP_RISE_TOTAL + 1.72, -98.6);
    const pavRidge = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.1, 0.14), materials.glazedTileMat);
    pavRidge.position.set(sd * 11.8, TERRACE2_Y + STEP_RISE_TOTAL + 2.3, -98.6);
    plazaGroup.add(pavWall, pavEave, pavRidge);
  }

  // Sunlit High-Relief Carved Hanbaiyu Cloud-Dragon Danbi Ramp (`云龙丹陛`, ZERO gold strips!)
  const rampLen = Math.hypot(STEP_Z0 - STEP_Z1, STEP_RISE_TOTAL);
  const rampAng = Math.atan2(STEP_RISE_TOTAL, STEP_Z0 - STEP_Z1);
  const rampMidY = TERRACE2_Y + STEP_RISE_TOTAL * 0.5 + 0.065;
  const rampMidZ = (STEP_Z0 + STEP_Z1) * 0.5;
  const dbShape = new THREE.Shape([
    new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.14),
    new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y - 0.14),
    new THREE.Vector2(-STEP_Z1 + 0.02, TERRACE2_Y + STEP_RISE_TOTAL - 0.04),
    new THREE.Vector2(-STEP_Z0 - 0.02, TERRACE2_Y - 0.04),
  ]);
  const dbGeo = new THREE.ExtrudeGeometry(dbShape, { depth: 2.74, bevelEnabled: false });
  dbGeo.rotateY(Math.PI / 2);
  dbGeo.translate(-1.37, 0, 0);
  const danbiBacking = new THREE.Mesh(dbGeo, hanbaiyuWallMat);
  const danbiMesh = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.16, rampLen), danbiMat);
  danbiMesh.position.set(0, rampMidY, rampMidZ);
  danbiMesh.rotation.x = rampAng;
  danbiMesh.receiveShadow = true;
  const danbiSideL = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.22, rampLen + 0.04),
    hanbaiyuStoneMat,
  );
  danbiSideL.position.set(-1.32, rampMidY + 0.03, rampMidZ);
  danbiSideL.rotation.x = rampAng;
  danbiSideL.castShadow = true;
  danbiSideL.receiveShadow = true;
  const danbiSideR = danbiSideL.clone();
  danbiSideR.position.x = 1.32;
  plazaGroup.add(danbiBacking, danbiMesh, danbiSideL, danbiSideR);

  // Sloped Carved Hanbaiyu Marble Stair Balustrades & Lotus-Crowned Newel Posts (matching act2_target_a & b!)
  for (const sd of [-1, 1] as const) {
    const sCurb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.36, rampLen + 0.06),
      hanbaiyuStoneMat,
    );
    sCurb.position.set(sd * 4.76, rampMidY + 0.08, rampMidZ);
    sCurb.rotation.x = rampAng;
    sCurb.castShadow = true;
    sCurb.receiveShadow = true;

    const sPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.44, rampLen - 0.14),
      hanbaiyuPanelMat,
    );
    sPanel.position.set(sd * 4.76, rampMidY + 0.44, rampMidZ);
    sPanel.rotation.x = rampAng;
    sPanel.castShadow = true;
    sPanel.receiveShadow = true;

    const sHandrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.09, rampLen + 0.08),
      hanbaiyuStoneMat,
    );
    sHandrail.position.set(sd * 4.76, rampMidY + 0.72, rampMidZ);
    sHandrail.rotation.x = rampAng;
    sHandrail.castShadow = true;
    sHandrail.receiveShadow = true;
    plazaGroup.add(sCurb, sPanel, sHandrail);

    for (let k = 0; k <= 4; k++) {
      const f = k / 4;
      const pz = STEP_Z0 - f * (STEP_Z0 - STEP_Z1);
      const py = TERRACE2_Y + f * STEP_RISE_TOTAL;
      const stPost = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.92, 0.23), hanbaiyuStoneMat);
      stPost.position.set(sd * 4.76, py + 0.46, pz);
      stPost.castShadow = true;
      stPost.receiveShadow = true;
      const stNeck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.26), hanbaiyuStoneMat);
      stNeck.position.set(sd * 4.76, py + 0.94, pz);
      plazaGroup.add(stPost, stNeck);
      lotusFinialCoords.push([sd * 4.76, py + 0.96, pz]);
    }
  }

  // Sculpted 8-petal Pale Hanbaiyu Lotus Post Finials across ALL 3 tiers & stair stringers (0 extra draw calls via InstancedMesh!)
  const fallbackLotusGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.098, 0.055),
      new THREE.Vector2(0.078, 0.135),
      new THREE.Vector2(0.048, 0.19),
      new THREE.Vector2(0.015, 0.225),
      new THREE.Vector2(0.0, 0.24),
    ],
    10,
  );
  const instLotusFinials = new THREE.InstancedMesh(
    fallbackLotusGeo,
    hanbaiyuStoneMat,
    lotusFinialCoords.length,
  );
  instLotusFinials.castShadow = true;
  instLotusFinials.receiveShadow = true;
  const finialDummy = new THREE.Object3D();
  lotusFinialCoords.forEach(([fx, fy, fz], idx) => {
    finialDummy.position.set(fx, fy, fz);
    finialDummy.rotation.set(0, 0, 0);
    finialDummy.scale.set(1, 1, 1);
    finialDummy.updateMatrix();
    instLotusFinials.setMatrixAt(idx, finialDummy.matrix);
  });
  instLotusFinials.instanceMatrix.needsUpdate = true;
  plazaGroup.add(instLotusFinials);

  onMingArchKitReady((kit) => {
    swapGeometrySafe(instLotusFinials, kit.lotusFinial);
    lotusFinialCoords.forEach(([fx, fy, fz], idx) => {
      finialDummy.position.set(fx, fy, fz);
      finialDummy.rotation.set(0, 0, 0);
      finialDummy.scale.set(0.92, 0.94, 0.92);
      finialDummy.updateMatrix();
      instLotusFinials.setMatrixAt(idx, finialDummy.matrix);
    });
    instLotusFinials.instanceMatrix.needsUpdate = true;
  });

  /* ==========================================================================
     3. MUSEUM-GRADE SCULPTED 3D MING BRONZE CENSER (`紫霄宝鼎`, z = -83.10)
     ========================================================================== */
  const censer = buildMingBronzeCenser({
    bronzeMat,
    basaltMat: hanbaiyuStoneMat,
    slateMat: hanbaiyuWallMat,
    stoneMat: hanbaiyuStoneMat,
    censerInfo: ZIXIAO_CENSER_INFO,
    interactables,
    maxAniso: 4,
  });
  censer.group.position.set(0.0, TERRACE2_Y + 0.06, -83.1);
  root.add(censer.group);

  /* ==========================================================================
     4. LAYER 2 HERO: COMPLETE DOUBLE-EAVE 2.5D 紫霄大殿 + PALACE VESTIBULE
     ========================================================================== */
  const HALL_Z = -95.12;
  const HALL_W = 26.8;
  const HALL_H = HALL_W * (1046 / 1960);
  const HALL_BASE_Y = TERRACE2_Y + STEP_RISE_TOTAL - 0.04;
  const HALL_CENTER_Y = HALL_BASE_Y + HALL_H * 0.5;

  const vestibule = buildZixiaoPalaceVestibule({
    root,
    TERRACE2_Y,
    STEP_RISE_TOTAL,
    HALL_Z,
    materials,
    basaltMat,
    darkBronzeMat,
    amberLanternMat,
  });

  const deferredTexLoader = new THREE.TextureLoader();
  const loadLazyTex = (
    url: string,
    srgb = true,
    onLoad: ((tex: THREE.Texture) => void) | null = null,
  ): THREE.Texture => {
    const t = deferredTexLoader.load(url, onLoad ?? undefined);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const blankTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blankTex.needsUpdate = true;
  const lazyLoadedTexs: THREE.Texture[] = [];
  let backdropLoaded = false;
  let hallTexLoaded = false;

  const hallUniforms: ZixiaoHallUniforms = {
    uMap: { value: blankTex },
    uDepthMap: { value: blankTex },
    uTime: { value: 0 },
    uFogColor: { value: fogAct1.clone() },
    uFogDensity: { value: 0.004 },
    uOpacity: { value: 1.0 },
    uPassThrough: { value: 0.0 },
    uSunPulse: { value: 0.0 },
    uInspectMix: { value: 0.0 },
    uInspectDirect: { value: 0.0 },
    uInspectFocusUv: { value: new THREE.Vector2(0.5, 0.42) },
    uHallSize: { value: new THREE.Vector2(HALL_W, HALL_H) },
  };
  const hallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: hallUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uDepthMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uOpacity;
      uniform float uPassThrough;
      uniform float uSunPulse;
      uniform float uInspectMix;
      uniform float uInspectDirect;
      uniform vec2 uInspectFocusUv;
      uniform vec2 uHallSize;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        vec3 toCam = cameraPosition - vW;
        float vz = max(abs(toCam.z), 4.5);
        vec2 viewSlope = clamp(vec2(toCam.x / vz, toCam.y / vz), vec2(-0.55, -0.35), vec2(0.55, 0.35));
        float pomStrength = 0.038 * (1.0 - uInspectMix * 0.65);

        vec2 curUv = vUv;
        float h = texture2D(uDepthMap, curUv).r;
        for (int i = 0; i < 3; i++) {
          float dh = h - 0.42;
          vec2 targetUv = clamp(vUv - viewSlope * vec2(1.0, uHallSize.x / uHallSize.y) * (dh * pomStrength), vec2(0.002), vec2(0.998));
          curUv = mix(curUv, targetUv, 0.68);
          h = texture2D(uDepthMap, curUv).r;
        }

        vec4 smp = texture2D(uMap, curUv);
        float baseAlpha = texture2D(uMap, vUv).a;
        float alpha = mix(smp.a, max(smp.a, baseAlpha), smoothstep(0.70, 0.96, vUv.y) * 0.35) * uOpacity;
        if (alpha < 0.015) discard;
        vec3 col = smp.rgb;

        float sunWave = sin(curUv.x * 3.6 - uTime * 0.24 + curUv.y * 1.3) * 0.5 + 0.5;
        col *= (0.95 + 0.075 * sunWave + uSunPulse * 0.07);
        float tileBand = smoothstep(0.52, 0.62, curUv.y) * (1.0 - smoothstep(0.88, 0.96, curUv.y));
        float glazeSpec = pow(max(0.0, sin(curUv.x * 14.0 - viewSlope.x * 4.5 - uTime * 0.26) * 0.5 + 0.5), 4.5);
        col += vec3(0.42, 0.78, 0.86) * tileBand * glazeSpec * 0.08;

        float plaqueBand = smoothstep(0.34, 0.39, curUv.y) * (1.0 - smoothstep(0.47, 0.52, curUv.y));
        col += vec3(0.95, 0.80, 0.44) * plaqueBand * (0.02 + 0.055 * uSunPulse);

        if (uInspectMix > 0.005) {
          vec2 fdUv = (curUv - uInspectFocusUv) * vec2(1.55, 1.85);
          float focusSpot = exp(-dot(fdUv, fdUv) * 2.8);
          float flankDim = mix(0.42, 0.52, uInspectDirect);
          float mult = mix(flankDim, 1.04, focusSpot * uInspectDirect);
          col *= mix(1.0, mult, uInspectMix);
        }

        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * 0.20 * dist * (1.0 - uInspectMix * 0.88);
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.26);
        col = mix(col, uFogColor, fogF);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as ZixiaoHallShaderMat;

  const hallMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), hallMat);
  hallMesh.position.set(0.0, HALL_CENTER_Y, HALL_Z);
  hallMesh.renderOrder = 3;
  root.add(hallMesh);

  /* ==========================================================================
     5. ANCIENT WUDANG CYPRESSES + BACKLIT MOUNTAIN MIST + 110° 展旗峰 RIDGE
     ========================================================================== */
  function makeFoliageOrPeakMat(
    tex: THREE.Texture,
    {
      fogScale = 0.22,
      swayAmp = 0.0,
      isPeak = false,
      flipX = false,
    }: {
      readonly fogScale?: number;
      readonly swayAmp?: number;
      readonly isPeak?: boolean;
      readonly flipX?: boolean;
    } = {},
  ): FoliageOrPeakShaderMat {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: fogAct1.clone() },
        uFogDensity: { value: 0.004 },
        uFogScale: { value: fogScale },
        uOpacity: { value: 1.0 },
        uPassThrough: { value: 0.0 },
        uInspectMix: { value: 0.0 },
        uPreArchFog: { value: 0.0 },
        uSwayAmp: { value: swayAmp },
        uIsPeak: { value: isPeak ? 1.0 : 0.0 },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwayAmp;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec3 p = position;
          if (uSwayAmp > 0.0001) {
            float crown = smoothstep(0.22, 0.95, uv.y);
            p.x += sin(uTime * 0.78 + position.x * 0.35 + uv.y * 2.4) * uSwayAmp * crown;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uOpacity;
        uniform float uPassThrough;
        uniform float uInspectMix;
        uniform float uPreArchFog;
        uniform float uIsPeak;
        uniform float uFlipX;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec4 smp = texture2D(uMap, uv);
          float rawAlpha = smp.a;
          vec3 col = smp.rgb;
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          float alpha = rawAlpha * uOpacity;

          if (uIsPeak > 0.5) {
            if (alpha < 0.015) discard;
            // Sunlit stratified Wudang karst peaks: preserve crisp sunlit rock ledges & emerald forest depth, soft valley mist base!
            float ridgeLight = smoothstep(0.36, 0.94, uv.y);
            float drift = sin(uv.x * 4.2 + uTime * 0.14) * 0.5 + 0.5;
            col = mix(col, col * vec3(1.06, 1.04, 0.95), ridgeLight * 0.55);
            col *= (0.94 + 0.07 * drift * ridgeLight);
            // Soft bottom valley mist fade so mountain shoulders settle seamlessly behind the roof without any hard card edge!
            float baseFeather = smoothstep(0.04, 0.26, uv.y);
            alpha *= baseFeather * (1.0 - smoothstep(0.18, 0.78, uPassThrough));
            col *= mix(1.0, 0.50, uInspectMix);
          } else {
            // Lush dark-emerald Wudang framing pines: eliminate ALL soft milky white alpha fringes & enrich deep conifer greens!
            float cleanA = smoothstep(0.32, 0.84, rawAlpha);
            float cardSoft = smoothstep(0.02, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 0.98, vUv.x))
                           * smoothstep(0.02, 0.12, vUv.y) * (1.0 - smoothstep(0.84, 0.98, vUv.y));
            alpha = cleanA * cardSoft * uOpacity;
            if (alpha < 0.015) discard;
            float whiteFringe = smoothstep(0.40, 0.85, lum) * (1.0 - smoothstep(0.62, 0.96, rawAlpha));
            col = mix(col, vec3(0.08, 0.15, 0.07), whiteFringe * 0.96);
            float sunCrown = smoothstep(0.36, 0.90, uv.y) * smoothstep(0.30, 0.82, lum);
            col = col * vec3(0.66, 0.82, 0.56) + vec3(0.07, 0.09, 0.025) * sunCrown;
            col *= mix(1.0, 0.52, uInspectMix);
            alpha *= (1.0 - smoothstep(0.28, 0.88, uPassThrough));
          }

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist * (1.0 - uInspectMix * 0.85);
          float maxFog = mix(uIsPeak > 0.5 ? 0.24 : 0.16, 0.74, uPreArchFog);
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, maxFog);
          // Warm sunlit valley mist veil rather than cold flat cyan wash
          vec3 valleyMist = mix(uFogColor, vec3(0.86, 0.88, 0.85), 0.36);
          col = mix(col, valleyMist, fogF);

          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as FoliageOrPeakShaderMat;
  }

  const cypMatL = makeFoliageOrPeakMat(blankTex, { fogScale: 0.16, swayAmp: 0.12 });
  const cypMatR = makeFoliageOrPeakMat(blankTex, { fogScale: 0.16, swayAmp: 0.12 });

  // Dense lush Wudang framing pines hugging left & right margins of Shot A & Shot B (matching act2_target_a/b!)
  const cypressSpecs: readonly {
    readonly mat: FoliageOrPeakShaderMat;
    readonly pos: readonly [number, number, number];
    readonly rotY: number;
    readonly w: number;
    readonly h: number;
  }[] = [
    { mat: cypMatL, pos: [-16.6, TERRACE2_Y + 7.2, -79.2], rotY: 0.34, w: 9.8, h: 15.6 },
    { mat: cypMatR, pos: [16.8, TERRACE2_Y + 7.4, -79.2], rotY: -0.34, w: 9.8, h: 15.6 },
    { mat: cypMatL, pos: [-15.8, TERRACE2_Y + 8.4, -88.2], rotY: 0.24, w: 11.6, h: 17.8 },
    { mat: cypMatR, pos: [16.0, TERRACE2_Y + 8.6, -88.2], rotY: -0.24, w: 11.6, h: 17.8 },
    { mat: cypMatL, pos: [-14.8, TERRACE2_Y + 10.2, -101.8], rotY: 0.14, w: 14.2, h: 20.6 },
    { mat: cypMatR, pos: [15.0, TERRACE2_Y + 10.4, -101.8], rotY: -0.14, w: 14.2, h: 20.6 },
  ];
  const cypressMeshes = cypressSpecs.map((cs) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h, 2, 6), cs.mat);
    m.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
    m.rotation.y = cs.rotY;
    m.renderOrder = 2;
    root.add(m);
    return m;
  });

  const blenderAssets = attachZixiaoBlenderAssets({
    root,
    TERRACE2_Y,
    STEP_RISE_TOTAL,
    HALL_Z,
    censer,
    hallMesh,
    vestibule,
    fallbackSills: [hallSillPlinthL, hallSillPlinthR],
  });

  // Delicate gossamer mountain valley mist ribbons nestled in left/right ravines (ZERO flat opaque fog card!)
  const midMistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: cloudSeaRealTex },
      uTime: { value: 0 },
      uFogColor: { value: fogAct1.clone() },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 uv1 = vUv * vec2(2.2, 1.2) + vec2(uTime * 0.012, 0.0);
        vec2 uv2 = vUv * vec2(3.4, 1.6) - vec2(uTime * 0.008, 0.003 * uTime);
        float c = texture2D(uMap, uv1).r * 0.62 + texture2D(uMap, uv2).r * 0.38;
        float wisp = smoothstep(0.36, 0.86, c);
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.60, 1.0, vUv.y));
        // Keep central upper-roof sky corridor airy & clear while mist weaves through left/right mountain valleys!
        float centerClear = 0.25 + 0.75 * smoothstep(0.08, 0.36, abs(vUv.x - 0.5));
        float a = wisp * edgeX * edgeY * centerClear * 0.22 * uOpacity;
        if (a < 0.005) discard;
        vec3 col = mix(uFogColor, vec3(0.97, 0.96, 0.92), 0.62);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as MidMistShaderMat;
  const midMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(62.0, 9.6), midMistMat);
  midMistMesh.position.set(0.0, TERRACE2_Y + 14.2, -108.5);
  midMistMesh.renderOrder = 2;
  root.add(midMistMesh);

  // Diagonal Golden Morning Crepuscular Sunbeams streaming from upper-left across pines & eaves (act2_target_b signature!)
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        // Silky diagonal golden morning crepuscular shafts aligned along plane's rotated 41-deg diagonal axis (act2_target_b!)
        float along = 1.0 - vUv.y;
        float across = vUv.x;
        float ray1 = 0.5 + 0.5 * sin(across * 7.5 + uTime * 0.12 + 0.4);
        float ray2 = 0.5 + 0.5 * sin(across * 13.0 - uTime * 0.08 + 2.0);
        float ray3 = 0.5 + 0.5 * cos(across * 5.0 + 1.1);
        float shafts = (ray1 * ray1 * 0.46 + ray2 * ray2 * 0.20 + ray3 * 0.34);
        float lengthFade = smoothstep(0.04, 0.28, along) * (1.0 - smoothstep(0.42, 0.98, along));
        float edgeX = smoothstep(0.06, 0.32, vUv.x) * (1.0 - smoothstep(0.68, 0.94, vUv.x));
        float a = shafts * lengthFade * edgeX * 0.46 * uOpacity;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.0, 0.87, 0.58), vec3(1.0, 0.96, 0.84), smoothstep(0.22, 0.85, shafts));
        gl_FragColor = vec4(col, a);
      }
    `,
  }) as THREE.ShaderMaterial & {
    uniforms: { uTime: THREE.IUniform<number>; uOpacity: THREE.IUniform<number> };
  };
  const sunbeamMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 23.0), sunbeamMat);
  sunbeamMesh.position.set(-13.8, TERRACE2_Y + 15.6, -96.8);
  sunbeamMesh.rotation.set(0.0, 0.14, 0.72);
  sunbeamMesh.renderOrder = 4;
  root.add(sunbeamMesh);

  const valleyPuffs: {
    readonly mesh: THREE.Mesh;
    readonly mat: ValleyPuffShaderMat;
    readonly baseX: number;
    readonly speed: number;
  }[] = [];

  if (cloudPuffTexs.length > 0) {
    const puffConfigs: readonly {
      readonly x: number;
      readonly y: number;
      readonly z: number;
      readonly w: number;
      readonly h: number;
      readonly speed: number;
      readonly texIdx: number;
    }[] = [
      { x: -18.5, y: TERRACE2_Y + 14.2, z: -107.5, w: 18.0, h: 6.4, speed: 0.32, texIdx: 0 },
      { x: 18.2, y: TERRACE2_Y + 14.8, z: -109.0, w: 19.0, h: 6.8, speed: -0.26, texIdx: 1 },
      { x: -12.5, y: TERRACE2_Y + 16.4, z: -112.5, w: 16.0, h: 5.8, speed: 0.2, texIdx: 2 },
      { x: 13.2, y: TERRACE2_Y + 13.6, z: -106.8, w: 16.0, h: 5.6, speed: -0.28, texIdx: 3 },
    ];
    for (const pc of puffConfigs) {
      const tex = cloudPuffTexs[pc.texIdx % cloudPuffTexs.length];
      if (!tex) continue;
      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uOpacity: { value: 0.24 },
          uFogColor: { value: fogAct1.clone() },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uOpacity;
          uniform vec3 uFogColor;
          varying vec2 vUv;
          void main() {
            vec4 s = texture2D(uMap, vUv);
            if (s.a < 0.015) discard;
            float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.24, vUv.y) * smoothstep(0.0, 0.20, 1.0 - vUv.y);
            vec3 col = mix(uFogColor * 0.96, vec3(0.98, 0.96, 0.92), smoothstep(0.25, 0.88, vUv.y) * 0.68);
            float a = s.a * edge * uOpacity;
            if (a < 0.006) discard;
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as ValleyPuffShaderMat;
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(pc.w, pc.h), pMat);
      pm.position.set(pc.x, pc.y, pc.z);
      pm.renderOrder = 2;
      root.add(pm);
      valleyPuffs.push({ mesh: pm, mat: pMat, baseX: pc.x, speed: pc.speed });
    }
  }

  // Sunlit Stratified Zhanqi Peak Twin Mountain Shoulders (framing clear morning sky over central upper roof — matching act2_target_a & b!)
  const peakMat = makeFoliageOrPeakMat(blankTex, { fogScale: 0.11, isPeak: true, flipX: true });
  const shoulderMatL = makeFoliageOrPeakMat(blankTex, {
    fogScale: 0.09,
    isPeak: true,
    flipX: false,
  });
  const shoulderMatR = makeFoliageOrPeakMat(blankTex, { fogScale: 0.1, isPeak: true, flipX: true });

  function ensureBackdropTextures(): void {
    if (backdropLoaded) return;
    backdropLoaded = true;
    const ht = loadLazyTex('/real_v7/zixiao_diorama/zixiao_hall_cutout.webp', true, () => {
      hallTexLoaded = true;
    });
    const hdt = loadLazyTex('/real_v7/zixiao_diorama/zixiao_hall_depth.webp', false);
    const ctl = loadLazyTex('/real_v7/zixiao_diorama/zixiao_cypress_l.webp', true);
    const ctr = loadLazyTex('/real_v7/zixiao_diorama/zixiao_cypress_r.webp', true);
    const pkt = loadLazyTex('/real_v7/zixiao_diorama/zixiao_zhanqi_peak.webp', true);
    const cliffT = loadLazyTex('/real_v7/zixiao_diorama/wudang_canyon_cliff.webp', true);
    hallMat.uniforms.uMap.value = ht;
    hallMat.uniforms.uDepthMap.value = hdt;
    cypMatL.uniforms.uMap.value = ctl;
    cypMatR.uniforms.uMap.value = ctr;
    peakMat.uniforms.uMap.value = pkt;
    shoulderMatL.uniforms.uMap.value = cliffT;
    shoulderMatR.uniforms.uMap.value = cliffT;
    lazyLoadedTexs.push(ht, hdt, ctl, ctr, pkt, cliffT);
  }

  // Broad forested Zhanqi distant valley ridge (low enough in center so clear pale morning sky crowns the upper roof ridge!)
  const PEAK_ARC_R = 52.0;
  const PEAK_ARC_RAD = 1.85;
  const peakGeo = new THREE.CylinderGeometry(
    PEAK_ARC_R,
    PEAK_ARC_R,
    16.5,
    56,
    1,
    true,
    Math.PI - PEAK_ARC_RAD * 0.5,
    PEAK_ARC_RAD,
  );
  const peakMesh = new THREE.Mesh(peakGeo, peakMat);
  peakMesh.position.set(0.0, TERRACE2_Y + 13.0, -76.0);
  peakMesh.renderOrder = 1;
  root.add(peakMesh);

  // Towering Sunlit Stratified Wudang Limestone Mountain Shoulders flanking upper-left & upper-right behind the Hall (act2_target_a & b!)
  const cliffShoulderL = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 23.0), shoulderMatL);
  cliffShoulderL.position.set(-15.4, TERRACE2_Y + 18.8, -112.5);
  cliffShoulderL.rotation.y = 0.16;
  cliffShoulderL.renderOrder = 1;
  const cliffShoulderR = new THREE.Mesh(new THREE.PlaneGeometry(36.0, 24.0), shoulderMatR);
  cliffShoulderR.position.set(14.6, TERRACE2_Y + 19.6, -113.8);
  cliffShoulderR.rotation.y = -0.16;
  cliffShoulderR.renderOrder = 1;
  root.add(cliffShoulderL, cliffShoulderR);

  /* ==========================================================================
     6. DIRECT ON-HALL ARCHITECTURAL HOTSPOTS + MACRO DETAIL BLOOM STAGE
     ========================================================================== */
  let inspectMixVal = 0.0;
  let censerBoost = 0.0;
  let sunPulseVal = 0.0;

  const hotspots = buildZixiaoHotspotsAndLoupe({
    root,
    ZIXIAO_HOTSPOTS,
    HALL_W,
    HALL_H,
    HALL_Z,
    HALL_CENTER_Y,
    hallMat,
    interactables,
    blankTex,
    loadLazyTex,
    onHotspotInspectStart: () => {
      ensureBackdropTextures();
      blenderAssets.ensureLoaded();
      sunPulseVal = 1.0;
    },
  });
  const { hotspotEntries, showDetailForHotspot } = hotspots;

  function replayDetailInk(): void {
    hotspots.resetDetailAnim();
    sunPulseVal = 0.95;
    censerBoost = Math.max(censerBoost, 0.85);
    blenderAssets.triggerSunSweep();
  }

  function triggerCenserPlume(): void {
    censerBoost = 1.0;
    sunPulseVal = 0.65;
  }

  let wasAct2Active = true;
  function update({
    t,
    dt,
    camera,
    curFog,
    curFogDensity,
    state,
  }: ZixiaoRoyalPlazaUpdateArgs): void {
    const camZ = camera.position.z;
    if (camZ < -12.0) ensureBackdropTextures();
    if (camZ < -58.0) hotspots.warmOverlayDetails();
    const inspectingZixiao = Boolean(
      state.inspecting && state.inspecting.kind === 'zixiao_hotspot',
    );
    if ((camZ > -16.0 || camZ < -128.0) && !inspectingZixiao) {
      const showGate = camZ > -128.0;
      if (wasAct2Active || gateFacade.group.visible !== showGate) {
        wasAct2Active = false;
        plazaGroup.visible = false;
        censer.group.visible = false;
        gateFacade.group.visible = showGate;
        hallMesh.visible = false;
        midMistMesh.visible = false;
        sunbeamMesh.visible = false;
        peakMesh.visible = false;
        cliffShoulderL.visible = false;
        cliffShoulderR.visible = false;
        for (const cm of cypressMeshes) cm.visible = false;
        for (const vp of valleyPuffs) vp.mesh.visible = false;
        hotspots.hideAll();
        vestibule.update(t, false);
        gateFacade.update(t, curFog, camZ);
        blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost: 0 });
      }
      return;
    }

    wasAct2Active = true;
    const showInterior = (camZ < -36.0 && camZ > -128.0) || inspectingZixiao;
    plazaGroup.visible = showInterior;
    censer.group.visible = showInterior;
    gateFacade.group.visible = camZ > -128.0;
    const inRange = camZ < -20.0 && camZ > -118.0;
    const usingBlenderHall = blenderAssets.state.hasHall;
    const approachFade = 1.0 - THREE.MathUtils.smoothstep(camZ, -60.0, -24.0);
    const preArchFog = THREE.MathUtils.smoothstep(camZ, -68.0, -44.0);

    const showHall = !usingBlenderHall && hallTexLoaded && camZ < -20.0 && camZ > -95.32;
    const showRearBackdrop = camZ < -23.5 && camZ > -99.5 && approachFade > 0.004;
    const showVestibule = !usingBlenderHall && hallTexLoaded && camZ < -20.0 && camZ > -116.0;
    hallMesh.visible = showHall;
    midMistMesh.visible = showRearBackdrop;
    sunbeamMesh.visible = showRearBackdrop && camZ > -92.0;
    peakMesh.visible = showRearBackdrop;
    cliffShoulderL.visible = showRearBackdrop;
    cliffShoulderR.visible = showRearBackdrop;
    for (const cm of cypressMeshes) cm.visible = showRearBackdrop;
    for (const vp of valleyPuffs) vp.mesh.visible = showRearBackdrop;
    vestibule.update(t, showVestibule);
    gateFacade.update(t, curFog, camZ);
    blenderAssets.update({ t, dt, camZ, camera, curFog, censerBoost });

    const passThrough = 1.0 - THREE.MathUtils.smoothstep(camZ, -98.8, -93.5);
    const effPass = inspectingZixiao ? 0.0 : passThrough;

    censerBoost = Math.max(0, censerBoost - dt * 0.42);
    sunPulseVal = Math.max(0, sunPulseVal - dt * 0.85);
    inspectMixVal = THREE.MathUtils.lerp(
      inspectMixVal,
      inspectingZixiao ? 1.0 : 0.0,
      Math.min(1, dt * 6.5),
    );

    censer.incenseMat.uniforms.uTime.value = t;
    censer.incenseMat.uniforms.uBoost.value = censerBoost;
    censer.incenseMat.uniforms.uOpacity.value = inRange
      ? approachFade * (1.0 - effPass * 0.85)
      : 0.0;
    censer.emberMat.uniforms.uTime.value = t;
    censer.emberMat.uniforms.uBoost.value = censerBoost;

    hallMat.uniforms.uTime.value = t;
    hallMat.uniforms.uFogColor.value.copy(curFog);
    hallMat.uniforms.uFogDensity.value = curFogDensity;
    hallMat.uniforms.uPassThrough.value = 0.0;
    hallMat.uniforms.uSunPulse.value = sunPulseVal;
    hallMat.uniforms.uInspectMix.value = inspectMixVal;
    hallMat.uniforms.uInspectDirect.value = hotspots.getInspectDirectVal();
    hallMat.uniforms.uOpacity.value = showHall ? approachFade : 0.0;

    for (const m of [peakMat, shoulderMatL, shoulderMatR, cypMatL, cypMatR]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uFogColor.value.copy(curFog);
      m.uniforms.uFogDensity.value = curFogDensity;
      m.uniforms.uPassThrough.value = effPass;
      m.uniforms.uInspectMix.value = inspectMixVal;
      m.uniforms.uPreArchFog.value = preArchFog;
      m.uniforms.uOpacity.value = showRearBackdrop ? approachFade : 0.0;
    }

    midMistMat.uniforms.uTime.value = t;
    midMistMat.uniforms.uFogColor.value.copy(curFog);
    midMistMat.uniforms.uOpacity.value = showRearBackdrop
      ? approachFade * (1.0 - effPass * 0.85) * (1.0 - inspectMixVal * 0.45)
      : 0.0;

    // Crepuscular morning sunbeams: subtle in Shot A (-68.8), richly luminous in Shot B (-75.3), fade cleanly before doorway!
    const beamApproach = 1.0 - THREE.MathUtils.smoothstep(camZ, -75.5, -67.5);
    const beamExit = THREE.MathUtils.smoothstep(camZ, -91.5, -83.0);
    sunbeamMat.uniforms.uTime.value = t;
    sunbeamMat.uniforms.uOpacity.value = showRearBackdrop
      ? approachFade * (0.22 + 0.78 * beamApproach) * beamExit * (1.0 - inspectMixVal * 0.6)
      : 0.0;

    for (const vp of valleyPuffs) {
      vp.mesh.position.x =
        vp.baseX + Math.sin(t * 0.085 + vp.baseX * 0.2) * 3.2 * Math.sign(vp.speed);
      vp.mat.uniforms.uFogColor.value.copy(curFog);
      vp.mat.uniforms.uOpacity.value = showRearBackdrop
        ? approachFade * 0.22 * (1.0 - effPass * 0.9) * (1.0 - inspectMixVal * 0.55)
        : 0.0;
    }

    hotspots.update({ t, dt, camZ, inspectingZixiao, state });
  }

  function dispose(): void {
    hotspots.dispose();
    for (const tex of lazyLoadedTexs) tex.dispose();
    lazyLoadedTexs.length = 0;
    blankTex.dispose();
    sunbeamMat.dispose();
    blenderAssets.dispose();
  }

  return {
    root,
    hallMesh,
    hallMat,
    peakMesh,
    censerGroup: censer.group,
    censerPos: censer.group.position,
    ensurePreloaded: () => {
      ensureBackdropTextures();
      blenderAssets.ensureLoaded();
    },
    hotspotEntries,
    showDetailForHotspot,
    replayDetailInk,
    triggerCenserPlume,
    update,
    dispose,
  };
}
