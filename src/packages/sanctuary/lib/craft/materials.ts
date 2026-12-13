import * as THREE from 'three';
import { WINDOWS } from '../../../topography';
import { onMingArchKitReady, swapGeometrySafe } from './ming-arch-kit';

export type SanctuaryTexLoader = (
  url: string,
  isSRGB?: boolean,
  repeatX?: number,
  repeatY?: number,
) => THREE.Texture;

export interface PbrMapSet {
  readonly diff: THREE.Texture;
  readonly nor: THREE.Texture;
  readonly rough: THREE.Texture;
}

export interface CreateOpeningMaterialsOptions {
  readonly scene: THREE.Scene;
  readonly loadTex: SanctuaryTexLoader;
  readonly fogAct1: THREE.Color;
  readonly maxAniso: number;
  readonly isMobile: boolean;
}

export interface ArchitecturalMatOptions {
  readonly baseColorHex: THREE.ColorRepresentation;
  readonly texMap: THREE.Texture;
  readonly norMap: THREE.Texture;
  readonly roughMap: THREE.Texture;
  readonly uvScale?: number;
  readonly bumpGain?: number;
  readonly isWall?: number;
  readonly spotGain?: number;
  readonly cloudSink?: boolean;
}

export interface CurvedArchRoofOptions {
  readonly width?: number;
  readonly halfSpanZ?: number;
  readonly rise?: number;
  readonly yBase?: number;
  readonly zCenter?: number;
  readonly castShadow?: boolean;
}

export type ArchitecturalMaterialUniforms = {
  [uniform: string]: THREE.IUniform;
  uMap: THREE.IUniform<THREE.Texture>;
  uNorMap: THREE.IUniform<THREE.Texture>;
  uRoughMap: THREE.IUniform<THREE.Texture>;
  uBaseColor: THREE.IUniform<THREE.Color>;
  uUvScale: THREE.IUniform<number>;
  uBumpGain: THREE.IUniform<number>;
  uIsWall: THREE.IUniform<number>;
  uSpotGain: THREE.IUniform<number>;
  uSpotPos: THREE.IUniform<THREE.Vector4[]>;
  uSpotSize: THREE.IUniform<THREE.Vector4[]>;
  uSpotLift: THREE.IUniform<Float32Array>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uCloudSink: THREE.IUniform<number>;
  uCloudTime: THREE.IUniform<number>;
};

export type ArchitecturalShaderMaterial = THREE.ShaderMaterial & {
  uniforms: ArchitecturalMaterialUniforms;
};

export type SkyDomeUniforms = {
  [uniform: string]: THREE.IUniform;
  uSkyMorning: THREE.IUniform<THREE.Texture>;
  uSkyDawn: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uMorningMix: THREE.IUniform<number>;
  uDawnMix: THREE.IUniform<number>;
  uRimWarm: THREE.IUniform<number>;
  uColdMist: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

export type SkyDomeShaderMaterial = THREE.ShaderMaterial & {
  uniforms: SkyDomeUniforms;
};

export interface SanctuaryMaterials {
  readonly plasterDiff: THREE.Texture;
  readonly plasterNor: THREE.Texture;
  readonly plasterRough: THREE.Texture;
  readonly bluestoneMaps: PbrMapSet;
  readonly stoneDiff: THREE.Texture;
  readonly stoneNor: THREE.Texture;
  readonly stoneRough: THREE.Texture;
  readonly tileMaps: PbrMapSet;
  readonly emeraldTileMaps: PbrMapSet;
  readonly woodDiff: THREE.Texture;
  readonly woodNor: THREE.Texture;
  readonly woodRough: THREE.Texture;
  readonly taijiArrayTex: THREE.Texture;
  readonly MAX_SPOTS: number;
  readonly spotPosArr: readonly THREE.Vector4[];
  readonly spotSizeArr: readonly THREE.Vector4[];
  readonly spotLiftArr: Float32Array;
  readonly curSunDir: THREE.Vector3;
  readonly curSunColor: THREE.Color;
  makeArchitecturalMat(opts: ArchitecturalMatOptions): ArchitecturalShaderMaterial;
  readonly redWallMat: ArchitecturalShaderMaterial;
  readonly slateWallMat: ArchitecturalShaderMaterial;
  readonly basaltWallMat: ArchitecturalShaderMaterial;
  readonly stoneMat: ArchitecturalShaderMaterial;
  readonly bridgePierMistMat: ArchitecturalShaderMaterial;
  readonly archMats: readonly ArchitecturalShaderMaterial[];
  readonly copingMat: THREE.MeshStandardMaterial;
  readonly glazedTileMat: THREE.MeshPhysicalMaterial;
  readonly emeraldTileMat: THREE.MeshPhysicalMaterial;
  readonly eaveSoffitMat: THREE.MeshStandardMaterial;
  readonly glazedEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial];
  readonly emeraldEaveMats: readonly [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial];
  readonly bronzeMat: THREE.MeshStandardMaterial;
  readonly timberMat: THREE.MeshStandardMaterial;
  readonly redPillarMat: THREE.MeshPhysicalMaterial;
  readonly lampGlowMat: THREE.MeshBasicMaterial;
  readonly hemiLight: THREE.HemisphereLight;
  readonly dirLight: THREE.DirectionalLight;
  readonly artifactSpot: THREE.SpotLight;
  readonly skyMorningTex: THREE.Texture;
  readonly skyDawnTex: THREE.Texture;
  readonly cloudPuffTexs: readonly THREE.Texture[];
  readonly cloudSeaRealTex: THREE.Texture;
  readonly skyDomeMat: SkyDomeShaderMaterial;
  readonly skyDome: THREE.Mesh;
  makeMingCurvedEaveGeo(
    lenZ: number,
    span: number,
    rise?: number,
    upkick?: number,
    thick?: number,
    dirX?: number,
  ): THREE.BufferGeometry;
  addCurvedArchRoof(parent: THREE.Object3D, opts?: CurvedArchRoofOptions): THREE.Group;
}

