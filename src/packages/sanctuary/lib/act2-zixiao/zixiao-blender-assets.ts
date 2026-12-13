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

  const hallWarmLight = new THREE.PointLight(0xffb462, 0.0, 11.5, 1.6);
  hallWarmLight.position.set(0.0, hallBaseY + 3.2, HALL_Z - 4.25);
  root.add(hallWarmLight);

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
      model.traverse((obj) => {
        if (!isRenderableMesh(obj)) return;
        if (obj.name.startsWith('Hall_')) validHall = true;

        const isMajor =
          obj.name === 'Hall_Walls_Columns' ||
          obj.name === 'Hall_Roof_Lower' ||
          obj.name === 'Hall_Roof_Upper';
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
            mn.includes('Basalt')
          ) {
            m.envMapIntensity = 0.14;
          } else if (mn.includes('Lattice') || mn.includes('Dougong')) {
            m.envMapIntensity = 0.28;
          } else if (mn.includes('CinnabarPillar')) {
            m.envMapIntensity = 0.28;
          } else if (mn.includes('PeacockGlazeTile') || mn.includes('RidgeGoldGlaze')) {
            m.envMapIntensity = 0.78;
          } else if (mn.includes('AntiqueGold') || mn.includes('PlaquesAtlas')) {
            m.envMapIntensity = 0.56;
          } else if (mn.includes('LanternSilk')) {
            m.envMapIntensity = 0.1;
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
            float softEdge = 1.0 - smoothstep(0.22, 1.0, r);
            float a = exp(-r * r * 4.0) * softEdge * (0.30 + uBoost * 0.24) * flick;
            gl_FragColor = vec4(1.0, 0.70, 0.28, a);
          }
        `,
      }) as NonNullable<ZixiaoBlenderAssetsState['haloMat']>;

      const haloGeo = new THREE.PlaneGeometry(2.1, 2.1);
      const haloMeshes: THREE.Mesh[] = [];
      const haloCoords: readonly (readonly [number, number, number])[] = [
        [-1.88, 3.24, -2.55],
        [1.88, 3.24, -2.55],
        [-1.68, 3.1, -6.35],
        [1.68, 3.1, -6.35],
      ];
      for (const [lx, ly, lz] of haloCoords) {
        const h = new THREE.Mesh(haloGeo, haloMat);
        h.position.set(lx, ly, lz);
        h.renderOrder = 2;
        hallGroup.add(h);
        haloMeshes.push(h);
      }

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
        if (!isRenderableMesh(obj)) return;
        if (obj.name.startsWith('Censer_')) validCenser = true;
        obj.castShadow = obj.name !== 'Censer_Pagoda_Roof';
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('Stone') || mn.includes('Basalt')) {
            m.envMapIntensity = 0.16;
          } else if (mn.includes('Ember')) {
            m.envMapIntensity = 0.08;
            state.censerEmberMat = m;
          } else if (mn.includes('Bronze') || mn.includes('Gold')) {
            m.envMapIntensity = 0.92;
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
        if (!isWisp && !isHit) ch.visible = false;
        if (isWisp) {
          ch.position.y = 4.48;
        }
      }
      if (censer.hitMesh) {
        censer.hitMesh.scale.set(1.12, 1.24, 1.12);
        censer.hitMesh.position.y = 1.64;
      }

      model.name = 'ZixiaoCenserBlender3D';
      model.position.set(0.0, 0.0, 0.0);
      censer.group.add(model);
      state.censerModel = model;
      state.hasCenser = true;
    });

    /* ------------------------------------------------------------------------
       3. SCULPTED FLOATING CLIFF MASSIF (/models/zixiao_cliff_island.glb)
       ------------------------------------------------------------------------ */
    loader.load('/models/zixiao_cliff_island.glb', (gltf) => {
      if (isDisposed) {
        disposeTree(gltf?.scene);
        return;
      }
      const model = gltf.scene;
      let validIsland = false;
      model.traverse((obj) => {
        if (!isRenderableMesh(obj)) return;
        if (obj.name === 'Zixiao_Floating_Cliff_Island') validIsland = true;
        obj.castShadow = obj.name.includes('Pine_Bark');
        obj.receiveShadow = true;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!isStandardMaterial(m)) continue;
          const mn = m.name || '';
          if (mn.includes('CliffPine_Needles')) {
            m.side = THREE.DoubleSide;
            m.alphaTest = 0.36;
            m.transparent = false;
            m.depthWrite = true;
            m.envMapIntensity = 0.32;
            m.roughness = 0.82;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.map) {
              m.map.wrapS = THREE.ClampToEdgeWrapping;
              m.map.wrapT = THREE.ClampToEdgeWrapping;
              m.map.anisotropy = 4;
            }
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
            m.roughness = 0.92;
            m.metalness = 0.0;
            m.vertexColors = true;
            if (m.normalScale) m.normalScale.set(1.3, 1.3);
            m.needsUpdate = true;
            continue;
          }

          m.envMapIntensity = 0.16;
          m.roughness = 0.94;
          m.metalness = 0.0;
          if (m.normalScale) m.normalScale.set(1.55, 1.55);
          m.vertexColors = false;
          m.transparent = true;
          m.depthWrite = true;
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uCliffTime = cliffUniforms.uTime;
            shader.uniforms.uCliffFog = cliffUniforms.uFogColor;
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                 attribute vec3 color;
                 varying vec3 vCliffMeta;
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;`,
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vCliffMeta = color;
                 vCliffWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
                 vCliffNormal = normalize(mat3(modelMatrix) * normal);`,
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                 uniform float uCliffTime;
                 uniform vec3 uCliffFog;
                 varying vec3 vCliffMeta;
                 varying vec3 vCliffWorld;
                 varying vec3 vCliffNormal;
                 float cHash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                 float cNoise2(vec2 p) {
                   vec2 i = floor(p), f = fract(p);
                   f = f * f * (3.0 - 2.0 * f);
                   return mix(mix(cHash2(i), cHash2(i + vec2(1.0, 0.0)), f.x),
                              mix(cHash2(i + vec2(0.0, 1.0)), cHash2(i + vec2(1.0, 1.0)), f.x), f.y);
                 }`,
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                 float cAo = clamp(vCliffMeta.r, 0.20, 1.0);
                 float cMoss = clamp(vCliffMeta.g, 0.0, 1.0);
                 vec3 wN = normalize(vCliffNormal);
                 float cMacro = cNoise2(vCliffWorld.xz * 0.16 + vCliffWorld.y * 0.11);
                 float cMid = cNoise2(vec2(vCliffWorld.x * 0.55 - vCliffWorld.z * 0.42, vCliffWorld.y * 0.65));
                 vec3 rockTint = mix(vec3(0.72, 0.88, 0.87), vec3(0.98, 1.09, 1.04), cMacro * 0.58 + cMid * 0.42);
                 vec3 baseRock = diffuseColor.rgb * rockTint * (0.38 + 0.68 * cAo);
                 float upLit = smoothstep(0.35, 0.88, wN.y);
                 baseRock = mix(baseRock, baseRock * vec3(1.12, 1.24, 1.20) + vec3(0.012, 0.020, 0.020), upLit * 0.42);
                 float underFace = 1.0 - smoothstep(-0.65, 0.05, wN.y);
                 baseRock = mix(baseRock, baseRock * vec3(0.52, 0.72, 0.76), underFace * 0.54);
                 vec3 mossCol = vec3(0.034, 0.124, 0.064);
                 diffuseColor.rgb = mix(baseRock, mossCol * (0.62 + 0.54 * cAo), cMoss * 0.66);`,
              )
              .replace(
                '#include <tonemapping_fragment>',
                `// Organic rolling cloud-mist veiling in linear space BEFORE tonemapping/sRGB/fog (zero mobile dark band!)
                 float mistMask = clamp(vCliffMeta.b, 0.0, 1.0);
                 float mistWave = 0.5 + 0.5 * sin(vCliffWorld.x * 0.22 - uCliffTime * 0.18 + vCliffWorld.z * 0.16);
                 float rootMist = smoothstep(0.08, 0.92, mistMask + (mistWave - 0.5) * 0.22 * mistMask);
                 vec3 cloudCol = mix(uCliffFog * 0.94, vec3(0.86, 0.91, 0.95), 0.42);
                 gl_FragColor.rgb = mix(gl_FragColor.rgb, cloudCol, rootMist * 0.88);
                 float rootAlpha = 1.0 - smoothstep(0.62, 0.98, rootMist);
                 if (rootAlpha < 0.03) discard;
                 gl_FragColor.a *= rootAlpha;
                 #include <tonemapping_fragment>`,
              );
          };
          m.customProgramCacheKey = () => 'wudang_cliff_island_v11';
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
      }
      if (state.hallWarmLight) {
        state.hallWarmLight.intensity =
          state.hasHall && camZ < -42.0 && camZ > -122.0
            ? 6.2 + Math.sin(t * 2.1) * 0.45 + state.sunSweepVal * 4.5
            : 0.0;
      }
      if (state.censerEmberMat) {
        state.censerEmberMat.emissiveIntensity =
          1.65 + Math.sin(t * 2.8) * 0.25 + censerBoost * 2.8;
      }
      if (state.cliffIsland) {
        state.cliffIsland.visible = camZ > -126.0;
        cliffUniforms.uTime.value = t;
        if (curFog) cliffUniforms.uFogColor.value.copy(curFog);
      }
    },
    dispose() {
      isDisposed = true;
      disposeTree(state.hallGroup);
      disposeTree(state.censerModel);
      disposeTree(state.cliffIsland);
      state.haloMat?.dispose();
    },
  };
}
