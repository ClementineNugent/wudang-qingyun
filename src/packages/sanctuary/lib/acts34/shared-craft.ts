import * as THREE from 'three';
import { onMingArchKitReady } from '../craft/ming-arch-kit';

/**
 * acts34/shared-craft.ts — Shared Song-Ink Materials, Karst Cliff Shaders,
 * Translucent Panoramic & Cloud Shaders, Architectural Plaques/Lanterns,
 * and Non-Blocking Deferred Texture Hydration for Acts 3 & 4.
 *
 * Original WebGL2 / GLSL Implementation · Strict GLSL ES NaN-Safe
 */

export interface Acts34MaterialsPort {
  readonly redWallMat?: THREE.Material | null;
  readonly slateWallMat?: THREE.Material | null;
  readonly basaltWallMat?: THREE.Material | null;
  readonly stoneMat?: THREE.Material | null;
  readonly copingMat?: THREE.Material | null;
  readonly bronzeMat?: THREE.Material | null;
  readonly timberMat?: THREE.Material | null;
  readonly glazedTileMat?: THREE.Material | null;
  readonly glazedEaveMats?: THREE.Material | readonly THREE.Material[] | null;
  readonly bluestoneMaps?: unknown;
  readonly fogColor?: THREE.Color | THREE.ColorRepresentation | null;
}

export interface Acts34CurvedArchRoofOptions {
  readonly width?: number;
  readonly halfSpanZ?: number;
  readonly rise?: number;
  readonly yBase?: number;
  readonly zCenter?: number;
  readonly castShadow?: boolean;
}

export interface Acts34HelpersPort {
  readonly makeMingCurvedEaveGeo?: (
    lenZ: number,
    span: number,
    rise?: number,
    upkick?: number,
    thick?: number,
    dirX?: number,
  ) => THREE.BufferGeometry;
  readonly addCurvedArchRoof?: (
    parent: THREE.Object3D,
    options?: Acts34CurvedArchRoofOptions,
  ) => THREE.Object3D;
}

export interface Acts34SkyAssetsPort {
  readonly cloudPuffTexs?: readonly THREE.Texture[];
  readonly cloudSeaRealTex?: THREE.Texture | null;
}

export interface CreateActs34SharedCraftOptions {
  readonly root: THREE.Object3D;
  readonly materials?: Acts34MaterialsPort;
  readonly skyAssets?: Acts34SkyAssetsPort;
}

export interface DeferredTexOptions {
  readonly srgb?: boolean;
  readonly wrapS?: THREE.Wrapping;
  readonly wrapT?: THREE.Wrapping;
  readonly anisotropy?: number;
}

export interface KarstCragSpec {
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly yTop: number;
  readonly yBot: number;
  readonly segs?: number;
  readonly tiers?: number;
  readonly seed?: number;
  readonly taperPow?: number;
  readonly rectPow?: number;
  readonly skewX?: number;
  readonly skewZ?: number;
}

export interface AddBoxOptions {
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  readonly rotX?: number;
  readonly rotY?: number;
  readonly rotZ?: number;
}

export interface PlaqueStyleOptions {
  readonly bg?: string;
  readonly border?: string;
  readonly fg?: string;
  readonly subFg?: string;
}

export interface PanoramicPhotoOptions {
  readonly flipX?: boolean;
  readonly edgeSoftX?: number;
  readonly edgeSoftY?: number;
  readonly topAlphaSoft?: number;
  readonly warmTint?: readonly [number, number, number];
  readonly fogScale?: number;
  readonly opacity?: number;
  readonly depthWrite?: boolean;
  readonly skyKeyStrength?: number;
  readonly skyKeyMinY?: number;
  readonly dawnGrade?: number;
  readonly shadowLift?: number;
  readonly cloudVeilNear?: number;
  readonly cloudVeilFar?: number;
  readonly cloudVeilFade?: number;
}

export interface RealCloudPuffOptions {
  readonly baseOpacity?: number;
  readonly warmDawn?: number;
  readonly floorY?: number;
  readonly clipRightX?: number;
  readonly clipLeftX?: number;
}

export interface CutoutCliffOptions {
  readonly flipX?: boolean;
  readonly warmTint?: readonly [number, number, number];
  readonly fogScale?: number;
  readonly opacity?: number;
  readonly mistBaseY?: number;
  readonly mistTopY?: number;
  readonly swayAmp?: number;
}

export interface Acts34SharedCraft {
  readonly redWallMat: THREE.Material;
  readonly slateWallMat: THREE.Material;
  readonly basaltWallMat: THREE.Material | null | undefined;
  readonly stoneMat: THREE.Material;
  readonly copingMat: THREE.Material | null | undefined;
  readonly bronzeMat: THREE.Material | null | undefined;
  readonly timberMat: THREE.Material | null | undefined;
  readonly glazedEaveMats: THREE.Material | THREE.Material[] | null | undefined;
  readonly bluestoneMaps: unknown;
  readonly baseFogColor: THREE.Color;
  readonly glazedTileMat: THREE.Material;
  readonly gildedHairlineMat: THREE.MeshStandardMaterial;
  readonly darkBronzeMat: THREE.MeshStandardMaterial;
  readonly amberLanternMat: THREE.MeshStandardMaterial;
  readonly nanyanBasaltMat: THREE.Material;
  readonly heavenGateStoneMat: THREE.Material;
  readonly act3AshlarMat: THREE.ShaderMaterial;
  readonly act3VoussoirMat: THREE.ShaderMaterial;
  readonly act3DarkAshlarMat: THREE.ShaderMaterial;
  readonly act3CrimsonWallMat: THREE.ShaderMaterial;
  readonly act3PeacockTileMat: THREE.MeshPhysicalMaterial;
  readonly act3PeacockEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.Material];
  readonly act3AntiqueBronzeMat: THREE.MeshStandardMaterial;
  readonly act3IronMat: THREE.MeshStandardMaterial;
  readonly act3DoorWoodMat: THREE.MeshStandardMaterial;
  readonly act3WarmLanternCoreMat: THREE.MeshStandardMaterial;
  readonly act3CaihuaMat: THREE.MeshStandardMaterial;
  readonly fogAwareMats: THREE.ShaderMaterial[];
  readonly photoFallbackTex: THREE.DataTexture;
  readonly puffTexs: THREE.Texture[];
  readonly realCloudSeaTex: THREE.Texture;
  readonly karstCliffMat: THREE.ShaderMaterial;
  loadDeferredTex(
    url: string,
    options?: DeferredTexOptions,
    onReady?: (tex: THREE.Texture) => void,
  ): void;
  registerPuffUniform(idx: number, uniformObj?: THREE.IUniform<THREE.Texture> | null): void;
  registerCloudSeaUniform(uniformObj?: THREE.IUniform<THREE.Texture> | null): void;
  ensureCloudFallbacksLoaded(): void;
  ensureKarstTexturesLoaded(): void;
  ensureAct3CraftTexturesLoaded(): void;
  addSculptedKarstCrag(parent: THREE.Object3D, spec: KarstCragSpec): THREE.Mesh;
  addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    options?: AddBoxOptions,
  ): THREE.Mesh;
  makePlaqueMaterial(text: string, subText?: string, options?: PlaqueStyleOptions): THREE.Material;
  buildMinimalLantern(
    x: number,
    y: number,
    z: number,
    scale?: number,
    onPost?: boolean,
    wallMountSide?: number,
    parent?: THREE.Object3D,
  ): THREE.Group;
  makePanoramicPhotoMat(tex: THREE.Texture, options?: PanoramicPhotoOptions): THREE.ShaderMaterial;
  makeCutoutCliffMat(tex: THREE.Texture, options?: CutoutCliffOptions): THREE.ShaderMaterial;
  makeRealCloudPuffMat(tex: THREE.Texture, options?: RealCloudPuffOptions): THREE.ShaderMaterial;
  syncFog(color?: THREE.Color | null, density?: number): void;
}

interface DeferredTexCacheEntry {
  tex: THREE.Texture | null;
  listeners: Array<(tex: THREE.Texture) => void>;
}

