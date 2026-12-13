/**
 * Shared WebGL2 Anime Cinema × Live 3D Stage.
 * Renders original 2.5D layered anime key art, foreground alpha ink-pine & golden petals,
 * live real-time Three.js 3D Zixiao Hall fly-through cut, 2.39:1 anamorphic letterbox bars,
 * and seamless framebuffer crossing into the live 3D 180m Xuanyue mirror pool.
 */

import * as THREE from 'three';
import { cinemaBarHeight, gatePose, lens, ramp } from './edit-timeline';
import { fragmentShader, vertexShader } from './film-shader';
import type { PlateStore } from './plate-store';
import type { Cinema3DCutRenderer, CutState, GatePose, PlateCell, PrologueEdit } from './types';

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
  capture(): void;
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
  uFlow: THREE.IUniform<THREE.Texture>;
  uGate: THREE.IUniform<THREE.Texture>;
  uWorld: THREE.IUniform<THREE.Texture>;
  uLive3D: THREE.IUniform<THREE.Texture>;
  uFgPine: THREE.IUniform<THREE.Texture>;
  uFgPetals: THREE.IUniform<THREE.Texture>;
  uCropA: THREE.IUniform<THREE.Vector4>;
  uCropB: THREE.IUniform<THREE.Vector4>;
  uArch: THREE.IUniform<THREE.Vector4>;
  uTime: THREE.IUniform<number>;
  uAspect: THREE.IUniform<number>;
  uMix: THREE.IUniform<number>;
  uFrom: THREE.IUniform<number>;
  uTo: THREE.IUniform<number>;
  uUA: THREE.IUniform<number>;
  uUB: THREE.IUniform<number>;
  uExit: THREE.IUniform<number>;
  uReveal: THREE.IUniform<number>;
  uBars: THREE.IUniform<number>;
  uHasLive: THREE.IUniform<number>;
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
  let snap: THREE.FramebufferTexture | null = null;
  let lost = false;
  let useGL = Boolean(renderer) && !reduced;
  let currentPrint: HTMLImageElement | null = null;
  let fallback = false;
  let slowFrames = 0;
  let maxPixels = software ? 630000 : 2810000;
  let ratio = 1;
  let lastBird = '';
  let lastArch: HTMLImageElement | null = null;
  let cx = 0;
  let cy = 0;

  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(0.5, 0.72, 3, 0);

  function resize(): void {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost || snap) return;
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
      uFlow: { value: neutral },
      uGate: { value: neutral },
      uWorld: { value: neutral },
      uLive3D: { value: neutral },
      uFgPine: { value: emptyAlpha },
      uFgPetals: { value: emptyAlpha },
      uCropA: { value: new THREE.Vector4() },
      uCropB: { value: new THREE.Vector4() },
      uArch: { value: new THREE.Vector4() },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uMix: { value: 0 },
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uUA: { value: 0 },
      uUB: { value: 0 },
      uExit: { value: 0 },
      uReveal: { value: 0 },
      uBars: { value: 0 },
      uHasLive: { value: 0 },
      uCamera: { value: new THREE.Vector2() },
      uSunA: { value: new THREE.Vector2(0.82, 0.22) },
      uSunB: { value: new THREE.Vector2(0.67, 0.37) },
      uGesture: { value: pulse },
    };

    const material = new THREE.ShaderMaterial({
      name: 'WudangAnimeCinemaPrint',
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

  function bindShotSlot(
    activeGpu: FilmStageGpu,
    slot: 'A' | 'B',
    index: number,
    cell: PlateCell | null,
    edit: PrologueEdit,
    frame: number,
  ): void {
    const u = activeGpu.uniforms;
    const shot = index >= 0 ? edit.shots[index] : undefined;
    const sun = shot?.sun ?? [0.75, 0.25];
    const sunUniform = slot === 'A' ? u.uSunA : u.uSunB;
    const photoUniform = slot === 'A' ? u.uPhotoA : u.uPhotoB;
    const fieldUniform = slot === 'A' ? u.uFieldA : u.uFieldB;
    const cropUniform = slot === 'A' ? u.uCropA : u.uCropB;

    sunUniform.value.set(sun[0], sun[1]);
    if (!shot || !cell || cell.live3d || !cell.img) {
      photoUniform.value = activeGpu.neutral;
      fieldUniform.value = activeGpu.neutral;
      cropUniform.value.set(0, 0, 1, 1);
      return;
    }
    const { img, map, tall } = cell;
    const plateAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const crop = lens(shot, frame, ratio, plateAspect, tall);
    photoUniform.value = texture(activeGpu, img);
    fieldUniform.value = texture(activeGpu, map);
    cropUniform.value.set(crop[0], crop[1], crop[2], crop[3]);
  }

  function paint(
    cut: CutState,
    pose: GatePose,
    pos: number,
    time: number,
    dt: number,
    crossing: number,
  ): void {
    const edit = media.getEdit();
    if (!edit || !renderer) return;
    const activeGpu = gpu ?? setup();
    const u = activeGpu.uniforms;

    // Render Live Real-Time 3D Zixiao Hall Fly-Through Cut whenever shot 2 is active (outgoing or incoming)
    const needLive3D = cut.a === 2 || (cut.b === 2 && cut.blend > 0.001);
    let liveTex: THREE.Texture | null = null;
    if (needLive3D && cinema3D && !snap) {
      const liveU = cut.a === 2 ? cut.uA : cut.uB;
      liveTex = cinema3D.renderCut({ u: liveU, t: time, dt });
    }
    u.uLive3D.value = liveTex ?? activeGpu.neutral;
    u.uHasLive.value = liveTex ? 1.0 : 0.0;

    // Fallback to anime-peaks plate cleanly if live3D unavailable
    const resolvedA = cut.a === 2 && !liveTex ? 0 : cut.a;
    const cellA = media.get(resolvedA);
    bindShotSlot(activeGpu, 'A', resolvedA, cellA, edit, cut.frame);

    const resolvedB = cut.b === 2 && !liveTex ? 0 : cut.b;
    if (cut.b >= 0) {
      const cellB = media.get(resolvedB);
      bindShotSlot(activeGpu, 'B', resolvedB, cellB, edit, cut.frame);
    }

    u.uFrom.value = resolvedA;
    u.uTo.value = resolvedB;
    u.uMix.value = cut.blend;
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
    u.uArch.value.set(pose.w, pose.h, pose.footing, pose.arrive);
    u.uGate.value = texture(activeGpu, media.layer('gate'));
    u.uWorld.value = snap ?? activeGpu.neutral;
    u.uExit.value = snap ? crossing : 0;
    u.uReveal.value = Math.sin(Math.PI * crossing);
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
    if (failed) throw new Error('Anime cinema shader unavailable');
  }

  function mountArch(): void {
    if (!arch) return;
    const gate = media.layer('gate');
    if (!gate || gate === lastArch) return;
    arch.replaceChildren(gate, gate.cloneNode(false));
    lastArch = gate;
  }

  function print(cut: CutState, pose: GatePose, crossing: number): void {
    const edit = media.getEdit();
    if (!edit) return;
    const idxA = cut.a === 2 ? 0 : cut.a;
    const idxB = cut.b === 2 ? 0 : cut.b;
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

    const mirror = cut.a === 4 ? 1 : cut.b === 4 ? cut.blend : 0;
    if (arch) {
      arch.style.opacity = String(pose.arrive * mirror);
      if (mirror > 0) {
        mountArch();
        const children = Array.from(arch.children);
        for (let i = 0; i < children.length; i++) {
          const image = children[i];
          if (!(image instanceof HTMLElement)) continue;
          image.style.height = `${pose.h * 100}%`;
          image.style.top = `${(pose.footing - (i === 0 ? pose.h : 0)) * 100}%`;
          image.style.width = `${pose.w * 100}%`;
        }
      }
    }

    if (mist) {
      mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.83);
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

    const pose = gatePose(pos, ratio, crossing, reduced);
    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 5);
    cx += (pointer.x - cx) * damp;
    cy += (pointer.y - cy) * damp;
    pulse.z += dt;

    if (useGL && cut.a >= 0 && !lost) {
      if (!snap && maxPixels > 320000 && dt > 0.061 && ++slowFrames >= 9) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * 0.57);
        resize();
      } else if (dt < 0.044) {
        slowFrames = Math.max(0, slowFrames - 1);
      }
      try {
        paint(cut, pose, pos, time, dt, crossing);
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

    print(cut, pose, crossing);
  }

  function capture(): void {
    if (!useGL || !gpu || !renderer || lost) return;
    try {
      renderer.setRenderTarget(null);
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      snap = new THREE.FramebufferTexture(Math.max(1, size.x), Math.max(1, size.y));
      snap.minFilter = THREE.LinearFilter;
      snap.magFilter = THREE.LinearFilter;
      renderer.copyFramebufferToTexture(snap);
    } catch {
      contactPrint();
    }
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
    snap?.dispose();
    snap = null;
    cinema3D?.dispose();
    homeDpr();
  }

  return {
    pointer,
    render,
    resize,
    capture,
    homeDpr,
    dispose,
    canProject: () => useGL && !lost,
    pulse(x: number, y: number): void {
      pulse.set(x, y, 0.001, 0.96);
    },
  };
}
