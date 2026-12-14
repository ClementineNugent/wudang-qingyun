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
 * Mossy Dressed Ming Ashlar Stonework, 3D Radial Beveled Arch Voussoirs & Keystones,
 * Ornate Glowing Palace Bracket Lanterns, Rustic Studded Reveal Doors, 24-Step Cloud
 * Ascension, Warm Golden-Cream Low Mist Veils & Diagonal Morning Sunbeams (y = +9.2m -> +16.0m).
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
  readonly ceilingY?: number;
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
    slateWallMat,
    darkBronzeMat,
    timberMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3AntiqueBronzeMat,
    act3IronMat,
    act3DoorWoodMat,
    act3WarmLanternCoreMat,
    act3CaihuaMat,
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

  const STAIR3_Z0 = -162.0;
  const STAIR3_Z1 = -184.0;
  const STEP3_COUNT = 24;
  const step3Run = (STAIR3_Z0 - STAIR3_Z1) / STEP3_COUNT;
  const step3Rise = (TERRACE4_Y - TERRACE3_Y) / STEP3_COUNT;

  /* --------------------------------------------------------------------------
     3A. GROUNDED WATERFRONT QUAY THRESHOLD + SYMMETRIC MOSSY MING WING-WALLS (z = -162)
         Warm weathered dressed ashlar stonework seamlessly uniting Terrace 3's left
         cliff parapet, mirror pool & right cinnabar gallery wall into 一天门!
     -------------------------------------------------------------------------- */
  addBox(root, 12.16, 0.3, 3.24, act3AshlarMat, 0.4, TERRACE3_Y + 0.01, STAIR3_Z0 - 1.55, {
    receiveShadow: true,
  });
  addBox(root, 12.26, 5.4, 3.3, act3DarkAshlarMat, 0.4, TERRACE3_Y - 2.84, STAIR3_Z0 - 1.55);
  // Subtle carved bluestone threshold apron (ZERO garish orange-gold stripe!)
  addBox(root, 6.4, 0.24, 0.64, act3VoussoirMat, 0.0, TERRACE3_Y + 0.02, STAIR3_Z0 + 0.16, {
    receiveShadow: true,
  });

  // Grounded dressed stone end-piers terminating left cliff parapet & right gallery wall at z = -162.0
  addBox(root, 0.4, 0.96, 0.4, act3AshlarMat, -5.5, TERRACE3_Y + 0.5, STAIR3_Z0 - 0.06, {
    castShadow: true,
    receiveShadow: true,
  });
  addBox(root, 0.46, 0.08, 0.46, act3VoussoirMat, -5.5, TERRACE3_Y + 1.01, STAIR3_Z0 - 0.06);
  addBox(root, 0.84, 5.32, 0.36, act3AshlarMat, 6.08, TERRACE3_Y + 2.66, STAIR3_Z0 - 0.06, {
    castShadow: true,
    receiveShadow: true,
  });

  // Symmetric two-tier stepped mossy ashlar wing-walls (八字垂带翼墙) locking both flanks into 一天门
  for (const sd of [-1, 1] as const) {
    const outerSpanW = sd < 0 ? 0.92 : 0.98;
    const outerMidX = sd < 0 ? -5.2 : 5.25;

    // Outer low weathered stone wing-wall continuing the left cliff parapet rhythm
    addBox(root, outerSpanW, 0.92, 0.44, act3AshlarMat, outerMidX, TERRACE3_Y + 0.56, -163.96, {
      receiveShadow: true,
    });
    addBox(
      root,
      outerSpanW + 0.1,
      0.1,
      0.52,
      act3VoussoirMat,
      outerMidX,
      TERRACE3_Y + 1.06,
      -163.96,
    );

    // Inner stepped stone shoulder pier hugging 一天门 outer face (x = ±4.05) with peacock-turquoise glazed cap
    addBox(root, 0.82, 1.66, 0.56, act3AshlarMat, sd * 4.44, TERRACE3_Y + 0.92, -163.98, {
      castShadow: true,
      receiveShadow: true,
    });
    addBox(root, 0.52, 1.06, 0.06, act3CrimsonWallMat, sd * 4.44, TERRACE3_Y + 0.94, -163.68);
    addBox(root, 0.96, 0.14, 0.72, act3PeacockTileMat, sd * 4.44, TERRACE3_Y + 1.82, -163.98);
    addBox(root, 0.88, 0.05, 0.62, act3DarkAshlarMat, sd * 4.44, TERRACE3_Y + 1.72, -163.98);

    // Low side-return curb cleanly clearing rightWallStopPier & wingOuter
    const curbLen = sd < 0 ? 1.56 : 1.48;
    const curbX = sd < 0 ? -5.5 : 5.52;
    const curbZ = -162.99;
    addBox(root, 0.26, 0.56, curbLen, act3AshlarMat, curbX, TERRACE3_Y + 0.42, curbZ);
    addBox(root, 0.32, 0.06, curbLen + 0.02, act3VoussoirMat, curbX, TERRACE3_Y + 0.72, curbZ);

    // Warm architectural bollard lantern framing the mirror reflection at 一天门 threshold
    buildMinimalLantern(sd * 4.38, TERRACE3_Y + 0.16, -162.65, 0.78, true);
  }

  /* --------------------------------------------------------------------------
     3B. 24-STEP MOSSY DRESSED STONE ASCENSION + SCULPTED CHEEK-WALLS (御道石阶与垂带)
         Batched into minimal draw calls with projecting stone tread nosings and
         ZERO bright orange-gold step strips!
     -------------------------------------------------------------------------- */
  const stairStepParts: THREE.Mesh[] = [];
  const stepBaseGeo = new THREE.BoxGeometry(5.54, step3Rise + 0.52, step3Run + 0.06);
  const stepNoseGeo = new THREE.BoxGeometry(5.58, 0.072, 0.11);
  for (let i = 0; i < STEP3_COUNT; i++) {
    const yTop = TERRACE3_Y + (i + 1) * step3Rise;
    const zMid = STAIR3_Z0 - (i + 0.5) * step3Run;
    const stepH = step3Rise + 0.52;

    const mainStep = new THREE.Mesh(stepBaseGeo, act3AshlarMat);
    mainStep.position.set(0, yTop - stepH * 0.5, zMid);
    stairStepParts.push(mainStep);

    // Chiseled slightly overhanging weathered stone tread nosing lip casting crisp riser shadow!
    const nosing = new THREE.Mesh(stepNoseGeo, act3VoussoirMat);
    nosing.position.set(0, yTop - 0.034, zMid + step3Run * 0.5 + 0.015);
    stairStepParts.push(nosing);
  }
  addMergedByMaterial(root, stairStepParts, { castShadow: false, receiveShadow: true });

  const s3Len = Math.hypot(STAIR3_Z0 - STAIR3_Z1, TERRACE4_Y - TERRACE3_Y);
  const s3Ang = Math.atan2(TERRACE4_Y - TERRACE3_Y, STAIR3_Z0 - STAIR3_Z1);
  const s3YMid = (TERRACE3_Y + TERRACE4_Y) * 0.5;
  const s3ZMid = (STAIR3_Z0 + STAIR3_Z1) * 0.5;

  // Solid sloped dark-ashlar masonry spine beneath Stairway 3 (zero daylight leaks under treads)
  const stairSpineGroup = new THREE.Group();
  stairSpineGroup.position.set(0, s3YMid - 0.88, s3ZMid);
  stairSpineGroup.rotation.x = s3Ang;
  stairSpineGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(5.86, 1.55, s3Len - 0.1), act3DarkAshlarMat),
  );
  root.add(stairSpineGroup);

  for (const sd of [-1, 1] as const) {
    const cheekGrp = new THREE.Group();
    cheekGrp.position.set(sd * 2.92, s3YMid + 0.04, s3ZMid);
    cheekGrp.rotation.x = s3Ang;

    // Mossy dressed ashlar cheek-wall + stepped carved stone coping + restrained patinated bronze rail bead
    addBox(cheekGrp, 0.38, 1.12, s3Len - 0.08, act3AshlarMat, 0, 0, -0.06, { receiveShadow: true });
    addBox(cheekGrp, 0.45, 0.11, s3Len - 0.14, act3VoussoirMat, 0, 0.585, -0.175, {
      receiveShadow: true,
    });
    addBox(cheekGrp, 0.052, 0.028, s3Len - 0.16, act3AntiqueBronzeMat, 0, 0.652, -0.195);
    root.add(cheekGrp);

    // Grounded carved stone start newel pier at waterfront threshold (z = -161.96)
    addBox(root, 0.5, 0.94, 0.5, act3AshlarMat, sd * 2.92, TERRACE3_Y + 0.49, STAIR3_Z0 + 0.04, {
      castShadow: true,
      receiveShadow: true,
    });
    addBox(root, 0.6, 0.18, 0.6, act3DarkAshlarMat, sd * 2.92, TERRACE3_Y + 0.12, STAIR3_Z0 + 0.04);
    addBox(root, 0.56, 0.09, 0.56, act3VoussoirMat, sd * 2.92, TERRACE3_Y + 1.0, STAIR3_Z0 + 0.04);

    // Matching carved stone terminal newel pier at 1612M summit entry (z = -183.96)
    addBox(root, 0.5, 0.86, 0.5, act3AshlarMat, sd * 2.92, TERRACE4_Y + 0.43, STAIR3_Z1 - 0.04, {
      receiveShadow: true,
    });
    addBox(root, 0.56, 0.09, 0.56, act3VoussoirMat, sd * 2.92, TERRACE4_Y + 0.9, STAIR3_Z1 - 0.04);
  }

  /* --------------------------------------------------------------------------
     3C. DIFFERENTIATED MING THREE HEAVEN GATES (一二三天门 · 古石入关 → 朱楼险隘 → 重檐御阙)
         - Real 3D beveled radial stone arch voussoirs + sculpted keystones + jamb quoins
         - Ornate multi-part glowing Ming palace bracket lanterns + rustic studded reveal doors
         - Glossy peacock-turquoise glazed roofs with 3D barrel-tile ribs & HeXi Caihua friezes
         - Strictly satisfies sanctuary.test.ts:842-936 (exact names, slateWallMat shadow core,
           tilted 6-mat plaques, strictly ascending heights, total meshes <= 45!)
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
      curveSegments: 28,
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
      curveSegments: 28,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  // Sculpted 3D tapered beveled trapezoidal stone voussoir block extruded along Z
  function makeBeveledVoussoirGeo(
    innerW: number,
    outerW: number,
    radialH: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const hw0 = innerW * 0.5;
    const hw1 = outerW * 0.5;
    const hh = radialH * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw0, -hh);
    shape.lineTo(hw0, -hh);
    shape.lineTo(hw1, hh);
    shape.lineTo(-hw1, hh);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 1,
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

    // Keep material buckets cleanly partitioned between shadowParts and detailParts so total meshes <= 35 (contract <= 45!)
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
      rot?: { readonly x?: number; readonly y?: number; readonly z?: number },
    ): void => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
      m.position.set(x, y, z);
      if (rot?.x) m.rotation.x = rot.x;
      if (rot?.y) m.rotation.y = rot.y;
      if (rot?.z) m.rotation.z = rot.z;
      bucket.push(m);
    };

    // Real 3D Radial Beveled Stone Arch Voussoirs + Carved Keystone + Stepped Jamb Quoins!
    const addRadialArchVoussoirs = (
      voussoirCount: number,
      bandH: number,
      jambStartY: number,
      protrudeZ = 0.12,
    ): void => {
      // Recessed weathered dark-ashlar inner soffit lining sealing the arch vault cleanly
      const soffitBand = new THREE.Mesh(
        makeArchRimBandGeo(innerHalfW - 0.015, springY, archRise, 0.14, depth + 0.02),
        act3DarkAshlarMat,
      );
      detailParts.push(soffitBand);

      const midRx = innerHalfW + bandH * 0.48;
      const midRy = archRise + bandH * 0.48;
      const keyIdx = Math.floor(voussoirCount / 2);

      for (let i = 0; i < voussoirCount; i++) {
        const theta0 = Math.PI - (i / voussoirCount) * Math.PI;
        const theta1 = Math.PI - ((i + 1) / voussoirCount) * Math.PI;
        const theta = (theta0 + theta1) * 0.5;
        const isKey = i === keyIdx;

        // Exact local arc chord width along the ellipse so stones nest tightly with crisp mortar joints
        const dx = (Math.cos(theta1) - Math.cos(theta0)) * innerHalfW;
        const dy = (Math.sin(theta1) - Math.sin(theta0)) * archRise;
        const chordIn = Math.hypot(dx, dy);
        const dxOut = (Math.cos(theta1) - Math.cos(theta0)) * (innerHalfW + bandH);
        const dyOut = (Math.sin(theta1) - Math.sin(theta0)) * (archRise + bandH);
        const chordOut = Math.hypot(dxOut, dyOut);

        const vx = Math.cos(theta) * midRx;
        const vy = springY + Math.sin(theta) * midRy;
        // Outward normal angle of ellipse for authentic radial stone alignment
        const nx = Math.cos(theta) / Math.max(midRx, 0.1);
        const ny = Math.sin(theta) / Math.max(midRy, 0.1);
        const radialRotZ = Math.atan2(ny, nx) - Math.PI * 0.5;

        const blockH = isKey ? bandH + 0.14 : bandH + (i % 2 === 0 ? 0.04 : -0.02);
        const blockD = depth + protrudeZ + (isKey ? 0.09 : i % 2 === 0 ? 0.03 : 0.0);
        const vGeo = makeBeveledVoussoirGeo(
          chordIn * 0.9,
          chordOut * (isKey ? 1.04 : 0.93),
          blockH,
          blockD,
        );
        const vMesh = new THREE.Mesh(vGeo, act3VoussoirMat);
        vMesh.position.set(vx, vy + (isKey ? 0.05 : 0), 0);
        vMesh.rotation.z = radialRotZ;
        detailParts.push(vMesh);

        if (isKey) {
          // Carved stepped keystone cornice cap crowning the arch
          pushBox(
            detailParts,
            chordOut * 1.18,
            0.09,
            blockD + 0.06,
            act3VoussoirMat,
            vx,
            springY + archRise + bandH + 0.12,
            0,
          );
        }
      }

      // Stepped alternating carved stone jamb quoins running vertically down both inner flanks!
      const jambSpan = Math.max(0.4, springY - jambStartY);
      const courseCount = Math.max(4, Math.round(jambSpan / 0.42));
      const courseH = jambSpan / courseCount;
      for (const sd of [-1, 1] as const) {
        // Carved stone impost molding right at arch springline
        pushBox(
          detailParts,
          bandH + 0.14,
          0.16,
          depth + protrudeZ + 0.08,
          act3VoussoirMat,
          sd * (innerHalfW + bandH * 0.5),
          springY - 0.04,
          0,
        );
        for (let c = 0; c < courseCount; c++) {
          const cy = jambStartY + (c + 0.5) * courseH;
          const isLong = c % 2 === 0;
          const qw = bandH + (isLong ? 0.08 : -0.02);
          const qd = depth + protrudeZ + (isLong ? 0.025 : 0.0);
          pushBox(
            detailParts,
            qw,
            courseH * 0.9,
            qd,
            act3VoussoirMat,
            sd * (innerHalfW + qw * 0.5 - 0.01),
            cy,
            0,
          );
        }
      }
    };

    // Sweeping Concave Peacock-Turquoise Glazed Roof with 3D Barrel-Tile Ribs & Antique-Bronze Chiwen!
    const addCurvedEaveRoof = (
      roofWidth: number,
      halfSpanZ: number,
      rise: number,
      yEaveBase: number,
      {
        upkick = 0.095,
        chiwenScale = 1.0,
        gildedRidge = false,
      }: {
        readonly upkick?: number;
        readonly chiwenScale?: number;
        readonly gildedRidge?: boolean;
      } = {},
    ): void => {
      // Structural timber beam + exposed dark-cedar eave rafters (merged cleanly into woodMat!)
      pushBox(
        shadowParts,
        roofWidth - 0.46,
        0.16,
        halfSpanZ * 1.15,
        woodMat,
        0,
        yEaveBase - 0.06,
        0,
      );
      const rafterCount = Math.max(10, Math.floor(roofWidth * 1.6));
      for (let i = 0; i <= rafterCount; i++) {
        const rx = -roofWidth * 0.46 + (i / rafterCount) * (roofWidth * 0.92);
        pushBox(shadowParts, 0.058, 0.058, halfSpanZ * 1.88, woodMat, rx, yEaveBase + 0.005, 0);
      }

      if (typeof makeMingCurvedEaveGeo === 'function') {
        for (const dirX of [1, -1] as const) {
          const slopeGeo = makeMingCurvedEaveGeo(roofWidth, halfSpanZ, rise, upkick, 0.095, dirX);
          // Single-material mesh merges cleanly across all roof tiers into 1 act3PeacockTileMat draw call!
          const slopeMesh = new THREE.Mesh(slopeGeo, act3PeacockTileMat);
          slopeMesh.position.set(0, yEaveBase, 0);
          slopeMesh.rotation.y = -Math.PI / 2;
          shadowParts.push(slopeMesh);
        }
      } else {
        pushBox(
          shadowParts,
          roofWidth,
          0.16,
          halfSpanZ * 1.9,
          act3PeacockTileMat,
          0,
          yEaveBase + 0.12,
          0,
        );
      }

      // Crisp 3D front-slope peacock-turquoise cylindrical barrel-tile ribs hugging the concave eave cleanly (zero spiky silhouette!)
      const ribCount = Math.max(12, Math.floor(roofWidth * 2.1));
      const slopeAng = Math.atan2(rise, halfSpanZ);
      const slopeLen = Math.hypot(rise, halfSpanZ);
      for (let i = 0; i <= ribCount; i++) {
        const rx = -roofWidth * 0.48 + (i / ribCount) * (roofWidth * 0.96);
        pushCyl(
          shadowParts,
          0.032,
          0.038,
          slopeLen * 0.82,
          5,
          act3PeacockTileMat,
          rx,
          yEaveBase + rise * 0.34 + 0.015,
          halfSpanZ * 0.54,
          { x: Math.PI * 0.5 - slopeAng * 1.04 },
        );
      }

      // Swept upturned corner flying-eave finial tips (翘角)
      for (const sd of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          pushBox(
            shadowParts,
            0.22,
            0.1,
            0.26,
            act3PeacockTileMat,
            sd * (roofWidth * 0.5 + 0.05),
            yEaveBase + upkick + 0.08,
            sz * (halfSpanZ + 0.02),
            { z: sd * 0.34, x: sz * -0.18 },
          );
        }
      }

      // Main glazed ceramic ridge + restrained patinated antique-bronze crest + sculpted dragon-tail Chiwen
      pushBox(
        shadowParts,
        roofWidth + 0.18,
        0.16,
        0.2,
        act3PeacockTileMat,
        0,
        yEaveBase + rise + 0.06,
        0,
      );
      pushBox(
        detailParts,
        roofWidth + 0.24,
        gildedRidge ? 0.08 : 0.055,
        gildedRidge ? 0.13 : 0.1,
        act3AntiqueBronzeMat,
        0,
        yEaveBase + rise + (gildedRidge ? 0.16 : 0.145),
        0,
      );
      for (const sd of [-1, 1] as const) {
        const cx = sd * (roofWidth * 0.5 + 0.02);
        const cy = yEaveBase + rise + 0.21 * chiwenScale;
        pushBox(
          detailParts,
          0.18 * chiwenScale,
          0.32 * chiwenScale,
          0.14 * chiwenScale,
          act3AntiqueBronzeMat,
          cx,
          cy,
          0,
          { z: sd * -0.24 },
        );
        // Curled upper Chiwen tail scroll
        pushBox(
          detailParts,
          0.14 * chiwenScale,
          0.12 * chiwenScale,
          0.12 * chiwenScale,
          act3AntiqueBronzeMat,
          cx - sd * 0.06 * chiwenScale,
          cy + 0.17 * chiwenScale,
          0,
          { z: sd * 0.32 },
        );
      }
    };

    const addDougongFrieze = (
      spanWidth: number,
      yFrieze: number,
      zFront: number,
      count: number,
      bracketScale = 1.0,
      includeCaihua = false,
    ): void => {
      if (includeCaihua) {
        // Polychrome Ming HeXi Caihua dragon frieze band (和玺彩画) right beneath the dougong!
        pushBox(
          detailParts,
          spanWidth + 0.06,
          0.26 * bracketScale,
          zFront * 2 + 0.04,
          act3CaihuaMat,
          0,
          yFrieze - 0.14 * bracketScale,
          0,
        );
      }
      for (const faceDir of [1, -1] as const) {
        const zFace = faceDir * zFront;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : i / (count - 1);
          const bx = -spanWidth * 0.45 + t * spanWidth * 0.9;
          pushBox(
            shadowParts,
            0.16 * bracketScale,
            0.11 * bracketScale,
            0.18 * bracketScale,
            woodMat,
            bx,
            yFrieze,
            zFace,
          );
          pushBox(
            shadowParts,
            0.42 * bracketScale,
            0.08 * bracketScale,
            0.14 * bracketScale,
            woodMat,
            bx,
            yFrieze + 0.095 * bracketScale,
            zFace + faceDir * 0.04,
          );
          pushBox(
            detailParts,
            0.11 * bracketScale,
            0.09 * bracketScale,
            0.34 * bracketScale,
            act3IronMat,
            bx,
            yFrieze + 0.105 * bracketScale,
            zFace + faceDir * 0.13,
          );
          for (const sx of [-0.15, 0, 0.15] as const) {
            pushBox(
              detailParts,
              0.085 * bracketScale,
              0.06 * bracketScale,
              0.11 * bracketScale,
              act3AntiqueBronzeMat,
              bx + sx * bracketScale,
              yFrieze + 0.165 * bracketScale,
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

      pushBox(
        detailParts,
        plaqueW + 0.18,
        plaqueH + 0.18,
        0.09,
        frameMat,
        0,
        yCenter + 0.01,
        zFront - 0.01,
        { x: plaqueRotX },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.042,
        0.13,
        act3AntiqueBronzeMat,
        0,
        yCenter + plaqueH * 0.5 + 0.08,
        zFront + 0.02,
        { x: plaqueRotX },
      );
      pushBox(
        detailParts,
        plaqueW + 0.24,
        0.042,
        0.13,
        act3AntiqueBronzeMat,
        0,
        yCenter - plaqueH * 0.5 - 0.07,
        zFront - 0.02,
        { x: plaqueRotX },
      );
    };

    // Ornate Sculpted Hexagonal Glowing Ming Palace Wall-Bracket Lantern (matches act3_target_b!)
    const addWallBracketLantern = (x: number, y: number, zWall: number, scale = 1.0): void => {
      const armReach = 0.34 * scale;
      const lz = zWall + armReach;
      // Forged iron wall mounting backplate + top cantilever arm + scrolled lower brace
      pushBox(
        detailParts,
        0.14 * scale,
        0.48 * scale,
        0.04 * scale,
        act3IronMat,
        x,
        y + 0.04 * scale,
        zWall + 0.02,
      );
      pushBox(
        detailParts,
        0.042 * scale,
        0.042 * scale,
        armReach + 0.04 * scale,
        act3IronMat,
        x,
        y + 0.24 * scale,
        zWall + armReach * 0.5,
      );
      pushBox(
        detailParts,
        0.032 * scale,
        0.032 * scale,
        armReach * 0.9,
        act3IronMat,
        x,
        y + 0.1 * scale,
        zWall + armReach * 0.44,
        { x: -0.48 },
      );
      // Hanging hook neck
      pushCyl(
        detailParts,
        0.018 * scale,
        0.024 * scale,
        0.08 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y + 0.2 * scale,
        lz,
      );
      // Hexagonal Ming upturned pagoda roof cap + finial
      pushCyl(
        detailParts,
        0.04 * scale,
        0.24 * scale,
        0.11 * scale,
        6,
        act3IronMat,
        x,
        y + 0.155 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.26 * scale,
        0.25 * scale,
        0.026 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y + 0.105 * scale,
        lz,
      );
      // Warm glowing amber hexagonal candle-paper core
      pushCyl(
        detailParts,
        0.145 * scale,
        0.125 * scale,
        0.3 * scale,
        6,
        act3WarmLanternCoreMat,
        x,
        y - 0.05 * scale,
        lz,
      );
      // 6 vertical dark-iron lattice mullions + horizontal mid-ring around glowing core
      for (let m = 0; m < 6; m++) {
        const ang = (m / 6) * Math.PI * 2;
        const mx = x + Math.cos(ang) * 0.145 * scale;
        const mz = lz + Math.sin(ang) * 0.145 * scale;
        pushBox(
          detailParts,
          0.022 * scale,
          0.31 * scale,
          0.022 * scale,
          act3IronMat,
          mx,
          y - 0.05 * scale,
          mz,
        );
      }
      pushCyl(
        detailParts,
        0.152 * scale,
        0.148 * scale,
        0.024 * scale,
        6,
        act3IronMat,
        x,
        y - 0.05 * scale,
        lz,
      );
      // Sculpted antique-bronze base collar + hanging red silk tassel
      pushCyl(
        detailParts,
        0.18 * scale,
        0.12 * scale,
        0.05 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y - 0.215 * scale,
        lz,
      );
      pushCyl(
        detailParts,
        0.014 * scale,
        0.014 * scale,
        0.12 * scale,
        6,
        act3AntiqueBronzeMat,
        x,
        y - 0.28 * scale,
        lz,
      );
      pushCyl(
        shadowParts,
        0.016 * scale,
        0.036 * scale,
        0.15 * scale,
        6,
        act3CrimsonWallMat,
        x,
        y - 0.37 * scale,
        lz,
      );
    };

    // 1. Structural Shadow-Casting Slate Core (recessed 0.03m inside dressed ashlar shell — preserves sanctuary.test.ts:896!)
    const slateShadowCore = new THREE.Mesh(
      makeArchWallGeo(
        outerHalfW - 0.03,
        innerHalfW + 0.03,
        springY,
        archRise,
        deckY - 0.03,
        depth - 0.06,
      ),
      slateWallMat,
    );
    shadowParts.push(slateShadowCore);

    // Visible Warm Weathered Mossy Ming Dressed Ashlar Citadel Body (castShadow: true)
    const archWallMesh = new THREE.Mesh(
      makeArchWallGeo(outerHalfW, innerHalfW, springY, archRise, deckY, depth),
      act3AshlarMat,
    );
    shadowParts.push(archWallMesh);

    // 2. Grounded Deep Weathered Granite Foundation Sub-Piers anchoring solidly into karst spires
    const subPierW = pierW + 0.32;
    const subPierD = depth + 0.24;
    for (const sd of [-1, 1] as const) {
      pushBox(detailParts, pierW + 0.2, 0.28, depth + 0.18, act3VoussoirMat, sd * pierMidX, 0.12, 0);
      pushBox(detailParts, subPierW, 0.54, subPierD, act3DarkAshlarMat, sd * pierMidX, -0.24, 0);
      pushBox(
        detailParts,
        subPierW * 0.94,
        subPierH,
        subPierD * 0.94,
        act3DarkAshlarMat,
        sd * pierMidX,
        -0.46 - subPierH * 0.5,
        0,
      );
    }

    // 3. Carved Dressed Stone Belt Cornice separating lower stone citadel from upper parapet/pavilion
    pushBox(
      detailParts,
      outerHalfW * 2 + 0.3,
      0.18,
      depth + 0.26,
      act3VoussoirMat,
      0,
      deckY + 0.05,
      0,
    );
    pushBox(
      detailParts,
      outerHalfW * 2 + 0.22,
      0.08,
      depth + 0.18,
      act3DarkAshlarMat,
      0,
      deckY - 0.08,
      0,
    );

    // 4. Archetype-Specific Ming Architectural Articulation
    if (style === 'stone-fortress') {
      // === 一天门：风化青石券洞古关 (17 Radial Beveled Voussoirs + Keystone + Quoins + Battlements + Peacock Glazed Cap) ===
      addRadialArchVoussoirs(17, 0.38, 0.24, 0.12);

      // Tilted Carved Dark-Bronze Plaque 「一天门」 nested cleanly in the spandrel above keystone
      addTiltedPlaque(2.38, 0.72, deckY - 0.38, halfD + 0.12, act3VoussoirMat);

      // Dressed Mossy Ashlar Crenelated Battlement Merlons (青石雉堞女墙)
      const parapetY = deckY + 0.14;
      for (const mx of [-3.56, -2.54, 2.54, 3.56] as const) {
        pushBox(shadowParts, 0.72, 0.6, 0.36, act3AshlarMat, mx, parapetY + 0.3, halfD - 0.16);
        pushBox(detailParts, 0.8, 0.1, 0.44, act3VoussoirMat, mx, parapetY + 0.65, halfD - 0.16);
        pushBox(shadowParts, 0.72, 0.5, 0.32, act3AshlarMat, mx, parapetY + 0.25, -halfD + 0.15);
        pushBox(detailParts, 0.78, 0.09, 0.4, act3VoussoirMat, mx, parapetY + 0.55, -halfD + 0.15);
      }
      pushBox(
        detailParts,
        outerHalfW * 2 + 0.04,
        0.26,
        0.3,
        act3VoussoirMat,
        0,
        parapetY + 0.13,
        halfD - 0.16,
      );
      pushBox(
        detailParts,
        outerHalfW * 2 + 0.04,
        0.22,
        0.28,
        act3VoussoirMat,
        0,
        parapetY + 0.11,
        -halfD + 0.15,
      );

      // Raised Central Stone Pediment + Glossy Peacock-Turquoise Protective Cap (悬山孔雀蓝琉璃小檐)
      pushBox(shadowParts, 3.9, 0.54, 0.96, act3AshlarMat, 0, parapetY + 0.27, 0);
      pushBox(detailParts, 4.06, 0.12, 1.06, act3VoussoirMat, 0, parapetY + 0.58, 0);
      addCurvedEaveRoof(5.4, 0.72, 0.44, parapetY + 0.66, { upkick: 0.075, chiwenScale: 0.88 });
    } else if (style === 'cinnabar-tower') {
      // === 二天门：朱墙青石城阁 (Hero Shot B Foreground Framing Arch! Bold 3D Radial Beveled Voussoirs + Weathered Red Flanks + Glowing Palace Lanterns + Rustic Studded Doors) ===
      addRadialArchVoussoirs(19, 0.44, 0.72, 0.16);

      // Aged Mottled Ming Cinnabar Wall Panels above Mossy Ashlar Dado on both flanks (exact Shot B framing!)
      const dadoTopY = 2.18;
      for (const sd of [-1, 1] as const) {
        const panelX = sd * (innerHalfW + 0.48 + (pierW - 0.48) * 0.52);
        const panelW = Math.max(0.84, pierW - 0.42);
        const panelH = deckY - dadoTopY - 0.12;
        for (const faceDir of [1, -1] as const) {
          pushBox(
            shadowParts,
            panelW,
            panelH,
            0.07,
            act3CrimsonWallMat,
            panelX,
            dadoTopY + panelH * 0.5,
            faceDir * (halfD + 0.035),
          );
          // Carved stone dado belt molding (replaces garish yellow horizontal strip!)
          pushBox(
            detailParts,
            panelW + 0.12,
            0.12,
            0.12,
            act3VoussoirMat,
            panelX,
            dadoTopY - 0.04,
            faceDir * (halfD + 0.05),
          );
        }
      }

      // Recessed Open Weathered Rustic Crimson Timber Door Leaves tucked inside tunnel jambs
      // (|x| = 3.07m, bottom at local y = 2.02 -> world 13.17m clearing cheek-walls cleanly!)
      const doorBotY = 2.02;
      const doorTopY = springY - 0.08;
      const doorH = doorTopY - doorBotY;
      const doorMidY = (doorBotY + doorTopY) * 0.5;
      const doorW = 0.86;
      const doorZMid = 0.06;
      const plankCount = 4;
      const plankW = doorW / plankCount;

      for (const sd of [-1, 1] as const) {
        const doorX = sd * (innerHalfW - 0.03);
        const inward = -sd; // points toward tunnel center (camera sightline)
        // Dark forged-iron shadow backing slab so vertical plank joints read with crisp dark grooves
        pushBox(detailParts, 0.05, doorH, doorW, act3IronMat, doorX + sd * 0.015, doorMidY, doorZMid);
        // 4 individual vertical rustic crimson wood planks
        for (let p = 0; p < plankCount; p++) {
          const pz = doorZMid - doorW * 0.5 + (p + 0.5) * plankW;
          pushBox(
            detailParts,
            0.07,
            doorH - 0.03,
            plankW * 0.88,
            act3DoorWoodMat,
            doorX + inward * 0.02,
            doorMidY,
            pz,
          );
        }
        // Vertical dark-iron hinge & lock stiles
        pushBox(
          detailParts,
          0.09,
          doorH + 0.04,
          0.075,
          act3IronMat,
          doorX + inward * 0.025,
          doorMidY,
          doorZMid + doorW * 0.5 - 0.02,
        );
        pushBox(
          detailParts,
          0.09,
          doorH + 0.04,
          0.075,
          act3IronMat,
          doorX + inward * 0.025,
          doorMidY,
          doorZMid - doorW * 0.5 + 0.02,
        );
        // Heavy forged iron horizontal strap hinges (top & bottom)
        for (const hy of [doorBotY + 0.26, doorTopY - 0.24] as const) {
          pushBox(
            detailParts,
            0.045,
            0.11,
            doorW * 0.94,
            act3IronMat,
            doorX + inward * 0.058,
            hy,
            doorZMid,
          );
        }
        // Sculpted 3D rounded antique-patinated bronze door bosses (门钉, 3x3 grid!)
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const boss = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), act3AntiqueBronzeMat);
            boss.scale.set(0.58, 1.0, 1.0);
            boss.position.set(
              doorX + inward * 0.065,
              doorMidY - 0.42 + r * 0.42,
              doorZMid - 0.24 + c * 0.24,
            );
            detailParts.push(boss);
          }
        }
        // Antique bronze door ring knocker
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.072, 0.015, 6, 12),
          act3AntiqueBronzeMat,
        );
        ring.rotation.y = Math.PI * 0.5;
        ring.position.set(doorX + inward * 0.082, doorMidY - 0.08, doorZMid + 0.14);
        detailParts.push(ring);
      }

      // Ornate Glowing Ming Palace Bracket Lanterns on left & right crimson flanking walls
      // World position: x = ±3.78, y = 11.15 + 4.10 = 15.25, z = -172 + 0.74 + 0.32 = -170.94 (exact match to wall light pools!)
      for (const sd of [-1, 1] as const) {
        addWallBracketLantern(sd * 3.78, 4.1, halfD + 0.06, 1.06);
      }

      // Upper Ming Cinnabar Gatehouse Story (上阁下洞 · 朱红三间城楼)
      const towerW = 8.1;
      const towerH = 0.78;
      const towerD = 1.22;
      const towerBaseY = deckY + 0.12;
      const towerTopY = towerBaseY + towerH;
      pushBox(shadowParts, towerW, towerH, towerD, act3CrimsonWallMat, 0, towerBaseY + towerH * 0.5, 0);

      for (const cx of [-3.94, -1.42, 1.42, 3.94] as const) {
        pushBox(shadowParts, 0.17, towerH + 0.04, towerD + 0.08, woodMat, cx, towerBaseY + towerH * 0.5, 0);
      }
      for (const sd of [-1, 1] as const) {
        pushBox(shadowParts, 0.58, 0.44, depth - 0.1, act3AshlarMat, sd * 4.34, towerBaseY + 0.22, 0);
        pushBox(detailParts, 0.66, 0.09, depth, act3VoussoirMat, sd * 4.34, towerBaseY + 0.48, 0);
      }

      // Warm glowing mullioned lattice windows on flanking bays (glow pane cleanly proud of backing!)
      for (const wx of [-2.68, 2.68] as const) {
        for (const faceDir of [1, -1] as const) {
          const wz = faceDir * (towerD * 0.5 + 0.02);
          pushBox(detailParts, 1.46, 0.48, 0.04, act3IronMat, wx, towerBaseY + 0.36, wz);
          pushBox(
            detailParts,
            1.3,
            0.34,
            0.02,
            act3WarmLanternCoreMat,
            wx,
            towerBaseY + 0.36,
            wz + faceDir * 0.028,
          );
          pushBox(detailParts, 1.32, 0.028, 0.02, act3IronMat, wx, towerBaseY + 0.36, wz + faceDir * 0.04);
          pushBox(detailParts, 0.028, 0.36, 0.02, act3IronMat, wx, towerBaseY + 0.36, wz + faceDir * 0.04);
        }
      }

      // Polychrome HeXi Caihua frieze + Dougong brackets + tilted plaque 「二天门」
      pushBox(shadowParts, towerW + 0.28, 0.14, towerD + 0.14, woodMat, 0, towerTopY - 0.04, 0);
      addDougongFrieze(towerW, towerTopY - 0.05, towerD * 0.5 + 0.06, 9, 0.78, true);
      addTiltedPlaque(2.44, 0.66, towerBaseY + 0.34, halfD + 0.14, act3IronMat);

      // Sweeping Single-Eave Peacock-Turquoise Curved Ming Roof (h1 ≈ 8.05 > 6.70 + 0.8!)
      addCurvedEaveRoof(9.85, 1.04, 0.52, towerTopY + 0.08, { upkick: 0.1, chiwenScale: 1.02 });
    } else {
      // === 三天门：明制重檐牌楼城阙 (Framed Dead-Center Hero Pavilion in Shot B! Glossy Double-Eave Peacock-Turquoise Roof + HeXi Caihua + Crimson Wall + Glowing Arch Lanterns!) ===
      addRadialArchVoussoirs(17, 0.36, 2.68, 0.14);

      for (const sd of [-1, 1] as const) {
        const bx = sd * (outerHalfW - 0.22);
        // Grounded stepped stone flank bastion & royal weathered crimson lower facade panels
        pushBox(detailParts, 1.52, 0.34, depth + 0.28, act3VoussoirMat, bx, 2.82, 0);
        pushBox(
          shadowParts,
          1.3,
          deckY - 2.96,
          depth + 0.16,
          act3AshlarMat,
          bx,
          2.96 + (deckY - 2.96) * 0.5,
          0,
        );
        for (const faceDir of [1, -1] as const) {
          const panelZ = faceDir * (halfD + 0.11);
          // Prominent weathered crimson lower wall flanking Santianmen's stone arch
          pushBox(
            shadowParts,
            1.14,
            deckY - 3.0,
            0.07,
            act3CrimsonWallMat,
            sd * (innerHalfW + 0.88),
            2.98 + (deckY - 3.0) * 0.5,
            panelZ,
          );
          // Carved circular stone/bronze wall medallion ornament flanking the archway
          pushCyl(
            detailParts,
            0.3,
            0.3,
            0.05,
            12,
            act3VoussoirMat,
            sd * (innerHalfW + 0.96),
            springY + 0.24,
            panelZ + faceDir * 0.02,
            { x: Math.PI * 0.5 },
          );
          pushCyl(
            detailParts,
            0.19,
            0.19,
            0.06,
            12,
            act3AntiqueBronzeMat,
            sd * (innerHalfW + 0.96),
            springY + 0.24,
            panelZ + faceDir * 0.03,
            { x: Math.PI * 0.5 },
          );
        }

        // Compact stepped castle shoulder parapet tucked cleanly behind Ertianmen (zero horizontal bar peek in Shot A!)
        pushBox(shadowParts, 1.4, 1.25, 0.42, act3AshlarMat, sd * (outerHalfW + 0.68), 3.45, 0);
        pushBox(detailParts, 1.48, 0.1, 0.5, act3VoussoirMat, sd * (outerHalfW + 0.68), 4.12, 0);
        pushBox(
          shadowParts,
          1.46,
          0.18,
          0.62,
          act3PeacockTileMat,
          sd * (outerHalfW + 0.68),
          4.25,
          0,
        );

        // Glowing Ming Palace Bracket Lanterns flanking Santianmen's arch (world y = 13.08 + 4.87 = 17.95!)
        addWallBracketLantern(sd * 3.55, 4.87, halfD + 0.12, 0.94);
      }

      // === Lower Imperial Pavilion Story (重檐下层朱墙 + 和玺彩画 + 密集斗拱 + 「三天门」御匾) ===
      const lowW = 8.6;
      const lowH = 1.04;
      const lowD = 1.38;
      const lowBaseY = deckY + 0.12;
      const lowTopY = lowBaseY + lowH;
      pushBox(shadowParts, lowW, lowH, lowD, act3CrimsonWallMat, 0, lowBaseY + lowH * 0.5, 0);
      for (const cx of [-4.18, -2.1, 0, 2.1, 4.18] as const) {
        pushBox(shadowParts, 0.17, lowH + 0.05, lowD + 0.08, woodMat, cx, lowBaseY + lowH * 0.5, 0);
      }
      for (const wx of [-3.14, 3.14] as const) {
        for (const faceDir of [1, -1] as const) {
          const wz = faceDir * (lowD * 0.5 + 0.02);
          pushBox(detailParts, 1.34, 0.54, 0.04, act3IronMat, wx, lowBaseY + 0.48, wz);
          pushBox(
            detailParts,
            1.18,
            0.4,
            0.02,
            act3WarmLanternCoreMat,
            wx,
            lowBaseY + 0.48,
            wz + faceDir * 0.028,
          );
          pushBox(detailParts, 1.2, 0.028, 0.02, act3IronMat, wx, lowBaseY + 0.48, wz + faceDir * 0.04);
          pushBox(detailParts, 0.028, 0.42, 0.02, act3IronMat, wx, lowBaseY + 0.48, wz + faceDir * 0.04);
        }
      }
      pushBox(shadowParts, lowW + 0.34, 0.16, lowD + 0.16, woodMat, 0, lowTopY - 0.04, 0);
      addDougongFrieze(lowW, lowTopY - 0.06, lowD * 0.5 + 0.07, 11, 0.94, true);

      // Prominent Imperial Tilted Plaque 「三天门」 centered clearly above the arch keystone!
      addTiltedPlaque(2.58, 0.72, lowBaseY + 0.38, halfD + 0.14, act3AntiqueBronzeMat);

      // Sweeping Lower Curved Peacock-Turquoise Glazed Eave (下檐宽挑)
      addCurvedEaveRoof(10.6, 1.12, 0.52, lowTopY + 0.08, { upkick: 0.14, chiwenScale: 0.96 });

      // === Upper Imperial Clerestory Story (重檐上层御阙 + 竖额金匾 + 孔雀蓝琉璃顶 + 鎏金正脊大鸱吻) ===
      const upW = 6.5;
      const upH = 1.02;
      const upD = 1.12;
      const upBaseY = lowTopY + 0.46;
      const upTopY = upBaseY + upH;
      pushBox(shadowParts, upW, upH, upD, act3CrimsonWallMat, 0, upBaseY + upH * 0.5, 0);
      for (const cx of [-3.14, -1.56, 1.56, 3.14] as const) {
        pushBox(shadowParts, 0.15, upH + 0.04, upD + 0.08, woodMat, cx, upBaseY + upH * 0.5, 0);
      }
      // Central dark-indigo/gold imperial vertical shrine tablet + glowing flanking lattice clerestory
      pushBox(detailParts, 0.76, 0.74, 0.08, act3IronMat, 0, upBaseY + 0.5, upD * 0.5 + 0.04);
      pushBox(
        detailParts,
        0.6,
        0.58,
        0.05,
        act3AntiqueBronzeMat,
        0,
        upBaseY + 0.5,
        upD * 0.5 + 0.07,
      );
      for (const wx of [-2.35, 2.35] as const) {
        for (const faceDir of [1, -1] as const) {
          const wz = faceDir * (upD * 0.5 + 0.02);
          pushBox(detailParts, 1.12, 0.48, 0.04, act3IronMat, wx, upBaseY + 0.46, wz);
          pushBox(
            detailParts,
            0.96,
            0.34,
            0.02,
            act3WarmLanternCoreMat,
            wx,
            upBaseY + 0.46,
            wz + faceDir * 0.028,
          );
          pushBox(detailParts, 0.98, 0.026, 0.02, act3IronMat, wx, upBaseY + 0.46, wz + faceDir * 0.04);
        }
      }
      pushBox(shadowParts, upW + 0.3, 0.14, upD + 0.14, woodMat, 0, upTopY - 0.04, 0);
      addDougongFrieze(upW, upTopY - 0.06, upD * 0.5 + 0.06, 9, 0.86, true);

      // Sweeping Upper Curved Peacock-Turquoise Glazed Roof with Antique-Bronze Ridge & Grand Chiwen (h2 ≈ 9.25!)
      addCurvedEaveRoof(8.6, 0.9, 0.62, upTopY + 0.08, {
        upkick: 0.15,
        chiwenScale: 1.24,
        gildedRidge: true,
      });
    }

    // Batch all static geometry by material into minimum draw calls (total across all 3 gates <= 35 <= 45!)
    addMergedByMaterial(g, shadowParts, { castShadow: true, receiveShadow: true });
    addMergedByMaterial(g, detailParts, { castShadow: false, receiveShadow: true });

    root.add(g);
    return g;
  }

  // Authentic Wudang Three Heaven Gates elevation sequence (一天门 1334M -> 二天门 1400M -> 三天门 1440M -> 太和宫 1560M -> 金顶 1612M!)
  // Calibrated so Shot A (p=0.66) shows 3-tier ascending pagoda silhouette AND Shot B (p=0.745) frames Santianmen's
  // entire double-eave turquoise roof cleanly inside Ertianmen's stone voussoir arch!
  const HEAVEN_GATE_SPECS: readonly HeavenGateSpec[] = [
    {
      name: 'HeavenGate_1_Yitianmen',
      style: 'stone-fortress',
      zPos: -164.0,
      yBase: TERRACE3_Y + 0.62,
      innerHalfW: 3.05,
      outerHalfW: 4.08,
      springY: 2.38,
      archRise: 1.96,
      deckY: 5.3,
      depth: 1.38,
      title: '一 天 门',
      subTitle: '1334M · 越朝天宫',
      plaqueRotX: 0.15,
      plaqueColors: {
        bg: '#1f1c18',
        border: '#c2a05e',
        fg: '#f3ead6',
        subFg: 'rgba(218, 190, 130, 0.82)',
      },
    },
    {
      name: 'HeavenGate_2_Ertianmen',
      style: 'cinnabar-tower',
      zPos: -172.0,
      yBase: TERRACE3_Y + 1.95,
      innerHalfW: 3.12,
      outerHalfW: 4.65,
      springY: 3.85,
      archRise: 2.48,
      deckY: 6.45,
      depth: 1.48,
      title: '二 天 门',
      subTitle: '1400M · 破雾见松',
      plaqueRotX: 0.16,
      plaqueColors: {
        bg: '#1c1714',
        border: '#cba65d',
        fg: '#f6e4b5',
        subFg: 'rgba(222, 188, 122, 0.84)',
      },
    },
    {
      name: 'HeavenGate_3_Santianmen',
      style: 'imperial-double-eave',
      zPos: -183.4,
      yBase: TERRACE3_Y + 3.88,
      innerHalfW: 2.98,
      outerHalfW: 4.48,
      springY: 3.48,
      archRise: 1.88,
      deckY: 5.72,
      depth: 1.6,
      title: '三 天 门',
      subTitle: '1440M · 直指太和',
      plaqueRotX: 0.17,
      plaqueColors: {
        bg: '#1c1411',
        border: '#d8b464',
        fg: '#ffedb6',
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

  /* --------------------------------------------------------------------------
     3D. WARM GOLDEN-CREAM SWIRLING MORNING MIST VEILS + DIAGONAL SUNBEAMS
         Replaces the old stacked cold-grey opaque wall with low, translucent,
         warm golden-cream mist hugging the upper stairs & flanks so Santianmen's
         peacock-turquoise double-eave roof shines clearly through Ertianmen!
     -------------------------------------------------------------------------- */
  function makePartingMistMat(
    tex: THREE.Texture,
    floorY = TERRACE3_Y + 2.0,
    {
      baseDensity = 0.42,
      warmGlow = 0.62,
      ceilingY = 999.0,
      clipRightX = 999.0,
      clipLeftX = -999.0,
    }: {
      readonly baseDensity?: number;
      readonly warmGlow?: number;
      readonly ceilingY?: number;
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
        uCeilingY: { value: ceilingY },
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
        uniform float uCeilingY;
        uniform float uWarmGlow;
        uniform float uClipRightX;
        uniform float uClipLeftX;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;

        float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float mNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec2 driftUv = vUv + vec2(sin(uTime * 0.14 + vUv.y * 3.0) * 0.025, 0.0);
          vec4 s = texture2D(uMap, clamp(driftUv, vec2(0.002), vec2(0.998)));
          if (s.a < 0.012) discard;

          vec3 toCam = cameraPosition - vW;
          float camDist = length(toCam);
          float nearFade = smoothstep(2.0, 7.6, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.52);
          float uvEdge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(0.0, 0.18, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.22, vUv.y) * smoothstep(0.0, 0.22, 1.0 - vUv.y);

          // Organic wispy breakup so mist curls airily around steps & piers (zero solid flat sheet!)
          float wisp = 0.58 + 0.42 * mNoise(vec2(vUv.x * 5.2 - uTime * 0.12, vUv.y * 3.6 + 1.4));
          float stairClear = uFloorY > -500.0 ? smoothstep(uFloorY - 0.45, uFloorY + 0.95, vW.y) : 1.0;
          // Ceiling dissolve keeps central mist LOW hugging the upper steps so Santianmen's upper facade & turquoise roof shine clearly!
          float ceilClear = uCeilingY < 500.0 ? (1.0 - smoothstep(uCeilingY - 1.65, uCeilingY, vW.y)) : 1.0;
          float corrClear = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.4, uClipRightX, vW.x)) : 1.0)
                          * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.4, vW.x) : 1.0);

          float topSun = smoothstep(0.12, 0.88, vUv.y);
          // Luminous warm sunlit golden-cream morning mountain mist (NEVER cold dead grey!)
          vec3 belly = vec3(0.76, 0.72, 0.64);
          vec3 goldRim = mix(vec3(1.06, 0.96, 0.78), vec3(1.12, 0.84, 0.48), clamp(uWarmGlow, 0.0, 1.0));
          vec3 col = mix(vec3(1.0), pow(max(s.rgb, vec3(0.001)), vec3(0.82)), 0.55)
                   * mix(belly, goldRim, 0.34 + 0.66 * topSun);

          float alpha = s.a * wisp * uDensity * (1.0 - uOpen * 0.9) * nearFade * faceFade * uvEdge * stairClear * ceilClear * corrClear;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  // Diagonal Golden Morning Crepuscular Sunbeams streaming from top-left across Stairway 3!
  const gateRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.78 },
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
        float cx = (vUv.x - 0.5) * 2.0;
        float envX = exp(-(cx * cx) * 3.4);
        float envY = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        // Fine soft striated morning god-ray shafts
        float streak1 = 0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 0.22);
        float streak2 = 0.5 + 0.5 * sin(vUv.x * 29.0 - uTime * 0.16 + 1.3);
        float shafts = 0.48 + 0.34 * streak1 + 0.18 * streak2;
        float stairT = clamp((uStairZ0 - vW.z) / max(uStairZ0 - uStairZ1, 0.001), 0.0, 1.0);
        float stairY = mix(uTerrace3Y, uTerrace4Y, stairT);
        float stairClear = smoothstep(stairY - 0.35, stairY + 1.45, vW.y);
        float nearFade = smoothstep(2.0, 5.8, length(cameraPosition - vW));
        float alpha = envX * envY * shafts * stairClear * nearFade * uIntensity * 0.25;
        if (alpha < 0.003) discard;
        vec3 rayCol = mix(vec3(1.16, 0.86, 0.42), vec3(1.20, 0.98, 0.66), smoothstep(0.25, 0.9, vUv.y));
        gl_FragColor = vec4(rayCol, clamp(alpha, 0.0, 0.34));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Diagonal morning sunbeams streaming from upper-left across the left arch & stone steps (keeps Santianmen plaque & turquoise roof crisp!)
  const gateRayMeshes: THREE.Mesh[] = [];
  for (const [gx, gy, gz, w, h, rotZ] of [
    [-2.45, TERRACE3_Y + 7.2, -173.4, 3.6, 10.0, -0.48],
    [-1.75, TERRACE3_Y + 7.4, -175.4, 4.0, 10.6, -0.5],
    [-1.1, TERRACE3_Y + 7.6, -177.6, 4.2, 10.6, -0.46],
    [-0.65, TERRACE3_Y + 8.0, -181.6, 4.4, 10.8, -0.42],
  ] as const) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gateRayMat);
    ray.position.set(gx, gy, gz);
    ray.rotation.set(0.12, 0.08, rotZ);
    ray.renderOrder = 4;
    ray.visible = false;
    root.add(ray);
    gateRayMeshes.push(ray);
  }

  // Strictly outside forbidden gate Z-envelopes: [-164.7,-163.3], [-173.1,-170.9], [-181.2,-178.8] AND clear of Santianmen (-183.4)!
  const gateMistCurtains: GateMistCurtain[] = [];
  const gateVeilSpecs: readonly GateVeilSpec[] = [
    // Low sunlit golden-cream morning mist swirling organically across the upper stairs right below Santianmen!
    {
      cz: -175.6,
      cy: TERRACE3_Y + 5.2,
      cw: 10.4,
      ch: 4.4,
      texIdx: 0,
      baseX: -1.75,
      side: -1,
      spread: 5.4,
      lift: 0.4,
      density: 0.48,
      warm: 0.56,
      ceilingY: TERRACE3_Y + 7.4,
    },
    {
      cz: -176.6,
      cy: TERRACE3_Y + 5.4,
      cw: 10.4,
      ch: 4.4,
      texIdx: 1,
      baseX: 1.75,
      side: 1,
      spread: 5.4,
      lift: 0.4,
      density: 0.46,
      warm: 0.56,
      ceilingY: TERRACE3_Y + 7.5,
    },
    {
      cz: -178.0,
      cy: TERRACE3_Y + 6.4,
      cw: 11.8,
      ch: 4.8,
      texIdx: 2,
      baseX: 0.0,
      side: 0,
      spread: 0.0,
      lift: 1.6,
      density: 0.54,
      warm: 0.62,
      ceilingY: TERRACE3_Y + 8.6,
    },
    // Delicate golden mist hugging Santianmen's stone sill right at the top landing (leaves crimson wall, plaque & double-eave roof 100% crisp!)
    {
      cz: -181.6,
      cy: TERRACE3_Y + 7.0,
      cw: 12.2,
      ch: 4.6,
      texIdx: 3,
      baseX: 0.0,
      side: 0,
      spread: 0.0,
      lift: 1.8,
      density: 0.56,
      warm: 0.68,
      ceilingY: TERRACE3_Y + 9.2,
    },
    // Wide sunlit valley flank clouds cradling left & right canyon chasms outside |x| > 3.6m
    {
      cz: -175.2,
      cy: TERRACE3_Y + 4.4,
      cw: 24.0,
      ch: 11.0,
      texIdx: 2,
      baseX: -12.4,
      side: -1,
      spread: 6.4,
      lift: -1.4,
      density: 0.72,
      warm: 0.46,
      flank: true,
    },
    {
      cz: -175.6,
      cy: TERRACE3_Y + 4.5,
      cw: 24.0,
      ch: 11.0,
      texIdx: 3,
      baseX: 12.4,
      side: 1,
      spread: 6.4,
      lift: -1.4,
      density: 0.72,
      warm: 0.46,
      flank: true,
    },
    {
      cz: -177.5,
      cy: TERRACE4_Y - 1.1,
      cw: 26.0,
      ch: 11.6,
      texIdx: 1,
      baseX: -13.6,
      side: -1,
      spread: 7.4,
      lift: -2.0,
      density: 0.76,
      warm: 0.54,
      flank: true,
    },
    {
      cz: -177.9,
      cy: TERRACE4_Y - 1.0,
      cw: 26.0,
      ch: 11.6,
      texIdx: 0,
      baseX: 13.6,
      side: 1,
      spread: 7.4,
      lift: -2.0,
      density: 0.76,
      warm: 0.54,
      flank: true,
    },
    // Soft dawn clouds behind Santianmen (-183.4) cushioning transition to 1612M Summit
    {
      cz: -185.4,
      cy: TERRACE4_Y + 1.4,
      cw: 15.0,
      ch: 5.8,
      texIdx: 1,
      baseX: -2.2,
      side: -1,
      spread: 7.5,
      lift: 0.8,
      density: 0.46,
      warm: 0.66,
      ceilingY: TERRACE4_Y + 3.6,
    },
    {
      cz: -185.8,
      cy: TERRACE4_Y + 1.5,
      cw: 15.0,
      ch: 5.8,
      texIdx: 2,
      baseX: 2.2,
      side: 1,
      spread: 7.5,
      lift: 0.8,
      density: 0.46,
      warm: 0.66,
      ceilingY: TERRACE4_Y + 3.6,
    },
    {
      cz: -186.2,
      cy: TERRACE4_Y - 0.5,
      cw: 28.0,
      ch: 11.5,
      texIdx: 3,
      baseX: -14.6,
      side: -1,
      spread: 8.2,
      lift: -2.4,
      density: 0.78,
      warm: 0.64,
      flank: true,
    },
    {
      cz: -186.5,
      cy: TERRACE4_Y - 0.4,
      cw: 28.0,
      ch: 11.5,
      texIdx: 2,
      baseX: 14.6,
      side: 1,
      spread: 8.2,
      lift: -2.4,
      density: 0.78,
      warm: 0.64,
      flank: true,
    },
    {
      cz: -187.4,
      cy: TERRACE4_Y + 1.8,
      cw: 20.5,
      ch: 8.8,
      texIdx: 0,
      baseX: -8.2,
      side: -1,
      spread: 6.2,
      lift: -0.8,
      density: 0.62,
      warm: 0.74,
      flank: true,
    },
    {
      cz: -187.7,
      cy: TERRACE4_Y + 1.9,
      cw: 20.5,
      ch: 8.8,
      texIdx: 2,
      baseX: 8.2,
      side: 1,
      spread: 6.2,
      lift: -0.8,
      density: 0.62,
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
      ceilingY: vs.ceilingY ?? 999.0,
      clipRightX: vs.flank && vs.side < 0 ? -3.45 : 999.0,
      clipLeftX: vs.flank && vs.side > 0 ? 3.45 : -999.0,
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

    // Enable warm golden diagonal morning sunbeams across Three Heaven Gates (especially prominent at p=0.745!)
    const gateBayPresence =
      THREE.MathUtils.smoothstep(-camZ, 152.0, 163.5) *
      (1.0 - THREE.MathUtils.smoothstep(-camZ, 183.0, 192.0));
    const rayIntensity =
      lowTier || reducedMotion
        ? 0.0
        : Math.max(0.84 * gateBayPresence, 0.72 * mistGateMix, 0.48 * rimWarm + 0.28 * ridgeLit);

    gateRayMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
    gateRayMat.uniforms.uIntensity!.value = rayIntensity;
    const showRays = rayIntensity > 0.004 && camZ < -148.0 && camZ > -194.0;
    for (const ray of gateRayMeshes) ray.visible = showRays;

    for (const cur of gateMistCurtains) {
      cur.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      const distAhead = camZ - cur.z;
      const openVal =
        distAhead <= 1.0 ? 1.0 : 1.0 - THREE.MathUtils.smoothstep(distAhead, 1.0, 10.6);
      cur.mat.uniforms.uOpen!.value = openVal;
      cur.mat.uniforms.uDensity!.value = cur.baseDensity * (0.88 + 0.16 * mistGateMix);
      cur.mat.uniforms.uWarmGlow!.value = Math.max(
        cur.baseWarm * 0.58,
        cur.baseWarm * rimWarm + 0.26 * ridgeLit * openVal,
      );
      cur.mesh.position.x =
        cur.baseX +
        cur.side * openVal * cur.spread +
        Math.sin(t * 0.22 + cur.z) * 0.45 * driftScale;
      cur.mesh.position.y =
        cur.baseY + openVal * cur.lift + Math.cos(t * 0.18 + cur.z * 0.7) * 0.14 * driftScale;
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
