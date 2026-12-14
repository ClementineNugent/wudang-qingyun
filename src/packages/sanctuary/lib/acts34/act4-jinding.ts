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

  // Deferred weathered Hanbaiyu white-marble balustrade + weathered grey bluestone threshold (ONE unbroken 360° Sky-Mirror pool — ZERO axial curbs!)
  const marblePanelMat = new THREE.MeshStandardMaterial({
    color: 0xd6d1c8,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.38,
    normalScale: new THREE.Vector2(1.95, 1.95),
  });
  const marbleStoneMat = new THREE.MeshStandardMaterial({
    color: 0xdcd7ce,
    roughness: 0.8,
    metalness: 0.02,
    envMapIntensity: 0.36,
    normalScale: new THREE.Vector2(1.35, 1.35),
  });
  const marbleDeckMat = new THREE.MeshStandardMaterial({
    color: 0x72787e,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.28,
    normalScale: new THREE.Vector2(1.65, 1.65),
  });

  // Tightened circular Hanbaiyu Sumeru balustrade spacing (64 carved bays -> finely proportioned Ming imperial rhythm!)
  const rimSegs = 64;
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

  // Compact weathered stone pedestal plinth strictly BELOW the Sky-Mirror water plane so ZERO slab z-fights or breaks the 360° mirror!
  const northApron = addBox(
    summitRimGroup,
    12.4,
    0.26,
    7.2,
    marbleDeckMat,
    0.0,
    TERRACE4_Y - 0.22,
    -231.0,
  );
  northApron.receiveShadow = true;

  // Crisp dark damp bluestone inner waterline coping ring framing the unbroken 360° Sky-Mirror edge cleanly beneath the white marble balustrade
  const instRimWaterEdge = new THREE.InstancedMesh(
    new THREE.BoxGeometry(rimSegLen + 0.01, 0.08, 0.42),
    nanyanBasaltMat,
    rimAngles.length,
  );
  rimAngles.forEach((aMid, idx) => {
    const px = Math.sin(aMid) * (RIM_RADIUS - 0.26);
    const pz = SUMMIT_CENTER_Z + Math.cos(aMid) * (RIM_RADIUS - 0.26);
    _rimDummy.rotation.set(0, aMid, 0);
    _rimDummy.scale.set(1, 1, 1);
    _rimDummy.position.set(px, TERRACE4_Y + 0.01, pz);
    _rimDummy.updateMatrix();
    instRimWaterEdge.setMatrixAt(idx, _rimDummy.matrix);
  });
  instRimWaterEdge.instanceMatrix.needsUpdate = true;
  instRimWaterEdge.receiveShadow = true;
  summitRimGroup.add(instRimWaterEdge);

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
        float a = (exp(-r2 * 4.6) * 0.68 + exp(-r2 * 1.55) * 0.32) * (1.0 - smoothstep(0.48, 1.0, r2)) * flick;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.04, 0.52, 0.12), vec3(1.24, 0.90, 0.44), exp(-r2 * 5.2));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.74));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  for (const deg of [45, 151, 209, 315] as const) {
    const rad = (deg * Math.PI) / 180;
    const lx = Math.sin(rad) * (RIM_RADIUS - 0.58);
    const lz = SUMMIT_CENTER_Z + Math.cos(rad) * (RIM_RADIUS - 0.58);
    // Low carved marble pedestal grounding each dark-bronze standing summit palace lantern cleanly beside the balustrade
    addBox(summitRimGroup, 0.32, 0.24, 0.32, marbleStoneMat, lx, TERRACE4_Y + 0.12, lz);
    buildMinimalLantern(lx, TERRACE4_Y + 0.22, lz, 1.02, true, 0, summitRimGroup);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), lanternGlowHaloMat);
    halo.position.set(lx, TERRACE4_Y + 1.44, lz);
    halo.lookAt(0, TERRACE4_Y + 1.85, SUMMIT_CENTER_Z + 8.0);
    halo.renderOrder = 4;
    summitRimGroup.add(halo);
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
        // Keep billowing cloud-sea valley floor cleanly below the balustrade & surrounding pine-forested peaks (r > 0.16)
        float ampMask = smoothstep(0.16, 0.30, r) * (1.0 - smoothstep(0.62, 0.92, r));
        float h0 = waveHeight(p.xy, uTime);
        float eps = 1.6;
        float hx = waveHeight(p.xy + vec2(eps, 0.0), uTime);
        float hy = waveHeight(p.xy + vec2(0.0, eps), uTime);
        float amp = 1.45 * ampMask;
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

        // Directional golden dawn sun scattering across billowing 3D cloud-sea valley pillows (cool slate-lavender troughs -> soft peach-cream crests!)
        vec3 sunDir = normalize(vec3(-0.22, 0.42, -0.88));
        float sunFace = clamp(dot(normalize(vBillowN), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float sunAngle = clamp((-centered.y + 0.64) * 0.76, 0.0, 1.0);
        vec3 troughCol = mix(vec3(0.20, 0.25, 0.36), vec3(0.25, 0.24, 0.34), uWarmMix);
        vec3 pillowCol = mix(vec3(0.78, 0.80, 0.86), vec3(0.96, 0.76, 0.54), uWarmMix);
        vec3 col = mix(troughCol, pillowCol, clamp(billows * (0.60 + 0.46 * sunFace), 0.0, 1.0));
        col += vec3(0.32, 0.17, 0.05) * sunAngle * billows * sunFace * max(uWarmMix, uRimWarm * 0.72);

        float innerFade = smoothstep(0.155, 0.225, r);
        float outerFade = 1.0 - smoothstep(0.36, 0.68, r);
        // Smooth analytical Stairway 3 corridor clearance so billowing cloud-sea hugs the flanks without hard tread Z-cuts!
        float inStairZ = smoothstep(-186.5, -183.5, vW.z) * (1.0 - smoothstep(-161.5, -157.5, vW.z));
        float stairCorridorClear = 1.0 - inStairZ * (1.0 - smoothstep(3.2, 7.2, abs(vW.x)));
        float reveal = smoothstep(0.02, 0.54, uSummitMix);
        float a = innerFade * outerFade * stairCorridorClear * (0.64 + 0.32 * billows) * reveal;
        if (a < 0.005) discard;
        vec3 horizonTint = mix(uFogColor, vec3(0.84, 0.64, 0.46), uWarmMix * 0.44);
        col = mix(col, horizonTint, smoothstep(0.42, 0.72, r) * 0.36);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.86));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  registerCloudSeaUniform(cloudSeaMat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined);
  fogAwareMats.push(cloudSeaMat);

  const cloudSeaMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 96, 96), cloudSeaMat);
  cloudSeaMesh.rotation.x = -Math.PI / 2;
  cloudSeaMesh.position.set(0, TERRACE4_Y - 4.8, SUMMIT_CENTER_Z);
  cloudSeaMesh.renderOrder = 2;
  cloudSeaMesh.visible = false;
  root.add(cloudSeaMesh);

  // Dense multi-layer billowing 3D Sea of Clouds (云海) nestled inside the mountain valleys & lapping below the balustrade!
  const summitCloudRing: SummitCloudRingEntry[] = [];
  const cloudBankRings: ReadonlyArray<{
    readonly count: number;
    readonly radMin: number;
    readonly radSpan: number;
    readonly w: number;
    readonly h: number;
    readonly yBase: number;
    readonly yJitter: number;
    readonly op: number;
    readonly renderOrder: number;
  }> = [
    // Inner billowing cloud-sea puffs rolling strictly BELOW the circular marble balustrade & hugging valley floors (ZERO haze over mountain summits!)
    {
      count: 10,
      radMin: RIM_RADIUS + 14.0,
      radSpan: 6.0,
      w: 26.0,
      h: 6.0,
      yBase: TERRACE4_Y - 3.4,
      yJitter: 0.75,
      op: 0.84,
      renderOrder: 2,
    },
    // Mid-valley sea-of-clouds rolling low across the valley gaps between dark pine-forested Wudang peaks!
    {
      count: 8,
      radMin: RIM_RADIUS + 26.0,
      radSpan: 7.5,
      w: 36.0,
      h: 7.2,
      yBase: TERRACE4_Y - 2.6,
      yJitter: 0.9,
      op: 0.76,
      renderOrder: 2,
    },
  ];
  let cloudBankSeq = 0;
  for (const ring of cloudBankRings) {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + (ring.w < 32 ? 0.34 : 0.62);
      // Wide clear corridor directly behind/around the Golden Hall so NEVER a single cloud plane blocks the hall!
      if (Math.cos(ang) < -0.82 && Math.abs(Math.sin(ang)) < 0.56) {
        continue;
      }
      const rad = ring.radMin + ((i * 37) % 10) * 0.1 * ring.radSpan;
      const tex = puffTexs[cloudBankSeq % Math.max(1, puffTexs.length)] ?? photoFallbackTex;
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uTime: { value: 0 },
          uWarm: { value: 0.9 },
          uStrength: { value: 0.0 },
          uSeed: { value: cloudBankSeq * 1.73 },
        },
        vertexShader: PASS_UV_VERT,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uTime;
          uniform float uWarm;
          uniform float uStrength;
          uniform float uSeed;
          varying vec2 vUv;
          void main() {
            if (uStrength < 0.008) discard;
            vec2 c = (vUv - 0.5) * 2.0;
            float env = (1.0 - smoothstep(0.18, 0.98, abs(c.x))) * smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
            if (env < 0.006) discard;
            vec2 u1 = vUv + vec2(uTime * 0.006 + fract(uSeed * 0.13), 0.0);
            vec4 tx = texture2D(uMap, clamp(u1, vec2(0.01), vec2(0.99)));
            float lum = dot(tx.rgb, vec3(0.30, 0.58, 0.12));
            float billow = smoothstep(0.18, 0.84, lum * 0.72 + tx.a * 0.38);
            // Balanced dual-tone backlit dawn cloud-sea: cool lavender-slate underside -> warm sunlit peach-gold top rim (ZERO blown white!)
            vec3 trough = mix(vec3(0.20, 0.24, 0.34), vec3(0.24, 0.20, 0.29), uWarm);
            vec3 midPuff = mix(vec3(0.56, 0.58, 0.64), vec3(0.72, 0.46, 0.32), uWarm);
            vec3 sunCrest = mix(vec3(0.84, 0.84, 0.88), vec3(1.06, 0.74, 0.42), uWarm);
            float hLit = clamp(vUv.y * 0.72 + billow * 0.42, 0.0, 1.0);
            vec3 col = mix(trough, midPuff, smoothstep(0.12, 0.62, hLit));
            col = mix(col, sunCrest, smoothstep(0.54, 0.96, hLit));
            float a = tx.a * env * (0.45 + 0.52 * billow) * uStrength * ${ring.op.toFixed(2)};
            if (a < 0.008) discard;
            gl_FragColor = vec4(col, clamp(a, 0.0, 0.82));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      registerPuffUniform(
        cloudBankSeq,
        mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
      );
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ring.w, ring.h), mat);
      const yOff = Math.sin(cloudBankSeq * 2.1) * ring.yJitter;
      mesh.position.set(
        Math.sin(ang) * rad,
        ring.yBase + yOff,
        SUMMIT_CENTER_Z + Math.cos(ang) * rad,
      );
      mesh.lookAt(0, TERRACE4_Y + 1.8, SUMMIT_CENTER_Z);
      mesh.renderOrder = ring.renderOrder;
      mesh.visible = false;
      root.add(mesh);
      summitCloudRing.push({ mesh, mat, baseAng: ang, rad });
      cloudBankSeq++;
    }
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

        // TRUE LINEAR-SPACE COOL-CERULEAN vs APRICOT-GOLD DAWN CUMULUS SKY (ZERO flat beige wall!):
        // Deep serene morning cerulean zenith -> cool lavender-slate upper sky -> blazing golden-apricot sunrise horizon!
        vec3 zenithCol  = mix(vec3(0.08, 0.20, 0.42), vec3(0.09, 0.21, 0.42), uWarmMix);
        vec3 upperBlue  = mix(vec3(0.20, 0.28, 0.44), vec3(0.22, 0.26, 0.40), uWarmMix);
        vec3 peachBand  = mix(vec3(0.40, 0.42, 0.48), vec3(0.84, 0.44, 0.20), uWarmMix);
        vec3 sunHorCol  = mix(vec3(0.56, 0.54, 0.52), vec3(1.26, 0.68, 0.24), uWarmMix);

        vec3 skyGrad = mix(sunHorCol, peachBand, smoothstep(0.02, 0.16, h));
        skyGrad = mix(skyGrad, upperBlue, smoothstep(0.14, 0.34, h));
        skyGrad = mix(skyGrad, zenithCol, smoothstep(0.28, 0.62, h));

        // Subtle cool-indigo atmospheric pocket directly behind Xuanwu so golden-rimmed cloud spirit pops dramatically!
        float xuanwuPocket = exp(-((az * az) * 3.8 + ((h - 0.27) * (h - 0.27)) * 22.0));
        skyGrad = mix(skyGrad, vec3(0.16, 0.22, 0.36), xuanwuPocket * 0.48 * uWarmMix);

        // Seamless sculpted cumulus cloud banks framing left & right sky with crisp blue sky breaks!
        vec2 cUv = vec2(vDir.x * 3.4 + uTime * 0.005, h * 6.0);
        vec2 cWarp = vec2(scFbm(cUv * 1.3 + vec2(1.4, 2.8)) - 0.5, scFbm(cUv * 1.3 + vec2(5.2, 0.9)) - 0.5);
        float cDensity = scFbm(cUv + cWarp * 0.78);
        float cDetail = scFbm(cUv * 2.5 - cWarp * 0.48);
        float puffField = cDensity * 0.70 + cDetail * 0.30;

        float flankWeight = 0.34 + 0.66 * smoothstep(0.16, 0.56, abs(vDir.x));
        float cloudBandY = smoothstep(0.06, 0.16, h) * (1.0 - smoothstep(0.48, 0.80, h));
        float cloudMask = smoothstep(0.38, 0.70, puffField * (0.72 + 0.42 * flankWeight)) * cloudBandY;

        vec2 toSun = vec2(-vDir.x, 0.09 - h);
        float sunDist = length(vec2(vDir.x * 1.32, (h - 0.09) * 1.85));
        vec2 sunStep = (toSun / max(length(toSun), 0.12)) * 0.18;
        float cTowardSun = scFbm((cUv + sunStep) + cWarp * 0.78);
        float selfLit = clamp((cDensity - cTowardSun) * 3.0 + 0.42, 0.0, 1.0);
        float sunProximity = exp(-sunDist * sunDist * 1.65);

        // Dramatic linear-space cool plum-slate cloud bellies vs blazing apricot-gold sunlit cumulus rims!
        vec3 cloudBelly = mix(vec3(0.14, 0.17, 0.26), vec3(0.16, 0.13, 0.21), uWarmMix);
        vec3 cloudMid   = mix(vec3(0.38, 0.38, 0.44), vec3(0.60, 0.33, 0.24), uWarmMix);
        vec3 cloudRim   = mix(vec3(0.72, 0.68, 0.66), vec3(1.38, 0.72, 0.24), uWarmMix);
        vec3 cloudCol = mix(cloudBelly, cloudMid, smoothstep(0.16, 0.66, selfLit));
        float rimWeight = clamp(sunProximity * (0.50 + 0.50 * selfLit) + (1.0 - smoothstep(0.07, 0.32, h)) * 0.36, 0.0, 1.0);
        cloudCol = mix(cloudCol, cloudRim, rimWeight * (0.48 + 0.52 * (1.0 - smoothstep(0.45, 0.78, cDensity))));

        vec3 finalCol = mix(skyGrad, cloudCol, cloudMask * 0.92);
        // Keep open blue sky softly blended so coordinator's upgraded 2K skyDomeMat also shines seamlessly when merged!
        float horizonFade = smoothstep(0.005, 0.065, h) * (1.0 - smoothstep(0.74, 0.96, h));
        float alpha = clamp((0.68 + 0.28 * cloudMask) * horizonFade * forwardMask * env, 0.0, 0.94);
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
        // Focused radiant golden sunrise sunburst peeking RIGHT over the Golden Hall's main ridge + crisp upward crepuscular god-rays (耶稣光)!
        vec2 origin = vec2(0.50, 0.34);
        vec2 d = (vUv - origin) * vec2(1.56, 1.24);
        float r2 = dot(d, d);
        float r = sqrt(r2);
        if (r > 1.05) discard;
        float ang = r > 1e-4 ? atan(d.y, d.x) : 0.0;

        // Crisp jewel-like golden sunrise star-burst right over the Golden Hall's main ridge (matching act4_target_b.jpg!)
        float starCore = exp(-r2 * 115.0) * 1.45;
        float coreGlow = exp(-r2 * 26.0) * 0.42;
        float midScatter = exp(-r2 * 6.8) * 0.14;

        // Crisp golden crepuscular god-rays fanning UPWARD & DIAGONALLY across the blue dawn sky (never washing out pine peaks below!)
        float b1 = 0.5 + 0.5 * sin(ang * 14.0 + 0.35 + uTime * 0.03);
        float b2 = 0.5 + 0.5 * sin(ang * 23.0 - 1.15 - uTime * 0.02);
        float b3 = 0.5 + 0.5 * cos(ang * 9.0 + 0.8);
        float rayShafts = (b1 * b1 * b1 * b1 * 0.58 + b2 * b2 * b2 * 0.26 + b3 * b3 * 0.16);
        float upperFan = smoothstep(-0.04, 0.22, d.y);
        float fanMask = smoothstep(0.03, 0.13, r) * (1.0 - smoothstep(0.30, 0.98, r)) * (0.10 + 0.90 * upperFan);
        float rays = rayShafts * fanMask;

        float shimmer = 0.95 + 0.05 * sin(uTime * 0.36);
        float radialMask = 1.0 - smoothstep(0.58, 1.0, r);
        float env = smoothstep(0.02, 0.48, uSummitMix);
        float intensity = (starCore + coreGlow + midScatter + rays * 0.52) * shimmer * radialMask * env;

        vec3 rayCol = vec3(1.12, 0.62, 0.18);
        vec3 coreCol = vec3(1.55, 1.24, 0.72);
        vec3 col = mix(rayCol, coreCol, clamp(exp(-r2 * 18.0), 0.0, 1.0));

        float alpha = clamp(intensity * 0.74, 0.0, 0.64);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dawnHalo = new THREE.Mesh(new THREE.PlaneGeometry(132, 62), dawnHaloMat);
  dawnHalo.position.set(0, TERRACE4_Y + 13.8, -242.5);
  dawnHalo.renderOrder = 2;
  dawnHalo.visible = false;
  root.add(dawnHalo);

  // 3-Layer Pine-Forested Wudang Karst Mountain Peaks + Sunlit Sea-of-Clouds Valleys (Bold lush dark-pine Wudang silhouettes!)
  const summitPeaksMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: photoFallbackTex },
      uLoaded: { value: 1.0 },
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
      uniform float uTime;
      uniform float uWarmMix;
      uniform float uSummitMix;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vLocalDir;

      float pkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pkNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(pkHash(i), pkHash(i + vec2(1.0, 0.0)), f.x),
          mix(pkHash(i + vec2(0.0, 1.0)), pkHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float pkFbm(vec2 p) {
        float v = 0.52 * pkNoise(p);
        p = p * 2.08 + vec2(3.7, 1.9);
        v += 0.28 * pkNoise(p);
        p = p * 2.12 + vec2(7.1, 4.3);
        v += 0.14 * pkNoise(p);
        p = p * 2.16 + vec2(2.3, 6.1);
        v += 0.06 * pkNoise(p);
        return v;
      }

      // Organic pine-forested Wudang karst peak profile (bold dramatic peaks flanking left & right + fine serrated pine canopy!)
      float wudangRidge(float az, float freq, float phase, float baseH, float amp, float pineDetail) {
        float macro = pkFbm(vec2(az * freq + phase, phase * 0.7));
        float peaks = 0.5 + 0.5 * sin(az * (freq * 1.95) + phase * 1.4 + macro * 2.4);
        float crags = 0.5 + 0.5 * cos(az * (freq * 3.4) - phase * 0.9);
        float steep = pow(max(peaks, 0.0001), 1.35) * 0.54 + pow(max(crags, 0.0001), 1.6) * 0.22 + macro * 0.24;
        // Crisp serrated pine-canopy treeline along Wudang crests
        float canopy = (pkNoise(vec2(az * 62.0 + phase * 3.1, 1.7)) - 0.5) * pineDetail
                     + (pkNoise(vec2(az * 130.0 - phase * 1.9, 4.3)) - 0.5) * (pineDetail * 0.45);
        // Open low sunlit valley directly behind central Golden Hall so golden eaves & sea of clouds breathe cleanly, rising boldly on flanks!
        float flankRise = mix(0.22, 1.0, smoothstep(0.18, 0.52, abs(az)));
        float outerBoost = 1.0 + 0.34 * smoothstep(0.42, 0.88, abs(az));
        return baseH + steep * amp * flankRise * outerBoost + canopy * flankRise;
      }

      void main() {
        float vis = smoothstep(0.04, 0.48, uSummitMix);
        if (vis < 0.005) discard;
        float az = atan(vLocalDir.x, -vLocalDir.z); // 0 = directly north behind Golden Hall
        float y = vUv.y;

        // 3 distinct depth ranges of crisp lush pine-forested Wudang karst peaks rising boldly ABOVE the billowing valley sea-of-clouds!
        float hFar  = wudangRidge(az, 1.55, 1.2, 0.28, 0.36, 0.008);
        float hMid  = wudangRidge(az, 2.05, 4.8, 0.22, 0.40, 0.016);
        float hNear = wudangRidge(az, 2.55, 9.1, 0.16, 0.46, 0.024);

        // Razor-crisp pine-canopy treeline edges (ZERO foggy blurry silhouettes!)
        float mFar  = 1.0 - smoothstep(hFar  - 0.004, hFar  + 0.004, y);
        float mMid  = 1.0 - smoothstep(hMid  - 0.003, hMid  + 0.003, y);
        float mNear = 1.0 - smoothstep(hNear - 0.0025, hNear + 0.0025, y);

        float sunSide = exp(-az * az * 1.35);
        float forestTexNear = pkFbm(vec2(az * 42.0, y * 28.0));
        float forestTexMid  = pkFbm(vec2(az * 28.0 + 4.1, y * 20.0));
        float cliffStrata   = smoothstep(0.44, 0.68, pkFbm(vec2(az * 16.0, y * 40.0)));

        // Layer 3 (Far): dreamy misty slate-blue & dusty-lavender distant Wudang peaks
        vec3 colFar = mix(vec3(0.16, 0.21, 0.29), vec3(0.38, 0.32, 0.34), 0.28 + 0.55 * sunSide * uWarmMix);
        float farRim = smoothstep(hFar - 0.035, hFar, y);
        colFar += vec3(0.24, 0.14, 0.06) * farRim * (0.4 + 0.6 * sunSide) * uWarmMix;

        // Layer 2 (Mid): rich misty dark pine-slate Wudang karst slopes with warm dawn rim-light
        vec3 colMid = mix(vec3(0.045, 0.075, 0.074), vec3(0.12, 0.14, 0.10), smoothstep(0.22, 0.78, forestTexMid));
        float midRim = smoothstep(hMid - 0.042, hMid, y);
        colMid = mix(colMid, vec3(0.24, 0.22, 0.24), (0.16 + 0.28 * sunSide) * uWarmMix);
        colMid += vec3(0.26, 0.16, 0.05) * midRim * (0.4 + 0.6 * sunSide) * uWarmMix;

        // Layer 1 (Near): bold lush deep-emerald Wudang pine forests & stratified limestone crags framing left & right flanks!
        vec3 pineDark   = vec3(0.015, 0.034, 0.026);
        vec3 pineBright = vec3(0.065, 0.092, 0.050);
        vec3 cliffGrey  = vec3(0.095, 0.098, 0.092);
        vec3 colNear = mix(pineDark, pineBright, smoothstep(0.22, 0.78, forestTexNear));
        colNear = mix(colNear, cliffGrey, cliffStrata * 0.28 * smoothstep(0.32, 0.72, y));
        float nearRim = smoothstep(hNear - 0.038, hNear, y);
        colNear += vec3(0.28, 0.17, 0.05) * nearRim * (0.35 + 0.65 * sunSide) * uWarmMix;

        // Billowing white-and-peach Sea of Clouds tucked strictly in the LOWER valleys so dark pine summits stand proud & crisp!
        float wisp1 = pkFbm(vec2(az * 4.8 + uTime * 0.012, y * 9.0));
        float wisp2 = pkFbm(vec2(az * 7.8 - uTime * 0.010, y * 12.0 + 2.3));
        vec3 cloudShadow = mix(vec3(0.26, 0.30, 0.40), vec3(0.30, 0.28, 0.38), uWarmMix);
        vec3 cloudLit    = mix(vec3(0.86, 0.88, 0.92), vec3(1.04, 0.84, 0.62), uWarmMix * 0.88);
        vec3 valleyCol   = mix(cloudShadow, cloudLit, smoothstep(0.22, 0.76, wisp1 * 0.60 + wisp2 * 0.40));

        vec3 col = colFar;
        float alpha = mFar * 0.88;

        // Sea-of-clouds ribbon softly separating far & mid mountain chains
        float bandFar = (1.0 - smoothstep(0.18, 0.34 + 0.05 * wisp1, y)) * alpha;
        col = mix(col, valleyCol, bandFar * 0.74);

        // Composite mid pine peaks + rolling valley cloud-sea
        col = mix(col, colMid, mMid);
        alpha = max(alpha, mMid * 0.96);
        float bandMid = (1.0 - smoothstep(0.11, 0.24 + 0.05 * wisp2, y)) * mMid;
        col = mix(col, valleyCol * 1.04, bandMid * 0.76);

        // Composite crisp near dark-pine peaks + billowing cloud-sea lapping strictly along lowest valleys (y < 0.19)
        col = mix(col, colNear, mNear);
        alpha = max(alpha, mNear * 0.99);
        float bandNear = 1.0 - smoothstep(0.05, 0.17 + 0.045 * wisp1, y);
        col = mix(col, valleyCol * 1.06, bandNear * (0.78 + 0.14 * wisp2));
        alpha = max(alpha, bandNear * (0.78 + 0.18 * wisp1));

        float botFade = smoothstep(0.0, 0.04, y);
        float topFade = 1.0 - smoothstep(0.88, 0.99, y);
        alpha *= botFade * topFade * vis * 0.99;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(summitPeaksMat);
  const summitPeakHorizon = new THREE.Mesh(
    new THREE.CylinderGeometry(66.0, 66.0, 34.0, 112, 1, true),
    summitPeaksMat,
  );
  summitPeakHorizon.position.set(0, TERRACE4_Y + 7.2, SUMMIT_CENTER_Z);
  summitPeakHorizon.renderOrder = 2;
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
  act4DeferredTexBindings.push({
    url: '/real_v3/rotunda_ancient_scroll_360.webp',
    opts: { srgb: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping },
    mat: outerScrollMat,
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

          // Iconic Chinese red-crowned crane plumage: luminous Xuan-white inner wing + crisp deep Song-ink black primary wingtips & trailing tertials
          float tipInk = smoothstep(0.56, 0.76, s);
          float trailInk = smoothstep(0.52, 0.78, c) * smoothstep(0.24, 0.54, s);
          float inkMask = clamp(max(tipInk, trailInk * 0.96), 0.0, 1.0);

          float ribs = 0.95 + 0.05 * sin(s * 62.0 + c * 4.5);
          // Upper airfoil catches warm sunrise light; underside receives subtle cool sky-bounce & backlit feather glow
          vec3 upperWhite = vec3(0.98, 0.95, 0.89) * ribs;
          vec3 lowerWhite = vec3(0.84, 0.87, 0.90) * (0.94 + 0.06 * ribs);
          vec3 whitePlume = mix(lowerWhite, upperWhite, isUpper);
          vec3 inkPlume = vec3(0.045, 0.065, 0.095) * (0.90 + 0.10 * ribs);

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
    // Deferred Hanbaiyu white-marble balustrade + tiled damp dark bluestone curbs/apron/submerged paving (zero cold-start load!)
    const cloneRepeat = (src: THREE.Texture, rx: number, ry: number): THREE.Texture => {
      const t = src.clone();
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
      return t;
    };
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
        marbleDeckMat.map = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_nor.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.normalMap = tex;
        marbleDeckMat.normalMap = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
        marbleDeckMat.normalMap.needsUpdate = true;
        marbleDeckMat.needsUpdate = true;
      },
    );
    loadDeferredTex(
      '/pbr/baked/bluestone_rough.webp',
      { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping },
      (tex) => {
        marbleStoneMat.roughnessMap = tex;
        marbleDeckMat.roughnessMap = cloneRepeat(tex, 6, 4);
        marbleStoneMat.needsUpdate = true;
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
      const a = sc.baseAng + animT * 0.008;
      sc.mesh.position.x = Math.sin(a) * sc.rad;
      sc.mesh.position.z = SUMMIT_CENTER_Z + Math.cos(a) * sc.rad;
      sc.mesh.lookAt(0, TERRACE4_Y + 1.8, SUMMIT_CENTER_Z);
      if (sc.mat.uniforms.uTime) sc.mat.uniforms.uTime.value = animT;
      sc.mat.uniforms.uWarm!.value = 0.28 + 0.72 * warmMix;
      sc.mat.uniforms.uStrength!.value =
        0.92 *
        lowTierScale *
        THREE.MathUtils.smoothstep(Math.max(warmMix, rimWarm * 0.4), 0.02, 0.56);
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

    // Keep legacy beige outerScrollRing disabled so our crisp pine-forested Wudang peaks & billowing cloud-sea breathe cleanly!
    outerScrollMat.uniforms.uSummitMix!.value = 0.0;
    outerHorizonRing.visible = false;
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