function loadRepeatedPbrTex(
  loadTex: SanctuaryTexLoader,
  url: string,
  srgb: boolean,
  maxAniso: number,
): THREE.Texture {
  const tex = loadTex(url, srgb, 1, 1);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Shared Song-Gold Taiji-Bagua CanvasTexture
 * (used by Terrace 1-2 Cloud Bridge & Mirror Water click ripples).
 */
export function makeTaijiArrayTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    return fallback;
  }

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.translate(256, 256);

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 178, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Authentic Xian-Tian Bagua (先天八卦), clockwise from Top (乾南 -> 兑东南)
    const trigrams: readonly (readonly [number, number, number])[] = [
      [1, 1, 1], // 0°   乾 ☰
      [0, 1, 1], // 45°  巽 ☴ (初阴中上阳)
      [0, 1, 0], // 90°  坎 ☵
      [0, 0, 1], // 135° 艮 ☶ (初二阴上阳)
      [0, 0, 0], // 180° 坤 ☷
      [1, 0, 0], // 225° 震 ☳ (初阳二上阴)
      [1, 0, 1], // 270° 离 ☲
      [1, 1, 0], // 315° 兑 ☱ (初二阳上阴)
    ];

    ctx.strokeStyle = 'rgba(165, 118, 52, 0.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 5.5;
    trigrams.forEach((bars, idx) => {
      ctx.save();
      ctx.rotate((idx * Math.PI) / 4);
      bars.forEach((solid, row) => {
        const y = -194 - row * 12;
        if (solid) {
          ctx.beginPath();
          ctx.moveTo(-22, y);
          ctx.lineTo(22, y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(-22, y);
          ctx.lineTo(-4, y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(4, y);
          ctx.lineTo(22, y);
          ctx.stroke();
        }
      });
      ctx.restore();
    });

    ctx.strokeStyle = 'rgba(198, 158, 88, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -43, 43, -Math.PI / 2, Math.PI / 2);
    ctx.arc(0, 43, 43, -Math.PI / 2, Math.PI / 2, true);
    ctx.stroke();

    ctx.fillStyle = 'rgba(198, 158, 88, 0.75)';
    ctx.beginPath();
    ctx.arc(0, -43, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 43, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Builds the shared Wudang Sanctuary PBR material suite, pre-baked stone/tile WebP maps,
 * triplanar architectural shaders, Ming curved eaves, sun/sky lights, and photographic sky dome.
 */
export function createOpeningMaterials({
  scene,
  loadTex,
  fogAct1,
  maxAniso,
  isMobile,
}: CreateOpeningMaterialsOptions): SanctuaryMaterials {
  /* ==========================================================================
     5. SCULPTURAL MING ARCHITECTURE + REAL PBR BUMP RELIEF & SDF
     ========================================================================== */
  const plasterDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/painted_plaster_wall_diff.jpg',
    true,
    maxAniso,
  );
  const plasterNor = loadRepeatedPbrTex(
    loadTex,
    '/pbr/painted_plaster_wall_nor.jpg',
    false,
    maxAniso,
  );
  const plasterRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/painted_plaster_wall_rough.jpg',
    false,
    maxAniso,
  );

  // Pre-baked offline WebP PBR maps (Chiseled Wudang Bluestone + Peacock & Emerald Glazed Tiles)
  const stoneDiff = loadRepeatedPbrTex(loadTex, '/pbr/baked/bluestone_diff.webp', true, maxAniso);
  const stoneNor = loadRepeatedPbrTex(loadTex, '/pbr/baked/bluestone_nor.webp', false, maxAniso);
  const stoneRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/bluestone_rough.webp',
    false,
    maxAniso,
  );
  const bluestoneMaps: PbrMapSet = { diff: stoneDiff, nor: stoneNor, rough: stoneRough };

  const tileDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_peacock_diff.webp',
    true,
    maxAniso,
  );
  const emeraldTileDiff = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_emerald_diff.webp',
    true,
    maxAniso,
  );
  const tileNor = loadRepeatedPbrTex(loadTex, '/pbr/baked/glazed_tile_nor.webp', false, maxAniso);
  const tileRough = loadRepeatedPbrTex(
    loadTex,
    '/pbr/baked/glazed_tile_rough.webp',
    false,
    maxAniso,
  );
  const tileMaps: PbrMapSet = { diff: tileDiff, nor: tileNor, rough: tileRough };
  const emeraldTileMaps: PbrMapSet = { diff: emeraldTileDiff, nor: tileNor, rough: tileRough };

  const woodDiff = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_diff.jpg', true, maxAniso);
  const woodNor = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_nor.jpg', false, maxAniso);
  const woodRough = loadRepeatedPbrTex(loadTex, '/pbr/wood_table_worn_rough.jpg', false, maxAniso);

  // Pack all active real palace windows (padded to 8, eliminating wasted per-fragment loop iterations)
  const MAX_SPOTS = 8;
  const spotPosArr: THREE.Vector4[] = [];
  const spotSizeArr: THREE.Vector4[] = [];
  const spotLiftArr = new Float32Array(MAX_SPOTS);
  for (let i = 0; i < MAX_SPOTS; i++) {
    const w = WINDOWS[i];
    if (w) {
      spotPosArr.push(new THREE.Vector4(w.pos[0], w.pos[1], w.pos[2], w.rotY));
      spotSizeArr.push(
        new THREE.Vector4(w.w * 0.52, w.h * 0.52, Math.cos(w.rotY), Math.sin(w.rotY)),
      );
    } else {
      spotPosArr.push(new THREE.Vector4(0, -999, 0, 0));
      spotSizeArr.push(new THREE.Vector4(0, 0, 0, 0));
    }
  }

  const curSunDir = new THREE.Vector3(-0.56, 0.58, 0.34).normalize();
  const curSunColor = new THREE.Color(1.06, 0.94, 0.78);

  function makeArchitecturalMat({
    baseColorHex,
    texMap,
    norMap,
    roughMap,
    uvScale = 0.24,
    bumpGain = 0.42,
    isWall = 1.0,
    spotGain = 1.0,
    cloudSink = false,
  }: ArchitecturalMatOptions): ArchitecturalShaderMaterial {
    const uniforms: ArchitecturalMaterialUniforms = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uMap: { value: texMap },
      uNorMap: { value: norMap },
      uRoughMap: { value: roughMap },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uUvScale: { value: uvScale },
      uBumpGain: { value: bumpGain },
      uIsWall: { value: isWall },
      uSpotGain: { value: spotGain },
      uSpotPos: { value: spotPosArr },
      uSpotSize: { value: spotSizeArr },
      uSpotLift: { value: spotLiftArr },
      uSunDir: { value: curSunDir.clone() },
      uSunColor: { value: curSunColor.clone() },
      uFogColor: { value: fogAct1.clone() },
      uFogDensity: { value: 0.0108 },
      uMorningMix: { value: 0.0 },
      uDawnMix: { value: 0.0 },
      uCloudSink: { value: cloudSink ? 1.0 : 0.0 },
      uCloudTime: { value: 0.0 },
    };

    const mat = new THREE.ShaderMaterial({
      lights: true,
      transparent: Boolean(cloudSink),
      depthWrite: true,
      uniforms,
      vertexShader: /* glsl */ `
        #include <common>
        #include <shadowmap_pars_vertex>
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vec4 wp = wm * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(transpose(inverse(mat3(wm))) * normal);
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            #pragma unroll_loop_start
            for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
              vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * ( wp + vec4( vN * directionalLightShadows[ i ].shadowNormalBias, 0.0 ) );
            }
            #pragma unroll_loop_end
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <packing>
        #include <shadowmap_pars_fragment>
        uniform sampler2D uMap;
        uniform sampler2D uNorMap;
        uniform sampler2D uRoughMap;
        uniform vec3 uBaseColor;
        uniform float uUvScale;
        uniform float uBumpGain;
        uniform float uIsWall;
        uniform float uSpotGain;
        uniform vec4 uSpotPos[${MAX_SPOTS}];
        uniform vec4 uSpotSize[${MAX_SPOTS}];
        uniform float uSpotLift[${MAX_SPOTS}];
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uMorningMix;
        uniform float uDawnMix;
        uniform float uCloudSink;
        uniform float uCloudTime;
        varying vec3 vW;
        varying vec3 vN;

        void main() {
          vec3 N0 = normalize(vN);
          vec3 an = abs(N0);

          // Smooth triplanar blending weights (eliminates UV tearing & seam pops on curved/angled walls!)
          vec3 tw = pow(an, vec3(5.0));
          tw /= max(tw.x + tw.y + tw.z, 0.0001);

          vec2 uvX = vW.zy * uUvScale;
          vec2 uvY = vW.xz * uUvScale;
          vec2 uvZ = vW.xy * uUvScale;
          vec3 tx = vec3(0.0);
          vec3 txFar = vec3(0.0);
          vec3 txUltra = vec3(0.0);
          vec3 worldPerturb = vec3(0.0);
          float roughAcc = 0.0;
          float wSum = 0.0;

          if (tw.x > 0.01) {
            tx += texture2D(uMap, uvX).rgb * tw.x;
            txFar += texture2D(uMap, uvX * 0.27 + vec2(0.31, 0.17)).rgb * tw.x;
            txUltra += texture2D(uMap, uvX * 0.085 + vec2(0.61, 0.43)).rgb * tw.x;
            vec3 nX = texture2D(uNorMap, uvX).rgb * 2.0 - 1.0;
            worldPerturb += vec3(0.0, nX.y, nX.x) * tw.x;
            roughAcc += texture2D(uRoughMap, uvX).r * tw.x;
            wSum += tw.x;
          }
          if (tw.y > 0.01) {
            tx += texture2D(uMap, uvY).rgb * tw.y;
            txFar += texture2D(uMap, uvY * 0.27 + vec2(0.31, 0.17)).rgb * tw.y;
            txUltra += texture2D(uMap, uvY * 0.085 + vec2(0.61, 0.43)).rgb * tw.y;
            vec3 nY = texture2D(uNorMap, uvY).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nY.x, 0.0, nY.y) * tw.y;
            roughAcc += texture2D(uRoughMap, uvY).r * tw.y;
            wSum += tw.y;
          }
          if (tw.z > 0.01) {
            tx += texture2D(uMap, uvZ).rgb * tw.z;
            txFar += texture2D(uMap, uvZ * 0.27 + vec2(0.31, 0.17)).rgb * tw.z;
            txUltra += texture2D(uMap, uvZ * 0.085 + vec2(0.61, 0.43)).rgb * tw.z;
            vec3 nZ = texture2D(uNorMap, uvZ).rgb * 2.0 - 1.0;
            worldPerturb += vec3(nZ.x, nZ.y, 0.0) * tw.z;
            roughAcc += texture2D(uRoughMap, uvZ).r * tw.z;
            wSum += tw.z;
          }
          float invW = 1.0 / max(wSum, 0.0001);
          tx *= invW;
          txFar *= invW;
          txUltra *= invW;
          worldPerturb *= invW;
          roughAcc *= invW;
          float rough = clamp(roughAcc, 0.26, 0.96);
          vec3 N = normalize(N0 + worldPerturb * uBumpGain);

          // 600-year weathered mineral & aged lime-plaster patina
          float lumaFine = dot(tx, vec3(0.299, 0.587, 0.114));
          float lumaMacro = dot(txFar, vec3(0.299, 0.587, 0.114));
          float lumaUltra = dot(txUltra, vec3(0.299, 0.587, 0.114));
          vec3 txChroma = clamp(tx / max(lumaFine, 0.14), vec3(0.76), vec3(1.22));
          vec3 texTint = mix(vec3(1.0), txChroma, 0.52)
                       * (0.64 + 0.54 * lumaFine)
                       * (0.84 + 0.28 * lumaMacro)
                       * (0.90 + 0.20 * lumaUltra);

          // Chiseled stone slab joints & subtle aged Ming plaster seams
          float joint = 1.0;
          if (an.y > 0.72) {
            float jz = smoothstep(0.010, 0.038, abs(fract(vW.z * 0.55) - 0.5));
            float jx = smoothstep(0.010, 0.038, abs(fract(vW.x * 0.55) - 0.5));
            joint = mix(0.68, 1.0, jz * jx);
          } else if (uIsWall > 0.5) {
            float along = an.x > an.z ? vW.z : vW.x;
            float seamV = smoothstep(0.006, 0.022, abs(fract(along / 3.25) - 0.5));
            float courseH = smoothstep(0.006, 0.024, abs(fract(vW.y * 0.78) - 0.5));
            float seamFade = 0.52 + 0.48 * lumaMacro;
            joint = mix(1.0 - 0.12 * seamFade, 1.0, seamV) * mix(1.0 - 0.06 * seamFade, 1.0, courseH);
          }

          // Continuous monotonic slope-interpolated floorY across ALL stairways & flat Zixiao hall
          float nz = -vW.z;
          float floorY = 0.0;
          floorY = mix(floorY, 3.6,  clamp((nz - 50.2) / 16.0, 0.0, 1.0));
          floorY = mix(floorY, 5.32, clamp((nz - 85.2) / 9.65, 0.0, 1.0));
          floorY = mix(floorY, 9.2,  clamp((nz - 108.8) / 12.4, 0.0, 1.0));
          floorY = mix(floorY, 16.0, clamp((nz - 162.0) / 22.0, 0.0, 1.0));
          float onStair = clamp(
            smoothstep(49.6, 50.4, nz) * (1.0 - smoothstep(66.1, 66.9, nz)) +
            smoothstep(84.8, 85.4, nz) * (1.0 - smoothstep(94.6, 95.3, nz)) +
            smoothstep(108.4, 109.1, nz) * (1.0 - smoothstep(121.0, 121.8, nz)) +
            smoothstep(161.4, 162.2, nz) * (1.0 - smoothstep(183.8, 184.8, nz)),
            0.0, 1.0
          );
          float signedY = vW.y - floorY;
          float relY = max(signedY, 0.0);
          float aboveFloorMask = smoothstep(-0.35, 0.04, signedY);
          float poolWetMask = (1.0 - onStair * 0.85) * aboveFloorMask;
          float aoBase = mix(mix(0.56, 0.84, onStair), 1.0, smoothstep(0.0, 0.92, relY));
          aoBase = mix(0.84, aoBase, aboveFloorMask);
          float wetBand = (1.0 - smoothstep(0.0, 0.62, relY)) * poolWetMask;
          float isZixiaoArch = smoothstep(65.4, 65.9, nz) * (1.0 - smoothstep(67.1, 67.6, nz));
          float eaveH = mix(nz > 173.0 ? 6.20 : (nz > 112.0 ? 5.60 : (nz > 62.0 ? 5.45 : 4.65)), 6.32, isZixiaoArch);
          float eaveDist = max(eaveH - relY, 0.0);
          float aoTop = uIsWall > 0.5 ? mix(0.46, 1.0, smoothstep(0.0, 0.96, eaveDist)) : 1.0;
          float dripMask = uIsWall > 0.5 ? (1.0 - smoothstep(0.0, 1.35, eaveDist)) * smoothstep(0.42, 0.78, lumaMacro) : 0.0;
          float mossMask = uIsWall > 0.5 ? wetBand * smoothstep(0.36, 0.74, lumaUltra) : 0.0;

          // Real Three.js PCF directional shadow sampling
          float dirShadow = 1.0;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            dirShadow = getShadow(
              directionalShadowMap[ 0 ],
              directionalLightShadows[ 0 ].shadowMapSize,
              directionalLightShadows[ 0 ].shadowIntensity,
              directionalLightShadows[ 0 ].shadowBias,
              directionalLightShadows[ 0 ].shadowRadius,
              vDirectionalShadowCoord[ 0 ]
            );
          #endif
          float shadowFactor = mix(0.30, 1.0, dirShadow);

          // Energy-conserving GGX PBR specular + dynamic 5-act sun direction synced with dirLight
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vW);
          vec3 lv = L + V;
          vec3 H = dot(lv, lv) > 1e-6 ? normalize(lv) : N;
          float ndl = max(dot(N, L), 0.0);
          float ndv = max(dot(N, V), 0.001);
          float ndh = max(dot(N, H), 0.0);
          float vdh = clamp(dot(V, H), 0.0, 1.0);

          float effRough = clamp(rough * (1.0 - wetBand * 0.36) + (1.0 - uIsWall) * 0.06, 0.18, 0.96);
          float a2 = effRough * effRough * effRough * effRough;
          float denom = (ndh * ndh) * (a2 - 1.0) + 1.0;
          float D = a2 / max(3.14159265 * denom * denom, 0.0005);
          float k = ((effRough + 1.0) * (effRough + 1.0)) * 0.125;
          float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
          float F0 = mix(0.035, 0.075, wetBand);
          float omv = max(1.0 - vdh, 0.0);
          float omv2 = omv * omv;
          float F = F0 + (1.0 - F0) * (omv2 * omv2 * omv);
          vec3 specBRDF = uSunColor * ((D * G * F) / max(4.0 * ndv * ndl + 0.001, 0.001)) * ndl * 0.72 * shadowFactor;

          float skyWash = mix(0.40, 0.50, uMorningMix) * (0.48 + 0.52 * max(N.y, 0.0));
          float sunDiff = ndl * mix(0.84, 1.02, max(uMorningMix, uDawnMix)) * shadowFactor;
          float bounceFill = (1.0 - smoothstep(0.0, 2.8, relY)) * (1.0 - an.y) * 0.20 * poolWetMask;

          vec3 albedo = uBaseColor * texTint * joint * aoBase * aoTop;
          albedo = mix(albedo, albedo * vec3(0.80, 0.83, 0.85), dripMask * 0.32);
          albedo = mix(albedo, albedo * vec3(0.66, 0.78, 0.72), mossMask * 0.38);
          albedo = mix(albedo, albedo * vec3(0.76, 0.82, 0.85), wetBand * 0.44);

          vec3 skyCol = mix(vec3(0.70, 0.81, 0.92), vec3(0.95, 0.84, 0.68), uDawnMix * 0.70);
          vec3 shadowFill = skyCol * 0.075 * (1.0 - dirShadow);
          vec3 lightAcc = skyCol * skyWash
                        + uSunColor * sunDiff
                        + vec3(0.72, 0.84, 0.93) * bounceFill
                        + shadowFill;

          // Warm museum picture-lamp highlight + rotY-aligned & lift-softened 2D Box SDF contact shadows
          float fShadow = 1.0;
          for (int i = 0; i < ${MAX_SPOTS}; i++) {
            vec3 sp = uSpotPos[i].xyz;
            vec2 hs = uSpotSize[i].xy;
            vec3 dv = vW - sp;
            if (dot(dv, dv) > 132.0) continue;

            float cR = uSpotSize[i].z;
            float sR = uSpotSize[i].w;
            float lx = dv.x * cR - dv.z * sR;
            float lz = dv.x * sR + dv.z * cR;
            float ly = dv.y;

            float cone = exp(-((lx * lx) * 0.16 + (lz * lz) * 0.22 + ((ly - 0.34) * (ly - 0.34)) * 0.22));
            lightAcc += vec3(1.0, 0.88, 0.66) * cone * 0.46 * uSpotGain;

            if (uIsWall > 0.5 && abs(lz) < 0.48) {
              float lift = uSpotLift[i];
              vec2 q = abs(vec2(lx, ly + 0.06 + lift * 0.05)) - (hs - vec2(0.04, 0.03));
              float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
              float blur = 0.16 + lift * 0.32;
              float dark = mix(0.48, 0.82, lift);
              fShadow *= mix(dark, 1.0, smoothstep(-0.08, blur, sdf));
            }
          }

          vec3 col = albedo * lightAcc * fShadow + specBRDF;
          if (an.y > 0.65) {
            float rf = max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001);
            col += mix(vec3(0.70, 0.80, 0.88), vec3(0.96, 0.84, 0.66), uDawnMix * 0.6) * (rf * rf * rf) * (0.14 + wetBand * 0.18);
          }

          float dist = length(cameraPosition - vW);
          float heightMist = mix(0.42, 1.0, exp(-max(relY - 0.5, 0.0) * 0.24));
          float fd = uFogDensity * dist * heightMist;
          float fogF = 1.0 - exp(-(fd * fd));
          col = mix(col, uFogColor, clamp(fogF * 0.85, 0.0, 0.85));
          float outAlpha = 1.0;
          if (uCloudSink > 0.5) {
            float mistWave = 0.26 * sin(vW.x * 0.42 + uCloudTime * 0.22)
                           + 0.22 * cos(vW.z * 0.34 - uCloudTime * 0.17)
                           + 0.14 * sin((vW.x - vW.z) * 0.72 + uCloudTime * 0.14);
            float effY = vW.y + mistWave;
            float veilMix = 1.0 - smoothstep(-3.10, 0.25, effY);
            veilMix = veilMix * veilMix * (3.0 - 2.0 * veilMix);
            vec3 cloudCol = mix(uFogColor * 0.96, vec3(0.95, 0.97, 0.99), 0.54);
            col = mix(col, cloudCol, veilMix * 0.96);
            outAlpha = smoothstep(-5.20, -1.95, effY);
            if (outAlpha < 0.02) discard;
          }
          gl_FragColor = vec4(col, outAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }) as ArchitecturalShaderMaterial;
    return mat;
  }

  const redWallMat = makeArchitecturalMat({
    baseColorHex: 0x822c23,
    texMap: plasterDiff,
    norMap: plasterNor,
    roughMap: plasterRough,
    uvScale: 0.28,
    bumpGain: 0.48,
    isWall: 1.0,
    spotGain: 1.0,
  });
  const slateWallMat = makeArchitecturalMat({
    baseColorHex: 0x707e8a,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.32,
    bumpGain: 0.5,
    isWall: 1.0,
    spotGain: 0.95,
  });
  const basaltWallMat = makeArchitecturalMat({
    baseColorHex: 0x3e4b57,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.34,
    bumpGain: 0.56,
    isWall: 1.0,
    spotGain: 0.35,
  });
  const stoneMat = makeArchitecturalMat({
    baseColorHex: 0x5c6975,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.42,
    bumpGain: 0.58,
    isWall: 0.0,
    spotGain: 0.82,
  });
  const bridgePierMistMat = makeArchitecturalMat({
    baseColorHex: 0x707e8a,
    texMap: stoneDiff,
    norMap: stoneNor,
    roughMap: stoneRough,
    uvScale: 0.32,
    bumpGain: 0.5,
    isWall: 1.0,
    spotGain: 0.45,
    cloudSink: true,
  });
  const archMats = [redWallMat, slateWallMat, basaltWallMat, stoneMat, bridgePierMistMat] as const;

  const copingMat = new THREE.MeshStandardMaterial({
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: stoneRough,
    color: 0x677582,
    roughness: 0.66,
    metalness: 0.06,
    envMapIntensity: 0.9,
  });

  const glazedTileMat = new THREE.MeshPhysicalMaterial({
    map: tileMaps.diff,
    normalMap: tileMaps.nor,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: tileMaps.rough,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.06,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.05,
  });

  // Authentic dark cedar-lacquer Ming eaves soffit & rafter board (望板椽木)
  const eaveSoffitMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: woodRough,
    color: 0x4b2f1f,
    roughness: 0.74,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });
  const glazedEaveMats = [glazedTileMat, eaveSoffitMat] as const;

  // Authentic Taizipo (Fuzhen Guan) emerald-green glazed barrel tiles (九曲黄河墙翠绿琉璃瓦)
  const emeraldTileMat = new THREE.MeshPhysicalMaterial({
    map: emeraldTileMaps.diff,
    normalMap: emeraldTileMaps.nor,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: emeraldTileMaps.rough,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.06,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.05,
  });
  const emeraldEaveMats = [emeraldTileMat, eaveSoffitMat] as const;

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xd4ae62,
    roughness: 0.27,
    metalness: 0.88,
    envMapIntensity: 1.42,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: woodRough,
    color: 0x9b683e,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 0.85,
  });
  const redPillarMat = new THREE.MeshPhysicalMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: woodRough,
    color: 0x7a231a,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.36,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.78,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

  // Fresh Song-painting morning hemisphere + dynamic soft-shadow directional sunlight
  const hemiLight = new THREE.HemisphereLight(0xeaf3fb, 0x7a8998, 1.08);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffefd0, 2.25);
  dirLight.position.set(-18, 24, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 96;
  dirLight.shadow.camera.left = -30;
  dirLight.shadow.camera.right = 30;
  dirLight.shadow.camera.top = 30;
  dirLight.shadow.camera.bottom = -30;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.036;
  dirLight.shadow.radius = 2.6;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const artifactSpot = new THREE.SpotLight(0xffe9c2, 24, 18, Math.PI / 4, 0.65, 1.4);
  artifactSpot.position.set(-1.5, 3.8, -41.6);
  artifactSpot.target.position.set(-2.35, 1.45, -43.2);
  artifactSpot.castShadow = true;
  artifactSpot.shadow.mapSize.set(512, 512);
  artifactSpot.shadow.bias = -0.0012;
  scene.add(artifactSpot, artifactSpot.target);

  // Real CC0 Poly Haven Pure Skies 360° Photographic Cloud Domes
  const skyMorningTex = loadTex('/real_v7/skies/sky_morning_clouds.webp', true);
  skyMorningTex.wrapS = THREE.RepeatWrapping;
  skyMorningTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDawnTex = loadTex('/real_v7/skies/sky_summit_dawn.webp', true);
  skyDawnTex.wrapS = THREE.RepeatWrapping;
  skyDawnTex.wrapT = THREE.ClampToEdgeWrapping;
  const cloudPuffTexs = [1, 2, 3, 4].map((i) =>
    loadTex(`/real_v7/skies/cloud_puff_${i}.webp`, true),
  );
  const cloudSeaRealTex = loadTex('/real_v7/skies/cloud_sea_real.webp', true, 1, 1);
  cloudSeaRealTex.wrapS = THREE.RepeatWrapping;
  cloudSeaRealTex.wrapT = THREE.RepeatWrapping;

  const skyDomeUniforms: SkyDomeUniforms = {
    uSkyMorning: { value: skyMorningTex },
    uSkyDawn: { value: skyDawnTex },
    uTime: { value: 0.0 },
    uMorningMix: { value: 0.0 },
    uDawnMix: { value: 0.0 },
    uRimWarm: { value: 0.0 },
    uColdMist: { value: 0.0 },
    uFogColor: { value: fogAct1.clone() },
  };

  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyDomeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vUv = uv;
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSkyMorning;
      uniform sampler2D uSkyDawn;
      uniform float uTime;
      uniform float uMorningMix;
      uniform float uDawnMix;
      uniform float uRimWarm;
      uniform float uColdMist;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        // Azimuth-tuned real-sky cloud drift: places crisp cerulean sky + backlit alto-cumulus clouds ahead (-Z) & overhead!
        vec2 suvMorn = vec2(fract(vUv.x - 0.17 + uTime * 0.0014), clamp(vUv.y, 0.01, 0.99));
        vec2 suvDawn = vec2(fract(vUv.x + uTime * 0.0012), clamp(vUv.y, 0.01, 0.99));
        vec3 cMorn = texture2D(uSkyMorning, suvMorn).rgb;
        vec3 cDawn = texture2D(uSkyDawn, suvDawn).rgb;

        float h = clamp(vDir.y, 0.0, 1.0);
        cMorn = pow(max(cMorn, vec3(0.0001)), vec3(1.12, 1.03, 0.94)) * vec3(0.96, 1.01, 1.07);
        cDawn = pow(max(cDawn, vec3(0.0001)), vec3(0.92, 0.99, 1.08)) * vec3(1.12, 1.01, 0.87);
        vec3 col = mix(cMorn, cDawn, uDawnMix);

        // Eliminate equirectangular zenith-pole pinch & dark concentric bullseye ring in mirror-water reflections
        float poleFade = smoothstep(0.76, 0.97, abs(vDir.y));
        vec3 zenithCol = mix(vec3(0.28, 0.44, 0.62), vec3(0.54, 0.49, 0.48), uDawnMix);
        col = mix(col, zenithCol, poleFade);

        // Tight low horizon haze: warms forward cloud seam first (uRimWarm), keeping shadow sky cool slate
        float horArg = vDir.y / 0.16;
        float horBand = exp(-(horArg * horArg));
        float sunAhead = max(-vDir.z, 0.0);
        float seamArg = (vDir.y - 0.14) / 0.11;
        float seamMask = sunAhead * sunAhead * sunAhead * exp(-(seamArg * seamArg));
        vec3 horMist = mix(vec3(0.46, 0.58, 0.69), vec3(0.84, 0.64, 0.42), max(uDawnMix, uRimWarm * sunAhead * 0.72));
        col = mix(col, horMist, horBand * mix(0.26, 0.42, max(uDawnMix, uRimWarm * 0.45)));
        col = mix(col, uFogColor, uColdMist * (0.86 - 0.24 * smoothstep(0.10, 0.65, h)));

        // Stage 2-4 golden horizon seam -> full dawn sun-bloom straight ahead behind Golden Hall
        float rimSeam = seamMask * uRimWarm * (1.0 - uDawnMix * 0.65);
        float dawnBloom = sunAhead * sunAhead * (1.0 - smoothstep(0.0, 0.52, h)) * uDawnMix;
        col += vec3(0.36, 0.21, 0.06) * rimSeam + vec3(0.26, 0.15, 0.05) * dawnBloom;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }) as SkyDomeShaderMaterial;

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), skyDomeMat);
  skyDome.position.set(0, 6, -45);
  scene.add(skyDome);

  /* ==========================================================================
     5A. CURVED MING GLAZED EAVE & SEAMLESS ARCHITECTURAL GEOMETRY BUILDERS
         Authentic concave Ming roof sweep (反宇举折) + upturned flying-eave lip
         + UV-aligned cylindrical barrel-tile flutes running perpendicular to ridge!
     ========================================================================== */
  function makeMingCurvedEaveGeo(
    lenZ: number,
    span: number,
    rise = 0.52,
    upkick = 0.055,
    thick = 0.09,
    dirX = 1,
  ): THREE.BufferGeometry {
    const segS = 8;
    const halfL = lenZ * 0.5;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const evalProfile = (s: number): readonly [number, number] => {
      const x = dirX * s * span;
      const baseCurve = Math.pow(1.0 - s, 1.85) * rise;
      const lipT = Math.max(0, (s - 0.72) / 0.28);
      const y = baseCurve + lipT * lipT * upkick;
      return [x, y];
    };

    type Vec3 = readonly [number, number, number];
    const addQuad = (
      p0: Vec3,
      p1: Vec3,
      p2: Vec3,
      p3: Vec3,
      u0: number,
      v0: number,
      u1: number,
      v1: number,
      flip = false,
    ): void => {
      const base = positions.length / 3;
      positions.push(...p0, ...p1, ...p2, ...p3);
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
      if (!flip) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    };

    const uRep = lenZ * 0.72;
    const vRep = Math.max(0.45, span * 0.52);

    // Material group 0: Top Glazed Barrel Tiles + Outer Drip-Tile Lip (瓦当滴水)
    const tileStartIdx = indices.length;
    for (let i = 0; i < segS; i++) {
      const s0 = i / segS;
      const s1 = (i + 1) / segS;
      const [x0, y0] = evalProfile(s0);
      const [x1, y1] = evalProfile(s1);
      const flipTop = dirX < 0;
      addQuad(
        [x0, y0, -halfL],
        [x0, y0, halfL],
        [x1, y1, halfL],
        [x1, y1, -halfL],
        0,
        s0 * vRep,
        uRep,
        s1 * vRep,
        flipTop,
      );
    }
    const [xe, ye] = evalProfile(1.0);
    addQuad(
      [xe, ye, -halfL],
      [xe, ye, halfL],
      [xe, ye - thick, halfL],
      [xe, ye - thick, -halfL],
      0,
      0,
      uRep,
      0.16,
      dirX < 0,
    );
    const tileCount = indices.length - tileStartIdx;

    // Material group 1: Warm Dark Ming Cedar Timber Underside Soffit & Gable Ends
    const soffitStartIdx = indices.length;
    for (let i = 0; i < segS; i++) {
      const s0 = i / segS;
      const s1 = (i + 1) / segS;
      const [x0, y0] = evalProfile(s0);
      const [x1, y1] = evalProfile(s1);
      const flipTop = dirX < 0;
      addQuad(
        [x0, y0 - thick, -halfL],
        [x0, y0 - thick, halfL],
        [x1, y1 - thick, halfL],
        [x1, y1 - thick, -halfL],
        0,
        s0 * 1.4,
        lenZ * 0.45,
        s1 * 1.4,
        !flipTop,
      );
      addQuad(
        [x0, y0, halfL],
        [x0, y0 - thick, halfL],
        [x1, y1 - thick, halfL],
        [x1, y1, halfL],
        s0,
        1,
        s1,
        0,
        dirX < 0,
      );
      addQuad(
        [x0, y0, -halfL],
        [x0, y0 - thick, -halfL],
        [x1, y1 - thick, -halfL],
        [x1, y1, -halfL],
        s0,
        1,
        s1,
        0,
        dirX > 0,
      );
    }
    const soffitCount = indices.length - soffitStartIdx;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.addGroup(tileStartIdx, tileCount, 0);
    geo.addGroup(soffitStartIdx, soffitCount, 1);
    geo.computeVertexNormals();
    return geo;
  }

  function addCurvedArchRoof(
    parent: THREE.Object3D,
    {
      width = 14.0,
      halfSpanZ = 1.05,
      rise = 0.72,
      yBase = 6.2,
      zCenter = 0.0,
      castShadow = true,
    }: CurvedArchRoofOptions = {},
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(0, yBase, zCenter);

    const timberBeam = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.55, 0.2, halfSpanZ * 1.15),
      timberMat,
    );
    timberBeam.position.y = -0.06;
    timberBeam.castShadow = castShadow;
    timberBeam.receiveShadow = true;
    grp.add(timberBeam);

    const rafterCount = Math.max(8, Math.floor(width * 1.6));
    const rGeo = new THREE.BoxGeometry(0.065, 0.065, halfSpanZ * 1.88);
    for (let i = 0; i <= rafterCount; i++) {
      const rx = -width * 0.46 + (i / rafterCount) * (width * 0.92);
      const raf = new THREE.Mesh(rGeo, timberMat);
      raf.position.set(rx, 0.01, 0);
      grp.add(raf);
    }

    const eaveMats = [glazedTileMat, eaveSoffitMat];
    const slopeFGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, 1);
    const slopeF = new THREE.Mesh(slopeFGeo, eaveMats);
    slopeF.rotation.y = -Math.PI / 2;
    slopeF.castShadow = castShadow;
    slopeF.receiveShadow = true;
    grp.add(slopeF);

    const slopeBGeo = makeMingCurvedEaveGeo(width, halfSpanZ, rise, 0.085, 0.095, -1);
    const slopeB = new THREE.Mesh(slopeBGeo, eaveMats);
    slopeB.rotation.y = -Math.PI / 2;
    slopeB.castShadow = castShadow;
    slopeB.receiveShadow = true;
    grp.add(slopeB);

    const ridgeMain = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.16, 0.15, 0.18),
      glazedTileMat,
    );
    ridgeMain.position.y = rise + 0.05;
    const ridgeGold = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.07, 0.12), bronzeMat);
    ridgeGold.position.y = rise + 0.15;
    grp.add(ridgeMain, ridgeGold);

    const chiwenPairs: Array<{ mesh: THREE.Mesh; sd: -1 | 1 }> = [];
    for (const sd of [-1, 1] as const) {
      const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.16), bronzeMat);
      chiwen.position.set(sd * (width * 0.5 + 0.02), rise + 0.24, 0);
      chiwen.rotation.z = sd * -0.26;
      grp.add(chiwen);
      chiwenPairs.push({ mesh: chiwen, sd });
    }
    onMingArchKitReady((kit) => {
      for (const { mesh, sd } of chiwenPairs) {
        swapGeometrySafe(mesh, kit.chiwen);
        mesh.position.set(sd * (width * 0.5 - 0.04), rise + 0.14, 0);
        mesh.rotation.set(0, sd === 1 ? 0 : Math.PI, 0);
        mesh.scale.set(1.12, 1.12, 1.12);
      }
    });

    parent.add(grp);
    return grp;
  }

  const taijiArrayTex = makeTaijiArrayTexture();

  return {
    plasterDiff,
    plasterNor,
    plasterRough,
    bluestoneMaps,
    stoneDiff,
    stoneNor,
    stoneRough,
    tileMaps,
    emeraldTileMaps,
    woodDiff,
    woodNor,
    woodRough,
    taijiArrayTex,
    MAX_SPOTS,
    spotPosArr,
    spotSizeArr,
    spotLiftArr,
    curSunDir,
    curSunColor,
    makeArchitecturalMat,
    redWallMat,
    slateWallMat,
    basaltWallMat,
    stoneMat,
    bridgePierMistMat,
    archMats,
    copingMat,
    glazedTileMat,
    emeraldTileMat,
    eaveSoffitMat,
    glazedEaveMats,
    emeraldEaveMats,
    bronzeMat,
    timberMat,
    redPillarMat,
    lampGlowMat,
    hemiLight,
    dirLight,
    artifactSpot,
    skyMorningTex,
    skyDawnTex,
    cloudPuffTexs,
    cloudSeaRealTex,
    skyDomeMat,
    skyDome,
    makeMingCurvedEaveGeo,
    addCurvedArchRoof,
  };
}

export { createOpeningMaterials as createSanctuaryMaterials };
