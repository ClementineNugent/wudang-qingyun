import * as THREE from 'three';
import { TERRACE4_Y as DEFAULT_TERRACE4_Y, type SummitDawnState } from '../../../topography';
import { createWudangGltfLoader } from '../craft/gltf-loader';

/**
 * summit-golden-hall.ts — Pure Standalone 3D Tianzhu Golden Hall (第四境 · 永乐铜殿 1612M)
 *
 * Mounts ONLY the sculpted Ming Yongle 14th-Year (1416) Double-Eave Wudian Bronze-Gilded
 * Golden Hall + Weathered White-Marble Sumeru Terrace & Danbi Steps (ZERO flanking brick walls),
 * physically shrouded behind real photographic parting summit cloud banks until you step off
 * Three Heaven Gates onto the 1612m Sky-Mirror, then fusing seamlessly into the twin dawn scrolls
 * via matched 1612m warm aerial haze, pedestal mist wisps, and gradual HDRI radiance bloom.
 */

export const GOLDEN_HALL_WORLD_Z = -232.8;
export const GOLDEN_HALL_SCALE = 0.8;

export interface GoldenHallPanelPort {
  readonly mesh?: THREE.Object3D | null;
  readonly mat?: THREE.ShaderMaterial | null;
  readonly loaded?: boolean;
}

export interface AttachTianzhuGoldenHallOptions {
  readonly root: THREE.Object3D;
  readonly centerHeroPanel?: GoldenHallPanelPort | null;
  readonly centerHeroHit?: THREE.Object3D | null;
  readonly interactables?: THREE.Object3D[];
  readonly puffTexs?: readonly THREE.Texture[];
  readonly registerPuffUniform?:
    ((idx: number, uniformObj?: THREE.IUniform<THREE.Texture> | null) => void) | null;
  readonly TERRACE4_Y?: number;
  readonly fogColor?: THREE.Color | null;
  readonly onFallbackNeeded?: (() => void) | null;
}

export interface SummitGoldenHallUpdateOptions {
  readonly t: number;
  readonly dt: number;
  readonly camZ: number;
  readonly summitMix?: number;
  readonly currentP?: number;
  readonly inspectKind?: string | null;
  readonly dawn?: Pick<
    SummitDawnState,
    'cloudRimMix' | 'curtainUpperOpen' | 'curtainLowerOpen' | 'ridgeGlintMix' | 'hallBodyMix'
  > | null;
  readonly lowTier?: boolean;
  readonly reducedMotion?: boolean;
}

export interface SummitGoldenHallController {
  readonly hall3DRoot: THREE.Group;
  readonly hallAnchor: THREE.Vector3;
  readonly hitMesh3D: THREE.Mesh;
  readonly summitBounceLight: THREE.DirectionalLight;
  has3D(): boolean;
  ensureLoaded(): void;
  setFarHidden(): void;
  setFog(color?: THREE.Color | null): void;
  update(options: SummitGoldenHallUpdateOptions): void;
  dispose(): void;
}

interface HallPbrMatEntry {
  readonly mat: THREE.MeshStandardMaterial;
  readonly baseEnv: number;
  readonly role: 'ridge' | 'soffit' | 'body';
}

interface HallCloudCurtain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly side: number;
  readonly spread: number;
  readonly lift: number;
  readonly op: number;
  readonly tier: 'lower' | 'upper';
}

interface PedestalMistWisp {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly bx: number;
  readonly phase: number;
}

