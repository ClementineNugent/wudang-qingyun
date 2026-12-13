import * as THREE from 'three';
import { paintMortiseBlueprint, type RecallWingSpec, type SummitRecallProfile } from './summit-ink';

/**
 * Dual 3D Curved Rising Water-Mist Silk Veils flanking the 44m Tianzhu Sky-Mirror
 * (#32 Anime Rework — Style A 清冷仙侠空灵).
 *
 * - Two curved CylinderGeometry partial arcs sweep gracefully across the left & right wings
 *   of the 44m pool (azimuth ±14.5°..±46°), leaving the central 1612M Golden Hall 100% open.
 * - Custom WebGL2 Shader transforms real Wudang photography & ancient scrolls into living
 *   celadon-indigo Song-ink silk illuminated with frost-cyan & antique-gold Sobel filigree,
 *   feathered cloud borders (ZERO hard box edges), gentle breeze ripples, upward water-vapor
 *   condensation, and organic erosion into ascending stardust.
 * - Automatically reflected in real time by Terrace 4's 44m Reflector Sky-Mirror!
 */

export interface CreateSummitWaterVeilsOptions {
  readonly scene: THREE.Scene;
}

export interface SummitWaterVeilsUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly aspect: number;
  readonly show: boolean;
  readonly profile: SummitRecallProfile | null;
  readonly saver: boolean;
  readonly reduced: boolean;
}

export interface SummitWaterVeilsController {
  readonly root: THREE.Group;
  update(options: SummitWaterVeilsUpdateOptions): void;
  dispose(): void;
}

