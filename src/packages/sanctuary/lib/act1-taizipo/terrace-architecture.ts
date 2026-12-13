import * as THREE from 'three';
import {
  RED_WALL_HALF_T,
  STAIR_Z0,
  STAIR_Z1,
  TERRACE1_Y,
  TERRACE2_Y,
  WINDOWS,
  redWallCenterX,
  resolveRedWallBayHalfWidth,
  type CorridorWindow,
} from '../../../topography';
import type { SanctuaryMaterials } from '../craft/materials';
import {
  XUANYUE_PAIFANG_URL,
  loadSanctuaryGlb,
  onMingArchKitReady,
  swapGeometrySafe,
} from '../craft/ming-arch-kit';

export interface FloatingStepEntry {
  readonly grp: THREE.Group;
  readonly baseY: number;
  readonly phase: number;
}

export type UnderCloudUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
};

export type CascadeUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

export type ArchPortalUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uOpen: THREE.IUniform<number>;
  uCursorUv: THREE.IUniform<THREE.Vector3>;
  uVortexVel: THREE.IUniform<number>;
  uTaijiPhase: THREE.IUniform<number>;
  uTaijiTex: THREE.IUniform<THREE.Texture | null>;
};

export type SunbeamUniforms = {
  [uniform: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
};

export type TypedShaderMat<U extends Record<string, THREE.IUniform>> = THREE.ShaderMaterial & {
  uniforms: U;
};

export interface SkylightCloudUniformContainer {
  readonly uniforms: {
    readonly uTime: { value: number };
    readonly uMorningMix: { value: number };
  };
}

export interface SunbeamConfig {
  readonly pos: readonly [number, number, number];
  readonly rot: readonly [number, number, number];
  readonly size: readonly [number, number];
}

export interface BuildTerrace12ArchitectureOptions {
  readonly scene: THREE.Scene;
  readonly fogAct1: THREE.Color;
  readonly materials: SanctuaryMaterials;
}

export interface Terrace12Architecture {
  readonly floatingSteps: readonly FloatingStepEntry[];
  readonly underCloudMat: TypedShaderMat<UnderCloudUniforms>;
  readonly underClouds: readonly (readonly [number, number, number, number, number])[];
  readonly taijiArrayMat: null;
  readonly taijiBridgeArray: null;
  readonly archHaloMesh: null;
  readonly cascadeMat: TypedShaderMat<CascadeUniforms>;
  readonly archPortalMat: TypedShaderMat<ArchPortalUniforms>;
  readonly archPortalMesh: THREE.Mesh;
  readonly skylightCloudMat: SkylightCloudUniformContainer;
  readonly zixiaoCloudCanopy: null;
  readonly sunbeamMat: TypedShaderMat<SunbeamUniforms>;
  readonly beamConfigs: readonly SunbeamConfig[];
}

type WallBay =
  | { readonly kind: 'moon'; readonly z: number; readonly halfW: number }
  | {
      readonly kind: 'portal';
      readonly z: number;
      readonly halfW: number;
      readonly holeW: number;
      readonly holeH: number;
      readonly holeY: number;
      readonly win: CorridorWindow;
    };

/**
 * Builds Terrace 1 (Nine-Bend Red Wall with punched moon/portal bays, colonnade,
 * and curved emerald glazed tile roof) plus the Taiji Cloud Bridge up to the Terrace 2 Zixiao Archway.
 */
export function buildTerrace12Architecture({
  scene,
  fogAct1,
  materials,
}: BuildTerrace12ArchitectureOptions): Terrace12Architecture {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    bridgePierMistMat,
    copingMat,
    glazedTileMat,
    emeraldTileMat,
    eaveSoffitMat,
    glazedEaveMats,
    emeraldEaveMats,
    bronzeMat,
    timberMat,
    redPillarMat,
    taijiArrayTex,
    makeMingCurvedEaveGeo,
    addCurvedArchRoof,
  } = materials;

  const taizipoTileMat = emeraldTileMat || glazedTileMat;
  const taizipoEaveMats: THREE.Material[] = [...(emeraldEaveMats || glazedEaveMats)];

  // --- A. TERRACE 1: SEAMLESS MITERED NINE-BEND RED WALL + 3 MOON WINDOWS + 3 PORTALS ---
  const WALL_H = 4.65;
  const WALL_HALF_T = RED_WALL_HALF_T;
  const MOON_WIN_ZS = [-10.2, -23.5, -35.0] as const;
  const MOON_HALF_W = 1.05;
  const MOON_RADIUS = 0.68;
  const MOON_CENTER_Y = 2.38;

  function redWallMiterNormal(z: number): readonly [number, number] {
    const dx = redWallCenterX(z - 0.08) - redWallCenterX(z + 0.08);
    const dz = -0.16;
    const inv = 1.0 / Math.hypot(dx, dz);
    return [-dz * inv, dx * inv];
  }

  function buildMiteredRedWallRibbon(zStart: number, zEnd: number, steps = 10): void {
    const yBot = -0.12;
    const yTop = WALL_H - 0.1;
    const inPts: [number, number][] = [];
    const outPts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const z = zStart + (zEnd - zStart) * (i / steps);
      const cx = redWallCenterX(z);
      const [nx, nz] = redWallMiterNormal(z);
      inPts.push([cx - nx * WALL_HALF_T, z - nz * WALL_HALF_T]);
      outPts.push([cx + nx * WALL_HALF_T, z + nz * WALL_HALF_T]);
    }
    const pos: number[] = [];
    const idx: number[] = [];
    type Vec3 = readonly [number, number, number];
    const pushQuad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => {
      const base = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (let i = 0; i < steps; i++) {
      const in0 = inPts[i];
      const in1 = inPts[i + 1];
      const out0 = outPts[i];
      const out1 = outPts[i + 1];
      if (!in0 || !in1 || !out0 || !out1) continue;
      const [ix0, iz0] = in0;
      const [ix1, iz1] = in1;
      const [ox0, oz0] = out0;
      const [ox1, oz1] = out1;
      pushQuad([ix0, yBot, iz0], [ix0, yTop, iz0], [ix1, yTop, iz1], [ix1, yBot, iz1]);
      pushQuad([ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTop, oz1], [ox0, yTop, oz0]);
      pushQuad([ix0, yTop, iz0], [ox0, yTop, oz0], [ox1, yTop, oz1], [ix1, yTop, iz1]);
    }

    const inFirst = inPts[0];
    const outFirst = outPts[0];
    if (inFirst && outFirst) {
      pushQuad(
        [inFirst[0], yBot, inFirst[1]],
        [outFirst[0], yBot, outFirst[1]],
        [outFirst[0], yTop, outFirst[1]],
        [inFirst[0], yTop, inFirst[1]],
      );
    }
    const inLast = inPts[steps];
    const outLast = outPts[steps];
    if (inLast && outLast) {
      pushQuad(
        [inLast[0], yBot, inLast[1]],
        [inLast[0], yTop, inLast[1]],
        [outLast[0], yTop, outLast[1]],
        [outLast[0], yBot, outLast[1]],
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, redWallMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const act1PortalBays: WallBay[] = WINDOWS.filter((w) => w.actId === 'act1').map((win) => ({
    kind: 'portal',
    z: win.pos[2],
    halfW: resolveRedWallBayHalfWidth(win.w),
    holeW: win.w + 0.14,
    holeH: win.h + 0.14,
    holeY: win.pos[1],
    win,
  }));

  const allWallBays: WallBay[] = [
    ...MOON_WIN_ZS.map((z): WallBay => ({ kind: 'moon', z, halfW: MOON_HALF_W })),
    ...act1PortalBays,
  ].sort((a, b) => b.z - a.z);

  let spanCursorZ = 4.0;
  for (const bay of allWallBays) {
    const bayTopZ = bay.z + bay.halfW;
    const bayBotZ = bay.z - bay.halfW;
    if (spanCursorZ - bayTopZ > 0.12) {
      const steps = Math.max(4, Math.min(12, Math.round((spanCursorZ - bayTopZ) * 1.4)));
      buildMiteredRedWallRibbon(spanCursorZ, bayTopZ, steps);
    }
    spanCursorZ = bayBotZ;
  }
  if (spanCursorZ - -51.0 > 0.12) {
    buildMiteredRedWallRibbon(spanCursorZ, -51.0, 12);
  }

  const bronzeBackMat = bronzeMat.clone();
  bronzeBackMat.side = THREE.BackSide;

  for (const bay of allWallBays) {
    const zA = bay.z + bay.halfW;
    const zB = bay.z - bay.halfW;
    const xA = redWallCenterX(zA);
    const xB = redWallCenterX(zB);
    const vx = xA - xB;
    const vz = zA - zB;
    const panelW = Math.hypot(vx, vz) + 0.02;
    const rotY = Math.atan2(-vz, vx);

    const winGrp = new THREE.Group();
    winGrp.position.set((xA + xB) * 0.5, 0, (zA + zB) * 0.5);
    winGrp.rotation.y = rotY;

    const panelShape = new THREE.Shape();
    panelShape.moveTo(-panelW * 0.5, -0.12);
    panelShape.lineTo(panelW * 0.5, -0.12);
    panelShape.lineTo(panelW * 0.5, WALL_H - 0.1);
    panelShape.lineTo(-panelW * 0.5, WALL_H - 0.1);
    panelShape.closePath();

    const hole = new THREE.Path();
    if (bay.kind === 'moon') {
      hole.absarc(0, MOON_CENTER_Y, MOON_RADIUS, 0, Math.PI * 2, true);
    } else {
      const hw = bay.holeW * 0.5;
      const hh = bay.holeH * 0.5;
      const cy = bay.holeY;
      hole.moveTo(-hw, cy - hh);
      hole.lineTo(-hw, cy + hh);
      hole.lineTo(hw, cy + hh);
      hole.lineTo(hw, cy - hh);
      hole.closePath();
    }
    panelShape.holes.push(hole);

    const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
      depth: WALL_HALF_T * 2,
      bevelEnabled: false,
      curveSegments: bay.kind === 'moon' ? 32 : 4,
    });
    panelGeo.translate(0, 0, -WALL_HALF_T);
    const panelMesh = new THREE.Mesh(panelGeo, redWallMat);
    panelMesh.castShadow = true;
    panelMesh.receiveShadow = true;
    winGrp.add(panelMesh);

    if (bay.kind === 'moon') {
      const revealLiner = new THREE.Mesh(
        new THREE.CylinderGeometry(
          MOON_RADIUS - 0.008,
          MOON_RADIUS - 0.008,
          WALL_HALF_T * 2 + 0.012,
          32,
          1,
          true,
        ),
        bronzeBackMat,
      );
      revealLiner.rotation.x = Math.PI / 2;
      revealLiner.position.set(0, MOON_CENTER_Y, 0);

      const ringFront = new THREE.Mesh(
        new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.048, 10, 32),
        bronzeMat,
      );
      ringFront.position.set(0, MOON_CENTER_Y, WALL_HALF_T + 0.01);
      const ringBack = new THREE.Mesh(
        new THREE.TorusGeometry(MOON_RADIUS + 0.015, 0.042, 10, 32),
        bronzeMat,
      );
      ringBack.position.set(0, MOON_CENTER_Y, -WALL_HALF_T - 0.01);
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.024, 8, 24), bronzeMat);
      innerRing.position.set(0, MOON_CENTER_Y, 0.0);
      const barH = new THREE.Mesh(
        new THREE.BoxGeometry(MOON_RADIUS * 1.96, 0.028, 0.036),
        bronzeMat,
      );
      barH.position.set(0, MOON_CENTER_Y, 0.0);
      const barV = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, MOON_RADIUS * 1.96, 0.036),
        bronzeMat,
      );
      barV.position.set(0, MOON_CENTER_Y, 0.0);
      const diag1 = new THREE.Mesh(
        new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026),
        bronzeMat,
      );
      diag1.position.set(0, MOON_CENTER_Y, 0.0);
      diag1.rotation.z = Math.PI / 4;
      const diag2 = new THREE.Mesh(
        new THREE.BoxGeometry(MOON_RADIUS * 1.38, 0.018, 0.026),
        bronzeMat,
      );
      diag2.position.set(0, MOON_CENTER_Y, 0.0);
      diag2.rotation.z = -Math.PI / 4;

      winGrp.add(revealLiner, ringFront, ringBack, innerRing, barH, barV, diag1, diag2);
    }
    scene.add(winGrp);
  }

  // Single Continuous Seamless Curved Emerald-Green Glazed Tile Roof Ribbon capping the 55m Nine-Bend Red Wall
  (function buildCurvedNineBendRoof() {
    const segsZ = 48;
    const profPts: readonly (readonly [number, number, number])[] = [
      [-0.68, 0.055, 1.0],
      [-0.5, 0.065, 0.74],
      [-0.32, 0.165, 0.48],
      [-0.14, 0.325, 0.22],
      [0.0, 0.455, 0.0],
      [0.14, 0.325, 0.22],
      [0.32, 0.165, 0.48],
      [0.5, 0.065, 0.74],
      [0.68, 0.055, 1.0],
    ];
    const P = profPts.length;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const ridgePos: number[] = [];
    const ridgeIdx: number[] = [];
    const timberPos: number[] = [];
    const timberUvs: number[] = [];
    const timberIdx: number[] = [];
    const timberUvScale = 0.65;
    const timberSideLen = Math.hypot(0.04, 0.18);
    const timberV0 = 0.0;
    const timberV1 = timberSideLen * timberUvScale;
    const timberV2 = (timberSideLen + 0.88) * timberUvScale;
    const timberV3 = (timberSideLen * 2 + 0.88) * timberUvScale;
    let accArc = 0;
    let prevX = redWallCenterX(4.2);
    let prevZ = 4.2;

    for (let i = 0; i <= segsZ; i++) {
      const t = i / segsZ;
      const z = 4.2 - t * 55.4;
      const cx = redWallCenterX(z);
      if (i > 0) accArc += Math.hypot(cx - prevX, z - prevZ);
      prevX = cx;
      prevZ = z;
      const [nx, nz] = redWallMiterNormal(z);
      const uCoord = accArc * 0.72;

      for (let j = 0; j < P; j++) {
        const pt = profPts[j];
        if (!pt) continue;
        const [off, dy, vf] = pt;
        pos.push(cx + nx * off, WALL_H - 0.1 + dy, z + nz * off);
        uvs.push(uCoord, vf * 0.58);
      }

      const ry = WALL_H + 0.385;
      ridgePos.push(
        cx - nx * 0.065,
        ry,
        z - nz * 0.065,
        cx + nx * 0.065,
        ry,
        z + nz * 0.065,
        cx + nx * 0.055,
        ry + 0.085,
        z + nz * 0.055,
        cx - nx * 0.055,
        ry + 0.085,
        z - nz * 0.055,
      );
      const ty = WALL_H - 0.12;
      const uTimber = accArc * timberUvScale;
      const tInBotX = cx - nx * 0.44;
      const tInBotZ = z - nz * 0.44;
      const tOutBotX = cx + nx * 0.44;
      const tOutBotZ = z + nz * 0.44;
      const tOutTopX = cx + nx * 0.48;
      const tOutTopZ = z + nz * 0.48;
      const tInTopX = cx - nx * 0.48;
      const tInTopZ = z - nz * 0.48;
      const tBotY = ty - 0.12;
      const tTopY = ty + 0.06;

      // Split inner fascia, soffit bottom, and outer fascia into 3 vertex pairs so each face
      // keeps crisp carpentry normals and distortion-free world-metric wood-grain UVs.
      timberPos.push(
        tInBotX,
        tBotY,
        tInBotZ,
        tInTopX,
        tTopY,
        tInTopZ,
        tInBotX,
        tBotY,
        tInBotZ,
        tOutBotX,
        tBotY,
        tOutBotZ,
        tOutBotX,
        tBotY,
        tOutBotZ,
        tOutTopX,
        tTopY,
        tOutTopZ,
      );
      timberUvs.push(
        uTimber,
        timberV0,
        uTimber,
        timberV1,
        uTimber,
        timberV1,
        uTimber,
        timberV2,
        uTimber,
        timberV2,
        uTimber,
        timberV3,
      );
    }

    for (let i = 0; i < segsZ; i++) {
      for (let j = 0; j < P - 1; j++) {
        const a = i * P + j;
        const b = (i + 1) * P + j;
        const c = (i + 1) * P + (j + 1);
        const d = i * P + (j + 1);
        idx.push(a, d, c, a, c, b);
      }
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      ridgeIdx.push(
        r0 + 0,
        r0 + 3,
        r1 + 3,
        r0 + 0,
        r1 + 3,
        r1 + 0,
        r0 + 3,
        r0 + 2,
        r1 + 2,
        r0 + 3,
        r1 + 2,
        r1 + 3,
        r0 + 2,
        r0 + 1,
        r1 + 1,
        r0 + 2,
        r1 + 1,
        r1 + 2,
      );
      const t0 = i * 6;
      const t1 = (i + 1) * 6;
      timberIdx.push(
        t0 + 0,
        t0 + 1,
        t1 + 1,
        t0 + 0,
        t1 + 1,
        t1 + 0,
        t0 + 2,
        t1 + 2,
        t1 + 3,
        t0 + 2,
        t1 + 3,
        t0 + 3,
        t0 + 5,
        t0 + 4,
        t1 + 4,
        t0 + 5,
        t1 + 4,
        t1 + 5,
      );
    }

    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roofGeo.setIndex(idx);
    roofGeo.computeVertexNormals();
    const roofMesh = new THREE.Mesh(roofGeo, taizipoTileMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    scene.add(roofMesh);

    const sofPos = new Float32Array(pos.length);
    for (let k = 0; k < pos.length; k += 3) {
      sofPos[k] = pos[k] ?? 0;
      sofPos[k + 1] = (pos[k + 1] ?? 0) - 0.075;
      sofPos[k + 2] = pos[k + 2] ?? 0;
    }
    const sofIdx: number[] = [];
    for (let k = 0; k < idx.length; k += 3) {
      const i0 = idx[k];
      const i1 = idx[k + 1];
      const i2 = idx[k + 2];
      if (i0 !== undefined && i1 !== undefined && i2 !== undefined) {
        sofIdx.push(i0, i2, i1);
      }
    }
    const sofGeo = new THREE.BufferGeometry();
    sofGeo.setAttribute('position', new THREE.Float32BufferAttribute(sofPos, 3));
    sofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    sofGeo.setIndex(sofIdx);
    sofGeo.computeVertexNormals();
    const sofMesh = new THREE.Mesh(sofGeo, eaveSoffitMat);
    sofMesh.receiveShadow = true;
    scene.add(sofMesh);

    const ridgeGeo = new THREE.BufferGeometry();
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgePos, 3));
    ridgeGeo.setIndex(ridgeIdx);
    ridgeGeo.computeVertexNormals();
    const ridgeMesh = new THREE.Mesh(ridgeGeo, bronzeMat);
    ridgeMesh.castShadow = true;
    scene.add(ridgeMesh);

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(timberPos, 3));
    tGeo.setAttribute('uv', new THREE.Float32BufferAttribute(timberUvs, 2));
    tGeo.setIndex(timberIdx);
    tGeo.computeVertexNormals();
    const tMesh = new THREE.Mesh(tGeo, timberMat);
    tMesh.castShadow = true;
    tMesh.receiveShadow = true;
    scene.add(tMesh);
  })();

  // Left wet granite walkway + OPEN-AIR MING IMPERIAL COLONNADE
  const walkL1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.32, 57.0), stoneMat);
  walkL1.position.set(-5.15, -0.02, -21.8);
  walkL1.receiveShadow = true;
  scene.add(walkL1);
  const curbL1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 57.0), stoneMat);
  curbL1.position.set(-4.12, 0.09, -21.8);
  curbL1.receiveShadow = true;
  scene.add(curbL1);
  const parapetL1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 55.0), stoneMat);
  parapetL1.position.set(-6.05, 0.45, -21.8);
  parapetL1.castShadow = true;
  parapetL1.receiveShadow = true;
  scene.add(parapetL1);
  const railCapL1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 55.0), copingMat);
  railCapL1.position.set(-6.05, 0.78, -21.8);
  railCapL1.castShadow = true;
  railCapL1.receiveShadow = true;
  scene.add(railCapL1);

  const colZList: number[] = [];
  const midPostZList: number[] = [];
  for (let z = 1.0; z >= -47.0; z -= 6.8) {
    colZList.push(z);
    if (z - 3.4 >= -48.0) midPostZList.push(z - 3.4);
  }
  const instPlinth = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.17, 0.26, 14),
    copingMat,
    colZList.length,
  );
  const instPillar = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.125, 0.138, 3.16, 16),
    redPillarMat,
    colZList.length,
  );
  const instCollar = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.155, 0.155, 0.08, 14),
    bronzeMat,
    colZList.length,
  );
  const instBracketCap = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.76, 0.13, 0.26),
    timberMat,
    colZList.length,
  );
  instPlinth.castShadow = true;
  instPlinth.receiveShadow = true;
  instPillar.castShadow = true;
  instPillar.receiveShadow = true;
  instBracketCap.castShadow = true;

  const colDummy = new THREE.Object3D();
  colZList.forEach((z, idx) => {
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    colDummy.position.set(-6.05, 0.95, z);
    colDummy.updateMatrix();
    instPlinth.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-6.05, 2.64, z);
    colDummy.updateMatrix();
    instPillar.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-6.05, 4.2, z);
    colDummy.updateMatrix();
    instCollar.setMatrixAt(idx, colDummy.matrix);
    colDummy.position.set(-5.89, 4.285, z);
    colDummy.updateMatrix();
    instBracketCap.setMatrixAt(idx, colDummy.matrix);
  });
  instPlinth.instanceMatrix.needsUpdate = true;
  instPillar.instanceMatrix.needsUpdate = true;
  instCollar.instanceMatrix.needsUpdate = true;
  instBracketCap.instanceMatrix.needsUpdate = true;
  scene.add(instPlinth, instPillar, instCollar, instBracketCap);

  const instMidPost = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.36, 0.94, 0.36),
    stoneMat,
    midPostZList.length,
  );
  const instLotusBud = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.085, 12, 10),
    bronzeMat,
    midPostZList.length,
  );
  instMidPost.castShadow = true;
  midPostZList.forEach((mz, idx) => {
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(1, 1, 1);
    colDummy.position.set(-6.05, 0.6, mz);
    colDummy.updateMatrix();
    instMidPost.setMatrixAt(idx, colDummy.matrix);
    colDummy.scale.set(1, 1.35, 1);
    colDummy.position.set(-6.05, 1.15, mz);
    colDummy.updateMatrix();
    instLotusBud.setMatrixAt(idx, colDummy.matrix);
  });
  instMidPost.instanceMatrix.needsUpdate = true;
  instLotusBud.instanceMatrix.needsUpdate = true;
  scene.add(instMidPost, instLotusBud);

  // Upgrade Act 1 colonnade dougong brackets & balustrade finials in-place via shared InstancedMesh GLB geometries
  onMingArchKitReady((kit) => {
    swapGeometrySafe(instBracketCap, kit.dougong);
    colZList.forEach((z, idx) => {
      colDummy.position.set(-5.96, 4.3, z);
      colDummy.rotation.set(0, Math.PI / 2, 0);
      colDummy.scale.set(1.06, 1.06, 1.06);
      colDummy.updateMatrix();
      instBracketCap.setMatrixAt(idx, colDummy.matrix);
    });
    instBracketCap.instanceMatrix.needsUpdate = true;

    swapGeometrySafe(instLotusBud, kit.lotusFinial);
    midPostZList.forEach((mz, idx) => {
      colDummy.position.set(-6.05, 1.05, mz);
      colDummy.rotation.set(0, 0, 0);
      colDummy.scale.set(1.08, 1.08, 1.08);
      colDummy.updateMatrix();
      instLotusBud.setMatrixAt(idx, colDummy.matrix);
    });
    instLotusBud.instanceMatrix.needsUpdate = true;
  });

  // Ming Jiajing (1552) Four-Pillar Five-Roof 「治世玄岳」 Stone Paifang at Act 0 entry (z = -5.8)
  loadSanctuaryGlb(XUANYUE_PAIFANG_URL, (paifangModel) => {
    paifangModel.name = 'XuanyueStonePaifang3D';
    paifangModel.position.set(0.0, TERRACE1_Y, -5.8);
    paifangModel.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.fog = true;
          m.envMapIntensity = obj.name === 'xuanyue_gilt_accents' ? 1.25 : 0.72;
        }
      }
    });
    scene.add(paifangModel);
  });

  const colBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 51.0), timberMat);
  colBeam.position.set(-6.05, 4.435, -23.0);
  colBeam.castShadow = true;
  scene.add(colBeam);
  const colGoldRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 51.0), bronzeMat);
  colGoldRail.position.set(-5.84, 4.02, -23.0);
  scene.add(colGoldRail);

  const colEaveIn = new THREE.Mesh(
    makeMingCurvedEaveGeo(51.8, 1.55, 0.58, 0.065, 0.085, 1),
    taizipoEaveMats,
  );
  colEaveIn.position.set(-6.22, 4.54, -23.0);
  colEaveIn.castShadow = true;
  colEaveIn.receiveShadow = true;
  scene.add(colEaveIn);
  const colEaveOut = new THREE.Mesh(
    makeMingCurvedEaveGeo(51.8, 0.92, 0.58, 0.055, 0.085, -1),
    taizipoEaveMats,
  );
  colEaveOut.position.set(-6.22, 4.54, -23.0);
  colEaveOut.castShadow = true;
  scene.add(colEaveOut);
  const colRidgeGold = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 51.9), bronzeMat);
  colRidgeGold.position.set(-6.22, 5.16, -23.0);
  scene.add(colRidgeGold);

  // --- B. ETHEREAL WUDANG ASCENSION: 「太极浮石云桥 · 凌波登仙桥」 ---
  const CLOUD_STEP_COUNT = 14;
  const stepRun = (STAIR_Z0 - STAIR_Z1) / CLOUD_STEP_COUNT;
  const stepRise = (TERRACE2_Y - TERRACE1_Y) / CLOUD_STEP_COUNT;
  const floatingSteps: FloatingStepEntry[] = [];

  const bridgeStepRefs: Array<{
    slab: THREE.Mesh;
    under: THREE.Mesh;
    slabW: number;
    slabD: number;
  }> = [];

  for (let i = 0; i < CLOUD_STEP_COUNT; i++) {
    const u = (i + 0.5) / CLOUD_STEP_COUNT;
    const yBase = TERRACE1_Y + (i + 1) * stepRise;
    const zMid = STAIR_Z0 - (i + 0.5) * stepRun;
    const sWaveX = Math.sin(u * Math.PI * 2.0) * 0.2;
    const slabW = 4.28 - Math.sin(u * Math.PI) * 0.56;
    const slabD = stepRun * 0.74;

    const stepGrp = new THREE.Group();
    stepGrp.position.set(sWaveX, yBase, zMid);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.13, slabD), stoneMat);
    slab.position.y = -0.065;
    stepGrp.add(slab);

    const under = new THREE.Mesh(
      new THREE.BoxGeometry(slabW * 0.82, 0.06, slabD * 0.72),
      copingMat,
    );
    under.position.y = -0.155;
    stepGrp.add(under);

    const frontGold = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.04, 0.026, 0.036), bronzeMat);
    frontGold.position.set(0, -0.01, slabD * 0.5 + 0.01);
    stepGrp.add(frontGold);

    scene.add(stepGrp);
    floatingSteps.push({ grp: stepGrp, baseY: yBase, phase: i * 0.45 });
    bridgeStepRefs.push({ slab, under, slabW, slabD });
  }

  onMingArchKitReady((kit) => {
    for (const ref of bridgeStepRefs) {
      swapGeometrySafe(ref.slab, kit.cloudBridgeStep);
      ref.slab.position.y = 0.0;
      ref.slab.scale.set(ref.slabW, 1.0, ref.slabD);
      ref.slab.castShadow = true;
      ref.slab.receiveShadow = true;
      ref.under.visible = false;
    }
  });

  const bridgeRailCollarGeo = new THREE.TorusGeometry(0.152, 0.022, 8, 16);
  const bridgeCapSeatGeo = new THREE.CylinderGeometry(0.145, 0.155, 0.05, 14);
  const bridgePierMat = slateWallMat;
  const bridgeDeepPierMat = bridgePierMistMat || slateWallMat;
  const bridgeStepSlope = (TERRACE2_Y - TERRACE1_Y) / (STAIR_Z0 - STAIR_Z1);

  for (const sd of [-1, 1] as const) {
    const railPts: THREE.Vector3[] = [];
    for (let p = 0; p < 3; p++) {
      const frac = p / 2;
      const pz = STAIR_Z0 - 1.3 - frac * 13.2;
      const stepYAtP = TERRACE1_Y + (STAIR_Z0 - pz) * bridgeStepSlope;
      const railY = stepYAtP + 0.98;
      const pyTop = railY + 1.85;
      const baseDeckY = stepYAtP - 0.22;
      const pierDepth = 16.0;

      const deepPier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.42, pierDepth, 14),
        bridgeDeepPierMat,
      );
      deepPier.position.set(sd * 3.85, baseDeckY - pierDepth * 0.5, pz);
      scene.add(deepPier);

      const pierCapital = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.3, 0.24, 14),
        bridgePierMat,
      );
      pierCapital.position.set(sd * 3.85, baseDeckY - 0.12, pz);
      scene.add(pierCapital);
      if (p > 0) {
        const waistHoop = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.026, 8, 20), bronzeMat);
        waistHoop.rotation.x = Math.PI / 2;
        waistHoop.position.set(sd * 3.85, baseDeckY - 1.05, pz);
        scene.add(waistHoop);
      }

      const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 12), stoneMat);
      colBase.position.set(sd * 3.85, baseDeckY + 0.12, pz);
      scene.add(colBase);

      const colH = pyTop - (baseDeckY + 0.24);
      const colShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.148, colH, 12),
        redPillarMat,
      );
      colShaft.position.set(sd * 3.85, baseDeckY + 0.24 + colH * 0.5, pz);
      scene.add(colShaft);

      const capSeat = new THREE.Mesh(bridgeCapSeatGeo, bronzeMat);
      capSeat.position.set(sd * 3.85, pyTop + 0.08, pz);
      scene.add(capSeat);
      const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), bronzeMat);
      capRing.rotation.x = Math.PI / 2;
      capRing.position.set(sd * 3.85, pyTop + 0.08, pz);
      scene.add(capRing);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bronzeMat);
      lotus.scale.set(1, 1.4, 1);
      lotus.position.set(sd * 3.85, pyTop + 0.19, pz);
      scene.add(lotus);

      const railCollar = new THREE.Mesh(bridgeRailCollarGeo, bronzeMat);
      railCollar.rotation.x = Math.PI / 2;
      railCollar.position.set(sd * 3.85, railY, pz);
      scene.add(railCollar);
      railPts.push(new THREE.Vector3(sd * 3.85, railY, pz));
    }

    const rp0 = railPts[0];
    const rp1 = railPts[1];
    const rp2 = railPts[2];
    if (rp0 && rp1 && rp2) {
      const midPt = rp1.clone();
      const s1 = rp0.clone().lerp(midPt, 0.5);
      s1.y -= 0.08;
      const s2 = midPt.clone().lerp(rp2, 0.5);
      s2.y -= 0.08;
      const endDock = new THREE.Vector3(sd * 3.88, TERRACE2_Y + 1.24, STAIR_Z1 + 0.03);
      const railCurve = new THREE.CatmullRomCurve3([rp0, s1, midPt, s2, rp2, endDock]);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 30, 0.032, 8, false), bronzeMat));
    }
    const jambRosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.155, 0.08, 16),
      bronzeMat,
    );
    jambRosette.rotation.x = Math.PI / 2;
    jambRosette.position.set(sd * 3.88, TERRACE2_Y + 1.24, STAIR_Z1 + 0.04);
    scene.add(jambRosette);

    const archSpan = STAIR_Z0 - STAIR_Z1;
    const archLen = Math.hypot(archSpan, TERRACE2_Y - TERRACE1_Y);
    const archAng = Math.atan2(TERRACE2_Y - TERRACE1_Y, archSpan);
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, archLen - 0.35),
      bridgePierMat,
    );
    stringer.position.set(
      sd * 1.18,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 - 0.3,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    stringer.rotation.x = archAng;
    const stringerGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.032, archLen - 0.45),
      bronzeMat,
    );
    stringerGold.position.set(
      sd * 1.26,
      (TERRACE1_Y + TERRACE2_Y) * 0.5 - 0.24,
      (STAIR_Z0 + STAIR_Z1) * 0.5,
    );
    stringerGold.rotation.x = archAng;
    scene.add(stringer, stringerGold);
  }

  for (let p = 0; p < 3; p++) {
    const pz = STAIR_Z0 - 1.3 - (p / 2) * 13.2;
    const stepYAtP = TERRACE1_Y + (STAIR_Z0 - pz) * bridgeStepSlope;
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(7.72, 0.22, 0.3), bridgePierMat);
    tieBeam.position.set(0, stepYAtP - 0.38, pz);
    const tieTrim = new THREE.Mesh(new THREE.BoxGeometry(7.76, 0.032, 0.34), bronzeMat);
    tieTrim.position.set(0, stepYAtP - 0.27, pz);
    scene.add(tieBeam, tieTrim);
  }

  const bridgeTopSillRiser = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.36, 0.42), bridgePierMat);
  bridgeTopSillRiser.position.set(0, TERRACE2_Y - 0.18, STAIR_Z1 - 0.14);
  scene.add(bridgeTopSillRiser);

  const underCloudUniforms: UnderCloudUniforms = { uTime: { value: 0 } };
  const underCloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: underCloudUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * vec2(4.2, 2.0) + vec2(uTime * 0.06, 0.0);
        float f = n(p) * 0.62 + n(p * 2.2 + 3.0) * 0.38;
        vec2 c = (vUv - 0.5) * 2.0;
        float edgeY = smoothstep(0.0, 0.34, vUv.y) * smoothstep(0.0, 0.34, 1.0 - vUv.y);
        float mask = pow(1.0 - smoothstep(0.08, 0.94, dot(c, c)), 1.6) * edgeY * smoothstep(0.24, 0.80, f);
        gl_FragColor = vec4(vec3(0.84, 0.88, 0.92), mask * 0.24);
      }
    `,
  }) as TypedShaderMat<UnderCloudUniforms>;

  const underClouds: readonly (readonly [number, number, number, number, number])[] = [
    [0, TERRACE2_Y - 2.35, STAIR_Z1 + 0.9, 10.5, 2.8],
    [-4.2, TERRACE2_Y - 2.75, STAIR_Z1 - 0.6, 7.2, 2.4],
    [4.2, TERRACE2_Y - 2.75, STAIR_Z1 - 0.6, 7.2, 2.4],
  ];
  for (const [ux, uy, uz, uw, uh] of underClouds) {
    const um = new THREE.Mesh(new THREE.PlaneGeometry(uw, uh), underCloudMat);
    um.position.set(ux, uy, uz);
    scene.add(um);
  }

  const taijiArrayMat = null;
  const taijiBridgeArray = null;
  const archHaloMesh = null;

  const cascadeUniforms: CascadeUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: fogAct1.clone() },
  };
  const cascadeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: cascadeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float f1 = vnoise(vec2(vUv.x * 32.0, vUv.y * 4.0 + uTime * 1.4));
        float f2 = vnoise(vec2(vUv.x * 64.0 + 7.0, vUv.y * 7.0 + uTime * 2.2));
        float threads = smoothstep(0.52, 0.90, f1 * 0.55 + f2 * 0.45);
        float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float vertFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
        vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(0.98, 0.97, 0.94), threads * 0.7);
        float alpha = (0.015 + threads * 0.045) * edgeFade * vertFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }) as TypedShaderMat<CascadeUniforms>;

  for (const sd of [-1, 1] as const) {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.4, TERRACE2_Y * 0.65), cascadeMat);
    spill.position.set(sd * 4.5, TERRACE2_Y * 0.42, STAIR_Z1 + 1.8);
    scene.add(spill);
  }

  // --- C. TERRACE 2: ZIXIAO ELEVATED IMPERIAL TERRACE ARCHWAY ---
  const archShape = new THREE.Shape();
  archShape.moveTo(-6.6, 0);
  archShape.lineTo(6.6, 0);
  archShape.lineTo(6.6, 6.2);
  archShape.lineTo(-6.6, 6.2);
  archShape.closePath();
  const archHole = new THREE.Path();
  archHole.moveTo(-2.85, 0);
  archHole.lineTo(-2.85, 3.1);
  archHole.absarc(0, 3.1, 2.85, Math.PI, 0, true);
  archHole.lineTo(2.85, 0);
  archHole.closePath();
  archShape.holes.push(archHole);

  const zixiaoArch = new THREE.Mesh(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
    redWallMat,
  );
  zixiaoArch.position.set(0, TERRACE2_Y, STAIR_Z1 - 0.72);
  scene.add(zixiaoArch);

  const archPortalUniforms: ArchPortalUniforms = {
    uTime: { value: 0 },
    uOpen: { value: 0 },
    uCursorUv: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
    uVortexVel: { value: 0.0 },
    uTaijiPhase: { value: 0.0 },
    uTaijiTex: { value: taijiArrayTex },
  };
  const archPortalMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: archPortalUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform vec3 uCursorUv;
      uniform float uVortexVel;
      uniform float uTaijiPhase;
      uniform sampler2D uTaijiTex;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.54 * vnoise(p);
        p = p * 2.03 + vec2(1.7, 3.1);
        v += 0.30 * vnoise(p);
        p = p * 2.03 + vec2(1.7, 3.1);
        v += 0.16 * vnoise(p);
        return v;
      }
      void main() {
        float lx = (vUv.x - 0.5) * 6.0;
        float ly = vUv.y * 6.1;
        float ad = ly < 3.1 ? abs(lx) - 2.86 : length(vec2(lx, ly - 3.1)) - 2.86;
        if (ad > 0.0) discard;

        vec2 dc = (vUv - uCursorUv.xy) * vec2(1.0, 1.02);
        float cDist2 = dot(dc, dc);
        float cMask = exp(-cDist2 * 13.5) * uCursorUv.z;
        float swirlAng = cMask * (1.25 + 1.65 * uVortexVel);
        float csA = cos(swirlAng), snA = sin(swirlAng);
        vec2 warpedUv = uCursorUv.xy + mat2(csA, -snA, snA, csA) * dc;

        vec2 cc = vec2((warpedUv.x - 0.5) * 6.0, warpedUv.y * 6.1 - 2.75);
        float r = length(cc / vec2(2.7, 3.0));
        float openRad = uOpen * 1.65;
        float taijiFade = 1.0 - smoothstep(0.45, 0.92, uOpen);
        if (uOpen > 0.22 && r < openRad - 0.34 && taijiFade < 0.01 && cMask < 0.02) discard;

        float f = fbm(vec2(cc.x, cc.y + 2.75) * 0.52 + vec2(uTime * 0.07, -uTime * 0.05));
        float sw = 0.5;
        if (uOpen <= 0.001 || r >= openRad - 0.30) {
          float ang = r * 2.1 - uTime * 0.16 + cMask * (0.8 + uVortexVel);
          float cR = cos(ang), sR = sin(ang);
          vec2 rc = mat2(cR, -sR, sR, cR) * cc;
          sw = fbm(rc * 0.48 + f * 1.3 + vec2(0.0, -uTime * 0.06));
        }

        float taijiA = 0.0;
        if (taijiFade > 0.005) {
          float tSpin = uTaijiPhase;
          vec2 tc = (vUv - vec2(0.5, 0.48)) * vec2(1.32, 1.36) + (vec2(f, sw) - 0.5) * 0.06;
          float ct = cos(tSpin), st = sin(tSpin);
          vec2 tuv = mat2(ct, -st, st, ct) * tc + 0.5;
          float tIn = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
          taijiA = texture2D(uTaijiTex, clamp(tuv, 0.0, 1.0)).a * tIn
                 * (0.42 + 0.46 * clamp(uVortexVel, 0.0, 1.2) + 0.26 * cMask) * taijiFade;
        }

        vec3 mistCol = mix(vec3(0.32, 0.44, 0.56), vec3(0.86, 0.89, 0.91), smoothstep(0.22, 0.80, sw));
        mistCol += vec3(0.92, 0.78, 0.48) * exp(-r * r * 4.5) * (0.08 + 0.10 * f);
        mistCol += vec3(0.94, 0.82, 0.56) * exp(ad * 5.0) * 0.16;
        mistCol = mix(mistCol, vec3(0.76, 0.56, 0.22), clamp(taijiA * 0.95, 0.0, 0.90));

        float cursorPart = exp(-cDist2 * 10.5) * uCursorUv.z * (0.46 + 0.34 * clamp(uVortexVel, 0.0, 1.2));
        float cursorGlow = exp(-abs(sqrt(cDist2) - 0.24) * 14.0) * uCursorUv.z * (0.18 + 0.34 * clamp(uVortexVel, 0.0, 1.2));

        float rr = r + (f - 0.5) * 0.34;
        float baseAlpha = smoothstep(openRad - 0.07, openRad + 0.04, rr) * (0.50 + 0.24 * sw);
        if (uOpen < 0.001) baseAlpha = 0.50 + 0.24 * sw;
        baseAlpha *= (1.0 - clamp(cursorPart, 0.0, 0.76));
        float ring = exp(-abs(rr - openRad) * 18.0) * step(0.002, uOpen) * (1.0 - uOpen);
        mistCol += vec3(0.96, 0.74, 0.32) * (ring * 0.9 + cursorGlow * 0.55);
        float alpha = max(max(baseAlpha, ring * 0.82), max(taijiA * 0.86, cursorGlow * 0.42)) * smoothstep(0.0, 0.12, -ad);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mistCol, alpha);
      }
    `,
  }) as TypedShaderMat<ArchPortalUniforms>;

  const archPortalMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.1), archPortalMat);
  archPortalMesh.position.set(0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36);
  archPortalMesh.renderOrder = 4;
  scene.add(archPortalMesh);

  zixiaoArch.castShadow = true;
  zixiaoArch.receiveShadow = true;
  const T2_Z_START = STAIR_Z1 - 0.68;
  const BASTION_Z = T2_Z_START + 0.52;
  for (const sd of [-1, 1] as const) {
    const bastion = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.58, 0.92), slateWallMat);
    bastion.position.set(sd * 5.05, TERRACE2_Y - 0.28, BASTION_Z);
    bastion.castShadow = true;
    bastion.receiveShadow = true;
    const bCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 1.04), copingMat);
    bCap.position.set(sd * 5.05, TERRACE2_Y + 0.02, BASTION_Z);
    const bGold = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 1.04), bronzeMat);
    bGold.position.set(sd * 5.05, TERRACE2_Y - 0.1, BASTION_Z);
    scene.add(bastion, bCap, bGold);
  }
  addCurvedArchRoof(scene, {
    width: 14.3,
    halfSpanZ: 1.12,
    rise: 0.78,
    yBase: TERRACE2_Y + 6.26,
    zCenter: STAIR_Z1 - 0.36,
    castShadow: true,
  });

  const skylightCloudMat: SkylightCloudUniformContainer = {
    uniforms: { uTime: { value: 0 }, uMorningMix: { value: 0 } },
  };
  const zixiaoCloudCanopy = null;

  const sunbeamUniforms: SunbeamUniforms = {
    uTime: { value: 0 },
    uMorningMix: { value: 0 },
  };
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: sunbeamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uMorningMix;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float face = pow(abs(dot(normalize(vN), V)), 0.85);
        float horiz = sin(vUv.x * 3.14159);
        horiz = horiz * horiz;
        float vert = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float rays = 0.65 + 0.35 * sin(vUv.x * 16.0 + uTime * 0.25);
        float alpha = horiz * vert * face * rays * mix(0.055, 0.095, uMorningMix);
        vec3 col = mix(vec3(0.98, 0.94, 0.84), vec3(1.00, 0.95, 0.82), uMorningMix);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  }) as TypedShaderMat<SunbeamUniforms>;

  const beamConfigs: readonly SunbeamConfig[] = [
    { pos: [-1.2, 4.2, -39.5], rot: [0.0, 0.25, -0.32], size: [5.5, 9.0] },
    { pos: [0.6, 5.8, -56.0], rot: [0.0, -0.18, -0.28], size: [6.0, 10.5] },
    { pos: [-1.8, TERRACE2_Y + 3.0, -84.0], rot: [0.0, 0.18, -0.28], size: [4.6, 7.6] },
    { pos: [1.6, TERRACE2_Y + 3.0, -91.5], rot: [0.0, -0.16, -0.28], size: [5.0, 7.8] },
  ];
  for (const bc of beamConfigs) {
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(bc.size[0], bc.size[1]), sunbeamMat);
    bm.position.set(bc.pos[0], bc.pos[1], bc.pos[2]);
    bm.rotation.set(bc.rot[0], bc.rot[1], bc.rot[2]);
    scene.add(bm);
  }

  return {
    floatingSteps,
    underCloudMat,
    underClouds,
    taijiArrayMat,
    taijiBridgeArray,
    archHaloMesh,
    cascadeMat,
    archPortalMat,
    archPortalMesh,
    skylightCloudMat,
    zixiaoCloudCanopy,
    sunbeamMat,
    beamConfigs,
  };
}
