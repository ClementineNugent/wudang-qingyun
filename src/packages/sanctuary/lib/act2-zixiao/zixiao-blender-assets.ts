import * as THREE from 'three';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import type { MingBronzeCenserResult } from './zixiao-craft';
import type { ZixiaoPalaceVestibule } from './zixiao-vestibule';

export interface AttachZixiaoBlenderAssetsOptions {
  readonly root: THREE.Group;
  readonly TERRACE2_Y: number;
  readonly STEP_RISE_TOTAL: number;
  readonly HALL_Z: number;
  readonly censer: MingBronzeCenserResult | null;
  readonly hallMesh: THREE.Mesh | null;
  readonly vestibule: ZixiaoPalaceVestibule | null;
  readonly fallbackSills?: readonly (THREE.Object3D | null | undefined)[];
}

export interface CliffFloatGroupEntry {
  readonly obj: THREE.Object3D;
  readonly baseY: number;
  readonly amp: number;
  readonly spd: number;
  readonly phase: number;
}

export interface ZixiaoBlenderAssetsState {
  hasHall: boolean;
  hasCenser: boolean;
  hasCliffIsland: boolean;
  hallGroup: THREE.Group | null;
  hallWarmLight: THREE.PointLight | null;
  censerModel: THREE.Group | null;
  censerEmberMat: THREE.MeshStandardMaterial | null;
  cliffIsland: THREE.Group | null;
  cliffUniforms: {
    readonly uTime: { value: number };
    readonly uFogColor: { value: THREE.Color };
  };
  cliffFloatGroups: CliffFloatGroupEntry[];
  cliffLanternGlowMats: THREE.MeshStandardMaterial[];
  haloMat:
    | (THREE.ShaderMaterial & {
        uniforms: { uTime: THREE.IUniform<number>; uBoost: THREE.IUniform<number> };
      })
    | null;
  haloMeshes: THREE.Mesh[];
  sunSweepVal: number;
}

export interface ZixiaoBlenderAssetsUpdateArgs {
  readonly t: number;
  readonly dt?: number;
  readonly camZ: number;
  readonly camera?: THREE.Camera | null;
  readonly curFog?: THREE.Color | null;
  readonly censerBoost?: number;
}

export interface ZixiaoBlenderAssetsController {
  readonly state: ZixiaoBlenderAssetsState;
  ensureLoaded(): void;
  triggerSunSweep(): void;
  update(args: ZixiaoBlenderAssetsUpdateArgs): void;
  dispose(): void;
}

const MATERIAL_TEX_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
] as const;

type TexPropKey = (typeof MATERIAL_TEX_KEYS)[number];

function isRenderableMesh(obj: THREE.Object3D): obj is THREE.Mesh {
  return 'isMesh' in obj && (obj as { isMesh?: boolean }).isMesh === true;
}

function isStandardMaterial(
  mat: THREE.Material | null | undefined,
): mat is THREE.MeshStandardMaterial {
  return Boolean(
    mat &&
    'isMeshStandardMaterial' in mat &&
    (mat as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial === true,
  );
}

function disposeTree(obj: THREE.Object3D | null | undefined): void {
  if (!obj) return;
  obj.traverse((o) => {
    if (!isRenderableMesh(o)) return;
    o.geometry?.dispose();
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (!m) continue;
      const rec = m as unknown as Partial<Record<TexPropKey, THREE.Texture | null>>;
      for (const k of MATERIAL_TEX_KEYS) {
        const tex = rec[k];
        if (tex && typeof tex.dispose === 'function') tex.dispose();
      }
      m.dispose();
    }
  });
}

/**
 * Deferred 60fps Blender GLB Asset Manager for Act 2 (紫霄崇台 · 780M):
 *   1. /models/zixiao_main_hall.glb    — True 3D Double-Eave Ming Imperial Palace Hall + Altars
 *   2. /models/zixiao_censer.glb       — Sculpted Ming Cast-Bronze Hexagonal Censer
 *   3. /models/zixiao_cliff_island.glb — Sculpted Song Shanshui Quartzite Cliff + 3D Cliff Pines
 */
