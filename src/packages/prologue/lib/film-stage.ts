/**
 * Shared WebGL2 Anime Cinema × Dual-Slot Live 3D Stage.
 * Cuts 1–2: Layered Chinese anime key art + alpha foreground ink pine & golden petals
 * Cuts 3–5: Real-time Three.js 3D cuts (Zixiao Hall -> Xuanwu Golden Summit -> Xuanyue Landing)
 * Zero 2D photo sticker cutout — hands off live 3D frame 1:1 to Act 0 (p=0.00)!
 */

import * as THREE from 'three';
import { cinemaBarHeight, lens, ramp } from './edit-timeline';
import { fragmentShader, vertexShader } from './film-shader';
import type { PlateStore } from './plate-store';
import type {
  Cinema3DCutRenderer,
  CinemaLiveCutMode,
  CutState,
  PlateCell,
  PrologueEdit,
} from './types';

export interface FilmStageOptions {
  readonly renderer: THREE.WebGLRenderer | null;
  readonly media: PlateStore;
  readonly cinema3D?: Cinema3DCutRenderer | null;
  readonly reduced: boolean;
  readonly software: boolean;
  readonly gateLayer: HTMLElement;
  readonly onLoss?: () => void;
}

export interface FilmStage {
  readonly pointer: THREE.Vector2;
  render(cut: CutState, pos: number, time: number, dt: number, crossing?: number): void;
  resize(): void;
  homeDpr(): void;
  dispose(): void;
  canProject(): boolean;
  pulse(x: number, y: number): void;
}

interface FilmStageUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uPhotoA: THREE.IUniform<THREE.Texture>;
  uPhotoB: THREE.IUniform<THREE.Texture>;
  uFieldA: THREE.IUniform<THREE.Texture>;
  uFieldB: THREE.IUniform<THREE.Texture>;
  uLiveA: THREE.IUniform<THREE.Texture>;
  uLiveB: THREE.IUniform<THREE.Texture>;
  uFlow: THREE.IUniform<THREE.Texture>;
  uFgPine: THREE.IUniform<THREE.Texture>;
  uFgPetals: THREE.IUniform<THREE.Texture>;
  uCropA: THREE.IUniform<THREE.Vector4>;
  uCropB: THREE.IUniform<THREE.Vector4>;
  uTime: THREE.IUniform<number>;
  uAspect: THREE.IUniform<number>;
  uMix: THREE.IUniform<number>;
  uFrom: THREE.IUniform<number>;
  uTo: THREE.IUniform<number>;
  uUA: THREE.IUniform<number>;
  uUB: THREE.IUniform<number>;
  uExit: THREE.IUniform<number>;
  uBars: THREE.IUniform<number>;
  uHasLiveA: THREE.IUniform<number>;
  uHasLiveB: THREE.IUniform<number>;
  uCamera: THREE.IUniform<THREE.Vector2>;
  uSunA: THREE.IUniform<THREE.Vector2>;
  uSunB: THREE.IUniform<THREE.Vector2>;
  uGesture: THREE.IUniform<THREE.Vector4>;
}

interface FilmStageGpu {
  readonly scene: THREE.Scene;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: FilmStageUniforms;
  readonly neutral: THREE.DataTexture;
  readonly emptyAlpha: THREE.DataTexture;
  readonly camera: THREE.OrthographicCamera;
}

function resolveLiveCutMode(
  live3d: CinemaLiveCutMode | boolean | undefined,
): CinemaLiveCutMode | null {
  if (live3d === 'zixiao' || live3d === 'summit' || live3d === 'xuanyue') return live3d;
  if (live3d === true) return 'zixiao';
  return null;
}