export function createSummitWaterVeils({
  scene,
}: CreateSummitWaterVeilsOptions): SummitWaterVeilsController {
  const root = new THREE.Group();
  root.name = 'SummitCurvedWaterVeils';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const texLoader =
    typeof document !== 'undefined' && typeof document.createElementNS === 'function'
      ? new THREE.TextureLoader()
      : null;
  const texCache = new Map<string, THREE.Texture>();
  let blueprintTex: THREE.CanvasTexture | null = null;

  const blankTex = new THREE.DataTexture(new Uint8Array([20, 46, 60, 255]), 1, 1);
  blankTex.colorSpace = THREE.SRGBColorSpace;
  blankTex.needsUpdate = true;

  function getWingTexture(spec: RecallWingSpec | undefined): THREE.Texture {
    if (!spec) return blankTex;
    if (spec.kind === 'beams' || !spec.url) {
      if (!blueprintTex) {
        if (typeof document === 'undefined') return blankTex;
        const cv = document.createElement('canvas');
        cv.width = 1024;
        cv.height = 640;
        paintMortiseBlueprint(cv);
        blueprintTex = new THREE.CanvasTexture(cv);
        blueprintTex.colorSpace = THREE.SRGBColorSpace;
        blueprintTex.minFilter = THREE.LinearFilter;
        blueprintTex.magFilter = THREE.LinearFilter;
        blueprintTex.generateMipmaps = false;
        blueprintTex.needsUpdate = true;
      }
      return blueprintTex;
    }
    const cached = texCache.get(spec.url);
    if (cached) return cached;
    if (!texLoader) return blankTex;
    const tex = texLoader.load(spec.url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    texCache.set(spec.url, tex);
    return tex;
  }

  function createVeilMaterial(wingSign: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: blankTex },
        uCrop: { value: new THREE.Vector4(0.02, 0.02, 0.96, 0.96) },
        uTime: { value: 0 },
        uRise: { value: 0 }, // 0 -> 1 upward condensation from water
        uDissolve: { value: 0 }, // 0 -> 1 erosion into ascending stardust
        uOpacity: { value: 0 },
        uMotion: { value: 1.0 },
        uLowTier: { value: 0.0 },
        uWingSign: { value: wingSign },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uRise;
        uniform float uMotion;
        uniform float uWingSign;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          // Gentle silk-breeze undulation traveling outward from the Golden Hall axis
          float t = uTime * uMotion;
          float wave = sin(uv.x * 5.2 - t * 1.45 + uWingSign * 1.1) * cos(uv.y * 2.8 - t * 0.85);
          float edgeSoft = sin(uv.x * 3.14159) * (0.25 + 0.75 * uv.y);
          vec3 radial = normalize(vec3(pos.x, 0.0, pos.z));
          pos += radial * (wave * 0.24 * edgeSoft);
          // Subtle upward lift as the veil condenses out of the 44m Sky-Mirror
          pos.y -= (1.0 - uRise) * 1.15;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec4 uCrop;
        uniform float uTime;
        uniform float uRise;
        uniform float uDissolve;
        uniform float uOpacity;
        uniform float uMotion;
        uniform float uLowTier;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.54;
          for (int i = 0; i < 3; i++) {
            s += a * vnoise(p);
            p = p * 2.07 + vec2(1.9, 3.3);
            a *= 0.48;
          }
          return s;
        }

        void main() {
          if (uOpacity < 0.005) discard;
          float t = uTime * uMotion;
          // Mirror U so screen left-to-right matches photo left-to-right from inside the arc
          vec2 uv = vec2(1.0 - vUv.x, vUv.y);

          // Living vapor distortion & organic feathered cloud silhouette (ZERO rectangular frame!)
          float mist = fbm(uv * vec2(3.6, 2.8) + vec2(t * 0.08, -t * 0.14));
          vec2 localUv = clamp(uv + (mist - 0.5) * vec2(0.012, 0.016) * (1.0 - uRise * 0.4 + uDissolve * 1.8), 0.01, 0.99);
          vec2 qUv = uCrop.xy + localUv * uCrop.zw;
          vec3 src = texture2D(uMap, qUv).rgb;
          float lum = dot(src, vec3(0.299, 0.587, 0.114));

          // 4-tap Sobel architectural / silhouette edge filigree (trimmed on saver tier)
          float edge = 0.0;
          if (uLowTier < 0.5) {
            vec2 px = vec2(0.0024, 0.0038) * uCrop.zw;
            float lL = dot(texture2D(uMap, clamp(qUv - vec2(px.x, 0.0), uCrop.xy, uCrop.xy + uCrop.zw)).rgb, vec3(0.299, 0.587, 0.114));
            float lR = dot(texture2D(uMap, clamp(qUv + vec2(px.x, 0.0), uCrop.xy, uCrop.xy + uCrop.zw)).rgb, vec3(0.299, 0.587, 0.114));
            float lD = dot(texture2D(uMap, clamp(qUv - vec2(0.0, px.y), uCrop.xy, uCrop.xy + uCrop.zw)).rgb, vec3(0.299, 0.587, 0.114));
            float lU = dot(texture2D(uMap, clamp(qUv + vec2(0.0, px.y), uCrop.xy, uCrop.xy + uCrop.zw)).rgb, vec3(0.299, 0.587, 0.114));
            edge = smoothstep(0.055, 0.24, length(vec2(lR - lL, lU - lD)));
          }

          // Style A (清冷仙侠空灵): jade-indigo ink shadows -> frost-celadon midtones -> moonlit xuan highlights
          vec3 inkShadow = vec3(0.09, 0.22, 0.30);
          vec3 inkMid    = vec3(0.36, 0.62, 0.72);
          vec3 inkLight  = vec3(0.92, 0.97, 1.00);
          vec3 celadon = mix(inkShadow, inkMid, smoothstep(0.08, 0.55, lum));
          celadon = mix(celadon, inkLight, smoothstep(0.50, 0.95, lum));
          // Retain 40% authentic photo warmth (red walls, peacock glaze, golden dawn) so real scenes sing!
          vec3 col = mix(celadon, src * vec3(0.94, 0.99, 1.04), 0.42);
          // Frost-cyan & subtle antique-gold Sobel edge filigree
          vec3 rimCol = mix(vec3(0.78, 0.95, 1.0), vec3(0.95, 0.85, 0.60), smoothstep(0.45, 0.85, lum));
          col += rimCol * edge * 0.42;

          // Organic feathered cloud border (extra-soft base so silk hovers effortlessly above stone rim)
          float bx = smoothstep(0.0, 0.22, uv.x + (mist - 0.5) * 0.16) * (1.0 - smoothstep(0.78, 1.0, uv.x + (mist - 0.5) * 0.16));
          float by = smoothstep(0.0, 0.28, uv.y + (mist - 0.5) * 0.15) * (1.0 - smoothstep(0.76, 1.0, uv.y + (mist - 0.5) * 0.16));
          float borderMask = clamp(bx * by, 0.0, 1.0);

          // Upward water-vapor condensation wave (0 -> 1)
          float riseFront = uRise * 1.32 - 0.14;
          float riseField = uv.y + (mist - 0.5) * 0.26;
          float riseMask = 1.0 - smoothstep(riseFront - 0.14, riseFront + 0.06, riseField);
          float riseRim = smoothstep(riseFront - 0.18, riseFront - 0.02, riseField) * (1.0 - smoothstep(riseFront - 0.02, riseFront + 0.10, riseField));

          // Dissolve into ascending frost-gold stardust (0 -> 1)
          float disField = mist * 0.65 + (1.0 - uv.y) * 0.35;
          float disCut = uDissolve * 1.24 - 0.10;
          float disMask = smoothstep(disCut - 0.08, disCut + 0.12, disField);
          float disRim = smoothstep(disCut - 0.12, disCut, disField) * (1.0 - smoothstep(disCut, disCut + 0.10, disField));
          float sparkle = pow(vnoise(uv * vec2(46.0, 32.0) + vec2(0.0, -t * 2.2)), 5.0) * disRim * 2.4;

          col += vec3(0.76, 0.94, 1.0) * riseRim * 0.65 * (1.0 - smoothstep(0.82, 1.0, uRise));
          col += vec3(0.95, 0.87, 0.66) * (disRim * 0.55 + sparkle) * smoothstep(0.01, 0.15, uDissolve);

          float alpha = borderMask * riseMask * disMask * uOpacity * 0.82;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }

  // Sweeping curved 3D cylindrical arcs centered at (0, 16.0, -208.5), radius 16.6m, height 5.5m
  // Azimuth ±14.5°..±46° relative to -Z -> 100% open center window for the 1612M Golden Hall!
  const RADIUS = 16.6;
  const HEIGHT = 5.5;
  const ARC_START = 0.255; // ~14.6 deg clear of center Golden Hall
  const ARC_SPAN = 0.555; // ~31.8 deg wide per wing

  const leftGeo = new THREE.CylinderGeometry(
    RADIUS,
    RADIUS,
    HEIGHT,
    32,
    10,
    true,
    Math.PI + ARC_START,
    ARC_SPAN,
  );
  const rightGeo = new THREE.CylinderGeometry(
    RADIUS,
    RADIUS,
    HEIGHT,
    32,
    10,
    true,
    Math.PI - ARC_START - ARC_SPAN,
    ARC_SPAN,
  );

  const leftMat = createVeilMaterial(-1.0);
  const rightMat = createVeilMaterial(1.0);

  const leftMesh = new THREE.Mesh(leftGeo, leftMat);
  const rightMesh = new THREE.Mesh(rightGeo, rightMat);
  leftMesh.renderOrder = 8;
  rightMesh.renderOrder = 8;
  leftMesh.frustumCulled = false;
  rightMesh.frustumCulled = false;

  const anchorY = 16.0 + 0.98 + HEIGHT * 0.5; // Floats cleanly above the dark stone parapet rim!
  const anchorZ = -208.5;
  leftMesh.position.set(0.0, anchorY, anchorZ);
  rightMesh.position.set(0.0, anchorY, anchorZ);
  root.add(leftMesh, rightMesh);

  let appliedKey = '';

  function syncProfile(profile: SummitRecallProfile): void {
    if (profile.key === appliedKey) return;
    appliedKey = profile.key;
    leftMat.uniforms.uMap!.value = getWingTexture(profile.left);
    rightMat.uniforms.uMap!.value = getWingTexture(profile.right);
    const lc = profile.left?.uvCrop ?? [0.02, 0.02, 0.96, 0.96];
    const rc = profile.right?.uvCrop ?? [0.02, 0.02, 0.96, 0.96];
    (leftMat.uniforms.uCrop!.value as THREE.Vector4).set(lc[0], lc[1], lc[2], lc[3]);
    (rightMat.uniforms.uCrop!.value as THREE.Vector4).set(rc[0], rc[1], rc[2], rc[3]);
  }

  function update({
    t,
    p,
    aspect,
    show,
    profile,
    saver,
    reduced,
  }: SummitWaterVeilsUpdateOptions): void {
    if (!show || !profile || p < 0.949 || p > 0.986) {
      root.visible = false;
      return;
    }
    syncProfile(profile);

    // Phase envelope across 95.0% -> 98.2%
    const riseL = reduced ? 1.0 : smooth(p, 0.95, 0.9585);
    const riseR = reduced ? 1.0 : smooth(p, 0.9515, 0.96);
    const disL = reduced ? smooth(p, 0.971, 0.978) : smooth(p, 0.9685, 0.9785);
    const disR = reduced ? smooth(p, 0.971, 0.978) : smooth(p, 0.9695, 0.98);
    const opL = smooth(p, 0.95, 0.954) * (1 - smooth(p, 0.974, 0.98));
    const opR = smooth(p, 0.951, 0.955) * (1 - smooth(p, 0.975, 0.981));

    const anyVisible = opL > 0.005 || opR > 0.005;
    root.visible = anyVisible;
    if (!anyVisible) return;

    // Portrait mobile framing: frame high left & high right above the Golden Hall eaves (ZERO hall overlap!)
    const portrait = aspect < 0.95;
    if (portrait) {
      leftMesh.position.set(0.35, anchorY + 3.05, anchorZ - 2.6);
      leftMesh.scale.set(0.84, 0.78, 0.88);
      rightMesh.position.set(-0.35, anchorY + 2.35, anchorZ - 2.6);
      rightMesh.scale.set(0.84, 0.78, 0.88);
    } else {
      leftMesh.position.set(0.0, anchorY, anchorZ);
      leftMesh.scale.set(1.0, 1.0, 1.0);
      rightMesh.position.set(0.0, anchorY, anchorZ);
      rightMesh.scale.set(1.0, 1.0, 1.0);
    }

    const motion = reduced ? 0.0 : 1.0;
    const lowTier = saver ? 1.0 : 0.0;

    leftMesh.visible = opL > 0.005;
    leftMat.uniforms.uTime!.value = t;
    leftMat.uniforms.uRise!.value = riseL;
    leftMat.uniforms.uDissolve!.value = disL;
    leftMat.uniforms.uOpacity!.value = opL;
    leftMat.uniforms.uMotion!.value = motion;
    leftMat.uniforms.uLowTier!.value = lowTier;

    // On saver tier, still show right wing cleanly unless ultra-narrow portrait
    rightMesh.visible = opR > 0.005;
    rightMat.uniforms.uTime!.value = t;
    rightMat.uniforms.uRise!.value = riseR;
    rightMat.uniforms.uDissolve!.value = disR;
    rightMat.uniforms.uOpacity!.value = opR;
    rightMat.uniforms.uMotion!.value = motion;
    rightMat.uniforms.uLowTier!.value = lowTier;
  }

  function dispose(): void {
    scene.remove(root);
    leftGeo.dispose();
    rightGeo.dispose();
    leftMat.dispose();
    rightMat.dispose();
    blankTex.dispose();
    blueprintTex?.dispose();
    for (const tex of texCache.values()) tex?.dispose?.();
    texCache.clear();
  }

  return { root, update, dispose };
}
