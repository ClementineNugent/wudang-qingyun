import * as THREE from 'three';
import { TERRACE4_Y as DEFAULT_TERRACE4_Y, type SummitDawnState } from '../../../topography';
import { onMingArchKitReady, swapGeometrySafe } from '../craft/ming-arch-kit';
import type { Acts34SharedCraft, DeferredTexOptions, PanoramicPhotoOptions } from './shared-craft';
import { createSummitCraneGeometries } from './summit-crane-geometry';
import { attachTianzhuGoldenHall3D, type SummitGoldenHallController } from './summit-golden-hall';

/**
 * acts34/act4-jinding.ts — Act 4 Tianzhu Golden Summit 360° Panoramic Sanctuary (1612M),
 * Swirling 3D Vertex-Displaced Dawn Cloud-Sea, 360° Song-Dynasty Horizon,
 * Celestial Taiji Light-Canopy, 136° Curved Real-Photo Sanctuary Arc,
 * and 7 Gliding Song-Ink Auspicious Cloud Cranes (金顶瑞鹤).
 *
 * All heavy Act 4 textures (/real_v3/rotunda_ancient_scroll_360.webp,
 * /gallery_real/jindian_2025_b.webp, /real_v7/photos/sunrise_wudang.webp,
 * /real_v7/photos/sunset_wudang_a.webp) are strictly deferred behind
 * idempotent ensureAct4AssetsLoaded() — ZERO cold-start network load!
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export type Act4FoleyHandler = (
  type: 'crane_call',
  opts?: { readonly pan?: number; readonly intensity?: number },
) => void;

export interface BuildAct4JindingOptions {
  readonly root: THREE.Object3D;
  readonly shared: Acts34SharedCraft;
  readonly TERRACE4_Y?: number;
  readonly STAIR3_Z1?: number;
  readonly interactables?: THREE.Object3D[];
  readonly onPlayFoley?: Act4FoleyHandler | null;
}

export interface Act4JindingUpdateOptions {
  readonly summitMix?: number;
  readonly currentP?: number;
  readonly inspectKind?: string | null;
  readonly dawn?: Pick<
    SummitDawnState,
    | 'coldMistMix'
    | 'cloudRimMix'
    | 'curtainUpperOpen'
    | 'curtainLowerOpen'
    | 'ridgeGlintMix'
    | 'hallBodyMix'
  > | null;
  readonly routeBodyLit?: number | null;
  readonly lowTier?: boolean;
  readonly reducedMotion?: boolean;
}

export interface Act4JindingController {
  readonly goldenHallGroup: THREE.Group;
  readonly goldenHallAnchor: THREE.Vector3;
  readonly summitGoldenHall: SummitGoldenHallController;
  readonly SUMMIT_CENTER_Z: number;
  readonly RIM_RADIUS: number;
  setFog(color?: THREE.Color | null): void;
  ensureAct4AssetsLoaded(): void;
  setFarHidden(): void;
  update(t: number, dt: number, camZ: number, options?: Act4JindingUpdateOptions): void;
}

interface DeferredTexBinding {
  readonly url: string;
  readonly opts: DeferredTexOptions;
  readonly mat: THREE.ShaderMaterial;
  readonly onLoad?: (tex: THREE.Texture) => void;
}

interface CurvedPanoramicPanel {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly hitMesh: THREE.Mesh | null;
  loaded: boolean;
  readonly texUrl: string;
}

interface CurvedPanoramicPanelOptions extends PanoramicPhotoOptions {
  readonly texUrl: string;
  readonly centerTheta: number;
  readonly arcRad: number;
  readonly height: number;
  readonly yCenter: number;
  readonly radiusOffset?: number;
  readonly renderOrder?: number;
  readonly clickableKind?: string | null;
  readonly hitHeight?: number | null;
  readonly hitYCenter?: number | null;
  readonly deferLoad?: boolean;
}

interface SummitCloudRingEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly baseAng: number;
  readonly rad: number;
}

interface CraneSpec {
  readonly cx: number;
  readonly rx: number;
  readonly rz: number;
  readonly cz: number;
  readonly yBase: number;
  readonly yAmp: number;
  readonly speed: number;
  readonly phase: number;
  readonly scale: number;
  readonly flap: number;
}

interface SummitCrane {
  readonly spec: CraneSpec;
  readonly grp: THREE.Group;
  readonly wingMat: THREE.ShaderMaterial;
  readonly idx: number;
}

export function buildAct4Jinding({
  root,
  shared,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
  STAIR3_Z1 = -184.0,
  interactables = [],
  onPlayFoley = null,
}: BuildAct4JindingOptions): Act4JindingController {
  const {
    stoneMat,
    baseFogColor,
    nanyanBasaltMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    loadDeferredTex,
    registerPuffUniform,
    registerCloudSeaUniform,
    ensureCloudFallbacksLoaded,
    ensureKarstTexturesLoaded,
    addSculptedKarstCrag,
    addBox,
    buildMinimalLantern,
    makePanoramicPhotoMat,
    makeRealCloudPuffMat,
  } = shared;

  const PASS_UV_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;

  const SUMMIT_CENTER_Z = -206.2;
  const RIM_RADIUS = 22.0;

  /* --------------------------------------------------------------------------
     4A. CARVED HANBAIYU WHITE-MARBLE SUMERU CIRCULAR RIM BALUSTRADES,
         CEREMONIAL AXIAL MIRROR-POOL STONE CURBS, PALACE LANTERNS & KARST
     -------------------------------------------------------------------------- */
  const summitRimGroup = new THREE.Group();
  summitRimGroup.name = 'SummitCircularRim';
  summitRimGroup.visible = false;
  root.add(summitRimGroup);

  // Deferred weathered Hanbaiyu white-marble PBR materials (zero cold-start downloads; hydrated inside ensureAct4AssetsLoaded)
  const marblePanelMat = new THREE.MeshStandardMaterial({
    color: 0xdad3c6,
    roughness: 0.8,
    metalness: 0.02,
    envMapIntensity: 0.42,
    normalScale: new THREE.Vector2(1.85, 1.85),
  });
  const marbleStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe0d9cc,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.42,
    normalScale: new THREE.Vector2(1.3, 1.3),
  });
  const marbleCurbMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b2a,
    roughness: 0.82,
    metalness: 0.05,
    envMapIntensity: 0.2,
    normalScale: new THREE.Vector2(1.25, 1.25),
  });
  const marbleCurbCapMat = new THREE.MeshStandardMaterial({
    color: 0x3b3a38,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.22,
    normalScale: new THREE.Vector2(1.15, 1.15),
  });
  const summitCragMat = new THREE.MeshStandardMaterial({
    color: 0x35302b,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.2,
    flatShading: true,
  });
  const marbleDeckMat = new THREE.MeshStandardMaterial({
    color: 0xd2cbc0,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.38,
    normalScale: new THREE.Vector2(1.1, 1.1),
  });

  const rimSegs = 48;
  const rimAngles: number[] = [];
  const postIdxSet = new Set<number>();
  for (let i = 0; i < rimSegs; i++) {
    const aMid = ((i + 0.5) / rimSegs) * Math.PI * 2;
    // Leave clean 7.6m entry opening on south side (+Z) connecting from Three-Heaven-Gates steps
    if (Math.cos(aMid) > 0.945 && Math.abs(Math.sin(aMid)) < 0.24) continue;
    // Leave clean northern arrival opening (-Z) where the 3D Golden Hall marble terrace & Danbi stairs dock flush!
    if (Math.cos(aMid) < -0.972 && Math.abs(Math.sin(aMid)) < 0.235) continue;
    rimAngles.push(aMid);
    postIdxSet.add(i % rimSegs);
    postIdxSet.add((i + 1) % rimSegs);
  }
  const rimPostAngles = Array.from(postIdxSet).map((idx) => (idx / rimSegs) * Math.PI * 2);

  // Exact non-overlapping chord length + InstancedMesh batching (carved Sumeru sill + relief panel + handrail + lotus posts!)
  const rimSegLen = 2 * RIM_RADIUS * Math.sin(Math.PI / rimSegs) - 0.004;
  const postW = 0.24;
  const bayInnerLen = Math.max(0.4, rimSegLen - postW * 0.92);

  const instRimSkirt = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen - 0.004, 0.78, 0.48),
    nanyanBasaltMat,
    rimAngles.length,
  );
  const instRimSill = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen, 0.22, 0.38),
    marbleStoneMat,
    rimAngles.length,
  );
  const instRimPanel = new THREE.InstancedMesh(
    new THREE.BoxGeometry(bayInnerLen, 0.52, 0.14),
    marblePanelMat,
    rimAngles.length,
  );
  const instRimRail = new THREE.InstancedMesh(
    new THREE.BoxGeometry(bayInnerLen + 0.04, 0.1, 0.26),
    marbleStoneMat,
    rimAngles.length,
  );
  const instRimPost = new THREE.InstancedMesh(
    new THREE.BoxGeometry(postW, 0.94, postW),
    marbleStoneMat,
    rimPostAngles.length,
  );
  const instRimPostCap = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.29, 0.06, 0.29),
    marbleStoneMat,
    rimPostAngles.length,
  );
  const instRimFinial = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.036, 0.098, 0.22, 8),
    marbleStoneMat,
    rimPostAngles.length,
  );

  const _rimDummy = new THREE.Object3D();
  rimAngles.forEach((aMid, idx) => {
    const px = Math.sin(aMid) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * RIM_RADIUS;
    _rimDummy.rotation.set(0, aMid, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y - 0.38, pz);
    _rimDummy.updateMatrix();
    instRimSkirt.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.11, pz);
    _rimDummy.updateMatrix();
    instRimSill.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.48, pz);
    _rimDummy.updateMatrix();
    instRimPanel.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.78, pz);
    _rimDummy.updateMatrix();
    instRimRail.setMatrixAt(idx, _rimDummy.matrix);
  });
  rimPostAngles.forEach((ang, idx) => {
    const px = Math.sin(ang) * RIM_RADIUS;
    const pz = SUMMIT_CENTER_Z + Math.cos(ang) * RIM_RADIUS;
    _rimDummy.rotation.set(0, ang, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y + 0.47, pz);
    _rimDummy.updateMatrix();
    instRimPost.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 0.97, pz);
    _rimDummy.updateMatrix();
    instRimPostCap.setMatrixAt(idx, _rimDummy.matrix);
    _rimDummy.position.set(px, TERRACE4_Y + 1.11, pz);
    _rimDummy.updateMatrix();
    instRimFinial.setMatrixAt(idx, _rimDummy.matrix);
  });
  instRimSkirt.instanceMatrix.needsUpdate = true;
  instRimSill.instanceMatrix.needsUpdate = true;
  instRimPanel.instanceMatrix.needsUpdate = true;
  instRimRail.instanceMatrix.needsUpdate = true;
  instRimPost.instanceMatrix.needsUpdate = true;
  instRimPostCap.instanceMatrix.needsUpdate = true;
  instRimFinial.instanceMatrix.needsUpdate = true;
  summitRimGroup.add(
    instRimSkirt,
    instRimSill,
    instRimPanel,
    instRimRail,
    instRimPost,
    instRimPostCap,
    instRimFinial,
  );

  // Upgrade every circular balustrade finial to sculpted Ming lotus-bud finial when shared arch kit loads
  onMingArchKitReady((kit) => {
    swapGeometrySafe(instRimFinial, kit.lotusFinial);
    rimPostAngles.forEach((ang, idx) => {
      const px = Math.sin(ang) * RIM_RADIUS;
      const pz = SUMMIT_CENTER_Z + Math.cos(ang) * RIM_RADIUS;
      _rimDummy.rotation.set(0, ang, 0);
      _rimDummy.scale.setScalar(1.05);
      _rimDummy.position.set(px, TERRACE4_Y + 0.99, pz);
      _rimDummy.updateMatrix();
      instRimFinial.setMatrixAt(idx, _rimDummy.matrix);
    });
    instRimFinial.instanceMatrix.needsUpdate = true;
  });

  // Northern Hanbaiyu White-Marble Arrival Terrace Apron seamlessly linking the circular rim & axial curbs to the Golden Hall pedestal
  addBox(summitRimGroup, 11.4, 0.24, 3.6, marbleDeckMat, 0.0, TERRACE4_Y - 0.08, -228.8);
  addBox(summitRimGroup, 11.6, 0.14, 0.34, marbleStoneMat, 0.0, TERRACE4_Y + 0.04, -227.15);

  // Ceremonial Weathered Bluestone Axial Mirror-Pool Curbs framing the Golden Hall's golden water reflection axis
  const axisCurbZ0 = -186.2;
  const axisCurbZ1 = -227.2;
  const axisCurbLen = Math.abs(axisCurbZ1 - axisCurbZ0);
  const axisCurbMidZ = (axisCurbZ0 + axisCurbZ1) * 0.5;
  for (const sd of [-1, 1] as const) {
    const cx = sd * 3.82;
    addBox(
      summitRimGroup,
      0.34,
      0.11,
      axisCurbLen,
      marbleCurbMat,
      cx,
      TERRACE4_Y + 0.015,
      axisCurbMidZ,
    );
    addBox(
      summitRimGroup,
      0.38,
      0.032,
      axisCurbLen,
      marbleCurbCapMat,
      cx,
      TERRACE4_Y + 0.075,
      axisCurbMidZ,
    );
  }

  // Ceremonial Flared Summit Entry Wings connecting Stairway 3 top newels into the circular Hanbaiyu rim
  addBox(
    summitRimGroup,
    6.32,
    0.24,
    0.92,
    marbleDeckMat,
    0.0,
    TERRACE4_Y - 0.105,
    STAIR3_Z1 - 0.42,
  );
  addBox(
    summitRimGroup,
    5.84,
    0.05,
    0.16,
    marbleStoneMat,
    0.0,
    TERRACE4_Y + 0.02,
    STAIR3_Z1 - 0.87,
  );

  const rimGapAngle = (2.0 / rimSegs) * Math.PI * 2;
  const rimEndX = Math.sin(rimGapAngle) * RIM_RADIUS;
  const rimEndZ = SUMMIT_CENTER_Z + Math.cos(rimGapAngle) * RIM_RADIUS;
  for (const sd of [-1, 1] as const) {
    const x0 = sd * 2.92;
    const z0 = STAIR3_Z1 - 0.04;
    const x1 = sd * rimEndX;
    const z1 = rimEndZ;
    const wingLen = Math.hypot(x1 - x0, z1 - z0) + 0.28;
    const wingMidX = (x0 + x1) * 0.5;
    const wingMidZ = (z0 + z1) * 0.5;
    const wingRotY = Math.atan2(x1 - x0, z1 - z0);

    // Solid bluestone/marble triangular deck slab starting strictly outside summitEntryApron (|x| >= 3.16)
    const fillShape = new THREE.Shape();
    fillShape.moveTo(sd * 3.16, -STAIR3_Z1 + 0.04);
    fillShape.lineTo(sd * (rimEndX + 0.12), -rimEndZ);
    const arcSteps = 5;
    for (let ai = 0; ai <= arcSteps; ai++) {
      const xArc = THREE.MathUtils.lerp(rimEndX + 0.04, 3.16, ai / arcSteps);
      const zArc =
        SUMMIT_CENTER_Z +
        Math.sqrt(Math.max(1.0, (RIM_RADIUS - 0.12) * (RIM_RADIUS - 0.12) - xArc * xArc));
      fillShape.lineTo(sd * xArc, -zArc);
    }
    fillShape.closePath();
    const fillGeo = new THREE.ExtrudeGeometry(fillShape, { depth: 0.24, bevelEnabled: false });
    fillGeo.rotateX(-Math.PI / 2);
    const fillDeck = new THREE.Mesh(fillGeo, stoneMat);
    fillDeck.position.set(0, TERRACE4_Y - 0.232, 0);
    summitRimGroup.add(fillDeck);

    addBox(
      summitRimGroup,
      0.46,
      0.78,
      wingLen + 0.04,
      nanyanBasaltMat,
      wingMidX,
      TERRACE4_Y - 0.38,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.38,
      0.22,
      wingLen,
      marbleStoneMat,
      wingMidX,
      TERRACE4_Y + 0.11,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.16,
      0.52,
      wingLen - 0.24,
      marblePanelMat,
      wingMidX,
      TERRACE4_Y + 0.48,
      wingMidZ,
      { rotY: wingRotY },
    );
    addBox(
      summitRimGroup,
      0.26,
      0.1,
      wingLen,
      marbleStoneMat,
      wingMidX,
      TERRACE4_Y + 0.78,
      wingMidZ,
      { rotY: wingRotY },
    );
    // Corner terminal Hanbaiyu post cleanly anchoring where the flared entry wing meets the circular rim
    addBox(summitRimGroup, 0.36, 1.0, 0.36, marbleStoneMat, x1, TERRACE4_Y + 0.5, z1);
    addBox(summitRimGroup, 0.42, 0.07, 0.42, marbleStoneMat, x1, TERRACE4_Y + 1.03, z1);
  }

  // Sculpted Tianzhu Peak Rocky Cliff Massif cradling Terrace 4's circular summit rim
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    if (Math.cos(a) > 0.82 && Math.abs(Math.sin(a)) < 0.56) continue;
    const radSpan = Math.cos(a) > 0.45 ? 3.1 : 4.2;
    addSculptedKarstCrag(summitRimGroup, {
      cx: Math.sin(a) * (RIM_RADIUS - 2.2),
      cz: SUMMIT_CENTER_Z + Math.cos(a) * (RIM_RADIUS - 2.2),
      rx: radSpan,
      rz: radSpan,
      yTop: TERRACE4_Y - 0.82,
      yBot: TERRACE4_Y - 8.6,
      segs: 24,
      tiers: 10,
      seed: 90.0 + k * 2.3,
      taperPow: 1.24,
      rectPow: 1.65,
    });
  }

  // Warm glowing bronze-and-amber summit palace lanterns symmetrically framing Shot A & Shot B balustrades
  const lanternGlowHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.92 + 0.08 * sin(uTime * 2.6);
        float a = (exp(-r2 * 5.4) * 0.58 + exp(-r2 * 1.9) * 0.22) * (1.0 - smoothstep(0.45, 1.0, r2)) * flick;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.98, 0.52, 0.14), vec3(1.16, 0.86, 0.42), exp(-r2 * 6.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.62));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  for (const deg of [45, 151, 209, 315] as const) {
    const rad = (deg * Math.PI) / 180;
    const lx = Math.sin(rad) * (RIM_RADIUS - 0.58);
    const lz = SUMMIT_CENTER_Z + Math.cos(rad) * (RIM_RADIUS - 0.58);
    // Low carved marble pedestal grounding each bronze summit lantern cleanly beside the balustrade
    addBox(summitRimGroup, 0.32, 0.24, 0.32, marbleStoneMat, lx, TERRACE4_Y + 0.12, lz);
    buildMinimalLantern(lx, TERRACE4_Y + 0.22, lz, 1.02, true, 0, summitRimGroup);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), lanternGlowHaloMat);
    halo.position.set(lx, TERRACE4_Y + 1.44, lz);
    halo.lookAt(0, TERRACE4_Y + 1.85, SUMMIT_CENTER_Z + 8.0);
    halo.renderOrder = 4;
    summitRimGroup.add(halo);
  }
  // Twin dark weathered Tianzhu Peak basalt rock crags grounding the Golden Hall's white-marble pedestal flanks (warm dark granite, ZERO cyan cliff tint!)
  const cragStartIdx = summitRimGroup.children.length;
  for (const sd of [-1, 1] as const) {
    addSculptedKarstCrag(summitRimGroup, {
      cx: sd * 6.9,
      cz: -232.8,
      rx: 2.75,
      rz: 2.35,
      yTop: TERRACE4_Y + 0.56,
      yBot: TERRACE4_Y - 7.8,
      segs: 16,
      tiers: 9,
      seed: 142.0 + sd * 5.7,
      taperPow: 1.18,
      rectPow: 1.7,
    });
  }
  for (let ci = cragStartIdx; ci < summitRimGroup.children.length; ci++) {
    const cragObj = summitRimGroup.children[ci];
    if (cragObj instanceof THREE.Mesh) {
      cragObj.material = summitCragMat;
    }
  }

  /* --------------------------------------------------------------------------
     4B. 360° 3D VERTEX-DISPLACED DAWN CLOUD-SEA + CLOUD RING + DAWN HALO
     -------------------------------------------------------------------------- */
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uMap: { value: realCloudSeaTex },
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
      uWarmMix: { value: 0.0 },
      uRimWarm: { value: 0.0 },
      uFogColor: { value: baseFogColor.clone() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      float waveHeight(vec2 q, float t) {
        float w1 = sin(q.x * 0.052 + t * 0.28) * cos(q.y * 0.048 - t * 0.22);
        float w2 = sin((q.x * 0.092 - q.y * 0.074) + t * 0.36) * 0.55;
        float w3 = cos((q.x * 0.145 + q.y * 0.125) - t * 0.44) * 0.28;
        return (w1 + w2 + w3);
      }

      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length((uv - 0.5) * 2.0);
        // Keep cloud swells smoothly flat right inside the sanctuary rim (r < 0.18) and outer fade (r > 0.95)
        float ampMask = smoothstep(0.14, 0.32, r) * (1.0 - smoothstep(0.76, 1.0, r));
        float h0 = waveHeight(p.xy, uTime);
        float eps = 1.6;
        float hx = waveHeight(p.xy + vec2(eps, 0.0), uTime);
        float hy = waveHeight(p.xy + vec2(0.0, eps), uTime);
        float amp = 1.85 * ampMask;
        p.z += h0 * amp; // plane rotated -PI/2 around X -> local +Z displaces world +Y!

        // Analytical displaced cloud-billow normal in world space
        float dX = ((hx - h0) / eps) * amp;
        float dZ = -((hy - h0) / eps) * amp;
        vBillowN = normalize(vec3(-dX, 1.0, -dZ));
        vCrest = clamp(h0 * 0.42 + 0.5, 0.0, 1.0);

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uSummitMix;
      uniform float uWarmMix;
      uniform float uRimWarm;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vBillowN;
      varying float vCrest;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        // Dual-layer real photographic billowing cloud-sea combined with true 3D vertex wave relief!
        vec2 uv1 = vW.xz * 0.013 + vec2(uTime * 0.006, -uTime * 0.004);
        vec2 uv2 = vW.xz * 0.025 - vec2(uTime * 0.004, uTime * 0.005);
        float c1 = texture2D(uMap, uv1).r;
        float c2 = texture2D(uMap, uv2).r;
        float texBillow = smoothstep(0.28, 0.85, c1 * 0.65 + c2 * 0.35);
        float billows = clamp(mix(texBillow, vCrest, 0.38), 0.0, 1.0);

        // Directional golden dawn sun scattering across the 3D displaced cloud ridges:
        vec3 sunDir = normalize(vec3(-0.22, 0.42, -0.88));
        float sunFace = clamp(dot(normalize(vBillowN), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sunAngle = clamp((-centered.y + 0.64) * 0.76, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.24, 0.30, 0.40), vec3(0.42, 0.32, 0.34), uWarmMix);
        vec3 pillowCol = mix(vec3(0.86, 0.88, 0.92), vec3(1.06, 0.88, 0.64), uWarmMix);
        vec3 col = mix(troughCol, pillowCol, clamp(billows * (0.68 + 0.46 * sunFace), 0.0, 1.0));
        // Radiant sunlit golden-apricot rim grazing the 3D wave crests toward dawn (-Z)
        col += vec3(0.44, 0.24, 0.07) * sunAngle * billows * sunFace * max(uWarmMix, uRimWarm * 0.78);

        float innerFade = smoothstep(0.12, 0.24, r);
        float outerFade = 1.0 - smoothstep(0.58, 0.98, r);
        // Smooth analytical Stairway 3 corridor clearance so billowing cloud-sea hugs the flanks without hard tread Z-cuts!
        float inStairZ = smoothstep(-186.5, -183.5, vW.z) * (1.0 - smoothstep(-161.5, -157.5, vW.z));
        float stairCorridorClear = 1.0 - inStairZ * (1.0 - smoothstep(3.2, 7.2, abs(vW.x)));
        float reveal = smoothstep(0.02, 0.58, uSummitMix);
        float a = innerFade * outerFade * stairCorridorClear * (0.56 + 0.42 * billows) * reveal;
        if (a < 0.005) discard;
        vec3 horizonTint = mix(uFogColor, vec3(0.92, 0.72, 0.50), uWarmMix * 0.58);
        col = mix(col, horizonTint, smoothstep(0.64, 0.98, r) * 0.44);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  registerCloudSeaUniform(cloudSeaMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 96, 96), cloudSeaMat);
  cloudSeaMesh.rotation.x = -Math.PI / 2;
  cloudSeaMesh.position.set(0, TERRACE4_Y - 5.2, SUMMIT_CENTER_Z);
  cloudSeaMesh.visible = false;
  root.add(cloudSeaMesh);

  // Backlit volumetric dawn-cloud ring hugging the 1612m summit rim (low cloud-sea puffs + flanking sunrise cumulus)
  const summitCloudRing: SummitCloudRingEntry[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.42;
    const rad = RIM_RADIUS + 12.0;
    const tex = puffTexs[i % Math.max(1, puffTexs.length)] ?? photoFallbackTex;
    const mat = makeRealCloudPuffMat(tex, { baseOpacity: 0.64, warmDawn: 0.92 });
    registerPuffUniform(i, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(32.0, 11.5), mat);
    mesh.position.set(
      Math.sin(ang) * rad,
      TERRACE4_Y - 0.5 + (i % 2) * 1.4,
      SUMMIT_CENTER_Z + Math.cos(ang) * rad,
    );
    mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
    mesh.visible = false;
    root.add(mesh);
    summitCloudRing.push({ mesh, mat, baseAng: ang, rad });
  }

  // Linear-Space Calibrated Painterly Golden-Dawn Sky & Sculpted Volumetric Cumulus Cloud Canopy (ZERO center seam!)
  const summitSkyCloudsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uWarmMix: { value: 0 },
      uSummitMix: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWarmMix;
      uniform float uSummitMix;
      varying vec3 vDir;

      float scHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float scNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x),
          mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float scFbm(vec2 p) {
        float v = 0.50 * scNoise(p);
        p = mat2(0.80, -0.60, 0.60, 0.80) * p * 2.06 + vec2(3.1, 1.7);
        v += 0.27 * scNoise(p);
        p = mat2(0.84, 0.54, -0.54, 0.84) * p * 2.10 + vec2(7.4, 4.2);
        v += 0.14 * scNoise(p);
        p = mat2(0.76, -0.65, 0.65, 0.76) * p * 2.14 + vec2(1.9, 6.3);
        v += 0.09 * scNoise(p);
        return v;
      }

      void main() {
        float env = smoothstep(0.04, 0.52, uSummitMix);
        if (env < 0.005) discard;
        float h = clamp(vDir.y, 0.0, 1.0);
        if (h < 0.005) discard;
        float az = atan(vDir.x, -vDir.z); // 0 = north directly behind Golden Hall & Xuanwu
        float forwardMask = smoothstep(-0.30, 0.35, -vDir.z);

        // TRUE LINEAR-SPACE dawn sky palette (prevents gamma-washed milky beige!):
        // Deep serene cerulean-twilight upper zenith -> rich dusty rose-peach mid sky -> radiant golden-apricot sunrise horizon!
        vec3 zenithCol  = mix(vec3(0.09, 0.18, 0.36), vec3(0.11, 0.19, 0.34), uWarmMix);
        vec3 upperRose  = mix(vec3(0.24, 0.26, 0.36), vec3(0.32, 0.21, 0.22), uWarmMix);
        vec3 peachBand  = mix(vec3(0.42, 0.42, 0.46), vec3(0.76, 0.39, 0.18), uWarmMix);
        vec3 sunHorCol  = mix(vec3(0.56, 0.54, 0.52), vec3(1.18, 0.62, 0.22), uWarmMix);

        vec3 skyGrad = mix(sunHorCol, peachBand, smoothstep(0.02, 0.18, h));
        skyGrad = mix(skyGrad, upperRose, smoothstep(0.16, 0.38, h));
        skyGrad = mix(skyGrad, zenithCol, smoothstep(0.32, 0.66, h));

        // Subtle serene slate-rose atmospheric pocket directly behind Xuanwu so ivory-gold Xuanwu pops with dramatic figure-ground contrast!
        float xuanwuPocket = exp(-((az * az) * 3.8 + ((h - 0.27) * (h - 0.27)) * 22.0));
        skyGrad = mix(skyGrad, vec3(0.22, 0.17, 0.22), xuanwuPocket * 0.38 * uWarmMix);

        // Seamless continuous cloud UV (ZERO sign(az) center seam!): sculpted cumulus cloud banks flanking left & right sky!
        vec2 cUv = vec2(vDir.x * 3.2 + uTime * 0.005, h * 5.8);
        vec2 cWarp = vec2(scFbm(cUv * 1.25 + vec2(1.4, 2.8)) - 0.5, scFbm(cUv * 1.25 + vec2(5.2, 0.9)) - 0.5);
        float cDensity = scFbm(cUv + cWarp * 0.72);
        float cDetail = scFbm(cUv * 2.4 - cWarp * 0.45);
        float puffField = cDensity * 0.72 + cDetail * 0.28;

        float flankWeight = 0.48 + 0.52 * smoothstep(0.12, 0.52, abs(vDir.x));
        float cloudBandY = smoothstep(0.05, 0.16, h) * (1.0 - smoothstep(0.46, 0.78, h));
        float cloudMask = smoothstep(0.32, 0.68, puffField * (0.78 + 0.38 * flankWeight)) * cloudBandY;

        // Smooth continuous directional self-shadowing vector toward sunrise core (0, 0.09) — ZERO center discontinuity!
        vec2 toSun = vec2(-vDir.x, 0.09 - h);
        float sunDist = length(vec2(vDir.x * 1.35, (h - 0.10) * 1.9));
        vec2 sunStep = (toSun / max(length(toSun), 0.12)) * 0.18;
        float cTowardSun = scFbm((cUv + sunStep) + cWarp * 0.72);
        float selfLit = clamp((cDensity - cTowardSun) * 2.8 + 0.44, 0.0, 1.0);
        float sunProximity = exp(-sunDist * sunDist * 1.75);

        // Rich linear-space rose-mauve cloud shadows + warm apricot-gold sunlit cumulus undersides!
        vec3 cloudBelly = mix(vec3(0.14, 0.16, 0.22), vec3(0.14, 0.09, 0.12), uWarmMix);
        vec3 cloudMid   = mix(vec3(0.36, 0.36, 0.40), vec3(0.52, 0.27, 0.19), uWarmMix);
        vec3 cloudRim   = mix(vec3(0.68, 0.66, 0.64), vec3(1.24, 0.64, 0.20), uWarmMix);
        vec3 cloudCol = mix(cloudBelly, cloudMid, smoothstep(0.16, 0.68, selfLit));
        float rimWeight = clamp(sunProximity * (0.48 + 0.52 * selfLit) + (1.0 - smoothstep(0.08, 0.34, h)) * 0.34, 0.0, 1.0);
        cloudCol = mix(cloudCol, cloudRim, rimWeight * (0.45 + 0.55 * (1.0 - smoothstep(0.45, 0.78, cDensity))));

        vec3 finalCol = mix(skyGrad, cloudCol, cloudMask * 0.90);
        float horizonFade = smoothstep(0.005, 0.075, h) * (1.0 - smoothstep(0.76, 0.96, h));
        float alpha = clamp((0.86 + 0.12 * cloudMask) * horizonFade * forwardMask * env, 0.0, 0.95);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const summitSkyCloudsDome = new THREE.Mesh(
    new THREE.SphereGeometry(118.0, 48, 24),
    summitSkyCloudsMat,
  );
  summitSkyCloudsDome.position.set(0, TERRACE4_Y - 2.0, SUMMIT_CENTER_Z);
  summitSkyCloudsDome.renderOrder = 0;
  summitSkyCloudsDome.visible = false;
  root.add(summitSkyCloudsDome);

  // Subtle backlit photographic cumulus accent puffs flanking the left/right mid-sky (true linear-space contrast!)
  const upperSkyClouds: Array<{
    readonly mesh: THREE.Mesh;
    readonly mat: THREE.ShaderMaterial;
    readonly baseX: number;
    readonly phase: number;
    readonly baseOp: number;
  }> = [];
  const upperCloudSpecs = [
    {
      x: -32.0,
      y: TERRACE4_Y + 18.0,
      z: -252.0,
      w: 54.0,
      h: 24.0,
      op: 0.52,
      texIdx: 0,
      phase: 0.3,
    },
    { x: 33.0, y: TERRACE4_Y + 17.0, z: -253.0, w: 56.0, h: 24.0, op: 0.52, texIdx: 1, phase: 1.9 },
  ] as const;
  for (const uc of upperCloudSpecs) {
    const tex = puffTexs[uc.texIdx % Math.max(1, puffTexs.length)] ?? photoFallbackTex;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uWarm: { value: 0.85 },
      },
      vertexShader: PASS_UV_VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uWarm;
        varying vec2 vUv;
        void main() {
          if (uOpacity < 0.006) discard;
          vec4 s = texture2D(uMap, vUv);
          if (s.a < 0.02) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c * vec2(1.04, 1.18), c * vec2(1.04, 1.18));
          float soft = 1.0 - smoothstep(0.16, 0.96, r2);
          float sunEdge = smoothstep(0.10, 0.88, 1.0 - vUv.y * 0.78);
          float puffLuma = dot(s.rgb, vec3(0.299, 0.587, 0.114));
          vec3 shadowCloud = mix(vec3(0.14, 0.16, 0.20), vec3(0.16, 0.10, 0.12), uWarm);
          vec3 litCloud = mix(vec3(0.62, 0.60, 0.58), vec3(1.08, 0.56, 0.20), uWarm);
          vec3 col = mix(shadowCloud, litCloud, clamp(puffLuma * 0.55 + sunEdge * 0.50, 0.0, 1.0));
          float a = clamp(s.a * soft * uOpacity, 0.0, 0.62);
          if (a < 0.008) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    registerPuffUniform(uc.texIdx, mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(uc.w, uc.h), mat);
    mesh.position.set(uc.x, uc.y, uc.z);
    mesh.renderOrder = 1;
    mesh.visible = false;
    root.add(mesh);
    upperSkyClouds.push({ mesh, mat, baseX: uc.x, phase: uc.phase, baseOp: uc.op });
  }

  // Crisp Golden Sunrise Corona & Distinct Diagonal Volumetric Crepuscular God-Rays radiating behind the Golden Hall
  const dawnHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 origin = vec2(0.49, 0.21);
        vec2 d = (vUv - origin) * vec2(1.70, 1.32);
        float r2 = dot(d, d);
        float r = sqrt(r2);
        if (r > 1.05) discard;
        float ang = r > 1e-4 ? atan(d.y, d.x) : 0.0;

        // Focused radiant golden sunrise burst right behind Golden Hall lower/upper eaves
        float coreGlow = exp(-r2 * 16.0) * 0.78;
        float midScatter = exp(-r2 * 5.0) * 0.34;

        // Crisp golden crepuscular sunbeam shafts fanning out diagonally through the morning clouds
        float b1 = 0.5 + 0.5 * sin(ang * 11.0 + 0.55 + uTime * 0.04);
        float b2 = 0.5 + 0.5 * sin(ang * 19.0 - 1.35 - uTime * 0.03);
        float b3 = 0.5 + 0.5 * cos(ang * 7.0 + 0.2);
        float rayShape = (b1 * b1 * b1 * 0.58 + b2 * b2 * b2 * 0.24 + b3 * b3 * 0.18);
        float diagAccent = 0.48 + 0.52 * smoothstep(0.10, 0.50, abs(d.x));
        float rays = rayShape * diagAccent
                   * smoothstep(0.035, 0.14, r)
                   * (1.0 - smoothstep(0.30, 0.96, r))
                   * smoothstep(-0.20, 0.14, d.y + 0.08);

        float shimmer = 0.95 + 0.05 * sin(uTime * 0.36);
        float radialMask = 1.0 - smoothstep(0.58, 1.0, r);
        float env = smoothstep(0.02, 0.50, uSummitMix);
        float intensity = (coreGlow + midScatter + rays * 0.68) * shimmer * radialMask * env;

        vec3 rayCol = vec3(1.12, 0.58, 0.15);
        vec3 coreCol = vec3(1.36, 0.88, 0.38);
        vec3 col = mix(rayCol, coreCol, clamp(exp(-r2 * 8.5), 0.0, 1.0));

        float alpha = clamp(intensity * 0.94, 0.0, 0.74);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(138, 62), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 13.8, -254.0);
  dawnHalo.renderOrder = 1;
  dawnHalo.visible = false;
  root.add(dawnHalo);

  // Real Photographic Layered Wudang Karst Mountain Peaks + Sunlit Golden Valley Sea of Clouds encircling the 1612m horizon!
  const summitPeaksMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uLoaded: { value: 0.0 },
      uTime: { value: 0 },
      uWarmMix: { value: 0 },
      uSummitMix: { value: 0 },
      uFogColor: { value: baseFogColor.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalDir;
      void main() {
        vUv = uv;
        vLocalDir = normalize(vec3(position.x, 0.0, position.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uLoaded;
      uniform float uTime;
      uniform float uWarmMix;
      uniform float uSummitMix;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vLocalDir;

      void main() {
        float vis = smoothstep(0.04, 0.48, uSummitMix);
        if (vis < 0.005 || uLoaded < 0.5) discard;
        float az = atan(vLocalDir.x, -vLocalDir.z); // 0 = directly north behind Golden Hall
        float y = vUv.y;

        // Organic asymmetric rolling mountain sampling inside clean peak slice [0.56 .. 0.94] (ZERO mirrored diamond & ZERO vertical building edge!)
        float wave1 = 0.5 - 0.5 * cos(az * 2.15 + 0.65);
        float wave2 = 0.5 - 0.5 * cos(az * 1.48 - 1.15);
        float texU = mix(0.56, 0.94, wave1);
        // Dip mountains subtly behind the central Golden Hall axis so sunrise & hall breathe cleanly, rising organically on left & right!
        float flankLift = mix(0.26, 0.04, smoothstep(0.14, 0.54, abs(az)));
        float asymLift = 0.045 * sin(az * 2.4 + 0.4);
        float texV = clamp(y * 1.08 + flankLift + asymLift, 0.01, 0.99);
        vec4 pk = texture2D(uMap, vec2(texU, texV));
        // Secondary distant misty ridge layer with independent phase for organic multi-depth Wudang mountain parallax
        float texU2 = mix(0.57, 0.93, wave2);
        float texV2 = clamp(y * 0.92 + 0.06 + flankLift * 0.52 - asymLift * 0.6, 0.01, 0.99);
        vec4 pkFar = texture2D(uMap, vec2(texU2, texV2));

        // Linear-space golden-hour Wudang mountain palette: warm misty sage-slate foreground ridges & dusty rose-gold distant peaks!
        float lumNear = dot(pk.rgb, vec3(0.30, 0.58, 0.12));
        float lumFar = dot(pkFar.rgb, vec3(0.30, 0.58, 0.12));
        vec3 nearCol = mix(vec3(0.055, 0.075, 0.075), vec3(0.22, 0.18, 0.14), smoothstep(0.06, 0.68, lumNear));
        nearCol = mix(nearCol, pk.rgb * vec3(0.52, 0.42, 0.32), 0.40);
        vec3 farCol = mix(vec3(0.20, 0.15, 0.17), vec3(0.52, 0.33, 0.22), smoothstep(0.08, 0.72, lumFar));

        // Sunlit warm golden rim light kissing ridge silhouettes facing the central sunrise
        float sunSide = exp(-az * az * 1.8);
        nearCol += vec3(0.36, 0.19, 0.06) * smoothstep(0.22, 0.78, lumNear) * (0.35 + 0.65 * sunSide) * uWarmMix;
        farCol  += vec3(0.44, 0.24, 0.08) * (0.4 + 0.6 * sunSide) * uWarmMix;

        float aFar = pkFar.a * 0.68;
        float aNear = pk.a * 0.96;
        vec3 col = mix(farCol, nearCol, clamp(aNear, 0.0, 1.0));
        float alpha = max(aFar, aNear);

        // Luminous billowing golden-cream valley sea-of-clouds rolling along the lower mountain bases!
        float wisp = 0.5 + 0.5 * sin(az * 8.0 + uTime * 0.10 + y * 10.0) * cos(az * 13.0 - uTime * 0.07);
        float valleyMist = 1.0 - smoothstep(0.10, 0.36 + 0.07 * wisp, y);
        vec3 mistGold = mix(uFogColor * 0.68, vec3(0.84, 0.54, 0.28), uWarmMix * 0.88);
        col = mix(col, mistGold, valleyMist * (0.72 + 0.20 * wisp));
        alpha = max(alpha, valleyMist * (0.64 + 0.24 * wisp));

        float botFade = smoothstep(0.0, 0.08, y);
        float topFade = 1.0 - smoothstep(0.86, 0.99, y);
        alpha *= botFade * topFade * vis * 0.96;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(summitPeaksMat);
  const summitPeakHorizon = new THREE.Mesh(
    new THREE.CylinderGeometry(74.0, 74.0, 30.0, 96, 1, true),
    summitPeaksMat,
  );
  summitPeakHorizon.position.set(0, TERRACE4_Y + 5.8, SUMMIT_CENTER_Z);
  summitPeakHorizon.renderOrder = 1;
  summitPeakHorizon.visible = false;
  root.add(summitPeakHorizon);

  /* --------------------------------------------------------------------------
     4C. 360° OUTER SONG-DYNASTY GOLDEN HORIZON + CELESTIAL TAIJI SKY-CANOPY
         + SEAMLESS 136° CURVED REAL-PHOTO GOLDEN SUMMIT SANCTUARY ARC
     -------------------------------------------------------------------------- */
  const act4DeferredTexBindings: DeferredTexBinding[] = [];

  // Outer 360° Continuous Song-Dynasty Panoramic Mountain Horizon (《千里江山图》 Public Domain)
  const outerScrollMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uFogColor: { value: baseFogColor.clone() },
      uSummitMix: { value: 0.0 },
    },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec3 tx = texture2D(uMap, vec2(vUv.x, vUv.y)).rgb;
        float lum = dot(tx, vec3(0.299, 0.587, 0.114));
        vec3 gilded = mix(vec3(lum) * vec3(0.95, 0.88, 0.76), tx * vec3(1.06, 0.96, 0.80), 0.72);
        vec3 col = mix(gilded, uFogColor, 0.28);
        float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float a = vFade * smoothstep(0.04, 0.62, uSummitMix) * 0.68;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(outerScrollMat);
  let outerScrollLoaded = false;
  act4DeferredTexBindings.push({
    url: '/real_v3/rotunda_ancient_scroll_360.webp',
    opts: { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping },
    mat: outerScrollMat,
    onLoad: () => {
      outerScrollLoaded = true;
    },
  });

  const outerHorizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(54.0, 54.0, 22.0, 72, 1, true),
    outerScrollMat,
  );
  outerHorizonRing.position.set(0, TERRACE4_Y + 6.8, SUMMIT_CENTER_Z);
  outerHorizonRing.visible = false;
  root.add(outerHorizonRing);

  // Celestial Overhead Rotating Golden Taiji & Bagua Astronomical Light-Halo
  const taijiCanopyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSummitMix: { value: 0.0 } },
    vertexShader: PASS_UV_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSummitMix;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = r > 1e-4 ? atan(p.y, p.x) : 0.0;
        float rot = uTime * 0.09;
        float ca = cos(rot), sa = sin(rot);
        vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        // Delicate astronomical rings & 8-direction Bagua compass ticks
        float dOuter = (r - 0.78) * 42.0;
        float dInner = (r - 0.52) * 38.0;
        float dCore  = (r - 0.26) * 34.0;
        float ringOuter = exp(-(dOuter * dOuter)) * 0.65;
        float ringInner = exp(-(dInner * dInner)) * 0.55;
        float ringCore  = exp(-(dCore * dCore)) * 0.35;
        float sector8 = smoothstep(0.92, 0.99, abs(cos((ang - rot) * 4.0))) * smoothstep(0.54, 0.58, r) * (1.0 - smoothstep(0.74, 0.78, r));

        // Ethereal Yin-Yang S-curve light filament inside r < 0.52
        float sCurveX = sin(clamp(pr.y / 0.52, -1.0, 1.0) * 3.14159) * 0.19;
        float sDist = abs(pr.x - sCurveX) * 26.0;
        float taijiArc = exp(-(sDist * sDist)) * (1.0 - smoothstep(0.46, 0.53, r)) * 0.52;
        float dEyeA = length(pr - vec2(0.0, 0.25)) * 20.0;
        float dEyeB = length(pr - vec2(0.0, -0.25)) * 20.0;
        float eyeA = exp(-(dEyeA * dEyeA)) * 0.58;
        float eyeB = exp(-(dEyeB * dEyeB)) * 0.35;

        float haloGlow = exp(-r * r * 3.2) * 0.16;
        float intensity = (ringOuter + ringInner + ringCore + sector8 * 0.38 + taijiArc + eyeA + eyeB + haloGlow)
                        * (1.0 - smoothstep(0.84, 1.0, r)) * (smoothstep(0.20, 0.82, uSummitMix) * 0.72);
        vec3 col = mix(vec3(0.86, 0.54, 0.18), vec3(0.98, 0.74, 0.38), clamp(ringOuter + taijiArc, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * 0.28, 0.0, 0.19));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const taijiCanopy = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), taijiCanopyMat);
  taijiCanopy.rotation.x = Math.PI / 2;
  taijiCanopy.position.set(0, TERRACE4_Y + 16.5, SUMMIT_CENTER_Z - 3.5);
  taijiCanopy.visible = false;
  root.add(taijiCanopy);

  const ARC_R = 20.6;
  const goldenHallGroup = new THREE.Group();
  goldenHallGroup.name = 'TianzhuGoldenHall';
  goldenHallGroup.position.set(0, TERRACE4_Y, SUMMIT_CENTER_Z - ARC_R);
  root.add(goldenHallGroup);

  const sanctuaryArcRoot = new THREE.Group();
  sanctuaryArcRoot.position.set(0, 0, ARC_R);
  goldenHallGroup.add(sanctuaryArcRoot);

  function addCurvedPanoramicPanel({
    texUrl,
    centerTheta,
    arcRad,
    height,
    yCenter,
    radiusOffset = 0,
    renderOrder = 2,
    clickableKind = null,
    hitHeight = null,
    hitYCenter = null,
    deferLoad = true,
    ...matOpts
  }: CurvedPanoramicPanelOptions): CurvedPanoramicPanel {
    const mat = makePanoramicPhotoMat(photoFallbackTex, {
      flipX: true,
      edgeSoftX: 0.18,
      edgeSoftY: 0.05,
      topAlphaSoft: 0.26,
      warmTint: [1.05, 1.0, 0.92],
      fogScale: 0.24,
      opacity: 0.0,
      depthWrite: false,
      ...matOpts,
    });

    const rUse = ARC_R + radiusOffset;
    const thetaStart = centerTheta - arcRad * 0.5;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rUse, rUse, height, 48, 1, true, thetaStart, arcRad),
      mat,
    );
    mesh.position.y = yCenter;
    mesh.renderOrder = renderOrder;
    sanctuaryArcRoot.add(mesh);

    let hitMesh: THREE.Mesh | null = null;
    if (clickableKind) {
      const hUse = typeof hitHeight === 'number' ? hitHeight : height;
      const yUse = typeof hitYCenter === 'number' ? hitYCenter : yCenter;
      hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rUse - 0.1, rUse - 0.1, hUse, 20, 1, true, thetaStart, arcRad),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
      );
      hitMesh.position.y = yUse;
      hitMesh.userData = { kind: clickableKind };
      sanctuaryArcRoot.add(hitMesh);
      interactables.push(hitMesh);
    }
    const panel: CurvedPanoramicPanel = { mesh, mat, hitMesh, loaded: false, texUrl };
    if (deferLoad && texUrl) {
      act4DeferredTexBindings.push({
        url: texUrl,
        opts: { srgb: true },
        mat,
        onLoad: () => {
          panel.loaded = true;
        },
      });
    }
    return panel;
  }

  // Left & Right Grand Overlapping Dawn/Sunset Real-Photo Mountain Scrolls (cleanly sky-keyed & positioned behind 3D Golden Hall!)
  const wingBaseOpts = {
    arcRad: 1.12,
    height: 12.6,
    yCenter: 5.4,
    radiusOffset: 17.5,
    edgeSoftX: 0.34,
    edgeSoftY: 0.14,
    topAlphaSoft: 0.48,
    warmTint: [1.14, 0.93, 0.72] as const,
    skyKeyStrength: 0.88,
    skyKeyMinY: 0.38,
    dawnGrade: 0.48,
    shadowLift: 0.14,
    cloudVeilNear: 68.0,
    cloudVeilFar: 108.0,
    cloudVeilFade: 0.45,
    fogScale: 0.16,
    renderOrder: 1,
  };
  const leftWingPanel = addCurvedPanoramicPanel({
    ...wingBaseOpts,
    texUrl: '/real_v7/photos/sunrise_wudang.webp',
    centerTheta: Math.PI + 0.76,
  });
  const rightWingPanel = addCurvedPanoramicPanel({
    ...wingBaseOpts,
    texUrl: '/real_v7/photos/sunset_wudang_a.webp',
    centerTheta: Math.PI - 0.76,
  });

  // Center Hero Curved Panoramic Canvas: Lazy Zero-Flash Fallback ONLY if 3D Golden Hall GLB fails to load!
  const centerHeroPanel = addCurvedPanoramicPanel({
    texUrl: '/gallery_real/jindian_2025_b.webp',
    centerTheta: Math.PI,
    arcRad: 0.86,
    height: 9.0,
    yCenter: 4.55,
    radiusOffset: 0.0,
    edgeSoftX: 0.28,
    edgeSoftY: 0.07,
    topAlphaSoft: 0.32,
    warmTint: [1.05, 0.93, 0.78],
    skyKeyStrength: 0.92,
    skyKeyMinY: 0.44,
    dawnGrade: 0.74,
    cloudVeilNear: 34.0,
    cloudVeilFar: 68.0,
    cloudVeilFade: 0.78,
    fogScale: 0.26,
    renderOrder: 2,
    clickableKind: 'golden_hall',
    hitHeight: 4.8,
    hitYCenter: 2.45,
    deferLoad: false,
  });
  centerHeroPanel.mesh.visible = false;
  const summitWingPanels = [leftWingPanel, rightWingPanel] as const;
  let centerFallbackRequested = false;
  const summitGoldenHall = attachTianzhuGoldenHall3D({
    root,
    centerHeroPanel,
    centerHeroHit: centerHeroPanel.hitMesh,
    interactables,
    puffTexs,
    registerPuffUniform,
    TERRACE4_Y,
    fogColor: baseFogColor,
    onFallbackNeeded: () => {
      if (centerFallbackRequested) return;
      centerFallbackRequested = true;
      loadDeferredTex('/gallery_real/jindian_2025_b.webp', { srgb: true }, (tex) => {
        if (centerHeroPanel.mat.uniforms.uMap) {
          centerHeroPanel.mat.uniforms.uMap.value = tex;
        }
        centerHeroPanel.loaded = true;
        if (!summitGoldenHall.has3D()) centerHeroPanel.mesh.visible = true;
      });
    },
  });
  goldenHallGroup.visible = false;

  // Subtle Golden Dawn Dust Motes drifting peacefully over the 1612m sky-mirror
  const MOTE_COUNT = 180;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteSeed = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ang = (i * 2.399963) % (Math.PI * 2);
    const rad = 3.5 + ((i * 37) % 100) * 0.175;
    motePos[i * 3 + 0] = Math.sin(ang) * rad;
    motePos[i * 3 + 1] = TERRACE4_Y + 0.5 + ((i * 53) % 100) * 0.095;
    motePos[i * 3 + 2] = SUMMIT_CENTER_Z + Math.cos(ang) * rad;
    moteSeed[i] = i * 0.37;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSummitMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.26 + aSeed) * 0.52;
        p.y += sin(uTime * 0.38 + aSeed * 1.6) * 0.34;
        p.z += cos(uTime * 0.22 + aSeed * 1.2) * 0.52;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / max(-mv.z, 1.0), 1.4, 5.2);
        vAlpha = 0.38 + 0.48 * sin(uTime * 1.2 + aSeed * 2.9);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSummitMix;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float disc = 1.0 - smoothstep(0.14, 0.5, d);
        gl_FragColor = vec4(1.0, 0.74, 0.34, disc * vAlpha * (smoothstep(0.16, 0.78, uSummitMix) * 0.70));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const summitMotes = new THREE.Points(moteGeo, moteMat);
  summitMotes.visible = false;
  root.add(summitMotes);

  /* --------------------------------------------------------------------------
     4D. AUSPICIOUS SONG-INK CLOUD CRANES (金顶瑞鹤 · 凌云盘旋)
         7 sculptural Xuan-white & pine-ink red-crowned cranes gliding serenely
         in front of the 136° Golden Summit Sanctuary with dual-hinge wingbeats!
     -------------------------------------------------------------------------- */
  const summitCranesGroup = new THREE.Group();
  summitCranesGroup.name = 'SummitAuspiciousCranes';
  summitCranesGroup.visible = false;
  root.add(summitCranesGroup);

  const craneGeos = createSummitCraneGeometries();

  const mkCraneMat = (
    color: string,
    emissive: string,
    emissiveIntensity: number,
    roughness: number,
    metalness = 0.0,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      emissive: new THREE.Color(emissive),
      emissiveIntensity,
      roughness,
      metalness,
      transparent: true,
      opacity: 1.0,
      ...extra,
    });
  // Vertex-colored lofted plumage shared by body/neck/head/crown & trailing feathered legs
  const craneBodyMat = mkCraneMat('#ffffff', '#d8b67c', 0.16, 0.7, 0.04, {
    vertexColors: true,
  });
  const craneInkMat = mkCraneMat('#19212a', '#10161e', 0.08, 0.78, 0.05, {
    side: THREE.DoubleSide,
  });
  const craneBeakMat = mkCraneMat('#cfb36e', '#9c7d3c', 0.2, 0.44, 0.06);

  function makeCraneWingMat(phaseOffset: number, flapSpeed: number): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phaseOffset },
        uSpeed: { value: flapSpeed },
        uOpacity: { value: 0.0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0046 },
      },
      vertexShader: /* glsl */ `
        attribute float aSurface;
        uniform float uTime;
        uniform float uPhase;
        uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vW;
        varying float vLift;
        varying float vSurface;

        void main() {
          vUv = uv;
          vSurface = aSurface;
          vec3 p = position;
          float s = uv.x; // 0 shoulder -> 1 wingtip
          float ph = uTime * uSpeed + uPhase;
          // Serene Taoist wingbeat cadence: slow deep beats alternating with effortless thermal glide
          float glideCycle = 0.62 + 0.38 * sin(uTime * 0.42 + uPhase * 1.7);
          float innerFlap = sin(ph) * 0.42 * glideCycle;
          float outerLag = sin(ph - 0.85 * s) * 0.58 * glideCycle;
          float yOff = (innerFlap * s + outerLag * s * s) * 0.88 + 0.08 * s * (1.0 - 0.35 * glideCycle);
          p.y += yOff;
          float tuck = 1.0 - abs(yOff) * 0.14 * s;
          p.x *= tuck;
          p.y += cos(ph - 0.5 * s) * 0.045 * uv.y * s * glideCycle;

          vLift = yOff;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying vec3 vW;
        varying float vLift;
        varying float vSurface;

        void main() {
          float s = vUv.x;
          float c = vUv.y;
          float isUpper = smoothstep(-0.2, 0.2, vSurface);

          // Iconic Chinese red-crowned crane plumage: luminous Xuan-white inner wing + Song-ink black primary tips & trailing tertials
          float tipInk = smoothstep(0.60, 0.80, s);
          float trailInk = smoothstep(0.56, 0.82, c) * smoothstep(0.28, 0.58, s);
          float inkMask = clamp(max(tipInk, trailInk * 0.94), 0.0, 1.0);

          float ribs = 0.95 + 0.05 * sin(s * 62.0 + c * 4.5);
          // Upper airfoil catches warm sunrise light; underside receives subtle cool sky-bounce & backlit feather glow
          vec3 upperWhite = vec3(0.98, 0.95, 0.89) * ribs;
          vec3 lowerWhite = vec3(0.84, 0.87, 0.90) * (0.94 + 0.06 * ribs);
          vec3 whitePlume = mix(lowerWhite, upperWhite, isUpper);
          vec3 inkPlume = vec3(0.08, 0.11, 0.15) * (0.90 + 0.10 * ribs);

          float sunKiss = (1.0 - c) * (0.55 + 0.45 * smoothstep(-0.3, 0.45, vLift));
          vec3 col = mix(whitePlume, inkPlume, inkMask);
          col += vec3(0.24, 0.16, 0.06) * sunKiss * (0.35 + 0.65 * isUpper) * (1.0 - inkMask * 0.72);
          // Translucent dawn backlighting through thin trailing feathers on the underside
          float backLit = (1.0 - isUpper) * smoothstep(0.30, 0.95, c) * (1.0 - inkMask * 0.72) * (0.52 + 0.48 * smoothstep(-0.2, 0.45, vLift));
          col += vec3(0.30, 0.20, 0.09) * backLit;
          float rim = exp(-c * 8.5) * (0.18 + 0.14 * isUpper);
          col += vec3(1.06, 0.88, 0.54) * rim;

          // Feathered primary wingtip silhouette cutout at outer tip (s > 0.82) for delicate splayed crane feathers
          float tipFade = 1.0;
          if (s > 0.82) {
            float ts = (s - 0.82) / 0.18;
            float finger = 0.5 + 0.5 * sin(c * 24.0 + ts * 2.5);
            float cut = 1.0 - smoothstep(0.04 + ts * 0.72, 0.18 + ts * 0.72, finger * (1.0 - ts * 0.55) + (1.0 - c) * 0.35);
            tipFade = 1.0 - cut * smoothstep(0.84, 0.98, s);
          }

          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * dist * 0.26;
          col = mix(col, uFogColor, clamp(1.0 - exp(-(fd * fd)), 0.0, 0.22));

          float finalA = uOpacity * tipFade;
          if (finalA < 0.02) discard;
          gl_FragColor = vec4(col, finalA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  // 7 harmonized Auspicious Cranes: two symmetrical flanking flocks soaring gracefully on LEFT (x < -7.5) & RIGHT (x > +7.5) — ZERO Golden Hall roof overlap!
  const CRANE_SPECS: readonly CraneSpec[] = [
    {
      cx: -11.4,
      rx: 3.4,
      rz: 2.2,
      cz: -224.2,
      yBase: TERRACE4_Y + 5.6,
      yAmp: 0.42,
      speed: 0.16,
      phase: 0.25,
      scale: 0.68,
      flap: 2.85,
    },
    {
      cx: -14.2,
      rx: 3.2,
      rz: 2.4,
      cz: -226.4,
      yBase: TERRACE4_Y + 7.1,
      yAmp: 0.38,
      speed: 0.14,
      phase: -0.9,
      scale: 0.54,
      flap: 2.76,
    },
    {
      cx: -10.2,
      rx: 2.8,
      rz: 2.0,
      cz: -225.8,
      yBase: TERRACE4_Y + 8.3,
      yAmp: 0.36,
      speed: -0.15,
      phase: 1.4,
      scale: 0.44,
      flap: 2.7,
    },
    {
      cx: 11.8,
      rx: 3.6,
      rz: 2.3,
      cz: -224.5,
      yBase: TERRACE4_Y + 6.2,
      yAmp: 0.44,
      speed: -0.155,
      phase: -0.3,
      scale: 0.64,
      flap: 2.9,
    },
    {
      cx: 14.6,
      rx: 3.4,
      rz: 2.5,
      cz: -226.8,
      yBase: TERRACE4_Y + 7.6,
      yAmp: 0.4,
      speed: -0.14,
      phase: 0.85,
      scale: 0.5,
      flap: 2.74,
    },
    {
      cx: 10.6,
      rx: 2.9,
      rz: 2.1,
      cz: -225.6,
      yBase: TERRACE4_Y + 4.9,
      yAmp: 0.4,
      speed: 0.15,
      phase: -1.5,
      scale: 0.48,
      flap: 2.92,
    },
    {
      cx: 15.8,
      rx: 3.0,
      rz: 2.2,
      cz: -227.6,
      yBase: TERRACE4_Y + 5.7,
      yAmp: 0.38,
      speed: 0.135,
      phase: 2.1,
      scale: 0.42,
      flap: 2.8,
    },
  ];

  const summitCranes: SummitCrane[] = CRANE_SPECS.map((spec, idx) => {
    const grp = new THREE.Group();
    grp.scale.setScalar(spec.scale);
    const wingMat = makeCraneWingMat(idx * 1.45, spec.flap);
    const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): void => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      grp.add(m);
    };
    addPart(craneGeos.wings, wingMat, 0, 0.024, 0.03);
    addPart(craneGeos.body, craneBodyMat);
    addPart(craneGeos.beak, craneBeakMat);
    addPart(craneGeos.tail, craneInkMat);
    addPart(craneGeos.legs, craneBodyMat);
    summitCranesGroup.add(grp);
    return { spec, grp, wingMat, idx };
  });

  const _craneNextPos = new THREE.Vector3();
  let nextCraneCallT = -1.0;

  /* --------------------------------------------------------------------------
     Idempotent Deferred Asset Loader + Per-Frame Update
     -------------------------------------------------------------------------- */
  let act4AssetsLoaded = false;
  function ensureAct4AssetsLoaded(): void {
    if (act4AssetsLoaded) return;
    act4AssetsLoaded = true;
    ensureKarstTexturesLoaded();
    ensureCloudFallbacksLoaded();
    summitGoldenHall.ensureLoaded();
    // Deferred Hanbaiyu white-marble balustrade, carved stone & distant Wudang karst peaks PBR hydration (zero cold-start load!)
    loadDeferredTex(
      '/real_v7/zixiao_diorama/wudang_karst_peaks.webp',
      { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping },
      (tex) => {
        if (summitPeaksMat.uniforms.uMap) {
          summitPeaksMat.uniforms.uMap.value = tex;
        }
        if (summitPeaksMat.uniforms.uLoaded) {
          summitPeaksMat.uniforms.uLoaded.value = 1.0;
        }
      },
    );
    loadDeferredTex('/pbr/baked/ming_balustrade_diff.webp', { srgb: true }, (tex) => {
      marblePanelMat.map = tex;
      marblePanelMat.needsUpdate = true;
    });
    loadDeferredTex('/pbr/baked/ming_balustrade_nor.webp', { srgb: false }, (tex) => {
      marblePanelMat.normalMap = tex;
      marblePanelMat.needsUpdate = true;
    });
    loadDeferredTex(
      '/pbr/baked/bluestone_diff.webp',
      { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.map = tex;
        marbleCurbMat.map = tex;
        marbleCurbCapMat.map = tex;
        marbleDeckMat.map = tex;
        marbleStoneMat.needsUpdate = true;
        marbleCurbMat.needsUpdate = true;
        marbleCurbCapMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_nor.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.normalMap = tex;
        marbleCurbMat.normalMap = tex;
        marbleCurbCapMat.normalMap = tex;
        marbleDeckMat.normalMap = tex;
        marbleStoneMat.needsUpdate = true;
        marbleCurbMat.needsUpdate = true;
        marbleCurbCapMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_rough.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.roughnessMap = tex;
        marbleCurbMat.roughnessMap = tex;
        marbleCurbCapMat.roughnessMap = tex;
        marbleDeckMat.roughnessMap = tex;
        marbleStoneMat.needsUpdate = true;
        marbleCurbMat.needsUpdate = true;
        marbleCurbCapMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    for (const item of act4DeferredTexBindings) {
      loadDeferredTex(item.url, item.opts, (tex) => {
        if (item.mat.uniforms.uMap) {
          item.mat.uniforms.uMap.value = tex;
        }
        item.onLoad?.(tex);
      });
    }
  }

  function setFarHidden(): void {
    summitRimGroup.visible = false;
    goldenHallGroup.visible = false;
    summitGoldenHall.setFarHidden();
    cloudSeaMesh.visible = false;
    for (const sc of summitCloudRing) sc.mesh.visible = false;
    summitSkyCloudsDome.visible = false;
    for (const uc of upperSkyClouds) uc.mesh.visible = false;
    dawnHalo.visible = false;
    summitPeakHorizon.visible = false;
    outerHorizonRing.visible = false;
    taijiCanopy.visible = false;
    summitMotes.visible = false;
    summitCranesGroup.visible = false;
  }

  let tierDecorScale = 1.0;
  let lowTierScale = 1.0;

  function update(
    t: number,
    dt: number,
    camZ: number,
    {
      summitMix = 0,
      currentP = 0,
      inspectKind = null,
      dawn = null,
      routeBodyLit = null,
      lowTier = false,
      reducedMotion = false,
    }: Act4JindingUpdateOptions = {},
  ): void {
    // Act 4 Golden Summit: ALWAYS physically present behind Three-Heaven-Gates clouds — ZERO distance pop-in!
    const inSummitRimRange = camZ < -108.0;
    const inSummitZone = camZ < -140.0;
    const coldMist = dawn ? dawn.coldMistMix : 0.0;
    const baseRimWarm = dawn ? dawn.cloudRimMix : summitMix;
    const baseRidgeLit = dawn ? dawn.ridgeGlintMix : summitMix;
    const baseBodyLit = dawn ? dawn.hallBodyMix : summitMix;

    // Downstream visual dawn remap (keeps computeSummitDawnState contract untouched):
    // Unleashes rich golden sunrise clouds, crepuscular rays, distant peaks & soaring cranes as soon as visitor steps onto Terrace 4!
    const camVis = THREE.MathUtils.smoothstep(-camZ, 182.5, 187.5);
    const pVisWarm = Math.max(
      THREE.MathUtils.smoothstep(currentP, 0.782, 0.816) * 0.86 +
        THREE.MathUtils.smoothstep(currentP, 0.855, 0.932) * 0.14,
      camVis * 0.88,
    );
    const pVisBody = Math.max(
      THREE.MathUtils.smoothstep(currentP, 0.788, 0.817) * 0.88 +
        THREE.MathUtils.smoothstep(currentP, 0.855, 0.932) * 0.12,
      camVis * 0.88,
    );
    const rimWarm = Math.max(baseRimWarm, pVisWarm);
    const ridgeLit = Math.max(baseRidgeLit, pVisWarm);
    const bodyLit = Math.max(baseBodyLit, pVisBody);
    const warmMix = Math.max(ridgeLit * 0.38 + bodyLit * 0.62, pVisWarm);
    const visSummitMix = Math.max(summitMix, pVisWarm * 0.96);
    const haloDrive = Math.min(
      1.0,
      Math.max(rimWarm * 0.42 + ridgeLit * 0.3 + bodyLit * 0.28, pVisWarm),
    );
    const animT = reducedMotion ? 0.0 : t;
    const wantDecor = lowTier || reducedMotion ? 0.0 : 1.0;
    tierDecorScale = reducedMotion
      ? wantDecor
      : THREE.MathUtils.damp(tierDecorScale, wantDecor, 4.0, dt);
    lowTierScale = reducedMotion
      ? lowTier
        ? 0.0
        : 1.0
      : THREE.MathUtils.damp(lowTierScale, lowTier ? 0.0 : 1.0, 4.0, dt);

    summitRimGroup.visible = inSummitRimRange;
    lanternGlowHaloMat.uniforms.uTime!.value = animT;
    goldenHallGroup.visible = camZ < -115.0;
    // Keep photo wing cards strictly for close-up inspection so main vista uses stretch-free 360° peaks & volumetric dawn clouds!
    const wingVis = inspectKind === 'golden_hall' ? 0.92 : 0.0;
    for (const sp of summitWingPanels) {
      sp.mat.uniforms.uTime!.value = animT;
      sp.mat.uniforms.uOpacity!.value = sp.loaded ? wingVis : 0.0;
    }
    centerHeroPanel.mat.uniforms.uTime!.value = animT;
    summitGoldenHall.update({
      t,
      dt,
      camZ,
      summitMix,
      currentP,
      inspectKind,
      dawn,
      lowTier,
      reducedMotion,
    });

    cloudSeaMat.uniforms.uTime!.value = animT;
    cloudSeaMat.uniforms.uSummitMix!.value = visSummitMix * lowTierScale;
    cloudSeaMat.uniforms.uWarmMix!.value = warmMix;
    cloudSeaMat.uniforms.uRimWarm!.value = rimWarm * lowTierScale;
    cloudSeaMesh.visible =
      lowTierScale > 0.02 && (visSummitMix > 0.005 || rimWarm > 0.005) && camZ < -145.0;
    const showCloudRing = lowTierScale > 0.02 && (warmMix > 0.005 || rimWarm > 0.04);
    for (const sc of summitCloudRing) {
      sc.mesh.visible = showCloudRing;
      if (!showCloudRing) continue;
      const a = sc.baseAng + animT * 0.012;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.5, SUMMIT_CENTER_Z);
      sc.mat.uniforms.uWarm!.value = 0.28 + 0.72 * warmMix;
      sc.mat.uniforms.uStrength!.value =
        0.74 *
        lowTierScale *
        THREE.MathUtils.smoothstep(Math.max(warmMix, rimWarm * 0.4), 0.02, 0.62);
    }
    const effColdMist = coldMist * (1.0 - camVis);
    summitSkyCloudsMat.uniforms.uTime!.value = animT;
    summitSkyCloudsMat.uniforms.uWarmMix!.value = warmMix;
    summitSkyCloudsMat.uniforms.uSummitMix!.value = visSummitMix * (1.0 - effColdMist * 0.92);
    summitSkyCloudsDome.visible = visSummitMix > 0.01 && camZ < -150.0;

    const upperCloudDrive =
      lowTierScale * THREE.MathUtils.smoothstep(warmMix, 0.06, 0.62) * (1.0 - effColdMist * 0.92);
    for (const uc of upperSkyClouds) {
      uc.mesh.visible = upperCloudDrive > 0.01 && camZ < -150.0;
      if (!uc.mesh.visible) continue;
      uc.mat.uniforms.uTime!.value = animT;
      uc.mat.uniforms.uWarm!.value = 0.45 + 0.55 * warmMix;
      uc.mat.uniforms.uOpacity!.value = uc.baseOp * upperCloudDrive;
      uc.mesh.position.x = uc.baseX + Math.sin(animT * 0.08 + uc.phase) * 1.4;
    }
    const haloScale = lowTier ? tierDecorScale : reducedMotion ? 0.55 : 1.0;
    dawnHaloMat.uniforms.uTime!.value = animT;
    dawnHaloMat.uniforms.uSummitMix!.value = haloDrive * haloScale;
    dawnHalo.visible = haloDrive * haloScale > 0.005 && camZ < -150.0;

    summitPeaksMat.uniforms.uTime!.value = animT;
    summitPeaksMat.uniforms.uWarmMix!.value = warmMix;
    summitPeaksMat.uniforms.uSummitMix!.value = visSummitMix * (1.0 - effColdMist * 0.9);
    summitPeakHorizon.visible = visSummitMix > 0.01 && camZ < -145.0;

    outerScrollMat.uniforms.uSummitMix!.value = warmMix * lowTierScale * 0.16;
    outerHorizonRing.visible = outerScrollLoaded && lowTierScale > 0.02 && warmMix > 0.005;
    taijiCanopyMat.uniforms.uTime!.value = animT;
    taijiCanopyMat.uniforms.uSummitMix!.value = baseBodyLit * tierDecorScale;
    taijiCanopy.visible = tierDecorScale > 0.02 && baseBodyLit > 0.22;
    moteMat.uniforms.uTime!.value = animT;
    moteMat.uniforms.uSummitMix!.value = bodyLit * tierDecorScale;
    summitMotes.visible = tierDecorScale > 0.02 && bodyLit > 0.18;

    // Update 7 gliding Song-ink Cloud Cranes flanking left & right of Golden Hall across Shot A & Shot B
    const craneOp =
      THREE.MathUtils.smoothstep(-camZ, 174.0, 186.0) *
      THREE.MathUtils.smoothstep(bodyLit, 0.22, 0.72);
    summitCranesGroup.visible = inSummitZone && craneOp > 0.005;
    if (summitCranesGroup.visible) {
      craneBodyMat.opacity = craneOp;
      craneInkMat.opacity = craneOp;
      craneBeakMat.opacity = craneOp;
      for (const cr of summitCranes) {
        const s = cr.spec;
        const ang = s.phase + animT * s.speed;
        const angNext = ang + Math.sign(s.speed) * 0.06;
        // Subtle aerodynamic body counter-bob synchronized with wingbeat phase
        const wingBeatBob = reducedMotion
          ? 0.0
          : -Math.sin(animT * s.flap + cr.idx * 1.45) * 0.038 * s.scale;
        cr.grp.position.set(
          s.cx + Math.sin(ang) * s.rx,
          s.yBase + Math.sin(ang * 2.0 + cr.idx) * s.yAmp + wingBeatBob,
          s.cz + Math.cos(ang) * s.rz,
        );
        _craneNextPos.set(
          s.cx + Math.sin(angNext) * s.rx,
          s.yBase + Math.sin(angNext * 2.0 + cr.idx) * s.yAmp + wingBeatBob,
          s.cz + Math.cos(angNext) * s.rz,
        );
        cr.grp.lookAt(_craneNextPos);
        cr.grp.rotateZ(Math.sign(s.speed) * -0.22);
        cr.wingMat.uniforms.uTime!.value = animT;
        cr.wingMat.uniforms.uOpacity!.value = craneOp;
      }
      // Occasional distant spatial red-crowned crane call (鹤唳九霄) at 1612m Golden Summit:
      // gated strictly by route progress (never inspect viewP) and lazily armed so it never blasts right at 88.4%!
      const routeLitNow = typeof routeBodyLit === 'number' ? routeBodyLit : baseBodyLit;
      if (routeLitNow < 0.45) {
        nextCraneCallT = -1.0;
      } else if (!inspectKind && routeLitNow > 0.65 && typeof onPlayFoley === 'function') {
        if (nextCraneCallT < 0.0) {
          nextCraneCallT = t + 18.0 + Math.random() * 8.0;
        } else if (t >= nextCraneCallT) {
          nextCraneCallT = t + 18.0 + Math.random() * 10.0;
          const lead = summitCranes[Math.floor(Math.random() * summitCranes.length)];
          const pan = lead ? THREE.MathUtils.clamp(lead.grp.position.x * 0.04, -0.68, 0.68) : 0.0;
          onPlayFoley('crane_call', { pan, intensity: 0.48 });
        }
      }
    }
  }

  return {
    goldenHallGroup,
    goldenHallAnchor: summitGoldenHall.hallAnchor,
    summitGoldenHall,
    SUMMIT_CENTER_Z,
    RIM_RADIUS,
    setFog: (color) => summitGoldenHall.setFog(color),
    ensureAct4AssetsLoaded,
    setFarHidden,
    update,
  };
}