export function createFilmStage({
  renderer,
  media,
  cinema3D = null,
  reduced,
  software,
  gateLayer,
  onLoss,
}: FilmStageOptions): FilmStage {
  const base = gateLayer.querySelector<HTMLElement>('.gate-peaks');
  const birds = gateLayer.querySelector<HTMLElement>('.gate-geese');
  const mist = gateLayer.querySelector<HTMLElement>('.portal-flash-veil');
  const arch = gateLayer.querySelector<HTMLElement>('.gate-arch-wrap');
  const poster = gateLayer.querySelector<HTMLElement>('.gate-print');
  const canvas = renderer?.domElement ?? null;
  const savedDpr = renderer?.getPixelRatio() ?? 1;
  const textures = new Map<HTMLImageElement, THREE.Texture>();

  let gpu: FilmStageGpu | null = null;
  let lost = false;
  let useGL = Boolean(renderer) && !reduced;
  let currentPrint: HTMLImageElement | null = null;
  let fallback = false;
  let slowFrames = 0;
  let maxPixels = software ? 630000 : 2810000;
  let ratio = 1;
  let lastBird = '';
  let cx = 0;
  let cy = 0;

  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(0.5, 0.72, 3, 0);

  function resize(): void {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost) return;
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Math.min(Math.sqrt(maxPixels / Math.max(1, w * h)), deviceDpr, 1.75);
    if (Math.abs(renderer.getPixelRatio() - dpr) > 0.01) {
      renderer.setPixelRatio(dpr);
    }
  }

  function homeDpr(): void {
    if (renderer && savedDpr !== renderer.getPixelRatio()) {
      renderer.setPixelRatio(savedDpr);
    }
  }

  function setup(): FilmStageGpu {
    const neutral = new THREE.DataTexture(new Uint8Array([95, 104, 0, 0]), 1, 1);
    neutral.needsUpdate = true;
    const emptyAlpha = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    emptyAlpha.needsUpdate = true;

    const uniforms: FilmStageUniforms = {
      uPhotoA: { value: neutral },
      uPhotoB: { value: neutral },
      uFieldA: { value: neutral },
      uFieldB: { value: neutral },
      uLiveA: { value: neutral },
      uLiveB: { value: neutral },
      uFlow: { value: neutral },
      uFgPine: { value: emptyAlpha },
      uFgPetals: { value: emptyAlpha },
      uCropA: { value: new THREE.Vector4() },
      uCropB: { value: new THREE.Vector4() },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uMix: { value: 0 },
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uUA: { value: 0 },
      uUB: { value: 0 },
      uExit: { value: 0 },
      uBars: { value: 0 },
      uHasLiveA: { value: 0 },
      uHasLiveB: { value: 0 },
      uCamera: { value: new THREE.Vector2() },
      uSunA: { value: new THREE.Vector2(0.82, 0.22) },
      uSunB: { value: new THREE.Vector2(0.67, 0.37) },
      uGesture: { value: pulse },
    };

    const material = new THREE.ShaderMaterial({
      name: 'WudangAnimeCinema3DPrint',
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);

    const created: FilmStageGpu = {
      scene,
      mesh,
      material,
      uniforms,
      neutral,
      emptyAlpha,
      camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    };
    gpu = created;
    return created;
  }

  function texture(
    activeGpu: FilmStageGpu,
    img: HTMLImageElement | null,
    repeat = false,
  ): THREE.Texture {
    if (!img) return activeGpu.neutral;
    const cached = textures.get(img);
    if (cached) return cached;
    const tx = new THREE.Texture(img);
    tx.flipY = false;
    tx.minFilter = THREE.LinearFilter;
    tx.magFilter = THREE.LinearFilter;
    tx.generateMipmaps = false;
    if (repeat) {
      tx.wrapS = THREE.RepeatWrapping;
      tx.wrapT = THREE.RepeatWrapping;
    }
    tx.needsUpdate = true;
    textures.set(img, tx);
    return tx;
  }

  function bindShot(
    activeGpu: FilmStageGpu,
    suffix: 'A' | 'B',
    slot: 0 | 1,
    idx: number,
    shotU: number,
    edit: PrologueEdit,
    frame: number,
    time: number,
    dt: number,
    crossing: number,
  ): number {
    const u = activeGpu.uniforms;
    const shot = idx >= 0 ? edit.shots[idx] : undefined;
    const sun = shot?.sun ?? [0.75, 0.25];
    const sunUniform = suffix === 'A' ? u.uSunA : u.uSunB;
    const liveUniform = suffix === 'A' ? u.uLiveA : u.uLiveB;
    const hasLiveUniform = suffix === 'A' ? u.uHasLiveA : u.uHasLiveB;
    const photoUniform = suffix === 'A' ? u.uPhotoA : u.uPhotoB;
    const fieldUniform = suffix === 'A' ? u.uFieldA : u.uFieldB;
    const cropUniform = suffix === 'A' ? u.uCropA : u.uCropB;

    sunUniform.value.set(sun[0], sun[1]);

    const liveMode = resolveLiveCutMode(shot?.live3d);
    if (liveMode && cinema3D) {
      // For Cut 5 (Xuanyue Landing), glide continuously across both tail frames and crossing 0..1 -> 1:1 p=0.00!
      const liveU = liveMode === 'xuanyue' ? Math.min(1, shotU * 0.42 + crossing * 0.58) : shotU;
      const liveTex = cinema3D.renderCut({ slot, mode: liveMode, u: liveU, t: time, dt });
      if (liveTex) {
        liveUniform.value = liveTex;
        hasLiveUniform.value = 1.0;
        photoUniform.value = activeGpu.neutral;
        fieldUniform.value = activeGpu.neutral;
        cropUniform.value.set(0, 0, 1, 1);
        return idx;
      }
    }

    liveUniform.value = activeGpu.neutral;
    hasLiveUniform.value = 0.0;
    const fallbackIdx = shot?.live3d ? 0 : idx;
    const cell = media.get(fallbackIdx);
    const fallbackShot = fallbackIdx >= 0 ? edit.shots[fallbackIdx] : undefined;
    if (!cell || !cell.img || !fallbackShot) {
      photoUniform.value = activeGpu.neutral;
      fieldUniform.value = activeGpu.neutral;
      cropUniform.value.set(0, 0, 1, 1);
      return fallbackIdx;
    }

    const { img, map, tall } = cell;
    const plateAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const crop = lens(fallbackShot, frame, ratio, plateAspect, tall);
    photoUniform.value = texture(activeGpu, img);
    fieldUniform.value = texture(activeGpu, map);
    cropUniform.value.set(crop[0], crop[1], crop[2], crop[3]);
    return fallbackIdx;
  }

  function paint(cut: CutState, pos: number, time: number, dt: number, crossing: number): void {
    const edit = media.getEdit();
    if (!edit || !renderer) return;
    const activeGpu = gpu ?? setup();
    const u = activeGpu.uniforms;

    const fromId = bindShot(activeGpu, 'A', 0, cut.a, cut.uA, edit, cut.frame, time, dt, crossing);
    let toId = -1;
    if (cut.b >= 0) {
      toId = bindShot(activeGpu, 'B', 1, cut.b, cut.uB, edit, cut.frame, time, dt, crossing);
    } else {
      u.uLiveB.value = activeGpu.neutral;
      u.uHasLiveB.value = 0.0;
    }

    u.uFrom.value = fromId;
    u.uTo.value = toId;
    u.uMix.value = cut.b >= 0 ? cut.blend : 0;
    u.uUA.value = cut.uA;
    u.uUB.value = cut.uB;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(
      0.011 * Math.sin(time * 0.48) - 0.032 * cx,
      0.005 * Math.cos(0.64 * time) - 0.02 * cy,
    );
    u.uFlow.value = texture(activeGpu, media.layer('breath'), true);
    const fgPineImg = media.layer('fgPine');
    const fgPetalsImg = media.layer('fgPetals');
    u.uFgPine.value = fgPineImg ? texture(activeGpu, fgPineImg) : activeGpu.emptyAlpha;
    u.uFgPetals.value = fgPetalsImg ? texture(activeGpu, fgPetalsImg) : activeGpu.emptyAlpha;
    u.uExit.value = crossing;
    u.uBars.value = cinemaBarHeight(pos, ratio, crossing, reduced);

    const debug = renderer.debug;
    const previous = debug.onShaderError;
    let failed = false;
    try {
      debug.onShaderError = (gl, program, vertex, fragment) => {
        failed = true;
        previous?.(gl, program, vertex, fragment);
      };
      renderer.setRenderTarget(null);
      renderer.render(activeGpu.scene, activeGpu.camera);
    } finally {
      debug.onShaderError = previous;
    }
    if (failed) throw new Error('Anime cinema 3D shader unavailable');
  }

  function print(cut: CutState, crossing: number): void {
    const edit = media.getEdit();
    if (!edit) return;
    const idxA = cut.a >= 2 ? 0 : cut.a;
    const idxB = cut.b >= 2 ? 0 : cut.b;
    const a = media.get(idxA);
    const b = idxB >= 0 ? media.get(idxB) : null;

    const positionPlate = (pic: PlateCell | null, index: number, alpha: number): void => {
      const shot = index >= 0 ? edit.shots[index] : undefined;
      if (!pic || !pic.img || !shot) return;
      const { img, tall } = pic;
      const plateAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const [x, y, w, h] = lens(shot, cut.frame, ratio, plateAspect, tall, reduced);
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate3d(${(-100 * x) / w}%,${(-100 * y) / h}%,0) scale(${1 / w},${1 / h})`;
      img.style.opacity = String(alpha);
    };

    if (base) {
      const existingIncoming = base.querySelector('.gate-incoming');
      if ((a?.img ?? null) !== currentPrint || (b?.img ?? null) !== existingIncoming) {
        for (const el of base.querySelectorAll('.gate-still')) {
          el.remove();
        }
        if (a?.img) {
          a.img.className = 'gate-still';
          base.append(a.img);
        }
        if (b?.img) {
          b.img.className = 'gate-still gate-incoming';
          base.append(b.img);
        }
        currentPrint = a?.img ?? null;
      }
    }

    positionPlate(a, idxA, 1);
    positionPlate(b, idxB, cut.blend);

    if (!a && !reduced && poster) {
      poster.style.transform = `scale(1.038) translate3d(${cx * -0.76}%,${cy * -0.58}%,0)`;
    }

    if (arch) arch.style.opacity = '0';
    if (mist) {
      mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.72);
    }
    gateLayer.style.opacity = String(1 - ramp(0.06, 0.96, crossing));
  }

  function contactPrint(): void {
    gateLayer.classList.remove('has-film');
    fallback = true;
    useGL = false;
  }

  function render(cut: CutState, pos: number, time: number, dt: number, crossing = 0): void {
    if (birds) {
      const bird = (1 - ramp(0.28, 0.56, pos)).toFixed(3);
      if (bird !== lastBird) {
        birds.style.opacity = bird;
        lastBird = bird;
      }
      if (reduced) birds.style.opacity = '0';
    }

    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 5);
    cx += (pointer.x - cx) * damp;
    cy += (pointer.y - cy) * damp;
    pulse.z += dt;

    if (useGL && cut.a >= 0 && !lost) {
      if (crossing === 0 && maxPixels > 320000 && dt > 0.061 && ++slowFrames >= 9) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * 0.57);
        resize();
      } else if (dt < 0.044) {
        slowFrames = Math.max(0, slowFrames - 1);
      }
      try {
        paint(cut, pos, time, dt, crossing);
        if (fallback || !gateLayer.classList.contains('has-film')) {
          fallback = false;
          gateLayer.style.opacity = '';
          gateLayer.classList.add('has-film');
        }
        return;
      } catch (error: unknown) {
        console.warn('[序] 使用平面画幅', error);
        contactPrint();
      }
    }

    print(cut, crossing);
  }

  function contextLost(): void {
    lost = true;
    contactPrint();
    onLoss?.();
  }

  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', contextLost);
  }
  gateLayer.hidden = false;
  gateLayer.style.opacity = '';
  gateLayer.classList.add('projecting');
  resize();

  function dispose(): void {
    if (canvas && typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('webglcontextlost', contextLost);
    }
    gateLayer.hidden = true;
    gateLayer.classList.remove('projecting', 'has-film');
    gateLayer.style.opacity = '';
    if (birds) birds.style.opacity = '';
    if (mist) mist.style.opacity = '0';
    if (arch) {
      arch.replaceChildren();
      arch.style.opacity = '';
    }
    if (base) {
      for (const el of base.querySelectorAll('.gate-still')) {
        el.remove();
      }
    }
    for (const tx of textures.values()) tx.dispose();
    textures.clear();
    gpu?.neutral.dispose();
    gpu?.emptyAlpha.dispose();
    gpu?.material.dispose();
    gpu?.mesh.geometry.dispose();
    gpu = null;
    cinema3D?.dispose();
    homeDpr();
  }

  return {
    pointer,
    render,
    resize,
    homeDpr,
    dispose,
    canProject: () => useGL && !lost,
    pulse(x: number, y: number): void {
      pulse.set(x, y, 0.001, 0.96);
    },
  };
}
