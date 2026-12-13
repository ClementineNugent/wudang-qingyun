import * as THREE from 'three';
import {
  TERRACE3_Y as DEFAULT_TERRACE3_Y,
  TERRACE4_Y as DEFAULT_TERRACE4_Y,
  type SummitDawnState,
} from '../../../topography';
import { addMergedByMaterial } from '../craft/geometry-utils';
import type { Acts34HelpersPort, Acts34SharedCraft } from './shared-craft';

/**
 * acts34/three-heaven-gates.ts — Three-Heaven-Gates Monolithic Portals (一二三天门),
 * Grounded Waterfront Quay Threshold & Ming Wing-Walls, 24-Step Cloud Ascension,
 * and Floor-Dissolved Parting Dawn Mist Veils (y = +9.2m -> +16.0m).
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface BuildThreeHeavenGatesOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly helpers?: Acts34HelpersPort;
  readonly TERRACE3_Y?: number;
  readonly TERRACE4_Y?: number;
}

export interface ThreeHeavenGatesUpdateOptions {
  readonly mistGateMix?: number;
  readonly summitMix?: number;
  readonly dawn?: Pick<SummitDawnState, 'cloudRimMix' | 'ridgeGlintMix'> | null;
  readonly reducedMotion?: boolean;
  readonly lowTier?: boolean;
}

export interface ThreeHeavenGatesController {
  readonly STAIR3_Z0: number;
  readonly STAIR3_Z1: number;
  setFarHidden(): void;
  update(t: number, camZ: number, options?: ThreeHeavenGatesUpdateOptions): void;
}

interface GateVeilSpec {
  readonly cz: number;
  readonly cy: number;
  readonly cw: number;
  readonly ch: number;
  readonly texIdx: number;
  readonly baseX: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly density: number;
  readonly warm: number;
  readonly flank?: boolean;
}

interface GateMistCurtain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly z: number;
  readonly baseX: number;
  readonly baseY: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly baseDensity: number;
  readonly baseWarm: number;
}

export function buildThreeHeavenGates({
  root,
  shared,
  helpers = {},
  TERRACE3_Y = DEFAULT_TERRACE3_Y,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
}: BuildThreeHeavenGatesOptions): ThreeHeavenGatesController {
  const {
    redWallMat,
    slateWallMat,
    stoneMat,
    glazedTileMat,
    glazedEaveMats,
    gildedHairlineMat,
    darkBronzeMat,
    amberLanternMat,
    nanyanBasaltMat,
    timberMat,
    bronzeMat,
    puffTexs,
    photoFallbackTex,
    registerPuffUniform,
    addSculptedKarstCrag,
    addBox,
    makePlaqueMaterial,
    buildMinimalLantern,
  } = shared;
  const { makeMingCurvedEaveGeo } = helpers;
  const woodMat = timberMat ?? darkBronzeMat;
  const goldMat = bronzeMat ?? gildedHairlineMat;
  const eaveMatPair: THREE.Material | THREE.Material[] = Array.isArray(glazedEaveMats)
    ? [...glazedEaveMats]
    : (glazedEaveMats ?? glazedTileMat);

  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;
  const STEP3_COUNT = 24;
  const step3Run = (STAIR3_Z0 - STAIR3_Z1) / STEP3_COUNT;
  const step3Rise = (TERRACE4_Y - TERRACE3_Y) / STEP3_COUNT;

  /* --------------------------------------------------------------------------
     3A. GROUNDED WATERFRONT QUAY THRESHOLD + SYMMETRIC MING WING-WALLS (z = -162)
         Seamlessly bridges Terrace 3 left cliff parapet, mirror pool & right
         cinnabar gallery wall directly into 一天门 with ZERO floating voids!
     -------------------------------------------------------------------------- */
  addBox(root, 12.12, 0.3, 3.2, stoneMat, 0.4, TERRACE3_Y + 0.01, STAIR3_Z0 - 1.55);
  addBox(root, 12.24, 5.4, 3.3, nanyanBasaltMat, 0.4, TERRACE3_Y - 2.84, STAIR3_Z0 - 1.55);
  addBox(root, 6.32, 0.24, 0.62, stoneMat, 0.0, TERRACE3_Y + 0.02, STAIR3_Z0 + 0.16);
  addBox(root, 5.68, 0.028, 0.04, gildedHairlineMat, 0.0, TERRACE3_Y + 0.145, STAIR3_Z0 + 0.45);

  // Clean architectural end-piers terminating left parapet & right cinnabar wall at z = -162.0
  addBox(root, 0.38, 1.04, 0.38, slateWallMat, -5.5, TERRACE3_Y + 0.54, STAIR3_Z0 - 0.06);
  addBox(root, 0.44, 0.05, 0.44, gildedHairlineMat, -5.5, TERRACE3_Y + 1.08, STAIR3_Z0 - 0.06);
  addBox(root, 0.84, 5.36, 0.34, slateWallMat, 6.08, TERRACE3_Y + 2.68, STAIR3_Z0 - 0.06);
  addBox(root, 0.88, 0.045, 0.38, gildedHairlineMat, 6.08, TERRACE3_Y + 4.96, STAIR3_Z0 - 0.06);

  // Symmetric two-tier stepped bluestone wing-walls (八字垂带翼墙) locking both flanks cleanly into 一天门 piers
  for (const sd of [-1, 1] as const) {
    const outerSpanW = sd < 0 ? 0.86 : 0.94;
    const outerMidX = sd < 0 ? -5.23 : 5.27;
    const quayEdgeW = sd < 0 ? 1.56 : 1.72;
    const quayEdgeX = sd < 0 ? -3.96 : 4.04;
    addBox(
      root,
      quayEdgeW,
      0.028,
      0.04,
      gildedHairlineMat,
      quayEdgeX,
      TERRACE3_Y + 0.168,
      STAIR3_Z0 + 0.03,
    );

    // Outer low slate wing-wall continuing the calm rhythm of the left cliff parapet
    addBox(root, outerSpanW, 0.92, 0.42, slateWallMat, outerMidX, TERRACE3_Y + 0.56, -163.96);
    addBox(
      root,
      outerSpanW + 0.08,
      0.08,
      0.5,
      nanyanBasaltMat,
      outerMidX,
      TERRACE3_Y + 1.05,
      -163.96,
    );
    addBox(
      root,
      outerSpanW + 0.06,
      0.032,
      0.12,
      gildedHairlineMat,
      outerMidX,
      TERRACE3_Y + 1.105,
      -163.96,
    );

    // Inner stepped stone shoulder pier rising cleanly to hug 一天门 basalt monolith outer face (x = ±4.02)
    addBox(root, 0.78, 1.66, 0.54, slateWallMat, sd * 4.41, TERRACE3_Y + 0.92, -163.98);
    addBox(root, 0.5, 1.1, 0.06, redWallMat, sd * 4.41, TERRACE3_Y + 0.96, -163.69);
    addBox(root, 0.9, 0.12, 0.68, glazedTileMat, sd * 4.41, TERRACE3_Y + 1.8, -163.98);
    addBox(root, 0.86, 0.035, 0.62, gildedHairlineMat, sd * 4.41, TERRACE3_Y + 1.72, -163.98);

    // Low side-return curb cleanly clearing rightWallStopPier & wingOuter
    const curbLen = sd < 0 ? 1.56 : 1.48;
    const curbX = sd < 0 ? -5.5 : 5.52;
    const curbZ = -162.99;
    addBox(root, 0.24, 0.58, curbLen, slateWallMat, curbX, TERRACE3_Y + 0.42, curbZ);
    addBox(root, 0.28, 0.032, curbLen, gildedHairlineMat, curbX, TERRACE3_Y + 0.72, curbZ);

    // Quiet warm architectural bollard lantern framing the mirror reflection at 一天门 threshold
    buildMinimalLantern(sd * 4.38, TERRACE3_Y + 0.16, -162.65, 0.76, true);
  }

  /* --------------------------------------------------------------------------
     3B. 24-STEP CLOUD ASCENSION + SOLID SCULPTED STONE CHEEK-WALLS (御道石垂带)
     -------------------------------------------------------------------------- */
  for (let i = 0; i < STEP3_COUNT; i++) {
    const yTop = TERRACE3_Y + (i + 1) * step3Rise;
    const zMid = STAIR3_Z0 - (i + 0.5) * step3Run;
    const stepH = step3Rise + 0.5;
    addBox(root, 5.52, stepH, step3Run + 0.07, stoneMat, 0, yTop - stepH * 0.5, zMid);

    if (i % 4 === 0 || i === STEP3_COUNT - 1) {
      addBox(root, 5.44, 0.025, 0.035, gildedHairlineMat, 0, yTop + 0.008, zMid + step3Run * 0.48);
    }
  }

  const s3Len = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMid = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMid = (STAIR3_Z0 + STAIR3_Z1) * 0.5;

  // Sloped basalt masonry spine tucked cleanly beneath the staircase so zero daylight leaks under steps
  const stairSpineGroup = new THREE.Group();
  stairSpineGroup.position.set(0, s3YMid - 0.88, s3ZMid);
  stairSpineGroup.rotation.x = s3Ang;
  stairSpineGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(5.86, 1.55, s3Len - 0.1), nanyanBasaltMat),
  );
  root.add(stairSpineGroup);

  for (const sd of [-1, 1] as const) {
    const cheekGrp = new THREE.Group();
    cheekGrp.position.set(sd * 2.92, s3YMid + 0.04, s3ZMid);
    cheekGrp.rotation.x = s3Ang;

    // Exact +s3Ang tilt-compensated local Z offsets so BOTH South (startNewel) & North (endNewel) dock solidly inside piers
    addBox(cheekGrp, 0.36, 1.12, s3Len - 0.08, slateWallMat, 0, 0, -0.06);
    addBox(cheekGrp, 0.42, 0.08, s3Len - 0.16, nanyanBasaltMat, 0, 0.58, -0.175);
    addBox(cheekGrp, 0.085, 0.032, s3Len - 0.16, gildedHairlineMat, 0, 0.63, -0.195);
    root.add(cheekGrp);

    // Grounded start newel pier at mirror water threshold (z = -161.96)
    addBox(root, 0.48, 0.96, 0.48, slateWallMat, sd * 2.92, TERRACE3_Y + 0.5, STAIR3_Z0 + 0.04);
    addBox(root, 0.58, 0.18, 0.58, nanyanBasaltMat, sd * 2.92, TERRACE3_Y + 0.12, STAIR3_Z0 + 0.04);
    addBox(root, 0.54, 0.07, 0.54, nanyanBasaltMat, sd * 2.92, TERRACE3_Y + 1.0, STAIR3_Z0 + 0.04);
    addBox(
      root,
      0.56,
      0.032,
      0.56,
      gildedHairlineMat,
      sd * 2.92,
      TERRACE3_Y + 0.94,
      STAIR3_Z0 + 0.04,
    );

    // Matching terminal newel pier cleanly docking the stairs into the 1612M summit entry (z = -183.96)
    addBox(root, 0.48, 0.88, 0.48, slateWallMat, sd * 2.92, TERRACE4_Y + 0.44, STAIR3_Z1 - 0.04);
    addBox(root, 0.54, 0.07, 0.54, nanyanBasaltMat, sd * 2.92, TERRACE4_Y + 0.9, STAIR3_Z1 - 0.04);
    addBox(
      root,
      0.56,
      0.032,
      0.56,
      gildedHairlineMat,
      sd * 2.92,
      TERRACE4_Y + 0.84,
      STAIR3_Z1 - 0.04,
    );
  }

  /* --------------------------------------------------------------------------
     3C. DIFFERENTIATED MING THREE HEAVEN GATES (一二三天门 · 由古石入关 → 朱楼险隘 → 重檐御阙)
         Configuration-driven elliptical stone-arch citadels with material batching
         via addMergedByMaterial (mixed indexed/non-indexed normalized) and deep
         basalt sub-piers anchored solidly into the lower karst spires.
     -------------------------------------------------------------------------- */
  type HeavenGateStyle = 'stone-fortress' | 'cinnabar-tower' | 'imperial-double-eave';

  interface HeavenGateSpec {
    readonly name: string;
    readonly style: HeavenGateStyle;
    readonly zPos: number;
    readonly yBase: number;
    readonly innerHalfW: number;
    readonly outerHalfW: number;
    readonly springY: number;
    readonly archRise: number;
    readonly deckY: number;
    readonly depth: number;
    readonly title: string;
    readonly subTitle: string;
    readonly plaqueRotX: number;
    readonly plaqueColors: {
      readonly bg: string;
      readonly border: string;
      readonly fg: string;
      readonly subFg: string;
    };
  }

  function makeArchWallGeo(
    outerHalfW: number,
    innerHalfW: number,
    springY: number,
    archRise: number,
    deckY: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const wall = new THREE.Shape();
    wall.moveTo(-outerHalfW, 0);
    wall.lineTo(-innerHalfW, 0);
    wall.lineTo(-innerHalfW, springY);
    wall.absellipse(0, springY, innerHalfW, archRise, Math.PI, 0, true, 0);
    wall.lineTo(innerHalfW, 0);
    wall.lineTo(outerHalfW, 0);
    wall.lineTo(outerHalfW, deckY);
    wall.lineTo(-outerHalfW, deckY);
    wall.closePath();

    const geo = new THREE.ExtrudeGeometry(wall, {
      depth,
      bevelEnabled: false,
      curveSegments: 24,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makeArchRimBandGeo(
    innerHalfW: number,
    springY: number,
    archRise: number,
    bandW: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const outerRx = innerHalfW + bandW;
    const outerRy = archRise + bandW;
    const band = new THREE.Shape();
    band.moveTo(-outerRx, 0);
    band.lineTo(-outerRx, springY);
    band.absellipse(0, springY, outerRx, outerRy, Math.PI, 0, true, 0);
    band.lineTo(outerRx, 0);
    band.lineTo(innerHalfW, 0);
    band.lineTo(innerHalfW, springY);
    band.absellipse(0, springY, innerHalfW, archRise, 0, Math.PI, false, 0);
    band.lineTo(-innerHalfW, 0);
    band.closePath();

    const geo = new THREE.ExtrudeGeometry(band, {
      depth,
      bevelEnabled: false,
      curveSegments: 24,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function buildHeavenGate(spec: HeavenGateSpec): THREE.Group {
    const {
      name,
      style,
      zPos,
      yBase,
      innerHalfW,
      outerHalfW,
      springY,
      archRise,
      deckY,
      depth,
      title,
      subTitle,
      plaqueRotX,
      plaqueColors,
    } = spec;
    const halfD = depth * 0.5;
    const pierW = outerHalfW - innerHalfW;
    const pierMidX = innerHalfW + pierW * 0.5;
    const deepFloorY = TERRACE3_Y - 3.6;
    const subPierH = Math.max(1.4, yBase - 0.36 - deepFloorY);

    const g = new THREE.Group();
    g.name = name;
    g.position.set(0, yBase, zPos);

    const shadowParts: THREE.Mesh[] = [];
    const detailParts: THREE.Mesh[] = [];

    const pushBox = (
      bucket: THREE.Mesh[],
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rot?: { readonly x?: number; readonly y?: number; readonly z?: number },
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rot?.x) m.rotation.x = rot.x;
      if (rot?.y) m.rotation.y = rot.y;
      if (rot?.z) m.rotation.z = rot.z;
      bucket.push(m);
    };

    const pushCyl = (
      bucket: THREE.Mesh[],
      rt: number,
      rb: number,
      h: number,
      segs: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
      m.position.set(x, y, z);
      bucket.push(m);
    };

    const addCurvedEaveRoof = (
      roofWidth: number,
      halfSpanZ: number,
      rise: number,
      yEaveBase: number,
      {
        upkick = 0.08,
        chiwenScale = 1.0,
        gildedRidge = false,
      }: {
        readonly upkick?: number;
        readonly chiwenScale?: number;
        readonly gildedRidge?: boolean;
      } = {},
    ): void => {
      // Structural beam + batched rafters (all merged into detail/shadow buckets — zero per-rafter draw calls!)
      pushBox(
        shadowParts,
        roofWidth - 0.5,
        0.18,
        halfSpanZ * 1.12,
        woodMat,
        0,
        yEaveBase - 0.06,
        0,
      );
      const rafterCount = Math.max(8, Math.floor(roofWidth * 1.4));
      for (let i = 0; i <= rafterCount; i++) {
        const rx = -roofWidth * 0.46 + (i / rafterCount) * (roofWidth * 0.92);
        pushBox(detailParts, 0.062, 0.062, halfSpanZ * 1.84, woodMat, rx, yEaveBase + 0.01, 0);
      }

      if (typeof makeMingCurvedEaveGeo === 'function') {
        for (const dirX of [1, -1] as const) {
          const slopeGeo = makeMingCurvedEaveGeo(roofWidth, halfSpanZ, rise, upkick, 0.095, dirX);
          const slopeMesh = new THREE.Mesh(slopeGeo, eaveMatPair);
          slopeMesh.position.set(0, yEaveBase, 0);
          slopeMesh.rotation.y = -Math.PI / 2;
          slopeMesh.castShadow = true;
          slopeMesh.receiveShadow = true;
          g.add(slopeMesh);
        }
      } else {
        pushBox(
          shadowParts,
          roofWidth,
          0.16,
          halfSpanZ * 1.9,
          glazedTileMat,
          0,
          yEaveBase + 0.12,
          0,
        );
      }

      // Main glazed ridge + gilded imperial bar + upturned dragon-tail chiwen finials
      pushBox(
        detailParts,
        roofWidth + 0.14,
        0.15,
        0.18,
        glazedTileMat,
        0,
        yEaveBase + rise + 0.05,
        0,
      );
      pushBox(
        detailParts,
        roofWidth + 0.24,
        gildedRidge ? 0.1 : 0.065,
        gildedRidge ? 0.14 : 0.11,
        goldMat,
        0,
        yEaveBase + rise + (gildedRidge ? 0.16 : 0.145),
        0,
      );
      for (const sd of [-1, 1] as const) {
        pushBox(
          detailParts,
          0.22 * chiwenScale,
          0.36 * chiwenScale,
          0.16 * chiwenScale,
          goldMat,
          sd * (roofWidth * 0.5 + 0.03),
          yEaveBase + rise + 0.24 * chiwenScale,
          0,
          { z: sd * -0.26 },
        );
      }
    };

    const addDougongFrieze = (
      spanWidth: number,
      yFrieze: number,
      zFront: number,
      count: number,
      bracketScale = 1.0,
    ): void => {
      for (const faceDir of [1, -1] as const) {
        const zFace = faceDir * zFront;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : i / (count - 1);
          const bx = -spanWidth * 0.45 + t * spanWidth * 0.9;
          // Lower dou block (坐斗)
          pushBox(
            detailParts,
            0.18 * bracketScale,
            0.12 * bracketScale,
            0.18 * bracketScale,
            darkBronzeMat,
            bx,
            yFrieze,
            zFace,
          );
          // Transverse gong arm (瓜拱 / 一斗三升横栱)
          pushBox(
            detailParts,
            0.44 * bracketScale,
            0.09 * bracketScale,
            0.14 * bracketScale,
            woodMat,
            bx,
            yFrieze + 0.1 * bracketScale,
            zFace + faceDir * 0.04,
          );
          // Projecting hua-gong cantilevered arm (华栱)
          pushBox(
            detailParts,
            0.12 * bracketScale,
            0.1 * bracketScale,
            0.34 * bracketScale,
            darkBronzeMat,
            bx,
            yFrieze + 0.11 * bracketScale,
            zFace + faceDir * 0.12,
          );
          // Three upper sheng caps (三升)
          for (const sx of [-0.16, 0, 0.16] as const) {
            pushBox(
              detailParts,
              0.09 * bracketScale,
              0.065 * bracketScale,
              0.11 * bracketScale,
              goldMat,
              bx + sx * bracketScale,
              yFrieze + 0.175 * bracketScale,
              zFace + faceDir * 0.05,
            );
          }
        }
      }
    };

    const addTiltedPlaque = (
      plaqueW: number,
      plaqueH: number,
      yCenter: number,
      zFront: number,
      frameMat: THREE.Material,
    ): void => {
      const frontMat = makePlaqueMaterial(title, subTitle, plaqueColors);
      const plaqueGeo = new THREE.BoxGeometry(plaqueW, plaqueH, 0.11);
      const plaqueMesh = new THREE.Mesh(plaqueGeo, [
        darkBronzeMat,
        darkBronzeMat,
        darkBronzeMat,
        darkBronzeMat,
        frontMat,
        darkBronzeMat,
      ]);
      plaqueMesh.position.set(0, yCenter, zFront + 0.05);
      plaqueMesh.rotation.x = plaqueRotX;
      g.add(plaqueMesh);

      // Carved stone/bronze recessed molding frame behind the tilted plaque
      pushBox(
        detailParts,
        plaqueW + 0.18,
        plaqueH + 0.18,
        0.09,
        frameMat,
        0,
        yCenter + 0.01,
        zFront - 0.01,
        {
          x: plaqueRotX,
        },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.045,
        0.13,
        goldMat,
        0,
        yCenter + plaqueH * 0.5 + 0.08,
        zFront + 0.02,
        { x: plaqueRotX },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.045,
        0.13,
        goldMat,
        0,
        yCenter - plaqueH * 0.5 - 0.07,
        zFront - 0.02,
        { x: plaqueRotX },
      );
    };

    const addWallBracketLantern = (x: number, y: number, zWall: number, scale = 0.85): void => {
      const armReach = 0.36 * scale;
      const lz = zWall + armReach;
      // Clean custom front-wall bronze bracket (avoids buildMinimalLantern's hardcoded ±5.76 Nanyan wallX!)
      pushBox(
        detailParts,
        0.12 * scale,
        0.42 * scale,
        0.04 * scale,
        darkBronzeMat,
        x,
        y + 0.05 * scale,
        zWall + 0.02,
      );
      pushBox(
        detailParts,
        0.04 * scale,
        0.04 * scale,
        armReach,
        darkBronzeMat,
        x,
        y + 0.2 * scale,
        zWall + armReach * 0.5,
      );
      pushBox(
        detailParts,
        0.03 * scale,
        0.03 * scale,
        armReach * 0.85,
        darkBronzeMat,
        x,
        y + 0.08 * scale,
        zWall + armReach * 0.42,
        { x: -0.45 },
      );
      pushBox(
        detailParts,
        0.26 * scale,
        0.04 * scale,
        0.26 * scale,
        darkBronzeMat,
        x,
        y + 0.16 * scale,
        lz,
      );
      pushBox(detailParts, 0.17 * scale, 0.26 * scale, 0.17 * scale, amberLanternMat, x, y, lz);
      pushBox(
        detailParts,
        0.22 * scale,
        0.04 * scale,
        0.22 * scale,
        goldMat,
        x,
        y - 0.15 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.02 * scale,
        0.04 * scale,
        0.18 * scale,
        6,
        redWallMat,
        x,
        y - 0.25 * scale,
        lz,
      );
    };

    // 1. Solid Extruded Bluestone Elliptical-Arch Citadel Body (castShadow: true)
    const archWallMesh = new THREE.Mesh(
      makeArchWallGeo(outerHalfW, innerHalfW, springY, archRise, deckY, depth),
      slateWallMat,
    );
    shadowParts.push(archWallMesh);

    // 2. Grounded Deep Basalt Foundation Sub-Piers (anchor solidly into lower karst spires below stairs!)
    const subPierW = pierW + 0.32;
    const subPierD = depth + 0.24;
    for (const sd of [-1, 1] as const) {
      pushBox(detailParts, pierW + 0.18, 0.26, depth + 0.16, stoneMat, sd * pierMidX, 0.1, 0);
      pushBox(detailParts, pierW + 0.14, 0.04, depth + 0.18, goldMat, sd * pierMidX, 0.245, 0);
      pushBox(detailParts, subPierW, 0.52, subPierD, nanyanBasaltMat, sd * pierMidX, -0.24, 0);
      pushBox(
        detailParts,
        subPierW * 0.94,
        subPierH,
        subPierD * 0.94,
        nanyanBasaltMat,
        sd * pierMidX,
        -0.46 - subPierH * 0.5,
        0,
      );
    }

    // 3. Stone Deck Cornice / Belt Course separating lower citadel from upper parapet/pavilion
    pushBox(detailParts, outerHalfW * 2 + 0.26, 0.16, depth + 0.22, stoneMat, 0, deckY + 0.04, 0);
    pushBox(detailParts, outerHalfW * 2 + 0.2, 0.042, depth + 0.25, goldMat, 0, deckY - 0.06, 0);

    // 4. Archetype-Specific Ming Architectural Articulation
    if (style === 'stone-fortress') {
      // === 一天门：青石券洞古关 (Clean Smooth Arch Band + Radial Carved Stone Voussoirs + Keystone + Spandrel Plaque + Crenelated Merlons + Glazed Cap) ===
      // Smooth bluestone arch band flush around the elliptical opening (zero sawtooth corners!)
      const archSurround = new THREE.Mesh(
        makeArchRimBandGeo(innerHalfW, springY, archRise, 0.34, depth + 0.1),
        stoneMat,
      );
      detailParts.push(archSurround);

      // 11 cleanly radial stone voussoir relief blocks inlaid along the arch band (strictly >= archCrownH at crown)
      const voussoirCount = 11;
      for (let i = 0; i < voussoirCount; i++) {
        const theta = Math.PI - ((i + 0.5) / voussoirCount) * Math.PI;
        const isKeystone = i === Math.floor(voussoirCount / 2);
        const midRx = innerHalfW + 0.2;
        const midRy = archRise + 0.2;
        const vx = Math.cos(theta) * midRx;
        const vy = springY + Math.sin(theta) * midRy;
        const radialRotZ = theta - Math.PI * 0.5;
        if (isKeystone) {
          pushBox(
            detailParts,
            0.46,
            0.42,
            depth + 0.22,
            nanyanBasaltMat,
            vx,
            springY + archRise + 0.22,
            0,
          );
          pushBox(detailParts, 0.5, 0.045, depth + 0.26, goldMat, vx, springY + archRise + 0.44, 0);
        } else if (i % 2 === 1) {
          // Subtle recessed dark-basalt radial joint blocks alternating with smooth stone band
          pushBox(detailParts, 0.24, 0.32, depth + 0.14, nanyanBasaltMat, vx, vy, 0, {
            z: radialRotZ,
          });
        }
      }

      // Carved stone impost moldings at arch springline
      for (const sd of [-1, 1] as const) {
        pushBox(
          detailParts,
          pierW + 0.18,
          0.18,
          depth + 0.16,
          stoneMat,
          sd * pierMidX,
          springY - 0.04,
          0,
        );
      }

      // Tilted Carved Stone Plaque 「一天门」 nested cleanly in the spandrel above keystone (readable on approach!)
      addTiltedPlaque(2.36, 0.7, deckY - 0.34, halfD + 0.12, stoneMat);

      // 6 Bluestone Crenelated Merlons (青石雉堞女墙) crowning the fortress parapet
      const parapetY = deckY + 0.12;
      for (const mx of [-3.58, -2.56, 2.56, 3.58] as const) {
        pushBox(detailParts, 0.68, 0.62, 0.34, slateWallMat, mx, parapetY + 0.31, halfD - 0.16);
        pushBox(detailParts, 0.76, 0.09, 0.42, stoneMat, mx, parapetY + 0.66, halfD - 0.16);
        pushBox(detailParts, 0.68, 0.52, 0.3, slateWallMat, mx, parapetY + 0.26, -halfD + 0.15);
        pushBox(detailParts, 0.74, 0.08, 0.38, stoneMat, mx, parapetY + 0.56, -halfD + 0.15);
      }
      pushBox(detailParts, outerHalfW * 2, 0.26, 0.28, stoneMat, 0, parapetY + 0.13, halfD - 0.16);
      pushBox(detailParts, outerHalfW * 2, 0.22, 0.26, stoneMat, 0, parapetY + 0.11, -halfD + 0.15);

      // Raised Central Stone Tablet Pediment + Compact Glazed Protective Cap (悬山青蓝琉璃小檐)
      pushBox(shadowParts, 3.8, 0.68, 0.92, slateWallMat, 0, parapetY + 0.34, 0);
      pushBox(detailParts, 3.94, 0.12, 1.02, stoneMat, 0, parapetY + 0.7, 0);
      addCurvedEaveRoof(5.2, 0.68, 0.46, parapetY + 0.78, { upkick: 0.065, chiwenScale: 0.85 });
    } else if (style === 'cinnabar-tower') {
      // === 二天门：朱墙城阁险关 (Non-Overlapping Gold+Stone Arch Trim + Crimson Wall Panels + Reveal Doors + 3-Bay Gatehouse + Dougong + Lanterns) ===
      // Strict non-overlapping radial bands: gold inner rim [innerHalfW - 0.01, innerHalfW + 0.07], stone surround [innerHalfW + 0.075, innerHalfW + 0.31] -> ZERO Z-fighting!
      const archGoldTrim = new THREE.Mesh(
        makeArchRimBandGeo(innerHalfW - 0.01, springY, archRise, 0.08, depth + 0.14),
        goldMat,
      );
      const archStoneTrim = new THREE.Mesh(
        makeArchRimBandGeo(innerHalfW + 0.075, springY, archRise, 0.24, depth + 0.1),
        stoneMat,
      );
      detailParts.push(archStoneTrim, archGoldTrim);

      // Ming Crimson Wall Cladding Panels (朱红墙面饰板) on both flanks above dado so 二天门 reads unmistakably as 朱墙城阁 even at close range!
      for (const sd of [-1, 1] as const) {
        const panelX = sd * (innerHalfW + pierW * 0.52);
        const panelW = Math.max(0.68, pierW - 0.44);
        for (const faceDir of [1, -1] as const) {
          pushBox(
            detailParts,
            panelW,
            deckY - 1.55,
            0.06,
            redWallMat,
            panelX,
            1.35 + (deckY - 1.55) * 0.5,
            faceDir * (halfD + 0.03),
          );
          pushBox(
            detailParts,
            panelW + 0.08,
            0.05,
            0.08,
            goldMat,
            panelX,
            1.35,
            faceDir * (halfD + 0.04),
          );
        }
      }

      // Recessed cinnabar bronze-studded reveal door leaves tucked flush against tunnel walls (|x| >= 3.03m, bottom lifted >= 0.88m -> ZERO stair clipping!)
      for (const sd of [-1, 1] as const) {
        const doorX = sd * (innerHalfW - 0.02);
        const doorH = springY - 0.92;
        const doorY = 0.88 + doorH * 0.5;
        pushBox(detailParts, 0.08, doorH, 0.82, redWallMat, doorX, doorY, 0.06);
        pushBox(detailParts, 0.1, doorH + 0.06, 0.08, darkBronzeMat, doorX, doorY, 0.46);
        pushBox(detailParts, 0.1, doorH + 0.06, 0.08, darkBronzeMat, doorX, doorY, -0.34);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            pushBox(
              detailParts,
              0.11,
              0.045,
              0.045,
              goldMat,
              doorX,
              doorY - 0.42 + r * 0.42,
              -0.18 + c * 0.24,
            );
          }
        }
      }

      // Upper Ming Cinnabar Gatehouse Tower (上阁下洞 · 朱红三间城楼)
      const towerW = 7.9;
      const towerH = 1.58;
      const towerD = 1.24;
      const towerBaseY = deckY + 0.12;
      const towerTopY = towerBaseY + towerH;
      pushBox(shadowParts, towerW, towerH, towerD, redWallMat, 0, towerBaseY + towerH * 0.5, 0);

      for (const cx of [-3.86, -1.38, 1.38, 3.86] as const) {
        pushBox(
          detailParts,
          0.18,
          towerH + 0.06,
          towerD + 0.08,
          woodMat,
          cx,
          towerBaseY + towerH * 0.5,
          0,
        );
      }

      for (const sd of [-1, 1] as const) {
        pushBox(
          detailParts,
          0.54,
          0.52,
          depth - 0.1,
          slateWallMat,
          sd * 4.22,
          towerBaseY + 0.26,
          0,
        );
        pushBox(detailParts, 0.62, 0.09, depth - 0.02, stoneMat, sd * 4.22, towerBaseY + 0.55, 0);
      }

      // 3-Bay Dark-Bronze & Gold Mullioned Lattice Windows (front flanks + all 3 rear bays)
      for (const wx of [-2.62, 0, 2.62] as const) {
        const winW = wx === 0 ? 1.72 : 1.48;
        const winH = 0.86;
        const winY = towerBaseY + 0.72;
        for (const faceDir of [1, -1] as const) {
          if (faceDir === 1 && wx === 0) continue;
          const wz = faceDir * (towerD * 0.5 + 0.02);
          pushBox(detailParts, winW, winH, 0.06, darkBronzeMat, wx, winY, wz);
          pushBox(
            detailParts,
            winW - 0.18,
            winH - 0.18,
            0.02,
            amberLanternMat,
            wx,
            winY,
            wz + faceDir * 0.012,
          );
          for (const mx of [-0.36, 0, 0.36] as const) {
            pushBox(
              detailParts,
              0.04,
              winH - 0.06,
              0.05,
              goldMat,
              wx + mx * winW,
              winY,
              wz + faceDir * 0.025,
            );
          }
          pushBox(
            detailParts,
            winW - 0.06,
            0.04,
            0.05,
            goldMat,
            wx,
            winY + 0.16,
            wz + faceDir * 0.025,
          );
          pushBox(
            detailParts,
            winW - 0.06,
            0.04,
            0.05,
            goldMat,
            wx,
            winY - 0.16,
            wz + faceDir * 0.025,
          );
        }
      }

      // Eave Architrave Beam + Ming 一斗三升 Dougong Frieze
      pushBox(detailParts, towerW + 0.32, 0.18, towerD + 0.14, woodMat, 0, towerTopY - 0.06, 0);
      pushBox(detailParts, towerW + 0.36, 0.04, towerD + 0.18, goldMat, 0, towerTopY - 0.17, 0);
      addDougongFrieze(towerW, towerTopY - 0.08, towerD * 0.5 + 0.06, 9, 0.92);

      // Tilted Gilded Plaque 「二天门」 right at the lower tower lintel (clearly readable on staircase climb!)
      addTiltedPlaque(2.44, 0.76, towerBaseY + 0.36, halfD + 0.14, darkBronzeMat);

      // Sweeping Single-Eave Curved Ming Glazed Roof (单檐曲线歇山琉璃顶)
      addCurvedEaveRoof(9.75, 1.04, 0.68, towerTopY + 0.12, { upkick: 0.09, chiwenScale: 1.0 });

      // Pair of Wall-Mounted Ming Palace Lanterns on front crimson/stone flanks
      for (const sd of [-1, 1] as const) {
        addWallBracketLantern(sd * 3.74, springY + 0.55, halfD + 0.04, 0.88);
      }
    } else {
      // === 三天门：明制重檐牌楼城阙 (3-Tier Sumeru Base + Non-Overlapping Vault Ribs + Crimson Bastion Reliefs + Double-Eave Pavilion + Grand Chiwen) ===
      for (const sd of [-1, 1] as const) {
        const bx = sd * (outerHalfW - 0.22);
        // 3-tier stepped Sumeru base plinth
        pushBox(detailParts, 1.72, 0.24, depth + 0.44, nanyanBasaltMat, bx, 0.12, 0);
        pushBox(detailParts, 1.56, 0.2, depth + 0.32, stoneMat, bx, 0.34, 0);
        pushBox(detailParts, 1.66, 0.14, depth + 0.4, slateWallMat, bx, 0.51, 0);
        pushBox(detailParts, 1.68, 0.04, depth + 0.42, goldMat, bx, 0.59, 0);

        // Projecting flanking bastion tower buttress + royal crimson recessed facade panels
        pushBox(
          shadowParts,
          1.38,
          deckY - 0.58,
          depth + 0.26,
          slateWallMat,
          bx,
          0.58 + (deckY - 0.58) * 0.5,
          0,
        );
        for (const faceDir of [1, -1] as const) {
          const panelZ = faceDir * (halfD + 0.16);
          pushBox(
            detailParts,
            0.84,
            deckY - 1.9,
            0.05,
            redWallMat,
            bx,
            1.55 + (deckY - 1.9) * 0.5,
            panelZ,
          );
          pushBox(detailParts, 0.92, 0.05, 0.07, goldMat, bx, 1.55, panelZ + faceDir * 0.01);
          pushBox(
            detailParts,
            0.92,
            0.05,
            0.07,
            goldMat,
            bx,
            deckY - 0.35,
            panelZ + faceDir * 0.01,
          );
        }

        // Carved stone impost capital at vault springline (石拱券脚)
        pushBox(
          detailParts,
          0.28,
          0.24,
          depth + 0.08,
          stoneMat,
          sd * (innerHalfW + 0.06),
          springY - 0.06,
          0,
        );
        pushBox(
          detailParts,
          0.3,
          0.045,
          depth + 0.1,
          goldMat,
          sd * (innerHalfW + 0.06),
          springY + 0.07,
          0,
        );

        // Bastion Crenelated Balustrade & Gilded Lotus Newel Posts (敌台雉堞栏板 + 鎏金望柱)
        const bastTopY = deckY + 0.12;
        pushBox(detailParts, 1.5, 0.56, 0.22, slateWallMat, bx, bastTopY + 0.28, halfD + 0.02);
        pushBox(detailParts, 1.5, 0.56, 0.22, slateWallMat, bx, bastTopY + 0.28, -halfD - 0.02);
        pushBox(
          detailParts,
          0.22,
          0.56,
          depth + 0.22,
          slateWallMat,
          sd * (outerHalfW + 0.36),
          bastTopY + 0.28,
          0,
        );
        for (const pz of [halfD + 0.06, -halfD - 0.06] as const) {
          const postX = sd * (outerHalfW + 0.36);
          pushBox(detailParts, 0.24, 0.88, 0.24, stoneMat, postX, bastTopY + 0.44, pz);
          pushCyl(detailParts, 0.07, 0.11, 0.2, 8, goldMat, postX, bastTopY + 0.98, pz);
        }
        addWallBracketLantern(sd * (innerHalfW + 0.72), springY + 0.82, halfD + 0.17, 0.92);
      }

      // Strict non-overlapping stone arch surround [innerHalfW + 0.075..] & 3 gilded vault ribs [innerHalfW - 0.02..+0.065]
      const outerArchBand = new THREE.Mesh(
        makeArchRimBandGeo(innerHalfW + 0.075, springY, archRise, 0.26, depth + 0.12),
        stoneMat,
      );
      detailParts.push(outerArchBand);
      for (const ribZ of [halfD + 0.03, 0, -halfD - 0.03] as const) {
        const ribMesh = new THREE.Mesh(
          makeArchRimBandGeo(innerHalfW - 0.02, springY, archRise, 0.085, 0.12),
          goldMat,
        );
        ribMesh.position.z = ribZ;
        detailParts.push(ribMesh);
      }

      // === Lower Imperial Pavilion Story (重檐下层朱墙与密集斗拱) ===
      const lowW = 8.4;
      const lowH = 1.24;
      const lowD = 1.38;
      const lowBaseY = deckY + 0.12;
      const lowTopY = lowBaseY + lowH;
      pushBox(shadowParts, lowW, lowH, lowD, redWallMat, 0, lowBaseY + lowH * 0.5, 0);
      for (const cx of [-4.08, -2.04, 0, 2.04, 4.08] as const) {
        pushBox(detailParts, 0.18, lowH + 0.06, lowD + 0.08, woodMat, cx, lowBaseY + lowH * 0.5, 0);
      }
      for (const wx of [-3.06, -1.02, 1.02, 3.06] as const) {
        for (const faceDir of [1, -1] as const) {
          if (faceDir === 1 && Math.abs(wx) < 1.5) continue;
          const wz = faceDir * (lowD * 0.5 + 0.02);
          pushBox(detailParts, 1.34, 0.68, 0.06, darkBronzeMat, wx, lowBaseY + 0.56, wz);
          pushBox(
            detailParts,
            1.18,
            0.52,
            0.02,
            amberLanternMat,
            wx,
            lowBaseY + 0.56,
            wz + faceDir * 0.012,
          );
          pushBox(
            detailParts,
            1.24,
            0.036,
            0.05,
            goldMat,
            wx,
            lowBaseY + 0.56,
            wz + faceDir * 0.024,
          );
          pushBox(
            detailParts,
            0.036,
            0.6,
            0.05,
            goldMat,
            wx,
            lowBaseY + 0.56,
            wz + faceDir * 0.024,
          );
        }
      }
      pushBox(detailParts, lowW + 0.34, 0.18, lowD + 0.16, woodMat, 0, lowTopY - 0.05, 0);
      addDougongFrieze(lowW, lowTopY - 0.08, lowD * 0.5 + 0.07, 11, 0.96);

      // Prominent Imperial Gilded Plaque 「三天门」 centered on the lower imperial bay (readable right after exiting 二天门!)
      addTiltedPlaque(2.68, 0.8, lowBaseY + 0.42, halfD + 0.14, goldMat);

      // Sweeping Lower Curved Ming Glazed Eave (下檐宽挑 — clears Tier 2 veils & Ray 2!)
      addCurvedEaveRoof(10.55, 1.1, 0.54, lowTopY + 0.1, { upkick: 0.095, chiwenScale: 0.92 });

      // === Upper Imperial Clerestory Story (重檐上层御阙 + 鎏金正脊大鸱吻) ===
      const upW = 6.5;
      const upH = 1.08;
      const upD = 1.12;
      const upBaseY = lowTopY + 0.44;
      const upTopY = upBaseY + upH;
      pushBox(shadowParts, upW, upH, upD, redWallMat, 0, upBaseY + upH * 0.5, 0);
      for (const cx of [-3.14, -1.56, 1.56, 3.14] as const) {
        pushBox(detailParts, 0.16, upH + 0.06, upD + 0.08, woodMat, cx, upBaseY + upH * 0.5, 0);
      }
      // Upper clerestory glowing central sanctuary window
      for (const wx of [-2.35, 0, 2.35] as const) {
        for (const faceDir of [1, -1] as const) {
          const wz = faceDir * (upD * 0.5 + 0.02);
          const ww = wx === 0 ? 1.8 : 1.1;
          pushBox(detailParts, ww, 0.56, 0.06, darkBronzeMat, wx, upBaseY + 0.52, wz);
          pushBox(
            detailParts,
            ww - 0.16,
            0.4,
            0.02,
            amberLanternMat,
            wx,
            upBaseY + 0.52,
            wz + faceDir * 0.012,
          );
          pushBox(
            detailParts,
            ww - 0.08,
            0.036,
            0.05,
            goldMat,
            wx,
            upBaseY + 0.52,
            wz + faceDir * 0.024,
          );
        }
      }
      pushBox(detailParts, upW + 0.3, 0.16, upD + 0.14, woodMat, 0, upTopY - 0.04, 0);
      pushBox(detailParts, upW + 0.34, 0.045, upD + 0.18, goldMat, 0, upTopY - 0.14, 0);
      addDougongFrieze(upW, upTopY - 0.07, upD * 0.5 + 0.06, 9, 0.88);

      // Sweeping Upper Curved Ming Glazed Roof with Imperial Gilded Ridge & Grand Chiwen
      addCurvedEaveRoof(8.65, 0.88, 0.74, upTopY + 0.1, {
        upkick: 0.1,
        chiwenScale: 1.24,
        gildedRidge: true,
      });
    }

    // Batch all static geometry by material into minimum draw calls (shadow-casters vs details!)
    addMergedByMaterial(g, shadowParts, { castShadow: true, receiveShadow: true });
    addMergedByMaterial(g, detailParts, { castShadow: false, receiveShadow: true });

    root.add(g);
    return g;
  }

  // Authentic Wudang Three Heaven Gates elevation sequence (一天门 1334M -> 二天门 1400M -> 三天门 1440M -> 太和宫 1560M -> 金顶 1612M!)
  const HEAVEN_GATE_SPECS: readonly HeavenGateSpec[] = [
    {
      name: 'HeavenGate_1_Yitianmen',
      style: 'stone-fortress',
      zPos: -164.0,
      yBase: TERRACE3_Y + 0.62,
      innerHalfW: 3.05,
      outerHalfW: 4.02,
      springY: 2.45,
      archRise: 2.0,
      deckY: 5.55,
      depth: 1.35,
      title: '一 天 门',
      subTitle: '1334M · 越朝天宫',
      plaqueRotX: 0.15,
      plaqueColors: {
        bg: '#232930',
        border: '#c8a762',
        fg: '#f3ecde',
        subFg: 'rgba(218, 190, 130, 0.82)',
      },
    },
    {
      name: 'HeavenGate_2_Ertianmen',
      style: 'cinnabar-tower',
      zPos: -172.0,
      yBase: TERRACE3_Y + 3.08,
      innerHalfW: 3.05,
      outerHalfW: 4.45,
      springY: 2.65,
      archRise: 2.0,
      deckY: 5.15,
      depth: 1.45,
      title: '二 天 门',
      subTitle: '1400M · 破雾见松',
      plaqueRotX: 0.16,
      plaqueColors: {
        bg: '#1c1715',
        border: '#d8b363',
        fg: '#f6e2ab',
        subFg: 'rgba(222, 188, 122, 0.84)',
      },
    },
    {
      name: 'HeavenGate_3_Santianmen',
      style: 'imperial-double-eave',
      zPos: -180.0,
      yBase: TERRACE3_Y + 5.56,
      innerHalfW: 3.15,
      outerHalfW: 4.55,
      springY: 2.85,
      archRise: 2.2,
      deckY: 5.55,
      depth: 1.65,
      title: '三 天 门',
      subTitle: '1440M · 直指太和',
      plaqueRotX: 0.17,
      plaqueColors: {
        bg: '#1c1311',
        border: '#e6c26e',
        fg: '#ffebb0',
        subFg: 'rgba(236, 200, 128, 0.88)',
      },
    },
  ];

  for (const spec of HEAVEN_GATE_SPECS) {
    buildHeavenGate(spec);
  }

  // Slender sculpted multi-tier Wudang karst mountain spires strictly OUTSIDE Stairway 3 cheek-walls (min |x| >= 4.05m)
  for (const sd of [-1, 1] as const) {
    addSculptedKarstCrag(root, {
      cx: sd * 6.08,
      cz: -165.0,
      rx: 1.72,
      rz: 2.15,
      yTop: TERRACE3_Y - 0.35,
      yBot: 1.8,
      segs: 26,
      tiers: 10,
      seed: 71.1 + sd * 3,
      taperPow: 0.88,
      rectPow: 1.55,
      skewX: sd * 1.15,
    });
    addSculptedKarstCrag(root, {
      cx: sd * 7.85,
      cz: -166.4,
      rx: 1.65,
      rz: 2.25,
      yTop: TERRACE3_Y - 1.55,
      yBot: 1.4,
      segs: 24,
      tiers: 9,
      seed: 73.2 + sd * 4,
      taperPow: 0.92,
      rectPow: 1.5,
      skewX: sd * 1.45,
    });
    addSculptedKarstCrag(root, {
      cx: sd * 6.24,
      cz: -172.4,
      rx: 1.82,
      rz: 2.55,
      yTop: TERRACE3_Y + 2.02,
      yBot: 3.0,
      segs: 26,
      tiers: 10,
      seed: 75.4 + sd * 3,
      taperPow: 0.88,
      rectPow: 1.55,
      skewX: sd * 1.3,
    });
    addSculptedKarstCrag(root, {
      cx: sd * 8.15,
      cz: -173.8,
      rx: 1.75,
      rz: 2.4,
      yTop: TERRACE3_Y + 0.75,
      yBot: 2.4,
      segs: 24,
      tiers: 9,
      seed: 77.6 + sd * 4,
      taperPow: 0.92,
      rectPow: 1.5,
      skewX: sd * 1.55,
    });
    addSculptedKarstCrag(root, {
      cx: sd * 6.42,
      cz: -180.2,
      rx: 1.88,
      rz: 2.75,
      yTop: TERRACE3_Y + 4.45,
      yBot: 4.6,
      segs: 26,
      tiers: 10,
      seed: 79.8 + sd * 3,
      taperPow: 0.88,
      rectPow: 1.55,
      skewX: sd * 1.4,
    });
  }

  // Real Photographic Parting Sunlit Cloud-Sea Veils around Three-Heaven-Gates
  function makePartingMistMat(
    tex: THREE.Texture,
    floorY = TERRACE3_Y + 2.0,
    {
      baseDensity = 0.68,
      warmGlow = 0.48,
      clipRightX = 999.0,
      clipLeftX = -999.0,
    }: {
      readonly baseDensity?: number;
      readonly warmGlow?: number;
      readonly clipRightX?: number;
      readonly clipLeftX?: number;
    } = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpen: { value: 0.0 },
        uDensity: { value: baseDensity },
        uFloorY: { value: floorY },
        uWarmGlow: { value: warmGlow },
        uClipRightX: { value: clipRightX },
        uClipLeftX: { value: clipLeftX },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpen;
        uniform float uDensity;
        uniform float uFloorY;
        uniform float uWarmGlow;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.015) discard;
          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(2.2, 8.8, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.56);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          // Dissolve gently above stone treads (central veils) or softly outside stair cheek-walls (flanking cloud banks)
          float stairClear = uFloorY > -500.0 ? smoothstep(uFloorY - 0.08, uFloorY + 1.65, vW.y) : 1.0;
          float corrClear = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.2, uClipRightX, vW.x)) : 1.0)
                          * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.2, vW.x) : 1.0);
          float topSun = smoothstep(0.14, 0.90, vUv.y);
          // Linear-space cold slate belly in 72%–78% mist; warms ONLY upper cloud rim as dawn rim appears (78%–82%)
          vec3 belly = vec3(0.24, 0.33, 0.43);
          vec3 goldRim = mix(vec3(0.46, 0.56, 0.66), vec3(0.96, 0.64, 0.28), clamp(uWarmGlow, 0.0, 1.0));
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.90)) * mix(belly, goldRim, 0.24 + 0.76 * topSun);
          float alpha = s.a * uDensity * (1.0 - uOpen * 0.88) * nearFade * faceFade * uvEdge * stairClear * corrClear;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  // Golden Dawn Beams pouring softly through the Three Heaven Gates
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.42 },
      uStairZ0: { value: STAIR3_Z0 },
      uStairZ1: { value: STAIR3_Z1 },
      uTerrace3Y: { value: TERRACE3_Y },
      uTerrace4Y: { value: TERRACE4_Y },
    },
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
      uniform float uTime;
      uniform float uIntensity;
      uniform float uStairZ0;
      uniform float uStairZ1;
      uniform float uTerrace3Y;
      uniform float uTerrace4Y;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        if (uIntensity < 0.004) discard;
        float h = sin(vUv.x * 3.14159);
        float v = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float sh = 0.74 + 0.26 * sin(vUv.x * 10.0 + uTime * 0.45);
        float stairT = clamp((uStairZ0 - vW.z) / max(uStairZ0 - uStairZ1, 0.001), 0.0, 1.0);
        float stairY = mix(uTerrace3Y, uTerrace4Y, stairT);
        float stairClear = smoothstep(stairY + 0.45, stairY + 3.0, vW.y);
        float nearFade = smoothstep(2.4, 8.5, length(cameraPosition - vW));
        gl_FragColor = vec4(1.0, 0.68, 0.28, h * h * v * sh * stairClear * nearFade * uIntensity * 0.22);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Positioned cleanly in the clear bays BETWEEN gate eaves (zero pier or eave clipping!)
  const gateRayMeshes: THREE.Mesh[] = [];
  for (const [gx, gy, gz, rotZ] of [
    [-0.9, TERRACE3_Y + 7.4, -175.8, -0.22],
    [1.0, TERRACE3_Y + 8.6, -182.8, 0.2],
    [0.0, TERRACE4_Y + 4.4, -186.2, -0.12],
  ] as const) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 11.2), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.14, 0, rotZ);
    ray.visible = false;
    root.add(ray);
    gateRayMeshes.push(ray);
  }

  const gateMistCurtains: GateMistCurtain[] = [];
  const gateVeilSpecs: readonly GateVeilSpec[] = [
    // Tier 1 (cleanly behind 二天门 rear eave z = -173.05): soft overlapping sunlit cloud banks + wide flank billows
    {
      cz: -174.5,
      cy: TERRACE3_Y + 5.7,
      cw: 15.2,
      ch: 7.4,
      texIdx: 0,
      baseX: -2.45,
      side: -1,
      spread: 6.4,
      lift: 0.8,
      density: 0.74,
      warm: 0.28,
    },
    {
      cz: -174.8,
      cy: TERRACE3_Y + 5.9,
      cw: 15.2,
      ch: 7.4,
      texIdx: 1,
      baseX: 2.45,
      side: 1,
      spread: 6.4,
      lift: 0.8,
      density: 0.74,
      warm: 0.28,
    },
    {
      cz: -175.0,
      cy: TERRACE3_Y + 4.2,
      cw: 24.0,
      ch: 11.2,
      texIdx: 2,
      baseX: -12.2,
      side: -1,
      spread: 6.5,
      lift: -1.6,
      density: 0.92,
      warm: 0.3,
      flank: true,
    },
    {
      cz: -175.3,
      cy: TERRACE3_Y + 4.3,
      cw: 24.0,
      ch: 11.2,
      texIdx: 3,
      baseX: 12.2,
      side: 1,
      spread: 6.5,
      lift: -1.6,
      density: 0.92,
      warm: 0.3,
      flank: true,
    },
    // Tier 2 (mid-bay between 二天门 & 三天门, cleanly South of 三天门 front eave z = -178.90 -> zero eave/plaque slicing!)
    {
      cz: -176.2,
      cy: TERRACE3_Y + 7.1,
      cw: 16.5,
      ch: 8.4,
      texIdx: 2,
      baseX: -2.15,
      side: -1,
      spread: 7.2,
      lift: 1.1,
      density: 0.82,
      warm: 0.42,
    },
    {
      cz: -176.6,
      cy: TERRACE3_Y + 7.3,
      cw: 16.5,
      ch: 8.4,
      texIdx: 3,
      baseX: 2.15,
      side: 1,
      spread: 7.2,
      lift: 1.1,
      density: 0.82,
      warm: 0.42,
    },
    {
      cz: -177.0,
      cy: TERRACE3_Y + 8.8,
      cw: 17.5,
      ch: 7.0,
      texIdx: 0,
      baseX: 0.0,
      side: 0,
      spread: 0.0,
      lift: 4.8,
      density: 0.76,
      warm: 0.5,
    },
    {
      cz: -177.2,
      cy: TERRACE4_Y - 1.2,
      cw: 28.0,
      ch: 12.0,
      texIdx: 1,
      baseX: -13.8,
      side: -1,
      spread: 7.8,
      lift: -2.2,
      density: 0.94,
      warm: 0.46,
      flank: true,
    },
    {
      cz: -177.5,
      cy: TERRACE4_Y - 1.1,
      cw: 28.0,
      ch: 12.0,
      texIdx: 0,
      baseX: 13.8,
      side: 1,
      spread: 7.8,
      lift: -2.2,
      density: 0.94,
      warm: 0.46,
      flank: true,
    },
    // Tier 3 (cleanly behind 三天门 rear eave z = -181.10 -> 金顶入口): final radiant dawn cloud barrier!
    {
      cz: -182.6,
      cy: TERRACE4_Y + 2.5,
      cw: 18.0,
      ch: 9.0,
      texIdx: 1,
      baseX: -2.35,
      side: -1,
      spread: 8.0,
      lift: 1.2,
      density: 0.86,
      warm: 0.58,
    },
    {
      cz: -183.0,
      cy: TERRACE4_Y + 2.7,
      cw: 18.0,
      ch: 9.0,
      texIdx: 2,
      baseX: 2.35,
      side: 1,
      spread: 8.0,
      lift: 1.2,
      density: 0.86,
      warm: 0.58,
    },
    {
      cz: -183.5,
      cy: TERRACE4_Y + 4.4,
      cw: 19.0,
      ch: 7.4,
      texIdx: 3,
      baseX: 0.0,
      side: 0,
      spread: 0.0,
      lift: 5.4,
      density: 0.78,
      warm: 0.66,
    },
    {
      cz: -183.9,
      cy: TERRACE4_Y - 0.5,
      cw: 28.0,
      ch: 11.5,
      texIdx: 3,
      baseX: -14.6,
      side: -1,
      spread: 8.2,
      lift: -2.4,
      density: 0.9,
      warm: 0.6,
      flank: true,
    },
    {
      cz: -184.2,
      cy: TERRACE4_Y - 0.4,
      cw: 28.0,
      ch: 11.5,
      texIdx: 2,
      baseX: 14.6,
      side: 1,
      spread: 8.2,
      lift: -2.4,
      density: 0.9,
      warm: 0.6,
      flank: true,
    },
    // Tier 4 (金顶边缘云带): soft outer cloud flanks docking smoothly into summitCloudRing
    {
      cz: -187.2,
      cy: TERRACE4_Y + 1.8,
      cw: 20.5,
      ch: 8.8,
      texIdx: 0,
      baseX: -7.8,
      side: -1,
      spread: 6.2,
      lift: -0.8,
      density: 0.7,
      warm: 0.74,
      flank: true,
    },
    {
      cz: -187.5,
      cy: TERRACE4_Y + 1.9,
      cw: 20.5,
      ch: 8.8,
      texIdx: 2,
      baseX: 7.8,
      side: 1,
      spread: 6.2,
      lift: -0.8,
      density: 0.7,
      warm: 0.74,
      flank: true,
    },
  ];

  for (const vs of gateVeilSpecs) {
    const stairT = THREE.MathUtils.clamp((STAIR3_Z0 - vs.cz) / (STAIR3_Z0 - STAIR3_Z1), 0, 1);
    const stairFloorY = vs.flank
      ? -999.0
      : vs.cz < STAIR3_Z1
        ? TERRACE4_Y - 0.6
        : TERRACE3_Y + stairT * (TERRACE4_Y - TERRACE3_Y);
    const tex = puffTexs[vs.texIdx % puffTexs.length] ?? photoFallbackTex;
    const mMat = makePartingMistMat(tex, stairFloorY, {
      baseDensity: vs.density,
      warmGlow: vs.warm,
      clipRightX: vs.flank && vs.side < 0 ? -3.15 : 999.0,
      clipLeftX: vs.flank && vs.side > 0 ? 3.15 : -999.0,
    });
    registerPuffUniform(vs.texIdx, mMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(vs.cw, vs.ch), mMat);
    mesh.position.set(vs.baseX, vs.cy, vs.cz);
    mesh.renderOrder = 3;
    mesh.visible = false;
    root.add(mesh);
    gateMistCurtains.push({
      mesh,
      mat: mMat,
      z: vs.cz,
      baseX: vs.baseX,
      baseY: vs.cy,
      side: vs.side,
      spread: vs.spread,
      lift: vs.lift,
      baseDensity: vs.density,
      baseWarm: vs.warm,
    });
  }

  function setFarHidden(): void {
    for (const cur of gateMistCurtains) cur.mesh.visible = false;
    for (const ray of gateRayMeshes) ray.visible = false;
  }

  function update(
    t: number,
    camZ: number,
    {
      mistGateMix = 0,
      summitMix = 0,
      dawn = null,
      reducedMotion = false,
      lowTier = false,
    }: ThreeHeavenGatesUpdateOptions = {},
  ): void {
    const rimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const ridgeLit = dawn ? dawn.ridgeGlintMix : summitMix;
    const driftScale = reducedMotion ? 0.0 : 1.0;
    const rayIntensity = lowTier || reducedMotion ? 0.0 : 0.44 * rimWarm + 0.22 * ridgeLit;
    gateRayMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
    gateRayMat.uniforms.uIntensity!.value = rayIntensity;
    const showRays = rayIntensity > 0.004 && camZ < -145.0 && camZ > -194.0;
    for (const ray of gateRayMeshes) ray.visible = showRays;
    for (const cur of gateMistCurtains) {
      cur.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      const distAhead = camZ - cur.z;
      const openVal =
        distAhead <= 1.0 ? 1.0 : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 11.2);
      cur.mat.uniforms.uOpen!.value = openVal;
      cur.mat.uniforms.uDensity!.value = cur.baseDensity * (0.86 + 0.22 * mistGateMix);
      cur.mat.uniforms.uWarmGlow!.value = cur.baseWarm * rimWarm + 0.24 * ridgeLit * openVal;
      // Cloud banks physically part outward & lift as the camera climbs through the Three Heaven Gates!
      cur.mesh.position.x =
        cur.baseX +
        cur.side * openVal * cur.spread +
        Math.sin(t * 0.22 + cur.z) * 0.55 * driftScale;
      cur.mesh.position.y =
        cur.baseY + openVal * cur.lift + Math.cos(t * 0.18 + cur.z * 0.7) * 0.18 * driftScale;
      cur.mesh.visible = openVal < 0.995 && camZ < -120.0;
    }
  }

  return {
    STAIR3_Z0,
    STAIR3_Z1,
    setFarHidden,
    update,
  };
}