export function attachTianzhuGoldenHall3D({
  root,
  centerHeroPanel,
  centerHeroHit = null,
  interactables = [],
  puffTexs = [],
  registerPuffUniform = null,
  TERRACE4_Y = DEFAULT_TERRACE4_Y,
  fogColor = null,
  onFallbackNeeded = null,
}: AttachTianzhuGoldenHallOptions): SummitGoldenHallController {
  const hallAnchor = new THREE.Vector3(0.0, TERRACE4_Y, GOLDEN_HALL_WORLD_Z);
  const hall3DRoot = new THREE.Group();
  hall3DRoot.name = 'TianzhuGoldenHallBlender3D';
  hall3DRoot.position.copy(hallAnchor);
  hall3DRoot.scale.setScalar(GOLDEN_HALL_SCALE);
  hall3DRoot.visible = false;
  root.add(hall3DRoot);

  const hitMesh3D = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 11.4, 11.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh3D.position.set(0.0, 5.7, 0.2);
  hitMesh3D.userData = { kind: 'golden_hall' };
  hitMesh3D.visible = false;
  hall3DRoot.add(hitMesh3D);
  interactables.push(hitMesh3D);

  // Warm golden sunrise front-bounce & sky-mirror reflection fill (hoisted to top scene, visible=true permanently -> ZERO NUM_DIR_LIGHTS recompile!)
  const lightHost = root.parent ?? root;
  const bounceTarget = new THREE.Object3D();
  bounceTarget.position.set(0.0, TERRACE4_Y + 4.4, GOLDEN_HALL_WORLD_Z);
  lightHost.add(bounceTarget);

  const summitBounceLight = new THREE.DirectionalLight(0xffcb7e, 0.0);
  summitBounceLight.position.set(-1.6, TERRACE4_Y + 9.4, -202.0);
  summitBounceLight.castShadow = false;
  summitBounceLight.target = bounceTarget;
  summitBounceLight.visible = true;
  lightHost.add(summitBounceLight);

  // Crisp high-res CanvasTexture Ming imperial vertical plaque ('金 殿') mounted flush inside the upper clerestory bronze frame (ZERO bright white '日' blocks!)
  const makeImperialPlaqueTexture = (): THREE.Texture => {
    if (typeof document === 'undefined') {
      const fallback = new THREE.DataTexture(new Uint8Array([24, 16, 10, 255]), 1, 1);
      fallback.colorSpace = THREE.SRGBColorSpace;
      fallback.needsUpdate = true;
      return fallback;
    }
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 384;
    const ctx = cv.getContext('2d');
    if (ctx) {
      // Deep aged dark-bronze lacquer field with subtle vertical sheen
      const bg = ctx.createLinearGradient(0, 0, 0, 384);
      bg.addColorStop(0, '#1e140c');
      bg.addColorStop(0.5, '#160e08');
      bg.addColorStop(1, '#1c120a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 384);
      // Chased antique-gold double imperial border + subtle corner cloud fretwork
      ctx.strokeStyle = '#c89642';
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 228, 356);
      ctx.strokeStyle = 'rgba(218, 170, 78, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(28, 28, 200, 328);
      // Dignified Ming vertical calligraphy '金 殿' in satin antique burnished gold
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 116px "KaiTi", "STKaiti", "Songti SC", "SimSun", serif';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4;
      const gTxt = ctx.createLinearGradient(70, 60, 186, 330);
      gTxt.addColorStop(0, '#f2cf7c');
      gTxt.addColorStop(0.5, '#d69e42');
      gTxt.addColorStop(1, '#b8802e');
      ctx.fillStyle = gTxt;
      ctx.fillText('金', 128, 126);
      ctx.fillText('殿', 128, 264);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };
  const plaqueTex = makeImperialPlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.56,
    metalness: 0.36,
    envMapIntensity: 0.35,
    fog: false,
  });
  const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.06), plaqueMat);
  plaqueMesh.position.set(0.0, 7.44, 2.71);
  hall3DRoot.add(plaqueMesh);

  // Subtle warm candle-core radiance inside the deep shadowed sanctuary alcove framing sculpted golden Zhenwu
  const lampHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.48)) * vec2(2.1, 1.85);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.90 + 0.10 * sin(uTime * 2.9) * cos(uTime * 1.65 + 0.6);
        float core = exp(-r2 * 10.5) * 0.28;
        float aura = exp(-r2 * 4.2) * 0.14;
        float a = (core + aura) * (1.0 - smoothstep(0.30, 1.0, r2)) * flick * uStrength * 0.16;
        if (!(a >= 0.004)) discard;
        vec3 col = mix(vec3(0.84, 0.34, 0.05), vec3(1.02, 0.60, 0.15), clamp(core * 1.8, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.16));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const lampHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.78), lampHaloMat);
  lampHaloMesh.position.set(0.0, 3.16, 1.25);
  lampHaloMesh.renderOrder = 3;
  hall3DRoot.add(lampHaloMesh);

  // Subtle warm golden sanctuary doorway light spill across the top marble landing & Danbi steps
  const doorSpillMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.18)) * vec2(2.2, 1.35);
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float flick = 0.92 + 0.08 * sin(uTime * 2.4 + 0.7);
        float spill = exp(-r2 * 3.8) * smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.35, 1.0, r2));
        float a = spill * flick * uStrength * 0.34;
        if (!(a >= 0.004)) discard;
        gl_FragColor = vec4(vec3(1.06, 0.64, 0.20), clamp(a, 0.0, 0.38));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const doorSpillMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), doorSpillMat);
  doorSpillMesh.rotation.x = -Math.PI * 0.5;
  doorSpillMesh.position.set(0.0, 1.76, 4.15);
  doorSpillMesh.renderOrder = 3;
  hall3DRoot.add(doorSpillMesh);

  // Shared uniforms driving continuous Three-Heaven-Gates mist veil + staggered ridge->body dawn light!
  const veilUniforms = {
    uHallTime: { value: 0 },
    uTerraceY: { value: TERRACE4_Y },
    uHallMistCol: {
      value: fogColor instanceof THREE.Color ? fogColor.clone() : new THREE.Color(0xd7c7b7),
    },
    uHallInspect: { value: 0.0 },
    uRidgeLight: { value: 1.0 },
    uBodyLight: { value: 1.0 },
  };

  // =========================================================================
  // PHYSICAL PHOTOGRAPHIC CLOUD-VEIL CURTAINS IN FRONT OF THE 3D GOLDEN HALL
  // Keeps the 3D Golden Hall truly hidden inside living billowing clouds while
  // climbing 三天门, then parts smoothly left/right & upward upon stepping onto
  // the 1612m Sky-Mirror — plus 2 soft pedestal mist wisps stitching the base!
  // =========================================================================
  function makeHallCloudMat(
    tex: THREE.Texture,
    {
      warmTint = 0.35,
      maxAlpha = 0.94,
    }: { readonly warmTint?: number; readonly maxAlpha?: number } = {},
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uOpacity: { value: 0.0 },
        uFogColor: { value: veilUniforms.uHallMistCol.value.clone() },
        uWarmTint: { value: warmTint },
        uMaxAlpha: { value: maxAlpha },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uFogColor;
        uniform float uWarmTint;
        uniform float uMaxAlpha;
        varying vec2 vUv;
        void main() {
          if (!(uOpacity >= 0.004)) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float r2 = dot(c * vec2(1.02, 1.16), c * vec2(1.02, 1.16));
          float ovalBase = max(1.0 - smoothstep(0.08, 0.96, r2), 0.0);
          if (ovalBase <= 0.001) discard;
          float oval = pow(ovalBase, 1.45);
          if (!(oval >= 0.006)) discard;
          vec2 uv1 = vUv * vec2(1.08, 1.04) + vec2(uTime * 0.008, -uTime * 0.003);
          vec2 uv2 = vUv * vec2(1.42, 1.24) - vec2(uTime * 0.005, uTime * 0.002);
          float p1 = texture2D(uMap, fract(uv1)).r;
          float p2 = texture2D(uMap, fract(uv2)).r;
          float billow = smoothstep(0.14, 0.78, p1 * 0.65 + p2 * 0.35);
          // Linear-space sunlit golden-apricot rim & warm mountain-mist belly (zero flat cold-grey fog wall!)
          vec3 bellyCol = mix(uFogColor * 0.78, vec3(0.46, 0.38, 0.40), 0.42 + 0.25 * uWarmTint);
          vec3 rimCol = mix(uFogColor * 1.04, vec3(1.06, 0.76, 0.42), clamp(uWarmTint * 1.15, 0.0, 1.0));
          vec3 col = mix(bellyCol, rimCol, smoothstep(0.22, 0.88, vUv.y));
          float a = clamp(oval * (0.34 + 0.66 * billow) * uOpacity, 0.0, uMaxAlpha);
          if (!(a >= 0.006)) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  const hallCloudCurtains: HallCloudCurtain[] = [];
  const pedestalMistWisps: PedestalMistWisp[] = [];
  if (puffTexs.length > 0) {
    // 3 Translucent Silk-Mist Cloud Banks: veil the Golden Hall while climbing Three Heaven Gates,
    // then part wide & low into sunlit flanking golden-apricot cloud wisps before reaching the Sky-Mirror!
    const curtainSpecs: ReadonlyArray<{
      readonly bx: number;
      readonly by: number;
      readonly bz: number;
      readonly w: number;
      readonly h: number;
      readonly side: number;
      readonly spread: number;
      readonly lift: number;
      readonly op: number;
      readonly texIdx: number;
      readonly tier: 'lower' | 'upper';
    }> = [
      {
        bx: -6.5,
        by: TERRACE4_Y + 1.3,
        bz: -217.0,
        w: 26.0,
        h: 6.4,
        side: -1,
        spread: 21.0,
        lift: -0.6,
        op: 0.62,
        texIdx: 0,
        tier: 'lower',
      },
      {
        bx: 6.5,
        by: TERRACE4_Y + 1.4,
        bz: -217.8,
        w: 26.0,
        h: 6.4,
        side: 1,
        spread: 21.0,
        lift: -0.6,
        op: 0.62,
        texIdx: 1,
        tier: 'lower',
      },
      {
        bx: 0.0,
        by: TERRACE4_Y + 6.4,
        bz: -220.6,
        w: 34.0,
        h: 9.6,
        side: 0,
        spread: 0.0,
        lift: 9.2,
        op: 0.64,
        texIdx: 2,
        tier: 'upper',
      },
    ];
    for (const cs of curtainSpecs) {
      const tex = puffTexs[cs.texIdx % puffTexs.length];
      if (!tex) continue;
      const mat = makeHallCloudMat(tex, { warmTint: 0.42, maxAlpha: 0.84 });
      registerPuffUniform?.(
        cs.texIdx,
        mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
      );
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cs.w, cs.h), mat);
      mesh.position.set(cs.bx, cs.by, cs.bz);
      mesh.renderOrder = 4;
      mesh.visible = false;
      root.add(mesh);
      hallCloudCurtains.push({ mesh, mat, ...cs });
    }

    // 2 Whisper-Soft Low Sunrise Cloud Wisps cradling ONLY the outer Tianzhu rock flanks behind the marble terrace (NEVER blocking pedestal/stairs!)
    const wispSpecs = [
      { bx: -11.4, by: TERRACE4_Y + 0.55, bz: -234.8, w: 15.0, h: 3.6, phase: 0.4, texIdx: 3 },
      { bx: 11.4, by: TERRACE4_Y + 0.6, bz: -235.0, w: 15.0, h: 3.6, phase: 2.3, texIdx: 0 },
    ] as const;
    for (const ws of wispSpecs) {
      const tex = puffTexs[ws.texIdx % puffTexs.length];
      if (!tex) continue;
      const mat = makeHallCloudMat(tex, { warmTint: 0.72, maxAlpha: 0.34 });
      registerPuffUniform?.(
        ws.texIdx,
        mat.uniforms.uMap as THREE.IUniform<THREE.Texture> | undefined,
      );
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), mat);
      mesh.position.set(ws.bx, ws.by, ws.bz);
      mesh.renderOrder = 2;
      mesh.visible = false;
      root.add(mesh);
      pedestalMistWisps.push({ mesh, mat, bx: ws.bx, phase: ws.phase });
    }
  }

  const state: {
    loadStarted: boolean;
    isDisposed: boolean;
    has3D: boolean;
    model: THREE.Group | null;
    lampMat: THREE.MeshStandardMaterial | null;
    pbrMats: HallPbrMatEntry[];
  } = {
    loadStarted: false,
    isDisposed: false,
    has3D: false,
    model: null,
    lampMat: null,
    pbrMats: [],
  };

  function disposeObjectTree(obj: THREE.Object3D | null): void {
    if (!obj) return;
    obj.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        const stdMat = m as THREE.MeshStandardMaterial;
        for (const k of [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'emissiveMap',
        ] as const) {
          stdMat[k]?.dispose?.();
        }
        m.dispose?.();
      }
    });
  }

  function applyCloudVeilHook(
    m: THREE.MeshStandardMaterial,
    {
      isRock = false,
      isRoof = false,
      isBeasts = false,
      isBronze = false,
      isMarble = false,
      isSoffit = false,
      isLamp = false,
      keySuffix = 'std',
    }: {
      readonly isRock?: boolean;
      readonly isRoof?: boolean;
      readonly isBeasts?: boolean;
      readonly isBronze?: boolean;
      readonly isMarble?: boolean;
      readonly isSoffit?: boolean;
      readonly isLamp?: boolean;
      readonly keySuffix?: string;
    } = {},
  ): void {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uHallTime = veilUniforms.uHallTime;
      shader.uniforms.uTerraceY = veilUniforms.uTerraceY;
      shader.uniforms.uHallMistCol = veilUniforms.uHallMistCol;
      shader.uniforms.uHallInspect = veilUniforms.uHallInspect;
      shader.uniforms.uRidgeLight = veilUniforms.uRidgeLight;
      shader.uniforms.uBodyLight = veilUniforms.uBodyLight;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vHallWorldPos;\nvarying vec3 vHallWorldNormal;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vHallWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vHallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uHallTime;
           uniform float uTerraceY;
           uniform vec3 uHallMistCol;
           uniform float uHallInspect;
           uniform float uRidgeLight;
           uniform float uBodyLight;
           varying vec3 vHallWorldPos;
           varying vec3 vHallWorldNormal;`,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `float hRel = vHallWorldPos.y - uTerraceY;
           vec3 hN = normalize(vHallWorldNormal + vec3(0.0, 0.0001, 0.0));
           vec3 hV = normalize(cameraPosition - vHallWorldPos);
           float hNdv = clamp(abs(dot(hN, hV)), 0.0, 1.0);
           float hFres = pow(max(1.0 - hNdv, 0.0001), 2.6);
           // Strict Shot A '屋脊初金': ONLY the upper main ridge, Chiwen & top roof crest (hRel > 7.2m) catch first molten sunrise gold; lower eaves stay cool shadowed bronze!
           float ridgeBand = ${isRoof ? 'smoothstep(7.2, 8.6, hRel)' : '0.0'};
           float eastGraze = 0.62 + 0.38 * (1.0 - smoothstep(-4.8, 4.2, vHallWorldPos.x));
           float dawnReveal = clamp(max(uHallInspect, max(uBodyLight, uRidgeLight * ridgeBand * eastGraze)), 0.0, 1.0);
           // Cool silver-blue star-abyss twilight tone at p=0.855 (dawnReveal=0), surging into warm molten sunrise at p=0.94 (dawnReveal=1)!
           vec3 coolShadow = gl_FragColor.rgb * vec3(0.42, 0.52, 0.68);
           gl_FragColor.rgb = mix(coolShadow, gl_FragColor.rgb, dawnReveal);
           vec3 doorPos = vec3(0.0, uTerraceY + 2.72, -231.5);
           vec3 dDoorV = vHallWorldPos - doorPos;
           float doorGlow = exp(-dot(dDoorV, dDoorV) * 1.85) * (1.0 - smoothstep(0.55, 1.15, abs(vHallWorldPos.x))) * (0.28 + 0.72 * uBodyLight);
           ${
             isRoof
               ? `
           // Satin moiré-free 24K Yongle gilded-bronze roof tiles & beasts (grazing attenuation kills white-yellow eave blowout & tile sparkle!)
           float roofLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
           float valleyDepth = smoothstep(0.08, 0.48, roofLuma);
           float grazeAtten = smoothstep(0.10, 0.62, hNdv);
           vec3 antiqueGold = mix(vec3(0.11, 0.065, 0.022), vec3(min(roofLuma, 0.68)) * vec3(${isBeasts ? '1.12, 0.78, 0.28' : '1.06, 0.72, 0.25'}), 0.38 + 0.62 * valleyDepth);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, antiqueGold, ${isBeasts ? '0.74' : '0.76'} * dawnReveal);
           vec3 lFront = normalize(vec3(-0.28, 0.54, 0.79));
           vec3 lBack = normalize(vec3(-0.14, 0.44, -0.88));
           vec3 hFront = normalize(lFront + hV);
           float frontSpec = pow(max(dot(hN, hFront), 0.0001), ${isBeasts ? '10.0' : '12.0'}) * grazeAtten;
           float backRim = pow(max(dot(hN, lBack) * 0.5 + 0.5, 0.0001), 2.2) * hFres * (0.45 + 0.55 * grazeAtten);
           float upCatch = smoothstep(0.0, 0.78, hN.y) * grazeAtten;
           float specCap = min(frontSpec * ${isBeasts ? '0.16' : '0.11'} + backRim * ${isBeasts ? '0.22' : '0.16'} + hFres * upCatch * ${isBeasts ? '0.10' : '0.07'}, 0.24);
           gl_FragColor.rgb += vec3(0.98, 0.64, 0.20) * specCap * dawnReveal;
           // Strict Shot A '屋脊初金': ONLY the upper main ridge, Chiwen & top crest glint molten gold — lower eave corners stay cool shadowed antique bronze!
           float ridgeCrest = ${isBeasts ? 'smoothstep(7.2, 8.6, hRel)' : 'smoothstep(7.4, 8.7, hRel) * smoothstep(0.28, 0.85, hN.y)'};
           float firstGlint = ridgeCrest * eastGraze * uRidgeLight * (1.0 - uBodyLight * 0.75) * (1.0 - uHallInspect);
           gl_FragColor.rgb += vec3(0.94, 0.58, 0.16) * (0.40 + 0.60 * min(roofLuma, 0.75)) * firstGlint * ${isBeasts ? '0.88' : '0.48'};
           // Warm 24K satin burnished-gold highlight compression (ZERO blown-out pale cream/lemon eave corners!)
           gl_FragColor.rgb = gl_FragColor.rgb / (vec3(1.0) + max(gl_FragColor.rgb - vec3(0.68), vec3(0.0)) * 1.65);`
               : ''
           }
           ${
             isBronze
               ? `
           // Satin embossed antique patinated bronze joinery across side bays (次间) — satin shoulder kills asymmetric side-face mirror slits!
           float brLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
           vec3 warmBronze = mix(vec3(0.09, 0.060, 0.030), vec3(min(brLuma, 0.50)) * vec3(1.04, 0.72, 0.34), 0.34 + 0.66 * smoothstep(0.04, 0.40, brLuma));
           float sideBayShade = mix(0.96, 0.78, smoothstep(0.85, 1.75, abs(vHallWorldPos.x)));
           gl_FragColor.rgb = mix(gl_FragColor.rgb, warmBronze, 0.78 * dawnReveal + 0.32 * (1.0 - dawnReveal)) * sideBayShade;
           float frontFace = clamp(hN.z * 0.65 + 0.35, 0.0, 1.0);
           gl_FragColor.rgb += vec3(0.15, 0.098, 0.035) * (0.28 + 0.72 * frontFace) * (0.35 + 0.65 * min(brLuma, 0.52)) * sideBayShade * dawnReveal;
           gl_FragColor.rgb += vec3(0.70, 0.42, 0.14) * hFres * 0.09 * sideBayShade * dawnReveal;
           gl_FragColor.rgb += vec3(1.04, 0.48, 0.10) * doorGlow * 0.24;
           // Soft satin bronze highlight clamp eliminates directional specular mirror bars on vertical lattice mullions & dougong sides
           gl_FragColor.rgb = gl_FragColor.rgb / (vec3(1.0) + max(gl_FragColor.rgb - vec3(0.54), vec3(0.0)) * 2.2);`
               : ''
           }
           ${
             isSoffit
               ? `
           // Warm antique dark roasted-bronze eave underside catching rich golden sunrise floor-bounce (ZERO murky olive-green!)
           float underCatch = clamp(-hN.y * 0.55 + 0.45, 0.0, 1.0);
           vec3 warmSoffitBase = mix(vec3(0.048, 0.034, 0.026), vec3(0.092, 0.048, 0.020), dawnReveal);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, warmSoffitBase, 0.72);
           gl_FragColor.rgb += vec3(0.20, 0.105, 0.032) * underCatch * dawnReveal;`
               : ''
           }
           ${
             isMarble
               ? `
           // Crisp carved weathered Hanbaiyu white marble Sumeru pedestal plunging cleanly into water with natural damp waterline AO (ZERO pitch-black gap!)
           float mLuma = dot(gl_FragColor.rgb, vec3(0.30, 0.58, 0.12));
           vec3 hanbaiyu = mix(gl_FragColor.rgb, vec3(mLuma) * vec3(0.98, 0.96, 0.93), 0.42);
           float wetWaterlineAo = mix(0.66, 1.0, smoothstep(-0.04, 0.26, hRel));
           float rakingSun = clamp(dot(hN, normalize(vec3(-0.46, 0.58, 0.67))) * 0.5 + 0.5, 0.0, 1.0);
           gl_FragColor.rgb = hanbaiyu * wetWaterlineAo * (0.78 + 0.30 * rakingSun * dawnReveal);
           gl_FragColor.rgb += vec3(0.075, 0.050, 0.024) * rakingSun * dawnReveal;
           gl_FragColor.rgb += vec3(0.84, 0.44, 0.12) * doorGlow * 0.16;`
               : ''
           }
           // Crisp cool twilight air (ZERO opaque white fog blob blocking the marble pedestal & Danbi stairs at p=0.855!)
           float hallDist = length(cameraPosition - vHallWorldPos);
           float mistWisp = 0.5 + 0.5 * sin(vHallWorldPos.x * 0.28 - uHallTime * 0.34 + vHallWorldPos.y * 0.36);
           float lowPedestalBand = 1.0 - smoothstep(uTerraceY + 0.3, uTerraceY + 4.4, vHallWorldPos.y);
           float aerialHaze = ${isLamp ? '0.0' : '(0.022 + 0.012 * lowPedestalBand) * (1.0 - uHallInspect)'};
           float bodyVeilBoost = ${isLamp ? '0.0' : '(1.0 - dawnReveal) * 0.045 * (1.0 - uHallInspect)'};
           float farVeil = ${isLamp ? '0.0' : 'smoothstep(54.0, 92.0, hallDist) * (1.0 - uHallInspect * 0.96)'};
           float totalMist = clamp(max(aerialHaze, max(farVeil * (0.56 + 0.08 * mistWisp), bodyVeilBoost)), 0.0, 0.58);
           vec3 dawnMistTone = mix(uHallMistCol * 0.94, vec3(0.84, 0.60, 0.34), 0.42 * uBodyLight);
           ${
             isRock
               ? `
           float cloudSink = 1.0 - smoothstep(uTerraceY - 7.4, uTerraceY - 1.3, vHallWorldPos.y);
           totalMist = max(totalMist, cloudSink * 0.86);`
               : ''
           }
           gl_FragColor.rgb = mix(gl_FragColor.rgb, dawnMistTone * (0.96 + 0.06 * mistWisp), totalMist);
           #include <tonemapping_fragment>`,
        );
    };
    m.customProgramCacheKey = () => `tianzhu_golden_hall_veil_v9_${keySuffix}`;
  }

  function configureGoldenHallModel(model: THREE.Object3D): boolean {
    let validHall = false;
    state.pbrMats.length = 0;
    model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const isNamed = (target: string): boolean =>
        obj.name === target || obj.parent?.name === target;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (
        isNamed('GoldenHall_GildedRoof') ||
        mats.some((m) => Boolean(m?.name?.includes('GildedTiles')))
      ) {
        validHall = true;
      }
      const isHeroStruct =
        isNamed('GoldenHall_GildedRoof') ||
        isNamed('GoldenHall_GildedBeasts') ||
        isNamed('GoldenHall_DarkBronze') ||
        isNamed('GoldenHall_MarblePedestal');
      obj.castShadow = isHeroStruct;
      obj.receiveShadow = !isNamed('GoldenHall_EternalLamp');
      for (const m of mats) {
        if (!m || !(m instanceof THREE.MeshStandardMaterial)) continue;
        const mn = m.name || '';
        if (m.map) m.map.anisotropy = 4;
        let baseEnv = 0.36;
        let role: HallPbrMatEntry['role'] = 'body';
        if (mn.includes('GildedBeasts')) {
          baseEnv = 0.54;
          role = 'ridge';
          m.color.setHex(0xdca44e);
          m.metalness = 0.74;
          m.roughness = 0.42;
          applyCloudVeilHook(m, { isRoof: true, isBeasts: true, keySuffix: 'beasts' });
        } else if (mn.includes('GildedTiles')) {
          baseEnv = 0.52;
          role = 'ridge';
          m.color.setHex(0xd4a454);
          m.metalness = 0.72;
          m.roughness = 0.45;
          applyCloudVeilHook(m, { isRoof: true, keySuffix: 'tiles' });
        } else if (mn.includes('EaveSoffit')) {
          // Warm dark antique roasted-bronze eave soffit (contrasts crisply with satin 24K gilded eaves — ZERO olive-green!)
          baseEnv = 0.06;
          role = 'soffit';
          m.color.setHex(0x3b2210);
          m.metalness = 0.24;
          m.roughness = 0.84;
          applyCloudVeilHook(m, { isSoffit: true, keySuffix: 'soffit' });
        } else if (mn.includes('DarkBronze')) {
          baseEnv = 0.32;
          m.color.setHex(0xae8650);
          m.metalness = 0.56;
          m.roughness = 0.64;
          applyCloudVeilHook(m, { isBronze: true, keySuffix: 'bronze' });
        } else if (mn.includes('Marble')) {
          baseEnv = 0.42;
          m.color.setHex(0xe0dad0);
          m.roughness = 0.78;
          m.metalness = 0.02;
          applyCloudVeilHook(m, { isMarble: true, keySuffix: 'marble' });
        } else if (mn.includes('EternalLamp')) {
          baseEnv = 0.04;
          m.color.setHex(0xf29428);
          m.emissive.setHex(0xc85408);
          m.emissiveIntensity = 1.2;
          state.lampMat = m;
          applyCloudVeilHook(m, { isLamp: true, keySuffix: 'lamp' });
        } else if (mn.includes('SummitRock')) {
          baseEnv = 0.02;
          m.color.setHex(0x140e08);
          m.roughness = 0.96;
          applyCloudVeilHook(m, { isRock: true, keySuffix: 'rock' });
        } else {
          applyCloudVeilHook(m, { keySuffix: 'other' });
        }
        // Custom linear mist hook owns distance/aerial haze cleanly -> disable Three.js sRGB double-fogging
        m.fog = false;
        m.envMapIntensity = baseEnv;
        state.pbrMats.push({ mat: m, baseEnv, role });
        m.needsUpdate = true;
      }
    });
    return validHall;
  }

  function ensureLoaded(): void {
    if (state.loadStarted || state.isDisposed) return;
    state.loadStarted = true;
    const loader = createWudangGltfLoader();
    loader.load(
      '/models/tianzhu_golden_hall.glb',
      (gltf) => {
        if (!gltf || !gltf.scene) {
          onFallbackNeeded?.();
          return;
        }
        if (state.isDisposed) {
          disposeObjectTree(gltf.scene);
          return;
        }
        if (!configureGoldenHallModel(gltf.scene)) {
          disposeObjectTree(gltf.scene);
          onFallbackNeeded?.();
          return;
        }
        hall3DRoot.add(gltf.scene);
        state.model = gltf.scene;
        state.has3D = true;
        hitMesh3D.visible = true;
        if (centerHeroHit) centerHeroHit.visible = false;
        if (centerHeroPanel?.mesh) centerHeroPanel.mesh.visible = false;
      },
      undefined,
      () => {
        onFallbackNeeded?.();
      },
    );
  }

  function setFog(color?: THREE.Color | null): void {
    if (!color || !color.isColor) return;
    veilUniforms.uHallMistCol.value.copy(color);
    for (const c of hallCloudCurtains) (c.mat.uniforms.uFogColor!.value as THREE.Color).copy(color);
    for (const w of pedestalMistWisps) (w.mat.uniforms.uFogColor!.value as THREE.Color).copy(color);
  }

  function setFarHidden(): void {
    hall3DRoot.visible = false;
    summitBounceLight.intensity = 0.0;
    for (const c of hallCloudCurtains) c.mesh.visible = false;
    for (const w of pedestalMistWisps) w.mesh.visible = false;
  }

  function update({
    t,
    dt,
    camZ,
    summitMix = 0,
    currentP = 0,
    inspectKind = null,
    dawn = null,
    lowTier = false,
    reducedMotion = false,
  }: SummitGoldenHallUpdateOptions): void {
    const isInspecting = inspectKind === 'golden_hall';
    // Pre-fetch silently starting in Act 2 (p >= 0.36) so the 3D hall is 100% compiled BEFORE Act 4 (zero mid-walk swap!)
    if (!state.loadStarted && (currentP >= 0.36 || camZ < -72.0 || isInspecting)) {
      ensureLoaded();
    }
    // Weak-network safeguard: if climber reaches summit while 3D GLB is still downloading, arm 2D fallback until GLB arrives
    if (!state.has3D && state.loadStarted && (currentP >= 0.8 || camZ < -182.0 || isInspecting)) {
      onFallbackNeeded?.();
    }

    const driftScale = reducedMotion ? 0.0 : 1.0;
    veilUniforms.uHallTime.value = reducedMotion ? 0.0 : t;
    veilUniforms.uHallInspect.value = reducedMotion
      ? isInspecting
        ? 1.0
        : 0.0
      : THREE.MathUtils.damp(veilUniforms.uHallInspect.value, isInspecting ? 1.0 : 0.0, 5.0, dt);
    const insp = veilUniforms.uHallInspect.value;
    // Honor native Cool Star-Abyss (p=0.855, 清冷星渊 · 屋脊初金 with crystal-clear marble pedestal & Danbi!) -> Molten Golden Sunrise Climax (p=0.912..0.942)!
    const camPartCurtains = THREE.MathUtils.smoothstep(-camZ, 180.0, 186.0);
    const sunriseSurge = THREE.MathUtils.smoothstep(currentP, 0.912, 0.942);
    const arrivalUpper = Math.max(
      THREE.MathUtils.smoothstep(currentP, 0.808, 0.846),
      camPartCurtains,
    );
    const arrivalLower = Math.max(
      THREE.MathUtils.smoothstep(currentP, 0.812, 0.85),
      camPartCurtains,
    );

    const rimWarm = Math.max(
      dawn ? dawn.cloudRimMix : THREE.MathUtils.smoothstep(summitMix, 0.1, 0.55),
      sunriseSurge,
    );
    const baseUpper = Math.max(
      dawn ? dawn.curtainUpperOpen : THREE.MathUtils.smoothstep(-camZ, 174.0, 192.0),
      Math.max(arrivalUpper, sunriseSurge),
    );
    const baseLower = Math.max(
      dawn ? dawn.curtainLowerOpen : THREE.MathUtils.smoothstep(-camZ, 178.0, 196.0),
      Math.max(arrivalLower, sunriseSurge),
    );
    const baseRidge = Math.max(
      dawn ? dawn.ridgeGlintMix : THREE.MathUtils.smoothstep(summitMix, 0.22, 0.72),
      THREE.MathUtils.smoothstep(currentP, 0.814, 0.852) * 0.64 + sunriseSurge * 0.36,
    );
    const baseBody = Math.max(
      dawn ? dawn.hallBodyMix : THREE.MathUtils.smoothstep(summitMix, 0.35, 0.88),
      sunriseSurge,
    );
    const upperOpen = THREE.MathUtils.lerp(baseUpper, 1.0, insp);
    const lowerOpen = THREE.MathUtils.lerp(baseLower, 1.0, insp);
    const ridgeLight = THREE.MathUtils.lerp(baseRidge, 1.0, insp);
    const bodyLight = THREE.MathUtils.lerp(baseBody, 1.0, insp);
    veilUniforms.uRidgeLight.value = ridgeLight;
    veilUniforms.uBodyLight.value = bodyLight;

    // Staggered parting cloud curtains: part completely before Shot A (p=0.855) into soft sunlit flanking wisps
    const approachFade = THREE.MathUtils.smoothstep(-camZ, 152.0, 168.0);
    for (const c of hallCloudCurtains) {
      const openVal = c.tier === 'upper' ? upperOpen : lowerOpen;
      const curtainAlpha = (1.0 - openVal) * approachFade;
      c.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      c.mat.uniforms.uOpacity!.value = c.op * curtainAlpha;
      c.mat.uniforms.uWarmTint!.value = 0.24 + 0.68 * rimWarm;
      c.mesh.position.x =
        c.bx + c.side * openVal * c.spread + Math.sin(t * 0.22 + c.bz) * 0.55 * driftScale;
      c.mesh.position.y = c.by + openVal * c.lift + Math.cos(t * 0.18 + c.bz) * 0.16 * driftScale;
      c.mesh.visible = curtainAlpha > 0.008 && camZ < -148.0;
    }

    // Whisper-soft low sunrise cloud wisps cradling ONLY the outer Tianzhu rock flanks (skipped on saver tier)
    const wispVis = lowTier
      ? 0.0
      : THREE.MathUtils.smoothstep(bodyLight, 0.15, 0.82) *
        (1.0 - veilUniforms.uHallInspect.value * 0.7);
    for (const w of pedestalMistWisps) {
      w.mat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      w.mat.uniforms.uOpacity!.value = 0.3 * wispVis;
      w.mat.uniforms.uWarmTint!.value = 0.42 + 0.48 * bodyLight;
      w.mesh.position.x = w.bx + Math.sin(t * 0.16 + w.phase) * 0.95 * driftScale;
      w.mesh.visible = wispVis > 0.01 && camZ < -160.0;
    }

    if (state.has3D) {
      const inRange = camZ < -115.0 || isInspecting;
      hall3DRoot.visible = inRange;
      hitMesh3D.visible = inRange && (camZ < -186.0 || isInspecting);

      // Role-separated radiance bloom: roof tiles & beasts catch first dawn glint,
      // while bronze walls, marble pedestal & bounce fill glow warmly across Shot A & Shot B
      const ridgeEnvRamp = THREE.MathUtils.lerp(
        0.3 + 0.46 * ridgeLight + 0.24 * bodyLight,
        1.0,
        insp,
      );
      const bodyEnvRamp = THREE.MathUtils.lerp(
        0.28 + 0.18 * ridgeLight + 0.54 * bodyLight,
        1.0,
        insp,
      );
      for (const entry of state.pbrMats) {
        const ramp =
          entry.role === 'ridge'
            ? ridgeEnvRamp
            : entry.role === 'soffit'
              ? 0.5 + 0.5 * bodyLight
              : bodyEnvRamp;
        entry.mat.envMapIntensity = entry.baseEnv * ramp;
      }

      const lampFlick = reducedMotion
        ? 1.0
        : 1.0 + 0.14 * Math.sin(t * 2.8) * Math.cos(t * 1.7 + 0.4);
      if (state.lampMat) {
        state.lampMat.emissiveIntensity =
          (1.65 + (isInspecting ? 0.45 : 0.0)) * lampFlick * (0.35 + 0.65 * bodyLight);
      }
      lampHaloMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      lampHaloMat.uniforms.uStrength!.value = bodyLight * (isInspecting ? 1.15 : 0.96);
      doorSpillMat.uniforms.uTime!.value = reducedMotion ? 0.0 : t;
      doorSpillMat.uniforms.uStrength!.value = bodyLight * (isInspecting ? 0.95 : 0.85);

      const bounceStr = Math.max(bodyLight * 0.88 + ridgeLight * 0.12, isInspecting ? 1.0 : 0.0);
      summitBounceLight.intensity = inRange ? bounceStr * (isInspecting ? 1.62 : 1.48) : 0.0;
    } else if (centerHeroPanel?.mat?.uniforms?.uOpacity) {
      const fbVis = centerHeroPanel.loaded
        ? THREE.MathUtils.smoothstep(Math.max(ridgeLight, bodyLight), 0.04, 0.85) * 0.96
        : 0.0;
      centerHeroPanel.mat.uniforms.uOpacity.value = fbVis;
      if (centerHeroHit) {
        centerHeroHit.visible = Boolean(
          centerHeroPanel.mesh?.visible && fbVis > 0.25 && (camZ < -186.0 || isInspecting),
        );
      }
    }
  }

  function dispose(): void {
    if (state.isDisposed) return;
    state.isDisposed = true;
    disposeObjectTree(state.model);
    state.model = null;
    state.pbrMats.length = 0;
    lampHaloMat.dispose();
    doorSpillMat.dispose();
    for (const c of hallCloudCurtains) {
      c.mesh.geometry?.dispose?.();
      c.mat.dispose();
    }
    for (const w of pedestalMistWisps) {
      w.mesh.geometry?.dispose?.();
      w.mat.dispose();
    }
  }

  return {
    hall3DRoot,
    hallAnchor,
    hitMesh3D,
    summitBounceLight,
    has3D: () => state.has3D,
    ensureLoaded,
    setFarHidden,
    setFog,
    update,
    dispose,
  };
}