export function attachZixiaoBlenderAssets({
  root,
  TERRACE2_Y,
  STEP_RISE_TOTAL,
  HALL_Z,
  censer,
  hallMesh,
  vestibule,
  fallbackSills = [],
}: AttachZixiaoBlenderAssetsOptions): ZixiaoBlenderAssetsController {
  const loader = createWudangGltfLoader();
  const hallBaseY = TERRACE2_Y + STEP_RISE_TOTAL;
  let loadStarted = false;
  let isDisposed = false;

  const hallWarmLight = new THREE.PointLight(0xffa84c, 0.0, 15.0, 1.45);
  hallWarmLight.position.set(0.0, hallBaseY + 2.85, HALL_Z - 3.35);
  root.add(hallWarmLight);
  const hallDeepWarmLight = new THREE.PointLight(0xff9636, 0.0, 12.0, 1.5);
  hallDeepWarmLight.position.set(0.0, hallBaseY + 2.05, HALL_Z - 5.95);
  root.add(hallDeepWarmLight);
  let doorGlowMat:
    | (THREE.ShaderMaterial & {
        uniforms: { uTime: THREE.IUniform<number>; uOpacity: THREE.IUniform<number> };
      })
    | null = null;
  let doorGlowMesh: THREE.Mesh | null = null;
  let framingPineGroup: THREE.Group | null = null;
  const framingPineTime = { value: 0 };

  const cliffUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0xcadbe7) },
  };

  const state: ZixiaoBlenderAssetsState = {
    hasHall: false,
    hasCenser: false,
    hasCliffIsland: false,
    hallGroup: null,
    hallWarmLight,
    censerModel: null,
    censerEmberMat: null,
    cliffIsland: null,
    cliffUniforms,
    cliffFloatGroups: [],
    cliffLanternGlowMats: [],
    haloMat: null,
    haloMeshes: [],
    sunSweepVal: 0.0,
  };

  function ensureLoaded(): void {
    if (loadStarted || isDisposed) return;
    loadStarted = true;

    /* ------------------------------------------------------------------------
       1. P0 HERO: TRUE 3D 紫霄大殿 (/models/zixiao_main_hall.glb)
       ------------------------------------------------------------------------ */
    loader.load('/models/zixiao_main_hall.glb', (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      const model = gltf.scene;
      let validHall = false;
      const patchedGlazeMats = new Set<THREE.Material>();
      const patchedBounceMats = new Set<THREE.Material>();
      const patchedSunMats = new Set<THREE.Material>();
      const patchEaveBounceMat = (
        mat: THREE.MeshStandardMaterial,
        cacheKey: string,
        bounceGain: number,
      ): void => {
        if (patchedBounceMats.has(mat)) return;
        patchedBounceMats.add(mat);
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vEaveW;\nvarying vec3 vEaveWN;',
            )
            .replace(
              '#include <beginnormal_vertex>',
              `#include <beginnormal_vertex>
               vEaveWN = normalize(mat3(modelMatrix) * objectNormal);`,
            )
            .replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>
               vEaveW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vEaveW;\nvarying vec3 vEaveWN;',
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
               // Physically grounded upward warm limestone-plaza bounce light revealing ornate dougong, Caihua & walnut rafters beneath both eaves!
               vec3 ebN = normalize(vEaveWN);
               float underFace = smoothstep(-0.35, 0.85, -ebN.y);
               float frontFace = smoothstep(-0.20, 0.85, ebN.z);
               float tierLift = 0.80 + 0.20 * smoothstep(2.0, 12.0, vEaveW.y);
               totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.80, 0.62) * ((0.18 + 0.56 * underFace + 0.28 * frontFace) * tierLift * ${bounceGain.toFixed(2)});`,
            );
        };
        mat.customProgramCacheKey = () => cacheKey;
      };
      const patchSunlitCinnabarMat = (mat: THREE.MeshStandardMaterial, cacheKey: string): void => {
        if (patchedSunMats.has(mat)) return;
        patchedSunMats.add(mat);
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
             // Crisp sunlit Ming cinnabar highlight vs deep overhanging eave shadow contrast!
             reflectedLight.indirectDiffuse *= 0.78;
             reflectedLight.directDiffuse *= 1.32;`,
          );
        };
        mat.customProgramCacheKey = () => cacheKey;
      };

      model.traverse((obj) => {
        const ownOrParent = obj.name || obj.parent?.name || '';
        if (ownOrParent.startsWith('Hall_')) validHall = true;
        if (!isRenderableMesh(obj)) return;

        const isMajor =
          ownOrParent === 'Hall_Walls_Columns' ||
          ownOrParent === 'Hall_Roof_Lower' ||
          ownOrParent === 'Hall_Roof_Upper';
        obj.castShadow = isMajor;
        obj.receiveShadow = true;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (
            mn.includes('InteriorFloor') ||
            mn.includes('DarkCedar') ||
            mn.includes('EaveRafters') ||
            mn.includes('RedWall') ||
            mn.includes('GraniteSill') ||
            mn.includes('HanbaiyuBase') ||
            mn.includes('Basalt')
          ) {
            m.envMapIntensity = mn.includes('RedWall') ? 0.24 : 0.18;
            if (mn.includes('RedWall')) {
              if (m.normalScale) m.normalScale.set(1.5, 1.5);
              patchSunlitCinnabarMat(m, 'wudang_hall_redwall_sun_v1');
            }
            if (mn.includes('DarkCedar')) {
              m.side = THREE.DoubleSide;
              m.color.setHex(0x1e130c);
              m.roughness = 0.91;
              m.envMapIntensity = 0.15;
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              patchEaveBounceMat(m, 'wudang_hall_eave_cedar_v2', 0.28);
            }
            if (mn.includes('EaveRafters')) {
              m.side = THREE.DoubleSide;
              // Rich shadowed walnut rafters cleanly legible beneath both eaves (matching act2_target_b!)
              m.color.setHex(0x3f2819);
              m.roughness = 0.86;
              m.envMapIntensity = 0.18;
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              patchEaveBounceMat(m, 'wudang_hall_eave_rafters_v2', 0.48);
            }
            if (mn.includes('HanbaiyuBase') || mn.includes('GraniteSill')) {
              // Textured weathered grey Wudang bluestone column bases (NO smooth white cylinders!)
              m.color.setHex(0x9a9e9a);
              m.roughness = 0.92;
            }
          } else if (mn.includes('LatticeLit')) {
            // Keep flanking bays authentic carved cinnabar lattice (ZERO fake orange spotlight ovals!)
            m.envMapIntensity = 0.24;
            m.emissive = new THREE.Color(0x000000);
            m.emissiveIntensity = 0.0;
            if (m.normalScale) m.normalScale.set(1.55, 1.55);
            patchSunlitCinnabarMat(m, 'wudang_hall_lattice_lit_sun_v1');
          } else if (
            mn.includes('Lattice') ||
            mn.includes('Dougong') ||
            mn.includes('HexiCaihua')
          ) {
            m.envMapIntensity = mn.includes('Lattice') ? 0.24 : 0.3;
            if (mn.includes('Lattice')) {
              if (m.normalScale) m.normalScale.set(1.55, 1.55);
              patchSunlitCinnabarMat(m, 'wudang_hall_lattice_sun_v1');
            } else if (mn.includes('DougongPolychrome')) {
              // Stately deep shadowed Ming royal blue-teal dougong brackets (ZERO neon pastel cyan!)
              m.color.setHex(0x1b4b56);
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.74;
              patchEaveBounceMat(m, 'wudang_hall_eave_dougong_jade_v2', 0.46);
            } else if (mn.includes('DougongCrimson')) {
              m.color.setHex(0x4e1b13);
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.76;
              patchEaveBounceMat(m, 'wudang_hall_eave_dougong_red_v2', 0.44);
            } else if (mn.includes('HexiCaihua')) {
              m.emissive = new THREE.Color(0x000000);
              m.emissiveIntensity = 0.0;
              m.roughness = 0.74;
              patchEaveBounceMat(m, 'wudang_hall_eave_caihua_v2', 0.56);
            }
          } else if (mn.includes('CinnabarPillar')) {
            m.color.setHex(0x662016);
            m.envMapIntensity = 0.28;
            m.roughness = 0.62;
            patchSunlitCinnabarMat(m, 'wudang_hall_pillar_sun_v1');
          } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
            const isRidge = mn.includes('RidgeGoldGlaze');
            m.side = THREE.DoubleSide;
            // Anti-aliased satin ceramic glaze roughness (eliminates white sparkle fireflies on roof tiles!)
            m.roughness = isRidge ? 0.46 : 0.46;
            m.metalness = isRidge ? 0.05 : 0.04;
            m.envMapIntensity = isRidge ? 0.76 : 0.84;
            if (m.normalScale) m.normalScale.set(0.42, 0.42);
            if (!patchedGlazeMats.has(m)) {
              patchedGlazeMats.add(m);
              const sheenGain = isRidge ? 0.14 : 0.22;
              m.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vHallTileW;\nvarying vec3 vHallTileN;',
                  )
                  .replace(
                    '#include <beginnormal_vertex>',
                    `#include <beginnormal_vertex>
                     vHallTileN = normalize(mat3(modelMatrix) * objectNormal);`,
                  )
                  .replace(
                    '#include <worldpos_vertex>',
                    `#include <worldpos_vertex>
                     vHallTileW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    '#include <common>\nvarying vec3 vHallTileW;\nvarying vec3 vHallTileN;',
                  )
                  .replace(
                    '#include <emissivemap_fragment>',
                    `#include <emissivemap_fragment>
                     vec3 htV = normalize(cameraPosition - vHallTileW);
                     vec3 htN = normalize(vHallTileN);
                     float htNdv = clamp(abs(dot(htN, htV)), 0.0, 1.0);
                     float htOm = max(1.0 - htNdv, 0.0001);
                     float htFres = clamp(htOm * htOm * htOm, 0.0, 0.68);
                     float htSkyFace = smoothstep(0.10, 0.86, htN.y);
                     float htSun = clamp(dot(htN, normalize(vec3(-0.52, 0.68, 0.42))), 0.0, 1.0);
                     float htCrest = smoothstep(0.20, 0.80, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 3.4);
                     // Satin Ming peacock-turquoise ceramic glaze sheen (smoothly clamped — ZERO specular fireflies!)
                     diffuseColor.rgb *= mix(0.76, 1.10, htCrest);
                     vec3 glazeTint = mix(vec3(0.15, 0.42, 0.48), vec3(0.42, 0.66, 0.72), htFres * 0.65 + htSun * 0.35);
                     totalEmissiveRadiance += glazeTint * ((0.16 + 0.68 * htFres) * htSkyFace * (0.40 + 0.60 * htCrest) * ${sheenGain.toFixed(2)});`,
                  );
              };
              m.customProgramCacheKey = () =>
                isRidge ? 'wudang_hall_ridge_glaze_v2' : 'wudang_hall_peacock_glaze_v2';
            }
          } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
            m.envMapIntensity = 0.68;
            m.roughness = mn.includes('PlaquesAtlas') ? 0.38 : 0.34;
          } else if (mn.includes('LanternSilk')) {
            m.envMapIntensity = 0.12;
            m.emissive = new THREE.Color(0xd97d22);
            m.emissiveIntensity = 1.25;
          } else {
            m.envMapIntensity = 0.25;
          }
          m.needsUpdate = true;
        }
      });

      if (!validHall) {
        disposeTree(model);
        return;
      }

      const hallGroup = new THREE.Group();
      hallGroup.name = 'ZixiaoMainHallBlender3D';
      hallGroup.position.set(0.0, hallBaseY, HALL_Z);
      // Start hidden until update() verifies camera is in Act 2 approach (camZ < -36), preventing stray roof pop behind Act 1's gatehouse!
      hallGroup.visible = false;
      hallGroup.add(model);

      const haloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uBoost;
          varying vec2 vUv;
          void main() {
            float r = length((vUv - 0.5) * 2.0);
            if (r > 1.0) discard;
            float flick = 0.88 + 0.12 * sin(uTime * 2.3) * cos(uTime * 1.5 + 0.7);
            float softEdge = 1.0 - smoothstep(0.20, 1.0, r);
            float a = exp(-r * r * 4.2) * softEdge * (0.24 + uBoost * 0.20) * flick;
            gl_FragColor = vec4(1.0, 0.68, 0.26, a);
          }
        `,
      }) as NonNullable<ZixiaoBlenderAssetsState['haloMat']>;

      // Keep lantern halos strictly recessed deep inside the sanctuary (ZERO peach circles bleeding onto front red doors!)
      const haloGeo = new THREE.PlaneGeometry(1.15, 1.15);
      const haloMeshes: THREE.Mesh[] = [];
      const haloCoords: readonly (readonly [number, number, number])[] = [
        [-1.68, 3.08, -6.25],
        [1.68, 3.08, -6.25],
      ];
      for (const [lx, ly, lz] of haloCoords) {
        const h = new THREE.Mesh(haloGeo, haloMat);
        h.position.set(lx, ly, lz);
        h.renderOrder = 2;
        hallGroup.add(h);
        haloMeshes.push(h);
      }

      // Solemn Deep Shadowed Mahogany Daoist Sanctuary Interior Backdrop visible across BOTH Shot A (p=0.405)
      // AND Shot B (p=0.455) so ZERO hollow white sky bleeds through the open doorway (dissolves cleanly at camZ < -83.5 for walkthrough!).
      doorGlowMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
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
            if (uOpacity < 0.01) discard;
            vec2 uv = vUv;
            // Deep velvety dark mahogany-obsidian Daoist sanctuary chamber (ZERO bright yellow box behind censer & ZERO hollow sky!)
            float archGlow = exp(-dot((uv - vec2(0.5, 0.24)) * vec2(2.6, 2.2), (uv - vec2(0.5, 0.24)) * vec2(2.6, 2.2)) * 2.8);
            float ceilingShadow = 1.0 - smoothstep(0.42, 0.84, uv.y) * 0.94;
            float sideShadow = smoothstep(0.03, 0.22, uv.x) * smoothstep(0.03, 0.22, 1.0 - uv.x);
            vec3 alcove = mix(vec3(0.008, 0.004, 0.002), vec3(0.048, 0.022, 0.006), archGlow * ceilingShadow * (0.35 + 0.65 * sideShadow));

            // Coffered timber interior columns & upper transom crossbeams for genuine indoor depth
            float colL = smoothstep(0.14, 0.16, uv.x) * (1.0 - smoothstep(0.20, 0.22, uv.x));
            float colR = smoothstep(0.78, 0.80, uv.x) * (1.0 - smoothstep(0.84, 0.86, uv.x));
            float transomBar = smoothstep(0.70, 0.73, uv.y) * (1.0 - smoothstep(0.78, 0.81, uv.y));
            alcove = mix(alcove, vec3(0.022, 0.008, 0.004), clamp(colL + colR, 0.0, 1.0) * 0.68);
            alcove *= (1.0 - transomBar * 0.74);

            // Recessed dim gilded Zhenwu shrine niche silhouette + dark lacquer altar table low in the chamber
            float altarMask = (1.0 - smoothstep(0.21, 0.25, uv.y)) * smoothstep(0.16, 0.22, uv.x) * (1.0 - smoothstep(0.78, 0.84, uv.x));
            float shrineArch = smoothstep(0.35, 0.39, uv.x) * (1.0 - smoothstep(0.61, 0.65, uv.x)) * smoothstep(0.22, 0.27, uv.y) * (1.0 - smoothstep(0.50, 0.58, uv.y));
            float sx = (uv.x - 0.5) / 0.078;
            float statueSil = exp(-(sx * sx)) * smoothstep(0.22, 0.28, uv.y) * (1.0 - smoothstep(0.45, 0.52, uv.y));
            alcove = mix(alcove, vec3(0.105, 0.056, 0.016), shrineArch * 0.36);
            alcove = mix(alcove, vec3(0.025, 0.011, 0.004), statueSil * 0.82);
            alcove = mix(alcove, vec3(0.028, 0.012, 0.005), altarMask * 0.84);

            // 4 Tiny Crisp Pinpoint Warm Flickering Sanctuary Altar Candle Flames (delicate embers, ZERO blurry bright yellow ovals!)
            vec3 candles = vec3(0.0);
            float flick1 = 0.90 + 0.10 * sin(uTime * 3.4 + 0.4);
            float flick2 = 0.90 + 0.10 * cos(uTime * 2.9 + 1.8);
            vec2 cPos0 = vec2(0.27, 0.28);
            vec2 cPos1 = vec2(0.38, 0.26);
            vec2 cPos2 = vec2(0.62, 0.26);
            vec2 cPos3 = vec2(0.73, 0.28);
            float g0 = exp(-dot((uv - cPos0) * vec2(44.0, 32.0), (uv - cPos0) * vec2(44.0, 32.0)));
            float g1 = exp(-dot((uv - cPos1) * vec2(46.0, 34.0), (uv - cPos1) * vec2(46.0, 34.0)));
            float g2 = exp(-dot((uv - cPos2) * vec2(46.0, 34.0), (uv - cPos2) * vec2(46.0, 34.0)));
            float g3 = exp(-dot((uv - cPos3) * vec2(44.0, 32.0), (uv - cPos3) * vec2(44.0, 32.0)));
            float halo0 = exp(-dot((uv - cPos0) * vec2(12.0, 10.0), (uv - cPos0) * vec2(12.0, 10.0)));
            float halo3 = exp(-dot((uv - cPos3) * vec2(12.0, 10.0), (uv - cPos3) * vec2(12.0, 10.0)));
            float flames = (g0 + g3) * flick1 + (g1 + g2) * flick2;
            candles += vec3(1.0, 0.72, 0.28) * flames * 0.44;
            candles += vec3(0.72, 0.28, 0.05) * (halo0 + halo3) * 0.04 * flick1;

            vec3 col = alcove + candles;
            gl_FragColor = vec4(col, uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }) as NonNullable<typeof doorGlowMat>;
      doorGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 4.48), doorGlowMat);
      doorGlowMesh.position.set(0.0, 2.22, -5.85);
      doorGlowMesh.renderOrder = 1;
      hallGroup.add(doorGlowMesh);

      root.add(hallGroup);
      state.hallGroup = hallGroup;
      state.haloMat = haloMat;
      state.haloMeshes = haloMeshes;
      state.hasHall = true;

      if (hallMesh) hallMesh.visible = false;
      if (vestibule && vestibule.group) vestibule.group.visible = false;
      for (const s of fallbackSills) {
        if (s) s.visible = false;
      }
    });

    /* ------------------------------------------------------------------------
       2. P0 HERO: SCULPTED MING BRONZE CENSER (/models/zixiao_censer.glb)
       ------------------------------------------------------------------------ */
    loader.load('/models/zixiao_censer.glb', (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      const model = gltf.scene;
      let validCenser = false;
      model.traverse((obj) => {
        const ownOrParent = obj.name || obj.parent?.name || '';
        if (ownOrParent.startsWith('Censer_')) validCenser = true;
        if (!isRenderableMesh(obj)) return;
        obj.castShadow = ownOrParent !== 'Censer_Pagoda_Roof';
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('Stone') || mn.includes('Basalt')) {
            // Carved real bluestone octagonal Sumeru plinth (neutral tint letting packed bluestone_diff/nor shine crisply!)
            m.color.setHex(mn.includes('Trim') ? 0x7e8380 : 0x9fa4a1);
            m.envMapIntensity = 0.14;
            m.roughness = 0.92;
            m.metalness = 0.0;
            if (m.normalScale) m.normalScale.set(1.75, 1.75);
          } else if (mn.includes('Ember')) {
            m.envMapIntensity = 0.08;
            state.censerEmberMat = m;
          } else if (mn.includes('Bronze') || mn.includes('Gold') || mn.includes('Body')) {
            // Deep oxidized antique Ming charcoal-bronze patina across legs, handles, pagoda roof AND cauldron body!
            m.envMapIntensity = 0.56;
            if (m.map) {
              // Textured cauldron body with embossed 紫霄宫: oxidized dark antique bronze (kills bright yellow specular band!)
              m.color.setHex(0x766e60);
              m.roughness = 0.62;
              m.metalness = 0.64;
            } else if (mn.includes('Gold')) {
              m.color.setHex(0x7d6b44);
              m.roughness = 0.5;
              m.metalness = 0.72;
            } else {
              // Legs, ear handles & pagoda roof: rich dark patinated charcoal-bronze (ZERO pale grey legs!)
              m.color.setHex(0x28211a);
              m.roughness = 0.54;
              m.metalness = 0.72;
            }
          }
          m.needsUpdate = true;
        }
      });
      if (!validCenser || !censer || !censer.group) {
        disposeTree(model);
        return;
      }

      for (const ch of censer.group.children) {
        const mesh = isRenderableMesh(ch) ? ch : null;
        const isWisp = mesh !== null && mesh.material === censer.incenseMat;
        const isHit = ch === censer.hitMesh;
        const isPedestal = ch.name === 'Censer_Island_Pedestal';
        if (!isWisp && !isHit && !isPedestal) ch.visible = false;
        if (isWisp) {
          // Align incense origin directly inside bronze cauldron mouth (y = 2.00m) beneath the hexagonal pagoda canopy!
          ch.position.y = 3.28;
        }
      }
      if (censer.hitMesh) {
        censer.hitMesh.scale.set(1.12, 1.24, 1.12);
        censer.hitMesh.position.y = 1.64;
      }

      /* ----------------------------------------------------------------------
         2B. 3D GNARLED WUDANG FRAMING PINE BOUGHS (/models/nanyan_cliff_pine.glb)
             Replaces flat smeared green vine billboards with sculpted 3D pines!
         ---------------------------------------------------------------------- */
      loader.load('/models/nanyan_cliff_pine.glb', (pineGltf) => {
        if (isDisposed || !pineGltf?.scene) {
          disposeTree(pineGltf?.scene);
          return;
        }
        const src = pineGltf.scene;
        src.traverse((obj) => {
          if (!isRenderableMesh(obj)) return;
          obj.castShadow = obj.name.includes('Bark');
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!isStandardMaterial(m)) continue;
            const mn = m.name || '';
            if (mn.includes('Needles')) {
              m.side = THREE.DoubleSide;
              m.alphaTest = 0.36;
              m.transparent = false;
              m.depthWrite = true;
              m.envMapIntensity = 0.36;
              m.roughness = 0.82;
              m.metalness = 0.0;
              m.vertexColors = true;
              if (m.map) {
                m.map.wrapS = THREE.ClampToEdgeWrapping;
                m.map.wrapT = THREE.ClampToEdgeWrapping;
                m.map.anisotropy = 4;
              }
              m.onBeforeCompile = (shader) => {
                shader.uniforms.uPineTime = framingPineTime;
                shader.vertexShader = shader.vertexShader
                  .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
                  .replace(
                    '#include <begin_vertex>',
                    `#include <begin_vertex>
                     float swW = clamp(uv.y, 0.0, 1.0);
                     swW *= swW;
                     float ph = position.x * 0.85 + position.z * 0.70 + position.y * 1.10;
                     transformed.x += sin(uPineTime * 1.35 + ph) * 0.022 * swW;
                     transformed.y += cos(uPineTime * 1.05 + ph * 1.2) * 0.012 * swW;`,
                  );
              };
              m.customProgramCacheKey = () => 'wudang_zixiao_framing_pine_v1';
              m.needsUpdate = true;
              continue;
            }
            m.envMapIntensity = 0.22;
            m.roughness = 0.92;
            m.metalness = 0.0;
            m.vertexColors = true;
            m.needsUpdate = true;
          }
        });

        const pg = new THREE.Group();
        pg.name = 'ZixiaoFramingPines3D';
        pg.visible = false;
        // Grounded grove of real-needle 3D Wudang pines pushed cleanly behind side halls & courtyard walls:
        // Low outer-edge filler crowns hide bare cliff-root stick forks so ZERO splayed brown sticks protrude above walls,
        // opening clean sightlines to towering Zhanqi Peak granite cliffs behind the Hall!
        const pinePlacements: readonly {
          readonly pos: readonly [number, number, number];
          readonly rot: readonly [number, number, number];
          readonly scale: readonly [number, number, number];
          readonly canopyOnly?: boolean;
        }[] = [
          // LEFT FLANK: graceful upper overhanging gnarled Wudang pines framing left side-hall & upper-left god-rays!
          {
            pos: [-19.6, TERRACE2_Y + 3.2, -85.5],
            rot: [0.05, Math.PI - 0.22, 0.08],
            scale: [1.55, 1.65, 1.55],
            canopyOnly: true,
          },
          {
            pos: [-21.8, TERRACE2_Y + 7.2, -91.5],
            rot: [-0.04, Math.PI + 0.16, -0.05],
            scale: [1.85, 1.95, 1.8],
          },
          {
            pos: [-20.8, TERRACE2_Y + 4.4, -97.5],
            rot: [0.05, Math.PI - 0.26, 0.04],
            scale: [1.75, 1.85, 1.75],
            canopyOnly: true,
          },
          {
            pos: [-22.4, TERRACE2_Y + 9.2, -101.8],
            rot: [0.02, Math.PI + 0.18, -0.06],
            scale: [2.05, 2.15, 1.95],
          },
          // RIGHT FLANK: graceful Wudang pines framing right side-hall & outer cliff without blocking Zhanqi Peak or exposing splayed root sticks!
          {
            pos: [19.8, TERRACE2_Y + 3.4, -86.2],
            rot: [0.05, 0.24, -0.08],
            scale: [1.6, 1.7, 1.6],
            canopyOnly: true,
          },
          {
            pos: [22.2, TERRACE2_Y + 7.6, -92.4],
            rot: [-0.05, -0.18, 0.06],
            scale: [1.9, 2.0, 1.85],
            canopyOnly: true,
          },
          {
            pos: [21.0, TERRACE2_Y + 4.8, -98.2],
            rot: [0.04, 0.26, -0.04],
            scale: [1.8, 1.9, 1.8],
            canopyOnly: true,
          },
          {
            pos: [22.4, TERRACE2_Y + 9.2, -102.0],
            rot: [-0.02, -0.16, 0.05],
            scale: [2.1, 2.2, 2.0],
            canopyOnly: true,
          },
          {
            pos: [18.8, TERRACE2_Y + 6.4, -93.8],
            rot: [0.02, -0.24, 0.04],
            scale: [1.55, 1.65, 1.55],
            canopyOnly: true,
          },
        ];
        pinePlacements.forEach((pp) => {
          const inst = src.clone(true);
          if (pp.canopyOnly) {
            inst.traverse((ch) => {
              const nm = ch.name || ch.parent?.name || '';
              if (nm.includes('Bark')) ch.visible = false;
            });
          }
          inst.position.set(pp.pos[0], pp.pos[1], pp.pos[2]);
          inst.rotation.set(pp.rot[0], pp.rot[1], pp.rot[2]);
          inst.scale.set(pp.scale[0], pp.scale[1], pp.scale[2]);
          pg.add(inst);
        });
        root.add(pg);
        framingPineGroup = pg;
      });

      model.name = 'ZixiaoCenserBlender3D';
      model.scale.setScalar(0.95);
      model.position.set(0.0, 0.08, 0.0);
      censer.group.add(model);
      state.censerModel = model;
      state.hasCenser = true;
    });

    /* ------------------------------------------------------------------------
       3. HIGH-CRAFT SCULPTED IMMORTAL SONG-SHANSHUI FLOATING CLIFF MASSIF (/models/zixiao_cliff_island.glb)
          Soaring asymmetric guardian peaks + deep helical mountain keel + 3 cascading jade waterfalls
          + 3D silk cloud-ribbons + levitating satellite monoliths & Ming stone lanterns + ancient cliff pines!
       ------------------------------------------------------------------------ */
    loader.load('/models/zixiao_cliff_island.glb', (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      const model = gltf.scene;
      let validIsland = false;
      const floatGroupSpecs = new Map<
        string,
        { readonly amp: number; readonly spd: number; readonly phase: number }
      >([
        ['Zixiao_Floating_Islet_L', { amp: 0.14, spd: 0.56, phase: 0.0 }],
        ['Zixiao_Floating_Islet_R', { amp: 0.12, spd: 0.48, phase: 2.15 }],
        ['Zixiao_Floating_Shards', { amp: 0.18, spd: 0.68, phase: 4.1 }],
      ]);
      const floatGroups: CliffFloatGroupEntry[] = [];
      const lanternGlowMats: THREE.MeshStandardMaterial[] = [];

      model.traverse((obj) => {
        const sp = floatGroupSpecs.get(obj.name);
        if (sp) {
          floatGroups.push({
            obj,
            baseY: obj.position.y,
            amp: sp.amp,
            spd: sp.spd,
            phase: sp.phase,
          });
        }
        if (!isRenderableMesh(obj)) return;
        if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
        // Hide outer stray floating rock shard that produced a hard diagonal polygon edge in Act 1's far-left bay
        if (obj.name === 'Zixiao_Floating_Shards_Rock') {
          obj.visible = false;
          return;
        }
        obj.castShadow = obj.name.includes('Pine_Bark') || obj.name.includes('Lantern_');
        obj.receiveShadow =
          !obj.name.includes('Waterfall') &&
          !obj.name.includes('CloudRibbon') &&
          !obj.name.includes('GoldenLeaves');

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('CliffPine_Needles')) {
            m.side = THREE.DoubleSide;
            m.alphaTest = 0.36;
            m.transparent = false;
            m.depthWrite = true;
            m.color.setHex(0x4a643d);
            m.envMapIntensity = 0.24;
            m.roughness = 0.92;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
            // Gentle high-altitude Wudang mountain breeze sway on pine needle tips (uv.y = 0 stays anchored at twig!)
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uPineTime = cliffUniforms.uTime;
              shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nuniform float uPineTime;')
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   float swayW = clamp(uv.y, 0.0, 1.0);
                   swayW *= swayW;
                   float ph = position.x * 0.9 + position.z * 0.7 + position.y * 1.1;
                   transformed.x += sin(uPineTime * 1.45 + ph) * 0.026 * swayW;
                   transformed.y += cos(uPineTime * 1.15 + ph * 1.3) * 0.015 * swayW;`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_pine_needles_v8';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffPine')) {
            m.envMapIntensity = 0.24;
            m.roughness = 0.9;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.normalScale) m.normalScale.set(1.3, 1.3);
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_Waterfall')) {
            obj.renderOrder = 2;
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.18;
            m.metalness = 0.0;
            m.envMapIntensity = 0.55;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.RepeatWrapping;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uWfTime = cliffUniforms.uTime;
              shader.uniforms.uWfFog = cliffUniforms.uFogColor;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  '#include <common>\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;',
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vWfUv = uv;
                   vWfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uWfTime;\nuniform vec3 uWfFog;\nvarying vec3 vWfWorld;\nvarying vec2 vWfUv;',
                )
                .replace(
                  '#include <map_fragment>',
                  `#ifdef USE_MAP
                     vec2 wfUv1 = vec2(vWfUv.x, vWfUv.y - uWfTime * 0.54);
                     vec2 wfUv2 = vec2(clamp(vWfUv.x + sin(vWfUv.y * 7.5 - uWfTime * 2.5) * 0.024, 0.02, 0.98), vWfUv.y * 1.62 - uWfTime * 0.86);
                     vec4 s1 = texture2D(map, wfUv1);
                     vec4 s2 = texture2D(map, wfUv2);
                     float foam = clamp(s1.a * 0.62 + s2.a * 0.54, 0.0, 1.0);
                     float glint = pow(clamp(s1.r * s2.r, 0.0, 1.0), 3.0) * 0.24;
                     vec3 wfCol = mix(s1.rgb, vec3(0.96, 0.99, 1.0), smoothstep(0.42, 0.90, foam) * 0.58) + vec3(glint);
                     // Soft mist dissolution at bottom plunge into valley clouds
                     float wfZ = vWfWorld.y - 3.60;
                     float plungeFade = smoothstep(-10.6, -4.8, wfZ);
                     float topFeather = smoothstep(0.0, 0.12, vWfUv.y);
                     diffuseColor.rgb = mix(uWfFog * 0.96, wfCol, 0.24 + 0.56 * plungeFade);
                     diffuseColor.a *= foam * topFeather * (0.20 + 0.62 * plungeFade) * 0.46;
                   #endif`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_waterfall_v7';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_CloudRibbon')) {
            obj.renderOrder = 2;
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.96;
            m.metalness = 0.0;
            m.envMapIntensity = 0.14;
            if (m.map) {
              m.map.wrapS = THREE.RepeatWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uCloudTime = cliffUniforms.uTime;
              shader.uniforms.uCloudFog = cliffUniforms.uFogColor;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uCloudTime;\nvarying vec2 vCrUv;',
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vCrUv = uv;
                   transformed.y += sin(position.x * 0.26 + uCloudTime * 0.42 + position.z * 0.18) * 0.16;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nuniform float uCloudTime;\nuniform vec3 uCloudFog;\nvarying vec2 vCrUv;',
                )
                .replace(
                  '#include <map_fragment>',
                  `#ifdef USE_MAP
                     vec2 crUv1 = vec2(vCrUv.x - uCloudTime * 0.026, vCrUv.y);
                     vec2 crUv2 = vec2(vCrUv.x * 1.45 + uCloudTime * 0.016, vCrUv.y);
                     vec4 c1 = texture2D(map, crUv1);
                     vec4 c2 = texture2D(map, crUv2);
                     float wispA = clamp(c1.a * 0.65 + c2.a * 0.35, 0.0, 1.0);
                     vec3 sunlitCrest = mix(uCloudFog * 0.96, vec3(1.00, 0.96, 0.88), (1.0 - smoothstep(0.15, 0.68, vCrUv.y)) * 0.78);
                     diffuseColor.rgb = mix(c1.rgb, sunlitCrest, 0.72);
                     diffuseColor.a *= wispA * 0.44;
                   #endif`,
                )
                .replace(
                  '#include <tonemapping_fragment>',
                  `// Gossamer view-angle Fresnel edge fade so 3D silk cloud ribbons melt seamlessly like drifting morning vapor!
                   float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
                   float edgeSoft = smoothstep(0.16, 0.64, ndv);
                   gl_FragColor.a *= edgeSoft;
                   if (gl_FragColor.a < 0.008) discard;
                   #include <tonemapping_fragment>`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_cloud_ribbon_v7';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('Cliff_GoldenLeaves')) {
            obj.renderOrder = 3;
            obj.frustumCulled = false;
            // Group each disconnected 4-vert leaf quad via Union-Find so GPU shader tumbles & loops every leaf cleanly!
            const g = obj.geometry;
            const posAttr = g?.attributes?.position;
            if (posAttr && !g.attributes.aLeafCenter) {
              const vc = posAttr.count;
              const par = new Int32Array(vc);
              for (let i = 0; i < vc; i++) par[i] = i;
              const find = (x: number): number => {
                let cur = x;
                while (par[cur] !== cur) {
                  const p = par[cur] ?? cur;
                  par[cur] = par[p] ?? p;
                  cur = p;
                }
                return cur;
              };
              const unite = (a: number, b: number): void => {
                const ra = find(a);
                const rb = find(b);
                if (ra !== rb) par[rb] = ra;
              };
              const idx = g.index;
              if (idx) {
                for (let i = 0; i + 2 < idx.count; i += 3) {
                  const a = idx.getX(i);
                  const b = idx.getX(i + 1);
                  const c = idx.getX(i + 2);
                  unite(a, b);
                  unite(b, c);
                }
              } else {
                for (let i = 0; i + 2 < vc; i += 3) {
                  unite(i, i + 1);
                  unite(i + 1, i + 2);
                }
              }
              const sumX = new Float32Array(vc);
              const sumY = new Float32Array(vc);
              const sumZ = new Float32Array(vc);
              const cnt = new Int32Array(vc);
              for (let i = 0; i < vc; i++) {
                const r = find(i);
                sumX[r] = (sumX[r] ?? 0) + posAttr.getX(i);
                sumY[r] = (sumY[r] ?? 0) + posAttr.getY(i);
                sumZ[r] = (sumZ[r] ?? 0) + posAttr.getZ(i);
                cnt[r] = (cnt[r] ?? 0) + 1;
              }
              const centers = new Float32Array(vc * 3);
              const seeds = new Float32Array(vc * 4);
              for (let i = 0; i < vc; i++) {
                const r = find(i);
                const inv = 1.0 / Math.max(1, cnt[r] ?? 1);
                const cx = (sumX[r] ?? 0) * inv;
                const cy = (sumY[r] ?? 0) * inv;
                const cz = (sumZ[r] ?? 0) * inv;
                centers[i * 3] = cx;
                centers[i * 3 + 1] = cy;
                centers[i * 3 + 2] = cz;
                const h1 =
                  Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + cz * 37.719) * 43758.5453) % 1.0;
                const h2 =
                  Math.abs(Math.sin(cx * 39.346 + cy * 11.135 + cz * 83.155) * 24634.6345) % 1.0;
                const h3 =
                  Math.abs(Math.sin(cx * 73.156 + cy * 52.235 + cz * 19.832) * 19283.7465) % 1.0;
                seeds[i * 4] = h1; // loop phase [0..1]
                seeds[i * 4 + 1] = 0.042 + h2 * 0.036; // gentle immortal float-down speed
                seeds[i * 4 + 2] = 1.6 + h3 * 1.8; // flutter frequency
                seeds[i * 4 + 3] = 5.8 + h2 * 3.4; // vertical loop span (meters)
              }
              g.setAttribute('aLeafCenter', new THREE.BufferAttribute(centers, 3));
              g.setAttribute('aLeafSeed', new THREE.BufferAttribute(seeds, 4));
            }
            m.side = THREE.DoubleSide;
            m.transparent = true;
            m.alphaTest = 0.05;
            m.depthWrite = false;
            m.vertexColors = true;
            m.roughness = 0.38;
            m.metalness = 0.14;
            m.emissive = new THREE.Color(0xffbe3b);
            m.emissiveIntensity = 1.35;
            m.envMapIntensity = 0.65;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uLeafTime = cliffUniforms.uTime;
              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  `#include <common>
                   uniform float uLeafTime;
                   attribute vec3 aLeafCenter;
                   attribute vec4 aLeafSeed;
                   varying float vLeafFade;
                   varying float vLeafGlint;
                   varying vec2 vLeafUv;`,
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                   vLeafUv = uv;
                   float lPhase = aLeafSeed.x;
                   float lSpd = aLeafSeed.y;
                   float lFreq = aLeafSeed.z;
                   float lSpan = aLeafSeed.w;
                   float dropFrac = fract(lPhase + uLeafTime * lSpd);
                   float ang1 = uLeafTime * lFreq + lPhase * 6.2831;
                   float ang2 = uLeafTime * (lFreq * 0.73) + lPhase * 12.566;
                   // Shrink & rotate delicately around leaf center so drifting golden motes read as soft sunlit dust/petals (ZERO sharp geometric yellow triangles!)
                   vec3 rel = (transformed - aLeafCenter) * 0.52;
                   float c1 = cos(ang1), s1 = sin(ang1);
                   rel.xz = mat2(c1, -s1, s1, c1) * rel.xz;
                   float c2 = cos(ang2), s2 = sin(ang2);
                   rel.yz = mat2(c2, -s2, s2, c2) * rel.yz;
                   float sideSign = aLeafCenter.x < 0.0 ? 1.0 : -1.0;
                   vec3 drift = vec3(
                     sin(ang2 * 0.55) * 0.58 + dropFrac * sideSign * 1.45,
                     (0.38 - dropFrac) * lSpan,
                     cos(ang1 * 0.48) * 0.42 + dropFrac * 0.55
                   );
                   transformed = aLeafCenter + rel + drift;
                   vLeafFade = smoothstep(0.0, 0.16, dropFrac) * (1.0 - smoothstep(0.76, 1.0, dropFrac));
                   float glS = 0.5 + 0.5 * sin(ang1 * 1.5 + ang2);
                   vLeafGlint = glS * glS * glS;`,
                );
              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  '#include <common>\nvarying float vLeafFade;\nvarying float vLeafGlint;\nvarying vec2 vLeafUv;',
                )
                .replace(
                  '#include <color_fragment>',
                  `#include <color_fragment>
                   float moteR = length((vLeafUv - 0.5) * 2.0);
                   float softDot = 1.0 - smoothstep(0.14, 0.86, moteR);
                   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.18, 0.90, 0.44), 0.55) + vec3(0.42, 0.28, 0.08) * vLeafGlint;
                   diffuseColor.a *= vLeafFade * softDot * 0.78;`,
                );
            };
            m.customProgramCacheKey = () => 'wudang_cliff_golden_leaves_v73';
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffLantern_Glow')) {
            m.emissive = new THREE.Color(0xff9c34);
            m.emissiveIntensity = 2.6;
            m.roughness = 0.3;
            lanternGlowMats.push(m);
            m.needsUpdate = true;
            continue;
          }
          if (mn.includes('CliffLantern_Stone')) {
            m.roughness = 0.9;
            m.metalness = 0.0;
            m.envMapIntensity = 0.2;
            m.needsUpdate = true;
            continue;
          }

          // Main Wudang Song-Shanshui Quartzite Cliff Rock (crisp faceted sunlit warm ochre-limestone strata, deep chiseled crevices & subtle mossy ledges — matching Target B!)
          m.envMapIntensity = 0.24;
          m.roughness = 0.88;
          m.metalness = 0.0;
          if (m.normalScale) m.normalScale.set(2.85, 2.85);
          m.vertexColors = true;
          m.transparent = true;
          m.depthWrite = true;
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uCliffTime = cliffUniforms.uTime;
            shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;`,
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vCliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
                 vCliffNormal = normalize(mat3(modelMatrix) * normal);`,
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                 uniform float uCliffTime;
                 uniform vec3 uCliffFog;
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;
                 float cHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                 float cNoise2(vec2 p) {
                   vec2 i = floor(p), f = fract(p);
                   f = f * f * (3.0 - 2.0 * f);
                   return mix(mix(cHash2(i), cHash2(i + vec2(1.0, 0.0)), f.x),
                              mix(cHash2(i + vec2(0.0, 1.0)), cHash2(i + vec2(1.0, 1.0)), f.x), f.y);
                 }
                 float rockHeight(vec3 p) {
                   // Smooth stratified Wudang karst limestone bedding planes (broad sculptural rock shelves — ZERO crunchy brown/white speckle noise!)
                   float n1 = cNoise2(vec2(p.x * 0.65 + p.z * 0.48, p.y * 1.15));
                   float n2 = cNoise2(vec2(p.x * 1.45 - p.z * 1.15, p.y * 2.20));
                   float n3 = cNoise2(vec2(p.x * 3.10 + p.z * 2.60, p.y * 3.60));
                   float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
                   float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
                   return ridge1 * 0.56 + ridge2 * 0.34 + n3 * 0.10;
                 }`,
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                 vec3 wN = normalize(vCliffNormal);
                 // Sculptural stratified mossy Wudang limestone crags with smooth warm-cool rock planes & lush emerald pine-moss ledges!
                 float rh0 = rockHeight(vCliffWorld);
                 float rhX = rockHeight(vCliffWorld + vec3(0.16, 0.0, 0.0));
                 float rhY = rockHeight(vCliffWorld + vec3(0.0, 0.16, 0.0));
                 float rhZ = rockHeight(vCliffWorld + vec3(0.0, 0.0, 0.16));
                 vec3 rGrad = vec3(rhX - rh0, rhY - rh0, rhZ - rh0) / 0.16;
                 vec3 chiseledN = normalize(wN - rGrad * 0.38);
                 float cMacro = cNoise2(vCliffWorld.xz * 0.22 + vCliffWorld.y * 0.24);
                 float cFine = cNoise2(vec2(vCliffWorld.x * 2.4 + vCliffWorld.z * 2.0, vCliffWorld.y * 2.8));
                 float rockSun = clamp(dot(chiseledN, normalize(vec3(-0.78, 0.50, 0.44))), 0.0, 1.0);
                 float crevice = smoothstep(0.20, 0.78, rh0);
                 vec3 graniteBase = mix(vec3(0.056, 0.068, 0.072), vec3(0.24, 0.23, 0.20), crevice) * (0.76 + 0.36 * cMacro);
                 graniteBase *= mix(0.46, 1.24, smoothstep(0.12, 0.86, rockSun));
                 diffuseColor.rgb = mix(diffuseColor.rgb * 0.20, graniteBase, 0.92);
                 // Lush mossy overhanging limestone ledges + warm morning rim light
                 float peakH = smoothstep(0.2, 8.8, vCliffWorld.y);
                 float upLit = smoothstep(0.32, 0.74, chiseledN.y);
                 float sunRim = smoothstep(0.42, 0.90, rockSun);
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.046, 0.140, 0.056), upLit * 0.82 * smoothstep(0.18, 0.62, cFine));
                 diffuseColor.rgb += vec3(0.13, 0.105, 0.062) * (upLit * 0.20 + sunRim * 0.44) * (0.45 + 0.55 * peakH);`,
              )
              .replace(
                '#include <tonemapping_fragment>',
                `// Organic rolling cloud-mist veiling in linear space BEFORE tonemapping/sRGB/fog (zero mobile dark band!)
                 float cliffZ = vCliffWorld.y - 3.60;
                 float cliffY = -66.52 - vCliffWorld.z;
                 bool isFgIslet = (cliffY < -1.90);
                 float mistStart = isFgIslet ? -6.20 : -6.60;
                 float mistSpan  = isFgIslet ?  2.40 :  6.20;
                 float mistMask = smoothstep(0.0, 1.0, clamp((mistStart - cliffZ) / mistSpan, 0.0, 1.0));
                 float mistWave = 0.5 + 0.5 * sin(vCliffWorld.x * 0.20 - uCliffTime * 0.18 + vCliffWorld.z * 0.15);
                 float rootMist = smoothstep(0.06, 0.94, mistMask + (mistWave - 0.5) * 0.22 * mistMask);
                 float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
                 float peakHalo = smoothstep(2.0, 9.5, vCliffWorld.y) * fres * 0.08;
                 vec3 cloudCol = mix(uCliffFog * 0.95, vec3(0.90, 0.94, 0.96), 0.44);
                 gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudCol, clamp(rootMist * 0.78 + peakHalo, 0.0, 0.92));
                 float rootAlpha = 1.0 - smoothstep(0.68, 0.99, rootMist);
                 if (rootAlpha < 0.03) discard;
                 gl_FragColor.a *= rootAlpha;
                 #include <tonemapping_fragment>`,
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_island_v12';
          m.needsUpdate = true;
        }
      });
      if (!validIsland) {
        disposeTree(model);
        return;
      }

      model.name = 'ZixiaoCliffIslandBlender3D';
      model.position.set(0.0, TERRACE2_Y, -66.52);
      root.add(model);
      state.cliffIsland = model;
      state.cliffFloatGroups.push(...floatGroups);
      state.cliffLanternGlowMats.push(...lanternGlowMats);
      state.hasCliffIsland = true;
    });
  }

  return {
    state,
    ensureLoaded,
    triggerSunSweep() {
      state.sunSweepVal = 1.0;
    },
    update({ t, dt = 0.016, camZ, camera, curFog, censerBoost = 0 }) {
      if (camZ < -16.0) ensureLoaded();
      state.sunSweepVal = Math.max(0, state.sunSweepVal - dt * 0.55);
      if (state.hallGroup) {
        const showHall3D = camZ < -36.0 && camZ > -122.0;
        state.hallGroup.visible = showHall3D;
        if (state.haloMat && showHall3D) {
          state.haloMat.uniforms.uTime.value = t;
          state.haloMat.uniforms.uBoost.value = state.sunSweepVal;
        }
        if (showHall3D && camera && state.haloMeshes.length) {
          for (const hm of state.haloMeshes) {
            hm.lookAt(camera.position);
          }
        }
        if (doorGlowMat && doorGlowMesh) {
          // Keep solemn dark shadowed Daoist sanctuary interior enclosed across BOTH Shot A (p=0.405, camZ ~ -68.8)
          // AND Shot B (p=0.455, camZ ~ -75.3), smoothly opening only as the user walks right up to the doorway (camZ < -83.5)!
          const doorVis =
            showHall3D && camZ > -89.5 ? THREE.MathUtils.smoothstep(camZ, -89.5, -83.5) : 0.0;
          doorGlowMesh.visible = doorVis > 0.01;
          doorGlowMat.uniforms.uTime.value = t;
          doorGlowMat.uniforms.uOpacity.value = doorVis;
        }
      }
      if (framingPineGroup) {
        const showPines = camZ < -36.0 && camZ > -120.0;
        framingPineGroup.visible = showPines;
        if (showPines) framingPineTime.value = t;
      }
      if (state.hallWarmLight) {
        const warmActive = state.hasHall && camZ < -42.0 && camZ > -122.0;
        const flick = Math.sin(t * 2.1) * 0.18;
        state.hallWarmLight.intensity = warmActive ? 2.1 + flick + state.sunSweepVal * 3.0 : 0.0;
        hallDeepWarmLight.intensity = warmActive
          ? 1.35 + flick * 0.4 + state.sunSweepVal * 1.8
          : 0.0;
      }
      if (state.censerEmberMat) {
        state.censerEmberMat.emissiveIntensity =
          1.65 + Math.sin(t * 2.8) * 0.25 + censerBoost * 2.8;
      }
      if (state.cliffIsland) {
        // Keep visible across Act 1, Bridge, Act 2 Hall, AND Rear Courtyard so rock foundation never disappears!
        const cliffVis = camZ > -126.0;
        state.cliffIsland.visible = cliffVis;
        cliffUniforms.uTime.value = t;
        if (curFog) cliffUniforms.uFogColor.value.copy(curFog);
        if (cliffVis) {
          for (const fg of state.cliffFloatGroups) {
            fg.obj.position.y = fg.baseY + Math.sin(t * fg.spd + fg.phase) * fg.amp;
          }
          for (let li = 0; li < state.cliffLanternGlowMats.length; li++) {
            const mat = state.cliffLanternGlowMats[li];
            if (mat) {
              mat.emissiveIntensity = 2.45 + Math.sin(t * 2.3 + li * 1.9) * 0.42;
            }
          }
        }
      }
    },
    dispose() {
      isDisposed = true;
      disposeTree(state.hallGroup);
      disposeTree(state.censerModel);
      disposeTree(state.cliffIsland);
      disposeTree(framingPineGroup);
      state.haloMat?.dispose();
      doorGlowMat?.dispose();
      state.cliffFloatGroups.length = 0;
      state.cliffLanternGlowMats.length = 0;
    },
  };
}