export function createActs34SharedCraft({
  root,
  materials = {},
  skyAssets = {},
}: CreateActs34SharedCraftOptions): Acts34SharedCraft {
  const {
    basaltWallMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats,
    bluestoneMaps,
    fogColor,
  } = materials;

  const redWallMat =
    materials.redWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x8f2c22,
      roughness: 0.72,
      metalness: 0.04,
    });

  const slateWallMat =
    materials.slateWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x4b5762,
      roughness: 0.74,
      metalness: 0.08,
    });

  const stoneMat =
    materials.stoneMat ??
    new THREE.MeshStandardMaterial({
      color: 0x67747f,
      roughness: 0.76,
      metalness: 0.06,
    });

  const baseFogColor =
    fogColor instanceof THREE.Color ? fogColor.clone() : new THREE.Color(fogColor ?? 0xb6c8d6);

  const glazedTileMat =
    materials.glazedTileMat ??
    new THREE.MeshPhysicalMaterial({
      color: 0x1e6b7c,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.4,
    });

  // Real HDRI IBL metallic bronze & gilded gold — ZERO fake constant emissive!
  const gildedHairlineMat = new THREE.MeshStandardMaterial({
    color: 0xdcb86c,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 1.55,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x473a2b,
    roughness: 0.38,
    metalness: 0.8,
    envMapIntensity: 1.25,
  });

  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xf4c77e,
    emissive: new THREE.Color(0xd87b22),
    emissiveIntensity: 0.88,
    roughness: 0.42,
    metalness: 0.04,
  });

  const nanyanBasaltMat =
    basaltWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x45525f,
      roughness: 0.72,
      metalness: 0.08,
    });

  const heavenGateStoneMat =
    basaltWallMat ??
    new THREE.MeshStandardMaterial({
      color: 0x45525f,
      roughness: 0.68,
      metalness: 0.08,
    });

  const fogAwareMats: THREE.ShaderMaterial[] = [];

  /* --------------------------------------------------------------------------
     Non-Blocking Deferred Texture Hydration + 1x1 Valid WebGL2 Placeholders
     (NEVER touches blocking startup loadMgr — zero WebGL texture warnings!)
     -------------------------------------------------------------------------- */
  function makeSolidDataTex(
    rgba: readonly [number, number, number, number],
    { srgb = true, repeat = false }: { readonly srgb?: boolean; readonly repeat?: boolean } = {},
  ): THREE.DataTexture {
    const tex = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  const rockFallbackDiff = makeSolidDataTex([138, 134, 124, 255], { srgb: true, repeat: true });
  const rockFallbackNor = makeSolidDataTex([128, 128, 255, 255], { srgb: false, repeat: true });
  const roughFallbackTex = makeSolidDataTex([196, 196, 196, 255], { srgb: false, repeat: true });
  const plasterFallbackDiff = makeSolidDataTex([154, 72, 54, 255], { srgb: true, repeat: true });
  const caihuaFallbackDiff = makeSolidDataTex([42, 84, 108, 255], { srgb: true, repeat: true });
  const photoFallbackTex = makeSolidDataTex([168, 182, 194, 255], { srgb: true, repeat: false });
  const cloudFallbackTex = makeSolidDataTex([255, 255, 255, 0], { srgb: true, repeat: true });

  // Extract already-loaded PBR textures from passed-in sanctuary materials (ZERO extra cold-start loads!)
  const bsMaps = bluestoneMaps as
    | { readonly diff?: THREE.Texture; readonly nor?: THREE.Texture; readonly rough?: THREE.Texture }
    | null
    | undefined;
  const act3StoneDiff = bsMaps?.diff ?? rockFallbackDiff;
  const act3StoneNor = bsMaps?.nor ?? rockFallbackNor;
  const act3StoneRough = bsMaps?.rough ?? roughFallbackTex;

  const redShaderU =
    redWallMat instanceof THREE.ShaderMaterial
      ? (redWallMat.uniforms as Record<string, THREE.IUniform | undefined>)
      : null;
  const act3PlasterDiff =
    (redShaderU?.uMap?.value as THREE.Texture | undefined) ?? plasterFallbackDiff;
  const act3PlasterNor =
    (redShaderU?.uNorMap?.value as THREE.Texture | undefined) ?? rockFallbackNor;
  const act3PlasterRough =
    (redShaderU?.uRoughMap?.value as THREE.Texture | undefined) ?? roughFallbackTex;

  const tileStd = glazedTileMat as THREE.MeshPhysicalMaterial;
  const timberStd = timberMat as THREE.MeshStandardMaterial | null | undefined;

  /* --------------------------------------------------------------------------
     Scene 3 Bespoke Ming Architectural Materials (Mossy Dressed Ashlar,
     Carved Voussoir Trim, Weathered Cinnabar Plaster, Peacock Turquoise Glaze,
     Patinated Antique Bronze, Forged Iron, Rustic Timber Doors & HeXi Caihua)
     Strictly isolated to Scene 3 — ZERO impact on Act 4 materials!
     -------------------------------------------------------------------------- */
  function makeAct3StoneShader({
    baseWarm,
    baseCool,
    uvScale = 0.42,
    bumpGain = 0.92,
    mossStrength = 0.56,
    isTrim = 0.0,
  }: {
    readonly baseWarm: readonly [number, number, number];
    readonly baseCool: readonly [number, number, number];
    readonly uvScale?: number;
    readonly bumpGain?: number;
    readonly mossStrength?: number;
    readonly isTrim?: number;
  }): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: false,
      depthWrite: true,
      uniforms: {
        uMap: { value: act3StoneDiff },
        uNorMap: { value: act3StoneNor },
        uRoughMap: { value: act3StoneRough },
        uBaseWarm: { value: new THREE.Vector3(baseWarm[0], baseWarm[1], baseWarm[2]) },
        uBaseCool: { value: new THREE.Vector3(baseCool[0], baseCool[1], baseCool[2]) },
        uUvScale: { value: uvScale },
        uBumpGain: { value: bumpGain },
        uMossStrength: { value: mossStrength },
        uIsTrim: { value: isTrim },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0042 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform sampler2D uNorMap;
        uniform sampler2D uRoughMap;
        uniform vec3 uBaseWarm;
        uniform vec3 uBaseCool;
        uniform float uUvScale;
        uniform float uBumpGain;
        uniform float uMossStrength;
        uniform float uIsTrim;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vW;
        varying vec3 vN;

        float aHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float aNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x),
            mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float aFbm(vec2 p) {
          float v = 0.54 * aNoise(p);
          p = p * 2.05 + vec2(3.7, 1.9);
          v += 0.29 * aNoise(p);
          p = p * 2.12 + vec2(6.4, 4.3);
          v += 0.17 * aNoise(p);
          return v;
        }

        void main() {
          vec3 N0 = normalize(vN);
          vec3 an = abs(N0);
          vec3 tw = pow(an, vec3(5.0));
          tw /= max(tw.x + tw.y + tw.z, 0.0001);

          vec2 uvX = vW.zy * uUvScale;
          vec2 uvY = vW.xz * uUvScale;
          vec2 uvZ = vW.xy * uUvScale;

          vec3 tx = texture2D(uMap, uvX).rgb * tw.x
                  + texture2D(uMap, uvY).rgb * tw.y
                  + texture2D(uMap, uvZ).rgb * tw.z;
          vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
          vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
          vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
          vec3 worldPerturb = vec3(0.0, nX.y, nX.x) * tw.x
                            + vec3(nY.x, 0.0, nY.y) * tw.y
                            + vec3(nZ.x, nZ.y, 0.0) * tw.z;
          float rough = texture2D(uRoughMap, uvX).r * tw.x
                      + texture2D(uRoughMap, uvY).r * tw.y
                      + texture2D(uRoughMap, uvZ).r * tw.z;
          vec3 N = normalize(N0 + worldPerturb * uBumpGain);

          // Multi-scale ashlar stone block tonal variation + mortar crevices
          vec2 faceUv = an.y > 0.7 ? vW.xz : (an.x > an.z ? vW.zy : vW.xy);
          float macroN = aFbm(faceUv * 0.42 + vec2(2.1, 4.7));
          float microN = aNoise(faceUv * 3.4 + vec2(1.3, 5.1));
          float courseY = floor(vW.y * 2.65);
          float blockX = floor((an.x > an.z ? vW.z : vW.x) * 1.35 + mod(courseY, 2.0) * 0.5);
          float blockTone = aHash(vec2(blockX, courseY));

          // Crisp mortar courses on vertical walls & stone slabs on horizontal treads/walkways
          float mortar = 1.0;
          if (an.y > 0.72) {
            float sx = fract(vW.x * 0.96 + mod(floor(vW.z * 0.92), 2.0) * 0.5);
            float sz = fract(vW.z * 1.08);
            float jx = smoothstep(0.02, 0.065, abs(sx - 0.5));
            float jz = smoothstep(0.02, 0.065, abs(sz - 0.5));
            float slabHash = aHash(vec2(floor(vW.x * 0.96), floor(vW.z * 1.08)));
            mortar = mix(0.46, 1.0, jx * jz) * (0.86 + 0.24 * slabHash);
          } else {
            float cy = fract(vW.y * 2.65);
            float cx = fract((an.x > an.z ? vW.z : vW.x) * 1.35 + mod(courseY, 2.0) * 0.5);
            float jy = smoothstep(0.025, 0.08, abs(cy - 0.5));
            float jx = smoothstep(0.022, 0.07, abs(cx - 0.5));
            mortar = mix(mix(0.48, 0.62, uIsTrim), 1.0, jy * jx) * (0.86 + 0.24 * blockTone);
          }

          // Warm weathered ochre-limestone vs cool mossy grey granite balance (grounded mid-dark stone matching act3_target_a/b!)
          float luma = dot(tx, vec3(0.299, 0.587, 0.114));
          vec3 stoneColor = mix(uBaseCool, uBaseWarm, clamp(macroN * 0.62 + blockTone * 0.38, 0.0, 1.0));
          vec3 albedo = mix(tx, vec3(luma), 0.25) * stoneColor * (0.94 + 0.22 * microN) * mortar;

          // Stairway 3 & Terrace 3 elevation reference for damp base & mossy crevices
          float nz = -vW.z;
          float onStair3 = smoothstep(161.2, 162.4, nz) * (1.0 - smoothstep(183.6, 184.8, nz));
          float stairY = mix(9.2, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
          float floorRef = mix(9.2, stairY, onStair3);
          float relY = max(vW.y - floorRef, 0.0);

          // Olive-emerald Wudang mountain moss tucked into crevices, lower damp courses & step edges
          float dampZone = 1.0 - smoothstep(0.0, 1.55, relY);
          float ledgeMask = smoothstep(0.42, 0.92, N.y);
          float stairEdgeMoss = onStair3 * smoothstep(1.15, 2.65, abs(vW.x)) * (0.55 + 0.45 * ledgeMask);
          float mossNoise = smoothstep(0.40, 0.76, macroN * 0.66 + microN * 0.34);
          float mossMask = clamp((dampZone * 0.56 + ledgeMask * 0.42 + stairEdgeMoss * 0.80) * mossNoise * uMossStrength, 0.0, 0.82);
          vec3 mossCol = vec3(0.11, 0.16, 0.08) * (0.72 + 0.45 * microN);
          albedo = mix(albedo, mossCol, mossMask);

          // Subtle capillary wet waterline darkening right beside Terrace 3 mirror pool (z in [-161.5, -121.5])
          float poolZone = smoothstep(121.0, 122.2, nz) * (1.0 - smoothstep(161.2, 162.2, nz));
          float wetEdge = poolZone * (1.0 - smoothstep(0.0, 0.32, relY)) * (1.0 - an.y);
          albedo *= mix(1.0, 0.46, wetEdge * 0.75);

          // Moody foreground arch chiaroscuro on Ertianmen (z in [-173.2, -170.8]) so bright sunlit mist & Santianmen POP in Shot B!
          float inErtianmen = smoothstep(170.5, 171.2, nz) * (1.0 - smoothstep(172.8, 173.5, nz));
          float archTunnelAo = inErtianmen * mix(0.68, 0.88, smoothstep(2.4, 4.6, abs(vW.x)));
          float ertShade = mix(1.0, archTunnelAo, inErtianmen);

          // Directional golden morning sunlight from upper-left-front + cool mountain sky fill
          vec3 L = normalize(vec3(-0.56, 0.66, 0.50));
          vec3 V = normalize(cameraPosition - vW);
          vec3 H = normalize(L + V);
          float ndl = max(dot(N, L), 0.0);
          float wrapNdl = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
          float ndh = max(dot(N, H), 0.0);
          float specPow = mix(14.0, 42.0, clamp(1.0 - rough, 0.0, 1.0));
          float spec = pow(max(ndh, 0.0001), specPow) * (0.10 + 0.14 * (1.0 - rough));

          // Bold stair tread vs riser chiaroscuro so every single step reads with dramatic depth!
          float isStepTread = onStair3 * smoothstep(0.72, 0.92, an.y);
          float isStepRiser = onStair3 * smoothstep(0.72, 0.92, an.z);
          float treadLift = mix(1.0, 1.18, isStepTread);
          float riserShade = mix(1.0, 0.36, isStepRiser);

          // Diagonal golden morning sunbeam pools raking from top-left across Stairway 3 steps & cheek-walls!
          float bDist1 = ((vW.x + (nz - 171.5) * 0.46) - 0.35) / 2.15;
          float bDist2 = ((vW.x + (nz - 176.8) * 0.48) - 0.05) / 2.55;
          float beamBand1 = exp(-(bDist1 * bDist1));
          float beamBand2 = exp(-(bDist2 * bDist2));
          float beamZone = smoothstep(164.0, 168.5, nz) * (1.0 - smoothstep(182.5, 185.0, nz));
          float sunShaft = clamp((beamBand1 * 0.78 + beamBand2 * 1.0) * beamZone * (0.42 + 0.58 * max(N.y, 0.0)), 0.0, 1.0);

          vec3 skyFill = mix(vec3(0.32, 0.37, 0.41), vec3(0.50, 0.52, 0.51), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
          vec3 sunCol = vec3(1.12, 1.00, 0.80);
          vec3 lightAcc = skyFill * 0.56
                        + sunCol * (ndl * 0.68 + wrapNdl * 0.32) * 0.80 * treadLift * riserShade
                        + vec3(1.02, 0.80, 0.44) * sunShaft * 0.78;
          lightAcc *= ertShade;

          // Warm golden-amber glow from Ertianmen, Santianmen & Yitianmen lanterns grazing nearby stone arches/jambs
          float lampGlow = 0.0;
          vec3 dE1 = vW - vec3(-3.78, 15.25, -171.00);
          vec3 dE2 = vW - vec3( 3.78, 15.25, -171.00);
          vec3 dS1 = vW - vec3(-3.55, 17.95, -182.35);
          vec3 dS2 = vW - vec3( 3.55, 17.95, -182.35);
          vec3 dY1 = vW - vec3(-4.38, 10.22, -162.65);
          vec3 dY2 = vW - vec3( 4.38, 10.22, -162.65);
          lampGlow += exp(-dot(dE1, dE1) * 0.28) + exp(-dot(dE2, dE2) * 0.28);
          lampGlow += (exp(-dot(dS1, dS1) * 0.24) + exp(-dot(dS2, dS2) * 0.24)) * 1.15;
          lampGlow += (exp(-dot(dY1, dY1) * 0.40) + exp(-dot(dY2, dY2) * 0.40)) * 0.85;
          lightAcc += vec3(1.45, 0.78, 0.26) * lampGlow * 0.62;

          // Subtle bevel/cavity edge relief on radial voussoirs & keystones
          float trimHighlight = uIsTrim * (0.04 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0) + 0.04 * ndl);
          vec3 col = albedo * lightAcc + sunCol * spec * treadLift * ertShade + vec3(0.86, 0.80, 0.68) * trimHighlight;

          // Atmospheric perspective: gentle warm golden-cream valley haze on upper Stairway 3 (never cold dead grey wall!)
          float dist = length(cameraPosition - vW);
          float stairWarmZone = smoothstep(169.0, 181.5, nz);
          float effDensity = min(uFogDensity, mix(0.0048, 0.0064, stairWarmZone));
          float fd = effDensity * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.46);
          vec3 mistCol = mix(uFogColor, vec3(0.92, 0.86, 0.72), stairWarmZone * 0.82);
          col = mix(col, mistCol, fogF);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  const act3AshlarMat = makeAct3StoneShader({
    baseWarm: [0.54, 0.51, 0.45],
    baseCool: [0.34, 0.37, 0.36],
    uvScale: 0.42,
    bumpGain: 1.04,
    mossStrength: 0.64,
    isTrim: 0.0,
  });

  const act3VoussoirMat = makeAct3StoneShader({
    baseWarm: [0.64, 0.60, 0.53],
    baseCool: [0.42, 0.44, 0.42],
    uvScale: 0.48,
    bumpGain: 1.15,
    mossStrength: 0.5,
    isTrim: 1.0,
  });

  const act3DarkAshlarMat = makeAct3StoneShader({
    baseWarm: [0.38, 0.37, 0.33],
    baseCool: [0.26, 0.29, 0.28],
    uvScale: 0.38,
    bumpGain: 0.92,
    mossStrength: 0.72,
    isTrim: 0.0,
  });

  // Aged mottled Ming terracotta-cinnabar plaster with deep historic tone & warm amber lantern pools!
  const act3CrimsonWallMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uMap: { value: act3PlasterDiff },
      uNorMap: { value: act3PlasterNor },
      uRoughMap: { value: act3PlasterRough },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uNorMap;
      uniform sampler2D uRoughMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vW;
      varying vec3 vN;

      float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x),
          mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float cFbm(vec2 p) {
        float v = 0.55 * cNoise(p);
        p = p * 2.08 + vec2(4.2, 1.7);
        v += 0.28 * cNoise(p);
        p = p * 2.13 + vec2(7.1, 5.3);
        v += 0.17 * cNoise(p);
        return v;
      }

      void main() {
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        vec3 tw = pow(an, vec3(5.0));
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        float uvScale = 0.36;
        vec2 uvX = vW.zy * uvScale;
        vec2 uvY = vW.xz * uvScale;
        vec2 uvZ = vW.xy * uvScale;

        vec3 tx = texture2D(uMap, uvX).rgb * tw.x
                + texture2D(uMap, uvY).rgb * tw.y
                + texture2D(uMap, uvZ).rgb * tw.z;
        vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
        vec3 worldPerturb = vec3(0.0, nX.y, nX.x) * tw.x
                          + vec3(nY.x, 0.0, nY.y) * tw.y
                          + vec3(nZ.x, nZ.y, 0.0) * tw.z;
        vec3 N = normalize(N0 + worldPerturb * 1.25);

        vec2 pUv = an.x > an.z ? vW.zy : vW.xy;
        float mottle = cFbm(pUv * 0.48 + vec2(1.9, 3.3));
        float finePat = cNoise(pUv * 4.2 + vec2(5.1, 2.7));
        float rainStreak = cFbm(vec2(pUv.x * 5.2, pUv.y * 0.44 + 2.1));

        // Authentic weathered deep Ming temple terracotta-cinnabar plaster (rich earthy oxide red, zero neon orange!)
        vec3 cinnabarBase = pow(max(tx, vec3(0.001)), vec3(1.18)) * vec3(0.48, 0.21, 0.16);
        cinnabarBase = mix(cinnabarBase * vec3(0.66, 0.60, 0.58), cinnabarBase * vec3(1.12, 1.05, 0.96), mottle);
        // Subtle aged limewash patina & rainwater streaks
        float limeFlake = smoothstep(0.64, 0.85, mottle * 0.64 + finePat * 0.36);
        vec3 albedo = mix(cinnabarBase, vec3(0.26, 0.16, 0.12), limeFlake * 0.42);
        albedo = mix(albedo, albedo * vec3(0.54, 0.49, 0.47), smoothstep(0.48, 0.80, rainStreak) * 0.46);

        float nz = -vW.z;
        float onStair3 = smoothstep(161.2, 162.4, nz) * (1.0 - smoothstep(184.0, 185.5, nz));
        float stairY = mix(9.2, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
        float floorRef = mix(9.2, stairY, onStair3);
        float relY = max(vW.y - floorRef, 0.0);
        float dampBase = 1.0 - smoothstep(0.35, 1.45, relY);
        albedo *= mix(1.0, 0.56, dampBase * 0.68);
        // Deep overhanging eave shadow along top of Nanyan right gallery wall
        float eaveAo = mix(0.36, 1.0, smoothstep(0.0, 1.35, max(5.25 - relY, 0.0)));
        albedo *= mix(1.0, eaveAo, 1.0 - onStair3);

        // Moody shadow framing on Ertianmen's foreground red flank walls so golden wall sconces bloom dramatically!
        float inErt = smoothstep(170.4, 171.2, nz) * (1.0 - smoothstep(172.8, 173.6, nz));
        float ertMood = mix(1.0, 0.64, inErt);

        vec3 L = normalize(vec3(-0.56, 0.66, 0.50));
        float ndl = max(dot(N, L), 0.0);
        float wrapNdl = clamp((dot(N, L) + 0.34) / 1.34, 0.0, 1.0);
        vec3 skyFill = vec3(0.34, 0.38, 0.42) * (0.52 + 0.48 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 sunCol = vec3(1.06, 0.94, 0.76);
        vec3 lightAcc = (skyFill * 0.58 + sunCol * (ndl * 0.64 + wrapNdl * 0.36) * 0.84) * ertMood;

        // Focused warm golden-amber lantern light pools on Ertianmen flanks, Santianmen facade & Nanyan gallery sconces!
        float halo = 0.0;
        vec3 eL = vW - vec3(-3.78, 15.25, -171.00);
        vec3 eR = vW - vec3( 3.78, 15.25, -171.00);
        halo += (exp(-dot(eL, eL) * 0.62) + exp(-dot(eR, eR) * 0.62)) * 2.15;
        vec3 sL = vW - vec3(-3.55, 17.95, -182.35);
        vec3 sR = vW - vec3( 3.55, 17.95, -182.35);
        halo += (exp(-dot(sL, sL) * 0.52) + exp(-dot(sR, sR) * 0.52)) * 2.1;
        // Right Nanyan gallery wall sconces + framed picture museum lights
        vec3 g1 = vW - vec3(5.55, 12.65, -143.8);
        vec3 g2 = vW - vec3(5.55, 12.65, -152.6);
        vec3 g3 = vW - vec3(5.55, 12.85, -153.8);
        vec3 g4 = vW - vec3(5.55, 12.85, -159.2);
        halo += (exp(-dot(g1, g1) * 0.55) + exp(-dot(g2, g2) * 0.55)
               + exp(-dot(g3, g3) * 0.58) + exp(-dot(g4, g4) * 0.58)) * 1.45;
        vec3 p1 = vW - vec3(5.65, 11.85, -139.0);
        vec3 p2 = vW - vec3(5.65, 11.85, -148.5);
        vec3 p3 = vW - vec3(5.65, 11.85, -156.5);
        halo += (exp(-dot(p1, p1) * 0.28) + exp(-dot(p2, p2) * 0.28) + exp(-dot(p3, p3) * 0.28)) * 0.68;

        lightAcc += vec3(1.55, 0.84, 0.28) * halo;

        vec3 col = albedo * lightAcc;
        float dist = length(cameraPosition - vW);
        float stairWarmZone = smoothstep(169.0, 181.5, nz);
        float effDensity = min(uFogDensity, mix(0.0046, 0.0062, stairWarmZone));
        float fd = effDensity * dist;
        float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.44);
        vec3 mistCol = mix(uFogColor, vec3(0.92, 0.86, 0.72), stairWarmZone * 0.82);
        col = mix(col, mistCol, fogF);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(act3CrimsonWallMat);

  // Rich Glossy Ming Peacock-Turquoise Glazed Ceramic Barrel Tiles (vibrant jade-teal glaze matching act3_target_a/b!)
  const act3PeacockTileMat = new THREE.MeshPhysicalMaterial({
    map: tileStd?.map ?? null,
    normalMap: tileStd?.normalMap ?? null,
    normalScale: new THREE.Vector2(2.6, 2.6),
    roughnessMap: tileStd?.roughnessMap ?? null,
    color: 0x269b98,
    emissive: new THREE.Color(0x093a3e),
    emissiveIntensity: 0.44,
    roughness: 0.15,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 2.3,
  });
  act3PeacockTileMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAct3TileW;\nvarying vec3 vAct3TileN;')
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vAct3TileN = normalize(mat3(modelMatrix) * objectNormal);`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vAct3TileW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAct3TileW;\nvarying vec3 vAct3TileN;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 ptV = normalize(cameraPosition - vAct3TileW);
         vec3 ptN = normalize(vAct3TileN);
         float ptNdv = clamp(abs(dot(ptN, ptV)), 0.0, 1.0);
         float ptOm = max(1.0 - ptNdv, 0.0001);
         float ptFres = ptOm * ptOm * ptOm;
         float ptUp = smoothstep(0.05, 0.85, ptN.y);
         // Crisp porcelain turquoise-jade morning sky sheen along barrel-tile crests
         totalEmissiveRadiance += vec3(0.24, 0.56, 0.56) * ((0.18 + 0.82 * ptFres) * ptUp * 0.36);`,
      );
  };
  act3PeacockTileMat.customProgramCacheKey = () => 'wudang_act3_peacock_tile_v2';
  const act3WarmSoffitMat = new THREE.MeshStandardMaterial({
    map: timberStd?.map ?? null,
    normalMap: timberStd?.normalMap ?? null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: timberStd?.roughnessMap ?? null,
    color: 0x5d3d2c,
    emissive: new THREE.Color(0x180e08),
    emissiveIntensity: 0.24,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });
  const act3PeacockEaveMats = [act3PeacockTileMat, act3WarmSoffitMat] as const;

  // Muted patinated antique temple bronze (rich weathered bronze patina — zero neon yellow!)
  const act3AntiqueBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x765e36,
    roughness: 0.48,
    metalness: 0.66,
    envMapIntensity: 0.72,
  });

  // Dark forged iron for Ertianmen strap hinges, lantern brackets & mullions
  const act3IronMat = new THREE.MeshStandardMaterial({
    color: 0x24201d,
    roughness: 0.54,
    metalness: 0.74,
    envMapIntensity: 0.68,
  });

  // Weathered rustic crimson timber planks for Ertianmen's open recessed doors
  const act3DoorWoodMat = new THREE.MeshStandardMaterial({
    map: timberStd?.map ?? null,
    normalMap: timberStd?.normalMap ?? null,
    normalScale: new THREE.Vector2(1.6, 1.6),
    roughnessMap: timberStd?.roughnessMap ?? null,
    color: 0x842b1d,
    emissive: new THREE.Color(0x1c0804),
    emissiveIntensity: 0.22,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.26,
  });

  // Warm golden-amber candle-paper palace lantern core (rich glowing amber — never clipped flat white!)
  const act3WarmLanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: new THREE.Color(0xff9224),
    emissiveIntensity: 1.55,
    roughness: 0.3,
    metalness: 0.02,
    toneMapped: false,
  });

  // Polychrome Ming HeXi Caihua dragon frieze (hydrated lazily via ensureAct3CraftTexturesLoaded!)
  const act3CaihuaMat = new THREE.MeshStandardMaterial({
    map: caihuaFallbackDiff,
    color: 0xd8d2c6,
    emissive: new THREE.Color(0x162228),
    emissiveIntensity: 0.22,
    roughness: 0.64,
    metalness: 0.08,
    envMapIntensity: 0.45,
  });

  const deferredTexLoader =
    typeof document !== 'undefined' && typeof document.createElementNS === 'function'
      ? new THREE.TextureLoader()
      : null;
  const deferredTexCache = new Map<string, DeferredTexCacheEntry>();

  function loadDeferredTex(
    url: string,
    {
      srgb = true,
      wrapS = THREE.ClampToEdgeWrapping,
      wrapT = THREE.ClampToEdgeWrapping,
      anisotropy = 4,
    }: DeferredTexOptions = {},
    onReady?: (tex: THREE.Texture) => void,
  ): void {
    if (!deferredTexLoader) return;
    const key = `${url}|${srgb ? 1 : 0}|${wrapS}|${wrapT}`;
    let entry = deferredTexCache.get(key);
    if (entry) {
      if (entry.tex) {
        onReady?.(entry.tex);
      } else if (onReady) {
        entry.listeners.push(onReady);
      }
      return;
    }
    entry = { tex: null, listeners: onReady ? [onReady] : [] };
    deferredTexCache.set(key, entry);
    deferredTexLoader.load(
      url,
      (tex) => {
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = wrapS;
        tex.wrapT = wrapT;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        entry.tex = tex;
        for (const fn of entry.listeners) fn(tex);
        entry.listeners.length = 0;
      },
      undefined,
      () => {
        entry.listeners.length = 0;
        if (deferredTexCache.get(key) === entry) deferredTexCache.delete(key);
      },
    );
  }

  // Optional fallback cloud texture bindings (only triggered when skyAssets were not supplied)
  const hasProvidedPuffs = Boolean(skyAssets.cloudPuffTexs && skyAssets.cloudPuffTexs.length >= 4);
  const hasProvidedCloudSea = Boolean(skyAssets.cloudSeaRealTex);
  const puffTexs: THREE.Texture[] = hasProvidedPuffs
    ? [...(skyAssets.cloudPuffTexs ?? [])]
    : [cloudFallbackTex, cloudFallbackTex, cloudFallbackTex, cloudFallbackTex];
  const realCloudSeaTex: THREE.Texture = skyAssets.cloudSeaRealTex ?? cloudFallbackTex;
  const fallbackPuffUniforms: [
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
    Array<THREE.IUniform<THREE.Texture>>,
  ] = [[], [], [], []];
  const fallbackCloudSeaUniforms: Array<THREE.IUniform<THREE.Texture>> = [];
  let cloudFallbacksTriggered = hasProvidedPuffs && hasProvidedCloudSea;

  function registerPuffUniform(
    idx: number,
    uniformObj?: THREE.IUniform<THREE.Texture> | null,
  ): void {
    if (!hasProvidedPuffs && uniformObj) {
      const bucket = fallbackPuffUniforms[((idx % 4) + 4) % 4];
      bucket?.push(uniformObj);
    }
  }

  function registerCloudSeaUniform(uniformObj?: THREE.IUniform<THREE.Texture> | null): void {
    if (!hasProvidedCloudSea && uniformObj) {
      fallbackCloudSeaUniforms.push(uniformObj);
    }
  }

  function ensureCloudFallbacksLoaded(): void {
    if (cloudFallbacksTriggered) return;
    cloudFallbacksTriggered = true;
    if (!hasProvidedPuffs) {
      for (let i = 0; i < 4; i++) {
        loadDeferredTex(`/real_v7/skies/cloud_puff_${i + 1}.webp`, { srgb: true }, (tex) => {
          puffTexs[i] = tex;
          const list = fallbackPuffUniforms[i];
          if (!list) return;
          for (const u of list) u.value = tex;
        });
      }
    }
    if (!hasProvidedCloudSea) {
      loadDeferredTex(
        '/real_v7/skies/cloud_sea_real.webp',
        {
          srgb: true,
          wrapS: THREE.RepeatWrapping,
          wrapT: THREE.RepeatWrapping,
        },
        (tex) => {
          for (const u of fallbackCloudSeaUniforms) u.value = tex;
        },
      );
    }
  }

  /* --------------------------------------------------------------------------
     Helper: Song Shanshui Sculpted Wudang Quartzite Karst Cliff Shader & Builder
     Shared 1024px domain-warped Wudang blue-grey quartzite albedo + Scharr triplanar normal map
     & sharp ax-cut Song 斧劈皴 faceted rock spires harmonized 1:1 with Act 2 Zixiao Floating Island!
     -------------------------------------------------------------------------- */
  const karstCliffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDawnMix: { value: 0 },
      uRockMap: { value: rockFallbackDiff },
      uRockNor: { value: rockFallbackNor },
      uFogColor: { value: baseFogColor.clone() },
      uFogDensity: { value: 0.0042 },
      uSunDir: { value: new THREE.Vector3(0.36, 0.68, 0.64).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta; // x = crevice AO, y = moss crevice mask, z = root mist dissolve
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;
      void main() {
        vMeta = aMeta;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDawnMix;
      uniform sampler2D uRockMap;
      uniform sampler2D uRockNor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vMeta;

      float kHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float kNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(kHash(i), kHash(i + vec2(1.0, 0.0)), f.x),
                   mix(kHash(i + vec2(0.0, 1.0)), kHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        // Crisp Song 斧劈皴 chiseled angular rock facet normals + world-space triplanar Scharr normal relief!
        vec3 N0 = normalize(vN);
        vec3 an = abs(N0);
        vec3 tw = pow(an, vec3(5.0));
        tw /= max(tw.x + tw.y + tw.z, 0.0001);

        float rs = 0.22;
        vec2 uvX = vW.zy * rs;
        vec2 uvY = vW.xz * rs;
        vec2 uvZ = vW.xy * rs;

        vec3 rockTex = texture2D(uRockMap, uvX).rgb * tw.x
                     + texture2D(uRockMap, uvY).rgb * tw.y
                     + texture2D(uRockMap, uvZ).rgb * tw.z;
        vec3 nX = texture2D(uRockNor, uvX).rgb * 2.0 - 1.0;
        vec3 nY = texture2D(uRockNor, uvY).rgb * 2.0 - 1.0;
        vec3 nZ = texture2D(uRockNor, uvZ).rgb * 2.0 - 1.0;
        vec3 worldPerturb = vec3(0.0, nX.y, nX.x) * tw.x
                          + vec3(nY.x, 0.0, nY.y) * tw.y
                          + vec3(nZ.x, nZ.y, 0.0) * tw.z;
        vec3 N = normalize(N0 + worldPerturb * 0.64);

        vec3 L = normalize(uSunDir);
        float ndl = max(dot(N, L), 0.0);
        float wrapNdl = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
        float hemi = 0.44 + 0.56 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

        // Non-periodic macro Song ink variation breaking UV repetition cleanly across tall karst faces
        float cMacro = kNoise(vW.xz * 0.16 + vW.y * 0.11);
        float cMid = kNoise(vec2(vW.x * 0.55 - vW.z * 0.42, vW.y * 0.65));
        float cAo = clamp(vMeta.x, 0.20, 1.0);

        // Sunlit warm weathered limestone-granite cliffs with subtle olive-jade ledge moss
        vec3 rockTint = mix(vec3(0.56, 0.57, 0.54), vec3(0.76, 0.74, 0.68), cMacro * 0.58 + cMid * 0.42);
        vec3 rockAlbedo = rockTex * rockTint * (0.44 + 0.62 * cAo);
        // Crisp warm morning mineral rim-catchlight on sunlit upward cliff facets
        float upLit = smoothstep(0.35, 0.88, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(1.10, 1.10, 1.04) + vec3(0.010, 0.010, 0.008), upLit * 0.34);
        // Deep cool ink-slate overhang shading on downward crags
        float underFace = 1.0 - smoothstep(-0.65, 0.05, N.y);
        rockAlbedo = mix(rockAlbedo, rockAlbedo * vec3(0.48, 0.54, 0.56), underFace * 0.52);

        // Rich emerald-olive cliff moss tucked into sunlit upper rock ledges
        float slopeShelf = smoothstep(0.48, 0.86, N.y);
        float mossMask = clamp(vMeta.y, 0.0, 1.0) * slopeShelf * smoothstep(0.36, 0.76, cMacro);
        rockAlbedo = mix(rockAlbedo, vec3(0.07, 0.14, 0.065) * (0.68 + 0.48 * cAo), mossMask * 0.58);

        vec3 skyCol = mix(vec3(0.42, 0.52, 0.60), uFogColor * 0.90, 0.48);
        skyCol = mix(skyCol, vec3(0.68, 0.56, 0.46), uDawnMix * 0.36);
        vec3 sunCol = mix(vec3(1.16, 1.08, 0.96), vec3(1.32, 1.02, 0.72), uDawnMix * 0.70);
        vec3 col = rockAlbedo * (skyCol * hemi * 0.82 + sunCol * (ndl * 0.64 + wrapNdl * 0.36) * 1.08);

        // Linear-space distance fog + organic lower karst root dissolution into rolling cloud sea
        float dist = length(cameraPosition - vW);
        float fd = uFogDensity * dist * 0.72;
        float distFog = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.78);
        float mistWave = 0.5 + 0.5 * sin(vW.x * 0.24 - uTime * 0.14 + vW.z * 0.20);
        float rootMist = smoothstep(0.12, 0.96, vMeta.z + (mistWave - 0.5) * 0.22 * vMeta.z);
        vec3 cloudCol = mix(uFogColor * 0.90, vec3(0.84, 0.89, 0.94), 0.42);

        col = mix(col, uFogColor, distFog);
        col = mix(col, cloudCol, rootMist * 0.88);
        float alpha = 1.0 - smoothstep(0.66, 0.99, rootMist);
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  fogAwareMats.push(karstCliffMat);

  let act3CraftTexTriggered = false;
  function ensureAct3CraftTexturesLoaded(): void {
    if (act3CraftTexTriggered) return;
    act3CraftTexTriggered = true;
    loadDeferredTex(
      '/pbr/baked/ming_hexi_caihua.webp',
      {
        srgb: true,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
      },
      (tex) => {
        tex.repeat.set(2.5, 1);
        act3CaihuaMat.map = tex;
        act3CaihuaMat.needsUpdate = true;
      },
    );
  }

  let karstTexTriggered = false;
  function ensureKarstTexturesLoaded(): void {
    if (karstTexTriggered) return;
    karstTexTriggered = true;
    loadDeferredTex(
      '/pbr/wudang_quartzite_diff.jpg',
      {
        srgb: true,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      },
      (tex) => {
        if (karstCliffMat.uniforms.uRockMap) {
          karstCliffMat.uniforms.uRockMap.value = tex;
        }
      },
    );
    loadDeferredTex(
      '/pbr/wudang_quartzite_nor.jpg',
      {
        srgb: false,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
      },
      (tex) => {
        if (karstCliffMat.uniforms.uRockNor) {
          karstCliffMat.uniforms.uRockNor.value = tex;
        }
      },
    );
  }

  function addSculptedKarstCrag(
    parent: THREE.Object3D,
    {
      cx,
      cz,
      rx,
      rz,
      yTop,
      yBot,
      segs = 16,
      tiers = 10,
      seed = 1.0,
      taperPow = 0.98,
      rectPow = 2.0,
      skewX = 0,
      skewZ = 0,
    }: KarstCragSpec,
  ): THREE.Mesh {
    const h = Math.max(0.5, yTop - yBot);
    // Crisp Song 斧劈皴 angular rock prism facets (14-16 uneven polygonal faces instead of smooth 26-seg drums!)
    const effSegs = Math.max(12, Math.min(16, segs));
    const azFacets: Array<{ readonly ang: number; readonly rib: number }> = [];
    for (let s = 0; s < effSegs; s++) {
      const baseAng = (s / effSegs) * Math.PI * 2;
      const ang = baseAng + 0.24 * ((Math.PI * 2) / effSegs) * Math.sin(s * 2.7 + seed * 3.1);
      // Sharp triangular-wave columnar rock ribs & vertical cleft notches (bounded cleanly!)
      const r3 =
        1.0 -
        2.0 * Math.abs((((((ang * 3.0) / (Math.PI * 2) + seed * 0.31) % 1.0) + 1.0) % 1.0) - 0.5);
      const r5 =
        1.0 -
        2.0 * Math.abs((((((ang * 5.0) / (Math.PI * 2) - seed * 0.47) % 1.0) + 1.0) % 1.0) - 0.5);
      const notch = Math.pow(Math.max(0.0, Math.sin(ang * 4.0 + seed * 1.7)), 4.0);
      const rib = 1.0 + 0.16 * r3 + 0.11 * r5 - 0.18 * notch;
      azFacets.push({ ang, rib });
    }

    const ringPts: number[][] = [];
    const ringMeta: number[][] = [];
    for (let ti = 0; ti <= tiers; ti++) {
      const t = ti / tiers;
      const yBase = yTop - h * Math.pow(t, 1.02);
      const crownIn = ti === 0 ? 0.64 : ti === 1 ? 0.88 : 1.0;
      const brow = 0.1 * Math.sin(Math.min(1.0, t / 0.38) * Math.PI);
      const shelf =
        0.11 * Math.tanh(Math.sin(t * Math.PI * 4.8 + seed * 0.7) * 3.6) * (1.0 - t * 0.42);
      const radScale =
        ti === 0
          ? crownIn
          : Math.max(0.12, (0.16 + 0.82 * Math.pow(1.0 - t, taperPow)) * crownIn + brow + shelf);
      const pts: number[] = [];
      const metas: number[] = [];
      for (let s = 0; s < effSegs; s++) {
        const facet = azFacets[s]!;
        const { ang, rib } = facet;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const pExp = 2.0 + (rectPow - 2.0) * Math.max(0, 1.0 - t * 1.55);
        const den = Math.pow(
          Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp),
          1.0 / pExp,
        );
        const ux = ca / Math.max(1e-4, den);
        const uz = sa / Math.max(1e-4, den);
        // Ridged geological displacement strictly bounded (max <= 1.12x) for exact walkway & gate clearance!
        const rN =
          1.0 -
          Math.abs(
            Math.sin((cx + ux * rx) * 0.54 + seed + yBase * 0.78) *
              Math.cos((cz + uz * rz) * 0.54 - seed),
          );
        const n = rN * rN * 2.0 - 1.0;
        const amp = ti === 0 ? 0.05 : 0.18 * Math.sin(t * Math.PI * 0.9 + 0.14);
        const radialF = Math.min(1.12, Math.max(0.1, radScale * rib * (1.0 + n * amp)));
        const wx = cx + ux * rx * radialF + skewX * Math.pow(t, 1.3);
        const wz = cz + uz * rz * radialF + skewZ * Math.pow(t, 1.3);
        const crownDrop =
          ti === 0 ? 0.14 + 0.2 * (0.5 + 0.5 * Math.sin(ang * 3.0 + seed * 1.3)) : 0;
        const wy = Math.min(
          yTop,
          yBase - crownDrop + (ti === 0 || ti === tiers ? 0 : n * 0.28 * Math.sin(t * Math.PI)),
        );
        pts.push(wx, wy, wz);
        const ao = THREE.MathUtils.clamp(0.42 + (1.0 - t) * 0.34 + n * 0.26, 0.2, 1.0);
        const moss = ti <= 2 ? THREE.MathUtils.clamp(0.56 + n * 0.36, 0, 0.85) : 0.0;
        const mistRaw = THREE.MathUtils.clamp((t - 0.52) / 0.46, 0, 1);
        const mist = mistRaw * mistRaw * (3.0 - 2.0 * mistRaw);
        metas.push(ao, moss, mist);
      }
      ringPts.push(pts);
      ringMeta.push(metas);
    }

    const pos: number[] = [];
    const meta: number[] = [];
    type Vec3TupleMutable = [number, number, number];
    const pushTri = (
      a: Vec3TupleMutable,
      b: Vec3TupleMutable,
      c: Vec3TupleMutable,
      ma: Vec3TupleMutable,
      mb: Vec3TupleMutable,
      mc: Vec3TupleMutable,
    ): void => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      meta.push(ma[0], ma[1], ma[2], mb[0], mb[1], mb[2], mc[0], mc[1], mc[2]);
    };
    const gp = (ti: number, s: number): Vec3TupleMutable => {
      const ring = ringPts[ti]!;
      return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
    };
    const gm = (ti: number, s: number): Vec3TupleMutable => {
      const ring = ringMeta[ti]!;
      return [ring[s * 3] ?? 0, ring[s * 3 + 1] ?? 0, ring[s * 3 + 2] ?? 0];
    };

    for (let ti = 0; ti < tiers; ti++) {
      for (let s = 0; s < effSegs; s++) {
        const sn = (s + 1) % effSegs;
        const p00 = gp(ti, s);
        const p10 = gp(ti + 1, s);
        const p11 = gp(ti + 1, sn);
        const p01 = gp(ti, sn);
        const m00 = gm(ti, s);
        const m10 = gm(ti + 1, s);
        const m11 = gm(ti + 1, sn);
        const m01 = gm(ti, sn);
        pushTri(p00, p01, p11, m00, m01, m11);
        pushTri(p00, p11, p10, m00, m11, m10);
      }
    }
    const topC: Vec3TupleMutable = [cx, yTop - 0.04, cz];
    const topM: Vec3TupleMutable = [0.72, 0.24, 0.0];
    const botC: Vec3TupleMutable = [cx + skewX, yBot - 0.35, cz + skewZ];
    const botM: Vec3TupleMutable = [0.28, 0.0, 1.0];
    for (let s = 0; s < effSegs; s++) {
      const sn = (s + 1) % effSegs;
      pushTri(topC, gp(0, sn), gp(0, s), topM, gm(0, sn), gm(0, s));
      pushTri(botC, gp(tiers, s), gp(tiers, sn), botM, gm(tiers, s), gm(tiers, sn));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, karstCliffMat);
    parent.add(mesh);
    return mesh;
  }

  /* --------------------------------------------------------------------------
     Helper: Clean Architectural Box Mesh Builder
     -------------------------------------------------------------------------- */
  function addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    { castShadow = false, receiveShadow = false, rotX = 0, rotY = 0, rotZ = 0 }: AddBoxOptions = {},
  ): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    if (rotY) m.rotation.y = rotY;
    if (rotZ) m.rotation.z = rotZ;
    if (castShadow) m.castShadow = true;
    if (receiveShadow) m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* --------------------------------------------------------------------------
     Helper: Crisp Architectural Bronze Plaque (碑匾)
     -------------------------------------------------------------------------- */
  function makePlaqueMaterial(
    text: string,
    subText = '',
    {
      bg = '#1b2028',
      border = '#d4af6a',
      fg = '#f6f1e7',
      subFg = 'rgba(212,175,106,0.78)',
    }: PlaqueStyleOptions = {},
  ): THREE.Material {
    const W = 512;
    const H = 176;
    if (typeof document === 'undefined') return bronzeMat ?? darkBronzeMat;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return bronzeMat ?? darkBronzeMat;

    const paint = (): void => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${text.length > 4 ? 50 : 62}px "WudangSerif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif`;
      ctx.fillText(text, W * 0.5, subText ? H * 0.44 : H * 0.52);

      if (subText) {
        ctx.fillStyle = subFg;
        ctx.font = '500 20px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillText(subText, W * 0.5, H * 0.77);
      }
    };

    paint();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          paint();
          tex.needsUpdate = true;
        })
        .catch(() => {});
    }

    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.45,
      emissive: 0x261d10,
      emissiveIntensity: 0.22,
    });
  }

  /* --------------------------------------------------------------------------
     Helper: Minimalist Gallery Lantern / Low Bollard / Wall-Bracket Light (极简宫灯)
     -------------------------------------------------------------------------- */
  function buildMinimalLantern(
    x: number,
    y: number,
    z: number,
    scale = 1.0,
    onPost = false,
    wallMountSide = 0,
    parent: THREE.Object3D = root,
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (onPost) {
      addBox(grp, 0.1 * scale, 1.05 * scale, 0.1 * scale, darkBronzeMat, 0, 0.52 * scale, 0);
    }
    const ly = onPost ? 1.16 * scale : 0;
    if (wallMountSide !== 0) {
      const wallX = wallMountSide > 0 ? 5.76 - x : -5.76 - x;
      const reach = Math.abs(wallX);
      addBox(
        grp,
        0.04 * scale,
        0.48 * scale,
        0.14 * scale,
        darkBronzeMat,
        wallX,
        ly + 0.04 * scale,
        0,
      );
      addBox(
        grp,
        reach + 0.04 * scale,
        0.036 * scale,
        0.042 * scale,
        darkBronzeMat,
        wallX * 0.5,
        ly + 0.19 * scale,
        0,
      );
      addBox(
        grp,
        reach + 0.02 * scale,
        0.028 * scale,
        0.036 * scale,
        gildedHairlineMat,
        wallX * 0.5,
        ly - 0.16 * scale,
        0,
      );
      const braceLen = Math.hypot(reach * 0.72, 0.24 * scale);
      addBox(
        grp,
        braceLen,
        0.022 * scale,
        0.026 * scale,
        darkBronzeMat,
        wallX * 0.64,
        ly + 0.05 * scale,
        0,
        {
          rotZ: (wallMountSide > 0 ? 1 : -1) * Math.atan2(0.24 * scale, reach * 0.72),
        },
      );
    }
    const headFallback = new THREE.Group();
    addBox(
      headFallback,
      0.28 * scale,
      0.04 * scale,
      0.28 * scale,
      darkBronzeMat,
      0,
      ly + 0.16 * scale,
      0,
    );
    addBox(headFallback, 0.18 * scale, 0.26 * scale, 0.18 * scale, amberLanternMat, 0, ly, 0);
    addBox(
      headFallback,
      0.24 * scale,
      0.04 * scale,
      0.24 * scale,
      gildedHairlineMat,
      0,
      ly - 0.15 * scale,
      0,
    );
    grp.add(headFallback);

    onMingArchKitReady((kit) => {
      headFallback.visible = false;
      const sculpted = new THREE.Group();
      sculpted.position.y = ly + (onPost ? 0.04 * scale : 0);
      sculpted.scale.setScalar(scale * 1.05);
      const frameMesh = new THREE.Mesh(kit.palaceLanternFrame, darkBronzeMat);
      const coreMesh = new THREE.Mesh(kit.palaceLanternCore, amberLanternMat);
      sculpted.add(frameMesh, coreMesh);
      grp.add(sculpted);
    });
    parent.add(grp);
    return grp;
  }

  /* --------------------------------------------------------------------------
     Helper: Living Translucent Real-Photo Sanctuary Shader (通透雾融实景画境)
     Feathers edges softly into mountain atmosphere with living sunlight breath
     -------------------------------------------------------------------------- */
  function makePanoramicPhotoMat(
    tex: THREE.Texture,
    {
      flipX = false,
      edgeSoftX = 0.14,
      edgeSoftY = 0.1,
      topAlphaSoft = 0.24,
      warmTint = [1.03, 0.99, 0.94],
      fogScale = 0.32,
      opacity = 0.98,
      depthWrite = false,
      skyKeyStrength = 0.0,
      skyKeyMinY = 0.46,
      dawnGrade = 0.0,
      shadowLift = 0.0,
      cloudVeilNear = 0.0,
      cloudVeilFar = 0.0,
      cloudVeilFade = 0.0,
    }: PanoramicPhotoOptions = {},
  ): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite,
      side: flipX ? THREE.BackSide : THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0085 },
        uFogScale: { value: fogScale },
        uPulse: { value: 0.0 },
        uWarmTint: { value: new THREE.Vector3(warmTint[0], warmTint[1], warmTint[2]) },
        uEdgeSoft: { value: new THREE.Vector2(edgeSoftX, edgeSoftY) },
        uTopAlphaSoft: { value: topAlphaSoft },
        uOpacity: { value: opacity },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uSkyKeyStrength: { value: skyKeyStrength },
        uSkyKeyMinY: { value: skyKeyMinY },
        uDawnGrade: { value: dawnGrade },
        uShadowLift: { value: shadowLift },
        uCloudVeil: { value: new THREE.Vector3(cloudVeilNear, cloudVeilFar, cloudVeilFade) },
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
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFogScale;
        uniform float uPulse;
        uniform vec3 uWarmTint;
        uniform vec2 uEdgeSoft;
        uniform float uTopAlphaSoft;
        uniform float uOpacity;
        uniform float uFlipX;
        uniform float uSkyKeyStrength;
        uniform float uSkyKeyMinY;
        uniform float uDawnGrade;
        uniform float uShadowLift;
        uniform vec3 uCloudVeil;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;

          // Subtle living morning sunlight breath across the real photograph
          float sweep = sin(uv.x * 3.14159 - uTime * 0.24 + uv.y * 1.1) * 0.5 + 0.5;
          vec3 col = tex * uWarmTint * (0.94 + 0.06 * sweep + uPulse * 0.10);

          // Film-grade Golden-Hour Dawn Color Harmonization (unifies overcast Golden Hall with twilight wings!)
          float lum = dot(tex, vec3(0.299, 0.587, 0.114));
          if (uDawnGrade > 0.01) {
            // Anchor pale stone base into warm twilight slate-bronze and kiss copper eaves with amber dawn gold
            vec3 dawnShadow = vec3(0.56, 0.50, 0.52);
            vec3 dawnLit = vec3(1.12, 0.88, 0.60);
            vec3 graded = col * mix(dawnShadow, dawnLit, smoothstep(0.16, 0.78, lum));
            // Gently ground lower stone terrace plinth toward reflection warmth so base never looks flash-lit
            float baseGround = 1.0 - smoothstep(0.0, 0.36, vUv.y);
            graded *= mix(vec3(1.0), vec3(0.84, 0.78, 0.70), baseGround * 0.45);
            col = mix(col, pow(max(graded, vec3(0.001)), vec3(1.08)), uDawnGrade);
          }
          if (uShadowLift > 0.005) {
            // Soft warm dawn valley mist lifting crushed black mountain silhouettes into unified 136° panorama
            float darkMask = 1.0 - smoothstep(0.04, 0.34, lum);
            float lowMist = 1.0 - smoothstep(0.05, 0.48, vUv.y);
            vec3 valleyMistCol = mix(vec3(0.26, 0.27, 0.31), vec3(0.58, 0.46, 0.34), 0.52);
            col = mix(col, max(col, valleyMistCol), darkMask * uShadowLift * (0.65 + 0.55 * lowMist));
          }

          // Pure smooth ALPHA feathering into sky/atmosphere (ZERO opaque white rectangular halo!)
          float ex = smoothstep(0.0, max(uEdgeSoft.x, 0.001), vUv.x)
                   * smoothstep(0.0, max(uEdgeSoft.x, 0.001), 1.0 - vUv.x);
          float eyBot = smoothstep(0.0, max(uEdgeSoft.y, 0.001), vUv.y);
          float eyTop = smoothstep(0.0, max(uTopAlphaSoft, 0.001), 1.0 - vUv.y);
          float alpha = ex * eyBot * eyTop * uOpacity;

          // Optical Sky-Luminance Keying: melts pale overcast sky above eaves cleanly into the real 3D dawn sky dome!
          if (uSkyKeyStrength > 0.01 && vUv.y > uSkyKeyMinY) {
            float maxC = max(tex.r, max(tex.g, tex.b));
            float minC = min(tex.r, min(tex.g, tex.b));
            float sat = (maxC - minC) / max(maxC, 0.001);
            float skyBright = smoothstep(0.50, 0.80, lum);
            float lowSat = 1.0 - smoothstep(0.10, 0.30, sat);
            float heightRamp = smoothstep(uSkyKeyMinY, max(uSkyKeyMinY + 0.001, min(0.95, uSkyKeyMinY + 0.24)), vUv.y);
            float skyMask = skyBright * lowSat * heightRamp;
            alpha *= (1.0 - skyMask * uSkyKeyStrength);
            // Warm halo rim right along the eave-sky silhouette transition
            col = mix(col, vec3(1.04, 0.86, 0.58), skyMask * 0.35);
          }

          // Restrained aerial distance fog + summit cloud-sea immersion veil (smooth physical emergence out of clouds!)
          float dist = length(cameraPosition - vW);
          float fd = uFogDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.44);
          if (uCloudVeil.y > uCloudVeil.x + 0.1) {
            float veil = smoothstep(uCloudVeil.x, uCloudVeil.y, dist);
            col = mix(col, uFogColor, clamp(max(fogF, veil * 0.94), 0.0, 0.96));
            alpha *= (1.0 - veil * veil * uCloudVeil.z);
          } else {
            col = mix(col, uFogColor, fogF);
          }

          // Gentle golden glow lift during interactive inspection / blessing pulse
          col += vec3(0.18, 0.13, 0.06) * uPulse * (0.4 + 0.6 * vUv.y);

          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  /* --------------------------------------------------------------------------
     Helper: Alpha-Cutout Sunlit Wudang Karst Canyon Cliff & Pine Shader (Scene 3)
     Renders transparent PNG/WebP karst cliffs & cliff pines with warm morning sun,
     organic lower valley mist dissolve, and restrained aerial depth perspective!
     -------------------------------------------------------------------------- */
  function makeCutoutCliffMat(
    tex: THREE.Texture,
    {
      flipX = false,
      warmTint = [1.04, 1.0, 0.94],
      fogScale = 0.28,
      opacity = 1.0,
      mistBaseY = 0.0,
      mistTopY = 0.24,
      swayAmp = 0.0,
    }: CutoutCliffOptions = {},
  ): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uFogDensity: { value: 0.0042 },
        uFogScale: { value: fogScale },
        uWarmTint: { value: new THREE.Vector3(warmTint[0], warmTint[1], warmTint[2]) },
        uOpacity: { value: opacity },
        uFlipX: { value: flipX ? 1.0 : 0.0 },
        uMistBaseY: { value: mistBaseY },
        uMistTopY: { value: mistTopY },
        uSwayAmp: { value: swayAmp },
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
            float crown = smoothstep(0.25, 0.95, uv.y);
            p.x += sin(uTime * 0.82 + position.x * 0.35 + uv.y * 2.2) * uSwayAmp * crown;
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
        uniform vec3 uWarmTint;
        uniform float uOpacity;
        uniform float uFlipX;
        uniform float uMistBaseY;
        uniform float uMistTopY;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 uv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);
          vec4 s = texture2D(uMap, uv);
          float alpha = s.a * uOpacity;
          if (alpha < 0.02) discard;

          // Soft side & base valley mist feathering (wide feather avoids any hard vertical plane cut!)
          float sideEdge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(0.0, 0.16, 1.0 - vUv.x);
          float mistLo = uMistTopY > uMistBaseY + 0.005
            ? smoothstep(uMistBaseY, uMistTopY, vUv.y)
            : 1.0;
          alpha *= sideEdge * (0.24 + 0.76 * mistLo);
          if (alpha < 0.015) discard;

          // Warm sunlit upper limestone ridge highlight & misty valley base lift
          float sunCrown = smoothstep(0.32, 0.92, vUv.y);
          vec3 col = s.rgb * uWarmTint * mix(vec3(0.92, 0.94, 0.96), vec3(1.06, 1.02, 0.94), sunCrown);
          vec3 valleyMist = mix(uFogColor, vec3(0.90, 0.91, 0.89), 0.52);
          col = mix(valleyMist, col, 0.32 + 0.68 * mistLo);

          float dist = length(cameraPosition - vW);
          float effDensity = min(uFogDensity, 0.0058);
          float fd = effDensity * uFogScale * dist;
          float fogF = clamp(1.0 - exp(-(fd * fd)), 0.0, 0.62);
          col = mix(col, valleyMist, fogF);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    fogAwareMats.push(mat);
    return mat;
  }

  /* --------------------------------------------------------------------------
     Helper: Real Photographic Cloud Puff Material (shared by Act 3 & Act 4)
     -------------------------------------------------------------------------- */
  function makeRealCloudPuffMat(
    tex: THREE.Texture,
    {
      baseOpacity = 0.54,
      warmDawn = 0.0,
      floorY = -999.0,
      clipRightX = 999.0,
      clipLeftX = -999.0,
    }: RealCloudPuffOptions = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uFogColor: { value: baseFogColor.clone() },
        uStrength: { value: baseOpacity },
        uWarm: { value: warmDawn },
        uFloorY: { value: floorY },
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
        uniform vec3 uFogColor;
        uniform float uStrength;
        uniform float uWarm;
        uniform float uFloorY;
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
          float nearFade = smoothstep(4.5, 13.5, camDist);
          float faceFade = pow(abs(dot(normalize(vN), toCam / max(camDist, 0.001))), 0.62);
          float uvEdge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x)
                       * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);
          float floorFade = smoothstep(uFloorY - 0.15, uFloorY + 1.45, vW.y);
          float corridorFade = (uClipRightX < 500.0 ? (1.0 - smoothstep(uClipRightX - 2.6, uClipRightX, vW.x)) : 1.0)
                             * (uClipLeftX > -500.0 ? smoothstep(uClipLeftX, uClipLeftX + 2.6, vW.x) : 1.0);
          float crown = smoothstep(0.14, 0.88, vUv.y);
          // Linear-calibrated sculptural sunlit cloud contrast (cool azure-slate base -> luminous sunlit rim!)
          vec3 belly = mix(vec3(0.42, 0.54, 0.66), vec3(0.64, 0.50, 0.44), uWarm);
          vec3 litTop = mix(vec3(1.04, 1.02, 0.98), vec3(1.10, 0.92, 0.66), uWarm);
          vec3 col = pow(max(s.rgb, vec3(0.001)), vec3(0.92)) * mix(belly, litTop, crown);
          float alpha = clamp(s.a * uStrength * nearFade * faceFade * uvEdge * floorFade * corridorFade, 0.0, 0.84);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  function syncFog(color?: THREE.Color | null, density?: number): void {
    for (const m of fogAwareMats) {
      if (m.uniforms.uFogColor && color) {
        (m.uniforms.uFogColor.value as THREE.Color).copy(color);
      }
      if (m.uniforms.uFogDensity && typeof density === 'number') {
        m.uniforms.uFogDensity.value = density;
      }
    }
  }

  return {
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    copingMat,
    bronzeMat,
    timberMat,
    glazedEaveMats: Array.isArray(glazedEaveMats)
      ? [...(glazedEaveMats as readonly THREE.Material[])]
      : (glazedEaveMats as THREE.Material | null | undefined),
    bluestoneMaps,
    baseFogColor,
    glazedTileMat,
    gildedHairlineMat,
    darkBronzeMat,
    amberLanternMat,
    nanyanBasaltMat,
    heavenGateStoneMat,
    act3AshlarMat,
    act3VoussoirMat,
    act3DarkAshlarMat,
    act3CrimsonWallMat,
    act3PeacockTileMat,
    act3PeacockEaveMats,
    act3AntiqueBronzeMat,
    act3IronMat,
    act3DoorWoodMat,
    act3WarmLanternCoreMat,
    act3CaihuaMat,
    fogAwareMats,
    photoFallbackTex,
    puffTexs,
    realCloudSeaTex,
    karstCliffMat,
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
    syncFog,
  };
}
