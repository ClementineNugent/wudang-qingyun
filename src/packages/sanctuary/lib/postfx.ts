import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export interface SanctuaryPostFxOptions {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly isMobile?: boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly curDpr?: number;
}

export type SanctuaryCineUniforms = {
  tDiffuse: THREE.IUniform<THREE.Texture>;
  uTime: THREE.IUniform<number>;
  uPortalMist: THREE.IUniform<number>;
  uInspectVig: THREE.IUniform<number>;
};

export interface SanctuaryCinePass {
  readonly uniforms: SanctuaryCineUniforms;
}

export interface SanctuaryPostFx {
  readonly composer: null;
  readonly composerTarget: THREE.WebGLRenderTarget | null;
  readonly cinePass: SanctuaryCinePass | null;
  renderOne3DFrame(): void;
  resize(w: number, h: number): void;
  setPixelRatio(dpr: number): void;
  dispose(): void;
}

/**
 * Single-Target 4x MSAA Half-Float Post-Processing Pipeline.
 * Fuses ACESFilmic tone-mapping + sRGB OETF + cinematic mist/vignette/grain into 1 fullscreen pass
 * (eliminates EffectComposer's duplicate 4x MSAA HalfFloat target & redundant OutputPass resolve blit).
 */
export function createSanctuaryPostFx({
  renderer,
  scene,
  camera,
  isMobile = false,
  isSoftwareWebGL = false,
  curDpr = 1,
}: SanctuaryPostFxOptions): SanctuaryPostFx {
  let composerTarget: THREE.WebGLRenderTarget | null = null;
  let cineMat: THREE.ShaderMaterial | null = null;
  let fsQuad: FullScreenQuad | null = null;
  let cinePass: SanctuaryCinePass | null = null;
  let activeDpr = curDpr || 1;

  const viewportWidth = (): number => (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const viewportHeight = (): number => (typeof window !== 'undefined' ? window.innerHeight : 720);

  if (!isMobile && !isSoftwareWebGL) {
    const hasHalfFloatRT = Boolean(
      renderer.extensions?.has?.('EXT_color_buffer_half_float') ||
      renderer.extensions?.has?.('EXT_color_buffer_float'),
    );
    composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(viewportWidth() * activeDpr)),
      Math.max(1, Math.floor(viewportHeight() * activeDpr)),
      {
        type: hasHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      },
    );

    const uniforms: SanctuaryCineUniforms = {
      tDiffuse: { value: composerTarget.texture },
      uTime: { value: 0 },
      uPortalMist: { value: 0 },
      uInspectVig: { value: 0 },
    };

    cineMat = new THREE.ShaderMaterial({
      toneMapped: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uPortalMist;
        uniform float uInspectVig;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 col = gl_FragColor.rgb;
          vec2 c = vUv - 0.5;
          float r2 = dot(c, c);

          if (uPortalMist > 0.005) {
            float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.06, 0.45, r2));
            col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.28));
          }

          float vigAmt = 0.055 + 0.14 * uInspectVig;
          float vig = 1.0 - smoothstep(0.32, 0.86, r2) * vigAmt;
          col *= vig;

          float gt = floor(uTime * 18.0);
          float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.0055;
          col += vec3(gr);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });
    fsQuad = new FullScreenQuad(cineMat);
    cinePass = { uniforms };
  }

  return {
    composer: null,
    composerTarget,
    cinePass,
    renderOne3DFrame() {
      if (composerTarget && fsQuad) {
        renderer.setRenderTarget(composerTarget);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsQuad.render(renderer);
      } else {
        renderer.render(scene, camera);
      }
    },
    resize(w: number, h: number) {
      if (composerTarget) {
        composerTarget.setSize(
          Math.max(1, Math.floor(w * activeDpr)),
          Math.max(1, Math.floor(h * activeDpr)),
        );
      }
    },
    setPixelRatio(dpr: number) {
      activeDpr = dpr || 1;
      if (composerTarget) {
        composerTarget.setSize(
          Math.max(1, Math.floor(viewportWidth() * activeDpr)),
          Math.max(1, Math.floor(viewportHeight() * activeDpr)),
        );
      }
    },
    dispose() {
      fsQuad?.dispose();
      cineMat?.dispose();
      composerTarget?.dispose();
    },
  };
}
