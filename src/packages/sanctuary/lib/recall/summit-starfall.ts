import * as THREE from 'three';

/**
 * Summit 3D Volumetric Starfall & Ethereal Stardust System (#32 Anime Rework — Style A 清冷仙侠空灵)
 *
 * Replaces the 2D CSS #summitStar DOM dot with genuine 3D world-space meshes so the 44m
 * Terrace 4 Sky-Mirror Reflector automatically mirrors the falling star — creating the iconic
 * dual-star sky-meets-mirror convergence at the water center, followed by a crisp impact bloom,
 * full-44m shockwave halo, 84 anti-gravity rising stardust motes, and an ethereal Feishu ribbon.
 */

export interface SummitStarfallCloudIpPort {
  readonly starPoints?: THREE.Points | null;
}

export interface CreateSummitStarfallOptions {
  readonly scene: THREE.Scene;
  readonly cloudIp?: SummitStarfallCloudIpPort | null;
  readonly landing: THREE.Vector3;
}

export interface SummitStarfallUpdateOptions {
  readonly t: number;
  readonly p: number;
  readonly camera: THREE.Camera;
  readonly show: boolean;
  readonly saver: boolean;
  readonly reduced: boolean;
  readonly hasFeishu: boolean;
  readonly sweepRadius: number;
}

export interface SummitStarfallController {
  readonly root: THREE.Group;
  triggerImpact(t: number): void;
  reset(): void;
  update(options: SummitStarfallUpdateOptions): void;
  dispose(): void;
}

