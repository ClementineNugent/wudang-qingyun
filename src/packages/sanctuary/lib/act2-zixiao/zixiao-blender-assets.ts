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
            mn.includes('RedWall') ||
            mn.includes('GraniteSill') ||
            mn.includes('HanbaiyuBase') ||
            mn.includes('Basalt')
          ) {
            m.envMapIntensity = mn.includes('RedWall') ? 0.2 : 0.14;
            if (mn.includes('DarkCedar')) {
              m.side = THREE.DoubleSide;
              m.roughness = 0.92;
              m.envMapIntensity = 0.08;
            }
            if (mn.includes('HanbaiyuBase') || mn.includes('GraniteSill')) {
              m.color.setHex(0x8e877c);
              m.roughness = 0.9;
            }
          } else if (mn.includes('LatticeLit')) {
            m.envMapIntensity = 0.22;
            m.emissive = new THREE.Color(0x402008);
            m.emissiveIntensity = 0.34;
          } else if (
            mn.includes('Lattice') ||
            mn.includes('Dougong') ||
            mn.includes('HexiCaihua')
          ) {
            m.envMapIntensity = 0.24;
            if (mn.includes('HexiCaihua')) m.roughness = 0.72;
          } else if (mn.includes('CinnabarPillar')) {
            m.envMapIntensity = 0.26;
            m.roughness = 0.64;
          } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
            const isRidge = mn.includes('RidgeGoldGlaze');
            m.side = THREE.DoubleSide;
            m.roughness = isRidge ? 0.38 : 0.38;
            m.metalness = isRidge ? 0.08 : 0.06;
            m.envMapIntensity = isRidge ? 0.95 : 1.15;
            if (m.normalScale) m.normalScale.set(0.68, 0.68);
            if (!patchedGlazeMats.has(m)) {
              patchedGlazeMats.add(m);
              const sheenGain = isRidge ? 0.16 : 0.26;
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
                     float htFres = htOm * htOm * htOm;
                     float htSkyFace = smoothstep(0.08, 0.84, htN.y);
                     float htSun = clamp(dot(htN, normalize(vec3(-0.52, 0.68, 0.42))), 0.0, 1.0);
                     float htCrest = smoothstep(0.18, 0.78, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 3.6);
                     // Smooth jewel peacock-turquoise porcelain sheen along 3D barrel-tile crests (zero spiky firefly sparkles!)
                     diffuseColor.rgb *= mix(0.72, 1.14, htCrest);
                     vec3 glazeTint = mix(vec3(0.16, 0.44, 0.50), vec3(0.48, 0.72, 0.78), htFres * 0.70 + htSun * 0.30);
                     totalEmissiveRadiance += glazeTint * ((0.18 + 0.82 * htFres) * htSkyFace * (0.36 + 0.64 * htCrest) * ${sheenGain.toFixed(2)});`,
                  );
              };
              m.customProgramCacheKey = () =>
                isRidge ? 'wudang_hall_ridge_glaze_v1' : 'wudang_hall_peacock_glaze_v1';
            }
          } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
            m.envMapIntensity = 0.68;
            m.roughness = mn.includes('PlaquesAtlas') ? 0.38 : 0.34;
          } else if (mn.includes('LanternSilk')) {
            m.envMapIntensity = 0.12;
            m.emissive = new THREE.Color(0xff9e34);
            m.emissiveIntensity = 2.65;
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
            float a = exp(-r * r * 3.8) * softEdge * (0.36 + uBoost * 0.26) * flick;
            gl_FragColor = vec4(1.0, 0.68, 0.26, a);
          }
        `,
      }) as NonNullable<ZixiaoBlenderAssetsState['haloMat']>;

      const haloGeo = new THREE.PlaneGeometry(1.9, 1.9);
      const haloMeshes: THREE.Mesh[] = [];
      const haloCoords: readonly (readonly [number, number, number])[] = [
        [-1.82, 3.22, -2.45],
        [1.82, 3.22, -2.45],
        [-1.68, 3.08, -6.25],
        [1.68, 3.08, -6.25],
        [-1.72, 1.72, -2.95],
        [1.72, 1.72, -2.95],
      ];
      for (const [lx, ly, lz] of haloCoords) {
        const h = new THREE.Mesh(haloGeo, haloMat);
        h.position.set(lx, ly, lz);
        h.renderOrder = 2;
        hallGroup.add(h);
        haloMeshes.push(h);
      }

      // Warm candlelit sanctuary atmosphere inside the central doorway (fades out cleanly before camera enters the hall!)
      doorGlowMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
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
            vec2 p = (vUv - vec2(0.5, 0.44)) * vec2(1.85, 1.65);
            float r2 = dot(p, p);
            if (r2 > 1.25) discard;
            float flick = 0.92 + 0.08 * sin(uTime * 1.9 + 0.5);
            float core = exp(-r2 * 2.2) * (1.0 - smoothstep(0.18, 1.15, r2));
            float a = core * 0.42 * flick * uOpacity;
            if (a < 0.004) discard;
            vec3 col = mix(vec3(0.95, 0.46, 0.12), vec3(1.0, 0.76, 0.34), smoothstep(0.0, 0.72, core));
            gl_FragColor = vec4(col, a);
          }
        `,
      }) as NonNullable<typeof doorGlowMat>;
      doorGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), doorGlowMat);
      doorGlowMesh.position.set(0.0, 1.55, -2.95);
      doorGlowMesh.renderOrder = 2;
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
            m.color.setHex(mn.includes('Trim') ? 0x867f74 : 0x9b9387);
            m.envMapIntensity = 0.16;
            m.roughness = 0.92;
            m.metalness = 0.0;
          } else if (mn.includes('Ember')) {
            m.envMapIntensity = 0.08;
            state.censerEmberMat = m;
          } else if (mn.includes('Bronze') || mn.includes('Gold')) {
            m.envMapIntensity = 1.25;
            if (mn.includes('Bronze_Antique')) {
              m.roughness = 0.44;
              m.metalness = 0.78;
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
          ch.position.y = 3.75;
        }
      }
      if (censer.hitMesh) {
        censer.hitMesh.scale.set(1.12, 1.24, 1.12);
        censer.hitMesh.position.y = 1.64;
      }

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
                   // Angular fractured Wudang slate-quartzite crags (diagonal/vertical cleavage planes — ZERO horizontal beige striping!)
                   float n1 = cNoise2(vec2(p.x * 1.15 + p.y * 0.72, p.y * 1.35 - p.z * 0.95));
                   float n2 = cNoise2(vec2(p.x * 2.8 - p.z * 2.2, p.y * 3.1 + p.x * 1.4));
                   float n3 = cNoise2(vec2(p.x * 6.5 + p.z * 5.4, p.y * 6.8));
                   float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
                   float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
                   return ridge1 * 0.52 + ridge2 * 0.32 + n3 * 0.16;
                 }`,
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                 vec3 wN = normalize(vCliffNormal);
                 // Sculptural wet slate-grey fractured crags with deep cool crevices, lush emerald moss shelves & golden top-left rim light!
                 float rh0 = rockHeight(vCliffWorld);
                 float rhX = rockHeight(vCliffWorld + vec3(0.11, 0.0, 0.0));
                 float rhY = rockHeight(vCliffWorld + vec3(0.0, 0.11, 0.0));
                 float rhZ = rockHeight(vCliffWorld + vec3(0.0, 0.0, 0.11));
                 vec3 rGrad = vec3(rhX - rh0, rhY - rh0, rhZ - rh0) / 0.11;
                 vec3 chiseledN = normalize(wN - rGrad * 0.56);
                 float cMacro = cNoise2(vCliffWorld.xz * 0.28 + vCliffWorld.y * 0.26);
                 float cFine = cNoise2(vec2(vCliffWorld.x * 5.8 + vCliffWorld.z * 4.6, vCliffWorld.y * 6.8));
                 float rockSun = clamp(dot(chiseledN, normalize(vec3(-0.78, 0.50, 0.44))), 0.0, 1.0);
                 float crevice = smoothstep(0.18, 0.74, rh0);
                 // Crisp sunlit warm-grey limestone karst crags (lifting out of muddy dark grey while preserving sculptural crevice contrast — never chalky white!)
                 vec3 graniteBase = mix(vec3(0.042, 0.052, 0.062), vec3(0.28, 0.255, 0.215), crevice) * (0.68 + 0.50 * cMacro);
                 graniteBase *= mix(0.38, 1.38, smoothstep(0.10, 0.84, rockSun));
                 diffuseColor.rgb = mix(diffuseColor.rgb * 0.22, graniteBase, 0.90);
                 // Crisp dark-emerald bonsai pine moss shelves on upward ledges + warm dawn rim light
                 float peakH = smoothstep(0.2, 8.8, vCliffWorld.y);
                 float upLit = smoothstep(0.34, 0.78, chiseledN.y);
                 float sunRim = smoothstep(0.42, 0.90, rockSun);
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.048, 0.135, 0.052), upLit * 0.78 * smoothstep(0.22, 0.64, cFine));
                 diffuseColor.rgb += vec3(0.14, 0.11, 0.065) * (upLit * 0.20 + sunRim * 0.50) * (0.45 + 0.55 * peakH);`,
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
          // Subtle warm candlelit sanctuary glow across the mirror pool (fades cleanly out as viewer approaches stairs in Shot B!)
          const doorVis =
            showHall3D && camZ > -76.5 ? THREE.MathUtils.smoothstep(camZ, -75.8, -68.5) : 0.0;
          doorGlowMesh.visible = doorVis > 0.01;
          doorGlowMat.uniforms.uTime.value = t;
          doorGlowMat.uniforms.uOpacity.value = doorVis;
        }
      }
      if (state.hallWarmLight) {
        const warmActive = state.hasHall && camZ < -42.0 && camZ > -122.0;
        const flick = Math.sin(t * 2.1) * 0.55;
        state.hallWarmLight.intensity = warmActive ? 11.2 + flick + state.sunSweepVal * 5.0 : 0.0;
        hallDeepWarmLight.intensity = warmActive
          ? 7.4 + flick * 0.6 + state.sunSweepVal * 3.0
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
      state.haloMat?.dispose();
      doorGlowMat?.dispose();
      state.cliffFloatGroups.length = 0;
      state.cliffLanternGlowMats.length = 0;
    },
  };
}