export function createSummitStarfall({
  scene,
  cloudIp,
  landing,
}: CreateSummitStarfallOptions): SummitStarfallController {
  const root = new THREE.Group();
  root.name = 'SummitAnimeStarfall';
  root.visible = false;
  scene.add(root);

  const smooth = THREE.MathUtils.smoothstep;
  const lerp = THREE.MathUtils.lerp;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  /* --------------------------------------------------------------------------
     1. NORTHERN SEVEN MANSIONS STAR-VEIN PULSE (玄武七宿星脉微光)
     -------------------------------------------------------------------------- */
  const VEIN_COUNT = 7;
  const veinPositions = new Float32Array(VEIN_COUNT * 3);
  const veinProgress = new Float32Array(VEIN_COUNT);
  for (let i = 0; i < VEIN_COUNT; i++) veinProgress[i] = i / (VEIN_COUNT - 1);
  const veinGeo = new THREE.BufferGeometry();
  veinGeo.setAttribute('position', new THREE.BufferAttribute(veinPositions, 3));
  veinGeo.setAttribute('aFrac', new THREE.BufferAttribute(veinProgress, 1));
  const veinMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aFrac;
      varying float vFrac;
      void main() {
        vFrac = aFrac;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      varying float vFrac;
      void main() {
        float distCenter = abs(vFrac - 0.54);
        float wave = exp(-pow((distCenter - (1.0 - uPulse) * 0.65) * 7.5, 2.0));
        float baseLine = 0.28 + 0.72 * wave;
        float shimmer = 0.85 + 0.15 * sin(uTime * 5.0 + vFrac * 18.0);
        vec3 col = mix(vec3(0.62, 0.88, 1.0), vec3(0.96, 0.91, 0.72), wave * 0.55);
        float a = baseLine * shimmer * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const veinLine = new THREE.Line(veinGeo, veinMat);
  veinLine.frustumCulled = false;
  veinLine.renderOrder = 10;
  root.add(veinLine);

  /* --------------------------------------------------------------------------
     2. 3D CURVED METEOR RIBBON TRAIL + ANAMORPHIC STARBURST HEAD
     -------------------------------------------------------------------------- */
  const RIBBON_SEGS = 34;
  const ribbonPos = new Float32Array((RIBBON_SEGS + 1) * 2 * 3);
  const ribbonUv = new Float32Array((RIBBON_SEGS + 1) * 2 * 2);
  const ribbonIdx: number[] = [];
  for (let i = 0; i <= RIBBON_SEGS; i++) {
    const f = i / RIBBON_SEGS;
    ribbonUv[i * 4 + 0] = f;
    ribbonUv[i * 4 + 1] = 0;
    ribbonUv[i * 4 + 2] = f;
    ribbonUv[i * 4 + 3] = 1;
    if (i < RIBBON_SEGS) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIdx.push(a, b, c, b, d, c);
    }
  }
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUv, 2));
  ribbonGeo.setIndex(ribbonIdx);
  const ribbonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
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
        float along = vUv.x; // 0 = tail, 1 = head
        float across = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-across * across * 9.5);
        float halo = exp(-across * across * 2.2) * 0.42;
        float flow = 0.78 + 0.22 * sin(along * 26.0 - uTime * 11.0 + across * 3.0);
        float headBoost = smoothstep(0.0, 0.92, along);
        float tailFade = smoothstep(0.0, 0.32, along) * (1.0 - smoothstep(0.96, 1.0, along) * 0.25);
        vec3 cyanCol = vec3(0.46, 0.89, 1.0);
        vec3 goldEdge = vec3(0.96, 0.85, 0.56);
        vec3 col = mix(goldEdge, cyanCol, smoothstep(0.10, 0.86, along));
        col = mix(col, vec3(1.0, 0.99, 0.97), core * headBoost * 0.90);
        float a = (core * 1.15 + halo * 1.15) * tailFade * flow * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 11;
  root.add(ribbonMesh);

  // Anamorphic Shinkai-style incandescent starburst billboard at meteor head
  const starHeadMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPinch: { value: 0 } },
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
      uniform float uPinch;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0) discard;
        float core = exp(-r * r * 28.0);
        float halo = exp(-r * r * 5.2) * 0.58;
        float anamH = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * (2.6 - uPinch * 1.1)) * (0.68 + 0.35 * uPinch);
        float anamV = exp(-abs(c.x) * 32.0) * exp(-abs(c.y) * 4.4) * 0.42;
        float diag = exp(-abs(c.x - c.y) * 24.0) * exp(-r * 5.5) * 0.20 + exp(-abs(c.x + c.y) * 24.0) * exp(-r * 5.5) * 0.20;
        float pulse = 0.92 + 0.08 * sin(uTime * 14.0);
        vec3 col = mix(vec3(0.74, 0.93, 1.0), vec3(0.98, 0.92, 0.76), clamp(anamH * 0.5 + uPinch * 0.35, 0.0, 1.0));
        col = mix(col, vec3(1.0), clamp(core * 1.15, 0.0, 1.0));
        float a = clamp((core * 1.35 + halo + anamH + anamV + diag) * pulse, 0.0, 1.35) * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const starHeadMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), starHeadMat);
  starHeadMesh.renderOrder = 12;
  root.add(starHeadMesh);

  /* --------------------------------------------------------------------------
     3. IMPACT ANAMORPHIC PILLAR & FULL-44M CAUSTIC SHOCK-RING
     -------------------------------------------------------------------------- */
  const impactMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uAge: { value: 9.0 }, uIntensity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAge;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        if (r > 1.0 || uIntensity < 0.004) discard;
        float pinch = exp(-uAge * 6.5);
        float core = exp(-r * r * (16.0 - 9.0 * min(1.0, uAge))) * (1.25 * pinch + 0.45 * exp(-uAge * 2.1));
        float flareH = exp(-abs(c.y) * 22.0) * exp(-abs(c.x) * 1.6) * (0.95 * pinch + 0.25 * exp(-uAge * 2.6));
        float pillar = exp(-abs(c.x) * 14.0) * smoothstep(-0.08, 0.08, c.y) * exp(-max(0.0, c.y) * 2.2) * 0.62 * exp(-uAge * 1.85);
        vec3 col = mix(vec3(0.75, 0.94, 1.0), vec3(0.96, 0.89, 0.70), 0.35 + 0.45 * pinch);
        col = mix(col, vec3(1.0), clamp(core * 0.9, 0.0, 1.0));
        float a = clamp(core + flareH + pillar, 0.0, 1.25) * uIntensity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const impactMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 9.0), impactMat);
  impactMesh.position.set(landing.x, landing.y + 1.9, landing.z);
  impactMesh.renderOrder = 12;
  root.add(impactMesh);

  /* --------------------------------------------------------------------------
     4. 84 ANTI-GRAVITY RISING STARDUST MOTES + 44 METEOR WAKE EMBERS
     -------------------------------------------------------------------------- */
  const RISE_COUNT = 84;
  const riseBase = new Float32Array(RISE_COUNT * 3);
  const riseSeed = new Float32Array(RISE_COUNT * 3); // x: phase, y: speed, z: size
  for (let i = 0; i < RISE_COUNT; i++) {
    // Golden-angle spiral spanning the ENTIRE 44m circular Sky-Mirror (r ∈ 0.8 .. 19.2m!)
    const frac = (i + 0.5) / RISE_COUNT;
    const rad = 0.8 + Math.sqrt(frac) * 18.4;
    const ang = i * 2.3999632 + (i % 7) * 0.14;
    riseBase[i * 3 + 0] = landing.x + Math.cos(ang) * rad * 0.95;
    riseBase[i * 3 + 1] = landing.y + 0.12;
    riseBase[i * 3 + 2] = Math.min(
      -191.5,
      Math.max(-227.4, landing.z + Math.sin(ang) * rad * 0.72 + 4.8),
    );
    riseSeed[i * 3 + 0] = (i * 0.731) % 1.0;
    riseSeed[i * 3 + 1] = 0.48 + ((i * 19) % 13) * 0.045;
    riseSeed[i * 3 + 2] = 0.65 + ((i * 11) % 7) * 0.16;
  }
  const riseGeo = new THREE.BufferGeometry();
  riseGeo.setAttribute('position', new THREE.BufferAttribute(riseBase, 3));
  riseGeo.setAttribute('aSeed', new THREE.BufferAttribute(riseSeed, 3));
  const riseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSweepR: { value: 0 },
      uLanding: { value: new THREE.Vector2(landing.x, landing.z) },
      uPixelRatio: { value: Math.min(dpr, 1.8) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uSweepR;
      uniform vec2 uLanding;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vGold;
      void main() {
        float dist = length(position.xz - uLanding);
        float unlocked = smoothstep(dist - 1.5, dist + 2.2, uSweepR);
        float life = fract(aSeed.x + uTime * 0.095 * aSeed.y);
        vec3 p = position;
        p.y += life * (6.2 + aSeed.z * 3.0);
        p.x += sin(uTime * 0.72 + aSeed.x * 31.4 + life * 4.5) * (0.28 + life * 0.45);
        p.z += cos(uTime * 0.58 + aSeed.x * 23.1 + life * 3.8) * (0.24 + life * 0.35);
        float fade = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.68, 1.0, life));
        float twinkle = 0.64 + 0.36 * sin(uTime * 3.8 + aSeed.x * 50.0);
        vAlpha = unlocked * fade * twinkle;
        vGold = fract(aSeed.x * 7.13);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((24.0 * aSeed.z * uPixelRatio) / max(-mv.z, 1.2), 2.5, 22.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      varying float vGold;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float core = exp(-r * r * 36.0);
        float halo = exp(-r * r * 9.0) * 0.48;
        vec3 col = mix(vec3(0.76, 0.94, 1.0), vec3(0.95, 0.85, 0.62), smoothstep(0.55, 0.95, vGold));
        col = mix(col, vec3(1.0), core * 0.85);
        float a = (core + halo) * vAlpha * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const risePoints = new THREE.Points(riseGeo, riseMat);
  risePoints.frustumCulled = false;
  risePoints.renderOrder = 10;
  root.add(risePoints);

  // Meteor wake embers (44 drifting stardust sparkles trailing behind the starfall arc)
  const EMBER_COUNT = 44;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberLife = new Float32Array(EMBER_COUNT);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aLife', new THREE.BufferAttribute(emberLife, 1));
  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 }, uPixelRatio: { value: Math.min(dpr, 1.8) } },
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((20.0 * (0.45 + 0.55 * aLife) * uPixelRatio) / max(-mv.z, 1.0), 2.0, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vLife;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float g = exp(-r * r * 24.0);
        vec3 col = mix(vec3(0.95, 0.84, 0.60), vec3(0.84, 0.96, 1.0), vLife);
        float a = g * vLife * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  emberPoints.renderOrder = 11;
  root.add(emberPoints);

  /* --------------------------------------------------------------------------
     5. ETHEREAL FEISHU LUMINOUS INK-SPIRIT RIBBON (灵鼯掠水流光 — replaces 10px sprite!)
     -------------------------------------------------------------------------- */
  const FEISHU_SEGS = 26;
  const feishuPos = new Float32Array((FEISHU_SEGS + 1) * 2 * 3);
  const feishuUv = new Float32Array((FEISHU_SEGS + 1) * 2 * 2);
  const feishuIdx: number[] = [];
  for (let i = 0; i <= FEISHU_SEGS; i++) {
    const f = i / FEISHU_SEGS;
    feishuUv[i * 4 + 0] = f;
    feishuUv[i * 4 + 1] = 0;
    feishuUv[i * 4 + 2] = f;
    feishuUv[i * 4 + 3] = 1;
    if (i < FEISHU_SEGS) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      feishuIdx.push(a, b, c, b, d, c);
    }
  }
  const feishuGeo = new THREE.BufferGeometry();
  feishuGeo.setAttribute('position', new THREE.BufferAttribute(feishuPos, 3));
  feishuGeo.setAttribute('uv', new THREE.BufferAttribute(feishuUv, 2));
  feishuGeo.setIndex(feishuIdx);
  const feishuMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float along = vUv.x;
        float across = abs(vUv.y - 0.5) * 2.0;
        float wing = exp(-across * across * 6.5);
        float taper = smoothstep(0.0, 0.35, along) * (1.0 - smoothstep(0.86, 1.0, along) * 0.4);
        float wave = 0.72 + 0.28 * sin(along * 18.0 - uTime * 8.5);
        vec3 col = mix(vec3(0.68, 0.91, 0.98), vec3(0.95, 0.85, 0.62), smoothstep(0.55, 1.0, along));
        float a = wing * taper * wave * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const feishuMesh = new THREE.Mesh(feishuGeo, feishuMat);
  feishuMesh.frustumCulled = false;
  feishuMesh.renderOrder = 11;
  feishuMesh.visible = false;
  root.add(feishuMesh);

  /* --------------------------------------------------------------------------
     TRAJECTORY HELPERS & PER-FRAME UPDATE
     -------------------------------------------------------------------------- */
  const p0 = new THREE.Vector3(2.8, 34.4, -245.5);
  const p1 = new THREE.Vector3(9.4, 24.8, -226.4);
  const p2 = new THREE.Vector3(landing.x, landing.y + 0.06, landing.z);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const tmpView = new THREE.Vector3();
  let sourceCaptured = false;
  let impactStartTime = -1;

  function evalArc(u: number, out: THREE.Vector3): THREE.Vector3 {
    const inv = 1 - u;
    out.set(
      inv * inv * p0.x + 2 * inv * u * p1.x + u * u * p2.x,
      inv * inv * p0.y + 2 * inv * u * p1.y + u * u * p2.y,
      inv * inv * p0.z + 2 * inv * u * p1.z + u * u * p2.z,
    );
    return out;
  }

  function evalFeishu(u: number, t: number, out: THREE.Vector3): THREE.Vector3 {
    const ang = lerp(-0.72, 0.68, u);
    const r = 13.8 + Math.sin(u * Math.PI * 2.0) * 1.4;
    out.set(
      Math.sin(ang) * r,
      landing.y + 1.05 + Math.sin(u * Math.PI) * 1.65 + Math.sin(t * 3.1 + u * 8.0) * 0.14,
      -208.5 - Math.cos(ang) * r,
    );
    return out;
  }

  function syncConstellation(): void {
    const pts = cloudIp?.starPoints;
    const posAttr = veinGeo.attributes.position as THREE.BufferAttribute;
    if (pts && pts.parent && pts.geometry?.attributes?.position) {
      pts.updateWorldMatrix(true, false);
      const src = pts.geometry.attributes.position as THREE.BufferAttribute;
      const count = Math.min(VEIN_COUNT, src.count);
      for (let i = 0; i < count; i++) {
        tmpA.fromBufferAttribute(src, i).applyMatrix4(pts.matrixWorld);
        posAttr.setXYZ(i, tmpA.x, tmpA.y, tmpA.z);
        if (i === 4 && !sourceCaptured) {
          p0.copy(tmpA);
          sourceCaptured = true;
        }
      }
    } else if (!sourceCaptured) {
      for (let i = 0; i < VEIN_COUNT; i++) {
        const f = i / (VEIN_COUNT - 1) - 0.5;
        posAttr.setXYZ(i, f * 20.5, 35.6 - f * f * 8.0, -246.2);
      }
      p0.set(3.4, 34.9, -246.0);
      sourceCaptured = true;
    }
    posAttr.needsUpdate = true;
  }

  function writeRibbon(
    geo: THREE.BufferGeometry,
    evalFn: (u: number, out: THREE.Vector3) => THREE.Vector3,
    uHead: number,
    tailLen: number,
    halfWidthHead: number,
    cameraPos: THREE.Vector3,
    t: number,
    flutterAmp = 0.07,
  ): void {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const uStart = Math.max(0, uHead - tailLen);
    const segs = posAttr.count / 2 - 1;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const u = lerp(uStart, uHead, f);
      evalFn(u, tmpA);
      evalFn(Math.min(1, u + 0.012), tmpB);
      tmpTan.subVectors(tmpB, tmpA);
      if (tmpTan.lengthSq() < 1e-6) tmpTan.set(0, -1, 0);
      else tmpTan.normalize();
      tmpView.subVectors(cameraPos, tmpA).normalize();
      tmpSide.crossVectors(tmpTan, tmpView);
      if (tmpSide.lengthSq() < 1e-6) tmpSide.set(1, 0, 0);
      else tmpSide.normalize();
      const flutter = Math.sin(f * 10.0 - t * 6.5) * flutterAmp * (1 - f);
      const hw = halfWidthHead * (0.08 + 0.92 * Math.pow(f, 0.72));
      posAttr.setXYZ(
        i * 2 + 0,
        tmpA.x + tmpSide.x * (hw + flutter),
        tmpA.y + tmpSide.y * (hw + flutter),
        tmpA.z + tmpSide.z * (hw + flutter),
      );
      posAttr.setXYZ(
        i * 2 + 1,
        tmpA.x - tmpSide.x * (hw - flutter),
        tmpA.y - tmpSide.y * (hw - flutter),
        tmpA.z - tmpSide.z * (hw - flutter),
      );
    }
    posAttr.needsUpdate = true;
  }

  function reset(): void {
    sourceCaptured = false;
    impactStartTime = -1;
    root.visible = false;
  }

  function triggerImpact(t: number): void {
    impactStartTime = t;
  }

  function update({
    t,
    p,
    camera,
    show,
    saver,
    reduced,
    hasFeishu,
    sweepRadius,
  }: SummitStarfallUpdateOptions): void {
    if (!show || reduced) {
      root.visible = false;
      return;
    }
    root.visible = true;
    syncConstellation();

    // 1. Northern Seven Mansions star-vein charge pulse (92% -> 94.2%)
    const veinOp = smooth(p, 0.92, 0.925) * (1 - smooth(p, 0.938, 0.947));
    veinLine.visible = veinOp > 0.005;
    if (veinLine.visible) {
      veinMat.uniforms.uTime!.value = t;
      veinMat.uniforms.uPulse!.value = smooth(p, 0.92, 0.934);
      veinMat.uniforms.uOpacity!.value = veinOp * 0.72;
    }

    // 2. Volumetric 3D falling star + curved ribbon trail + drifting wake embers (92.3% -> 95.1%)
    const fallU = smooth(p, 0.923, 0.95);
    const starVis = smooth(p, 0.921, 0.927) * (1 - smooth(p, 0.9495, 0.9525));
    const showMeteor = starVis > 0.004 && p <= 0.954;
    ribbonMesh.visible = showMeteor;
    starHeadMesh.visible = showMeteor;
    emberPoints.visible = showMeteor && !saver;
    if (showMeteor) {
      evalArc(fallU, tmpA);
      starHeadMesh.position.copy(tmpA);
      starHeadMesh.quaternion.copy(camera.quaternion);
      const headScale = 0.75 + 0.55 * Math.sin(Math.PI * fallU) + smooth(fallU, 0.85, 1.0) * 0.45;
      starHeadMesh.scale.setScalar(headScale);
      starHeadMat.uniforms.uTime!.value = t;
      starHeadMat.uniforms.uOpacity!.value = starVis;
      starHeadMat.uniforms.uPinch!.value = smooth(fallU, 0.8, 1.0);

      writeRibbon(ribbonGeo, evalArc, fallU, saver ? 0.26 : 0.38, 0.42, camera.position, t, 0.06);
      ribbonMat.uniforms.uTime!.value = t;
      ribbonMat.uniforms.uOpacity!.value = starVis * 0.92;

      if (emberPoints.visible) {
        const ep = emberGeo.attributes.position as THREE.BufferAttribute;
        const el = emberGeo.attributes.aLife as THREE.BufferAttribute;
        for (let i = 0; i < EMBER_COUNT; i++) {
          const seed = (i * 0.6180339) % 1;
          const localAge = (t * 0.78 + seed) % 1;
          const uSample = Math.max(0, fallU - localAge * 0.38);
          evalArc(uSample, tmpA);
          const drift = localAge * 0.95;
          ep.setXYZ(
            i,
            tmpA.x + Math.sin(i * 4.7 + t * 2.1) * 0.35 * drift,
            tmpA.y - drift * 0.42 + Math.cos(i * 3.1 + t * 1.7) * 0.18,
            tmpA.z + Math.cos(i * 5.3 + t * 1.9) * 0.32 * drift,
          );
          el.setX(i, (1 - localAge) * smooth(fallU, 0.02, 0.16));
        }
        ep.needsUpdate = true;
        el.needsUpdate = true;
        emberMat.uniforms.uOpacity!.value = starVis * 0.88;
      }
    }

    // 3. Impact flash & slender light pillar at water surface (95.0% onward, real-time bloom!)
    if (p < 0.948) impactStartTime = -1;
    else if (p >= 0.95 && impactStartTime < 0) impactStartTime = t;
    const impactAge = impactStartTime >= 0 ? Math.max(0, t - impactStartTime) : 9.0;
    const impactFade = p >= 0.949 ? (1 - smooth(p, 0.962, 0.972)) * Math.exp(-impactAge * 1.15) : 0;
    impactMesh.visible = impactFade > 0.008 && impactAge < 2.6;
    if (impactMesh.visible) {
      impactMesh.quaternion.copy(camera.quaternion);
      impactMat.uniforms.uAge!.value = impactAge;
      impactMat.uniforms.uIntensity!.value = impactFade;
    }

    // 4. 84 Anti-gravity rising stardust motes across the ENTIRE 44m Sky-Mirror (95.0% -> 99.0%)
    const riseOp = smooth(p, 0.95, 0.955) * (1 - smooth(p, 0.986, 0.992) * 0.45);
    risePoints.visible = riseOp > 0.005;
    if (risePoints.visible) {
      riseGeo.setDrawRange(0, saver ? 36 : RISE_COUNT);
      riseMat.uniforms.uTime!.value = t;
      riseMat.uniforms.uOpacity!.value = riseOp * 0.88;
      riseMat.uniforms.uSweepR!.value = sweepRadius;
    }

    // 5. Graceful Feishu luminous ink-spirit ribbon gliding across the 44m pool (when unlocked)
    const fU = smooth(p, 0.952, 0.976);
    const fOp = hasFeishu && !saver ? smooth(p, 0.952, 0.957) * (1 - smooth(p, 0.971, 0.977)) : 0;
    feishuMesh.visible = fOp > 0.005;
    if (feishuMesh.visible) {
      writeRibbon(
        feishuGeo,
        (u, o) => evalFeishu(u, t, o),
        fU,
        0.24,
        0.24,
        camera.position,
        t,
        0.12,
      );
      feishuMat.uniforms.uTime!.value = t;
      feishuMat.uniforms.uOpacity!.value = fOp * 0.78;
    }
  }

  function dispose(): void {
    scene.remove(root);
    for (const g of [
      veinGeo,
      ribbonGeo,
      starHeadMesh.geometry,
      impactMesh.geometry,
      riseGeo,
      feishuGeo,
    ]) {
      g.dispose();
    }
    for (const m of [veinMat, ribbonMat, starHeadMat, impactMat, riseMat, feishuMat]) m.dispose();
  }

  return { root, triggerImpact, reset, update, dispose };
}
