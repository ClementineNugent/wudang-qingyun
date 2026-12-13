import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DISSOLVE_START,
  HEAD_FRAMES,
  MANIFEST_URL,
  MAX_POS,
  PROLOGUE_AUDIO_CUES,
  cinemaBarHeight,
  createCinema3DCutRenderer,
  createPrologueDirector,
  cutAt,
  gatePose,
  lens,
  readEdit,
  sampleCinema3DCutCurve,
  type LiveCutPort,
  type PrologueAudioPort,
  type PrologueEdit,
} from '../index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(HERE, '../../../../public/real_v7/prologue_mix/manifest.json');

function loadRealManifestJson(): unknown {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as unknown;
}

function createMockAudioPort(): {
  port: PrologueAudioPort;
  calls: string[];
} {
  const calls: string[] = [];
  const port: PrologueAudioPort = {
    buffers: { bell: {}, qing: {} },
    loops: {},
    unlockFromGesture: vi.fn(() => {
      calls.push('unlockFromGesture');
    }),
    loadBuffer: vi.fn((key: string) => {
      calls.push(`loadBuffer:${key}`);
      return Promise.resolve(null);
    }),
    startPrologue: vi.fn((opts) => {
      calls.push(`startPrologue:${String(opts.withSound)}`);
      return Promise.resolve();
    }),
    ensurePrologueWind: vi.fn(() => {
      calls.push('ensurePrologueWind');
      return Promise.resolve();
    }),
    updatePrologueMix: vi.fn((pos) => {
      calls.push(`updatePrologueMix:${pos.toFixed(2)}`);
    }),
    endPrologue: vi.fn((opts) => {
      calls.push(`endPrologue:${String(opts.keepStream)}`);
    }),
    setSoundEnabled: vi.fn((on) => {
      calls.push(`setSoundEnabled:${String(on)}`);
      return Promise.resolve(on);
    }),
    stopLoop: vi.fn((key) => {
      calls.push(`stopLoop:${key}`);
    }),
    playTempleBell: vi.fn(() => {
      calls.push('playTempleBell');
    }),
    playSilkWindSwish: vi.fn(() => {
      calls.push('playSilkWindSwish');
    }),
    playDaoistQing: vi.fn(() => {
      calls.push('playDaoistQing');
    }),
    playZixiaoRevealChord: vi.fn(() => {
      calls.push('playZixiaoRevealChord');
    }),
    playSummitCloudBreakClimax: vi.fn(() => {
      calls.push('playSummitCloudBreakClimax');
    }),
    playCelestialSubBreath: vi.fn(() => {
      calls.push('playCelestialSubBreath');
    }),
    playWaterDropChime: vi.fn(() => {
      calls.push('playWaterDropChime');
    }),
  };
  return { port, calls };
}

describe('@wudang/prologue public contract', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('manifest constants & readEdit', () => {
    it('exposes canonical prologue timing constants without ?v= cache busting', () => {
      expect(MANIFEST_URL).toBe('/real_v7/prologue_mix/manifest.json');
      expect(MANIFEST_URL).not.toContain('?v=');
      expect(DISSOLVE_START).toBe(3);
      expect(MAX_POS).toBe(3.45);
      expect(HEAD_FRAMES).toBe(48);
      expect(PROLOGUE_AUDIO_CUES).toEqual({
        bell_open: 0.09,
        wipe_master: 0.72,
        qi_arc: 1.08,
        zixiao_3d: 1.48,
        summit_climax: 2.2,
        mirror_drop: 2.66,
        gate_qing: 2.78,
      });
    });

    it('parses the real public/real_v7/prologue_mix/manifest.json cleanly', () => {
      const raw = loadRealManifestJson();
      const edit = readEdit(raw);
      expect(edit).not.toBeNull();
      if (!edit) return;

      expect(edit.mode).toBe('anime-cinema-3d');
      expect(edit.fps).toBe(24);
      expect(edit.timelineFrames).toBe(480);
      expect(edit.duration).toBe(20);
      expect(edit.handoffSeconds).toBe(2.7);
      expect(edit.chapters).toHaveLength(4);
      expect(edit.chapters.map((c) => c.id)).toEqual(['peaks', 'master', 'zixiao', 'summit']);
      expect(edit.shots).toHaveLength(5);
      expect(edit.shots.map((s) => s.id)).toEqual([
        'anime_peaks',
        'anime_master',
        'live_zixiao_3d',
        'anime_summit',
        'anime_mirror',
      ]);
      expect(edit.shots[2]?.live3d).toBe(true);
      expect(edit.layers.gate.src).toBe('/real_v7/prologue_mix/xuanyue.webp');
      expect(edit.layers.breath.src).toBe('/real_v7/prologue_mix/breath.webp');
      expect(edit.layers.fgPine.src).toBe('/real_v7/prologue_mix/anime-fg-pine.webp');
      expect(edit.layers.fgPetals.src).toBe('/real_v7/prologue_mix/anime-fg-petals.webp');
    });

    it('rejects malformed manifests or non-local asset URLs', () => {
      const raw = loadRealManifestJson() as Record<string, unknown>;
      expect(readEdit(null)).toBeNull();
      expect(readEdit({ ...raw, mode: 'other' })).toBeNull();
      expect(readEdit({ ...raw, chapters: [] })).toBeNull();

      const badLayers = {
        ...(raw.layers as Record<string, unknown>),
        gate: { src: 'https://evil.example/gate.webp' },
      };
      expect(readEdit({ ...raw, layers: badLayers })).toBeNull();
    });
  });

  describe('cutAt, lens, gatePose, and cinemaBarHeight', () => {
    const edit = readEdit(loadRealManifestJson()) as PrologueEdit;

    it('resolves cuts across all 5 shots including transitions, reduced motion, and unloaded-plate fallbacks', () => {
      // Shot 0: anime_peaks
      const s0 = cutAt(edit, 0.0);
      expect(s0).toMatchObject({ a: 0, b: -1, primary: 0, blend: 0, chapter: 0 });

      // Cut 0 -> 1 overlap at pos = 0.8 (frame = 128, overlap 114..134)
      const s01 = cutAt(edit, 0.8);
      expect(s01.a).toBe(0);
      expect(s01.b).toBe(1);
      expect(s01.primary).toBe(1);
      expect(s01.blend).toBeCloseTo(14 / 21, 5);

      // Reduced motion snaps transition blend to 0 or 1
      const s01Reduced = cutAt(edit, 0.8, () => true, true);
      expect(s01Reduced.blend).toBe(1);
      expect(s01Reduced.primary).toBe(1);

      // Fallback when Shot 1 plate isn't loaded yet: holds Shot 0 cleanly
      const s01Unloaded = cutAt(edit, 0.8, (idx) => idx !== 1);
      expect(s01Unloaded).toMatchObject({ a: 0, b: -1, primary: 0, blend: 0 });

      // Shot 2: live_zixiao_3d stays active even if all 2D plates report unloaded
      const s2LiveOnly = cutAt(edit, 1.6, () => false);
      expect(s2LiveOnly).toMatchObject({ a: 2, b: -1, primary: 2, blend: 0, chapter: 2 });

      // Shot 3: anime_summit
      const s3 = cutAt(edit, 2.4);
      expect(s3).toMatchObject({ a: 3, b: -1, primary: 3, blend: 0, chapter: 3 });

      // Shot 4: anime_mirror
      const s4 = cutAt(edit, 2.85);
      expect(s4).toMatchObject({ a: 4, b: -1, primary: 4, blend: 0, chapter: 3 });
    });

    it('computes speed-ramped lens crops across landscape, portrait, live3d, and reduced motion', () => {
      const liveShot = edit.shots[2]!;
      expect(lens(liveShot, 280, 16 / 9, 16 / 9, false)).toEqual([0, 0, 1, 1]);

      const peaksShot = edit.shots[0]!;
      const startCrop = lens(peaksShot, 0, 16 / 9, 16 / 9, false, false);
      const endCrop = lens(peaksShot, 134, 16 / 9, 16 / 9, false, false);
      expect(startCrop[2]).toBeCloseTo(1 / 1.03, 4);
      expect(endCrop[2]).toBeCloseTo(1 / 1.3, 4);
      expect(endCrop[2]).toBeLessThan(startCrop[2]);

      const verticalCrop = lens(peaksShot, 67, 9 / 16, 9 / 16, true, false);
      expect(verticalCrop.every(Number.isFinite)).toBe(true);
      expect(verticalCrop[2]).toBeGreaterThan(0);
      expect(verticalCrop[3]).toBeGreaterThan(0);

      const reducedCrop = lens(peaksShot, 100, 16 / 9, 16 / 9, false, true);
      expect(reducedCrop[2]).toBeCloseTo(1 / 1.03, 5);
    });

    it('computes Xuanyue gatePose across arrival, aperture opening, crossing scale, and reduced motion', () => {
      const preArrival = gatePose(2.5, 16 / 9, 0, false);
      const midArrival = gatePose(2.74, 16 / 9, 0, false);
      const atGate = gatePose(3.0, 16 / 9, 0, false);
      const midCrossing = gatePose(3.2, 16 / 9, 0.5, false);
      const fullCrossing = gatePose(3.45, 16 / 9, 1, false);

      expect(preArrival.arrive).toBe(0);
      expect(midArrival.arrive).toBeGreaterThan(0);
      expect(midArrival.arrive).toBeLessThan(1);
      expect(atGate.arrive).toBe(1);
      expect(midCrossing.h).toBeGreaterThan(atGate.h);
      expect(fullCrossing.h).toBeGreaterThan(midCrossing.h * 3);
      expect(fullCrossing.w).toBeCloseTo((fullCrossing.h * (1160 / 960)) / (16 / 9), 5);

      const reducedPose = gatePose(2.5, 16 / 9, 1, true);
      expect(reducedPose.arrive).toBe(1);
      expect(reducedPose.h).toBeCloseTo(0.49 * (1 + 0.44 * 0.62), 5);
    });

    it('computes 2.39:1 cinema letterbox height entering on Shot 1 and retracting on crossing', () => {
      expect(cinemaBarHeight(0, 16 / 9, 0, false)).toBe(0);
      const fullBar = cinemaBarHeight(1.0, 16 / 9, 0, false);
      expect(fullBar).toBeGreaterThan(0.055);
      expect(fullBar).toBeLessThanOrEqual(0.108);

      const ultraWideBar = cinemaBarHeight(1.0, 2.5, 0, false);
      expect(ultraWideBar).toBeCloseTo(0.048, 5);

      expect(cinemaBarHeight(3.45, 16 / 9, 1, false)).toBe(0);
      expect(cinemaBarHeight(1.0, 16 / 9, 0, true)).toBe(0);
    });
  });

  describe('createPrologueDirector headless lifecycle', () => {
    it('supports getState, preloadPass1, setSound, skip, and dispose cleanly without DOM or GL', async () => {
      const rawManifest = loadRealManifestJson();
      globalThis.fetch = vi.fn(async () => ({
        ok: true,
        json: async () => rawManifest,
      })) as unknown as typeof fetch;

      const { port, calls } = createMockAudioPort();
      const onSoundChange = vi.fn();
      const onReveal3D = vi.fn();
      const onComplete = vi.fn();

      const director = createPrologueDirector({
        audioPort: port,
        manifestUrl: MANIFEST_URL,
        onSoundChange,
        onReveal3D,
        onComplete,
      });

      const initial = director.getState();
      expect(initial.active).toBe(false);
      expect(initial.headReady).toBe(false);
      expect(initial.pos).toBe(0);
      expect(initial.soundOn).toBe(false);

      await director.preloadPass1();
      const afterPreload = director.getState();
      expect(afterPreload.headReady).toBe(true);
      expect(afterPreload.loadedFrames).toBe(HEAD_FRAMES);
      expect(afterPreload.totalShots).toBe(5);
      expect(afterPreload.loadedShots).toBe(1); // Shot 2 live3d is immediately available

      director.setSound(true);
      expect(director.getState().soundOn).toBe(true);
      expect(onSoundChange).toHaveBeenCalledWith(true);

      // No-op skip when inactive does not throw or fire completion prematurely
      director.skip();
      expect(onComplete).not.toHaveBeenCalled();

      // Calling play() without DOM gateLayer exits gracefully via finish()
      await director.play({ withSound: true });
      expect(calls).toContain('unlockFromGesture');
      expect(calls).toContain('startPrologue:true');
      expect(onReveal3D).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(director.getState().active).toBe(false);

      director.dispose();
      const afterDispose = director.getState();
      expect(afterDispose.active).toBe(false);
      expect(afterDispose.headReady).toBe(false);
      expect(afterDispose.loadedFrames).toBe(0);
      expect(afterDispose.bitmapCacheSize).toBe(0);
      expect(afterDispose.totalShots).toBe(5);
    });
  });

  describe('createCinema3DCutRenderer & LiveCutPort', () => {
    it('samples the exact Cut-3 crane spline and FOV curve monotonically', () => {
      const start = sampleCinema3DCutCurve(0);
      const mid = sampleCinema3DCutCurve(0.5);
      const end = sampleCinema3DCutCurve(1);

      expect(start.pos[0]).toBeCloseTo(-4.4, 5);
      expect(start.pos[1]).toBeCloseTo(4.95, 5);
      expect(start.pos[2]).toBeCloseTo(-68.2, 5);
      expect(start.fov).toBeCloseTo(56, 5);
      expect(start.look).toEqual([0.65, 7.95, -95.12]);

      expect(mid.pos[1]).toBeLessThan((4.95 + 9.85) / 2); // sin(pi/2)*0.45 crane dip
      expect(mid.fov).toBeCloseTo(50, 5);

      expect(end.pos[0]).toBeCloseTo(3.8, 5);
      expect(end.pos[1]).toBeCloseTo(9.85, 5);
      expect(end.pos[2]).toBeCloseTo(-79.4, 5);
      expect(end.fov).toBeCloseTo(44, 5);
      expect(end.look).toEqual([-0.55, 10.85, -95.12]);
      expect(end.sunElev).toBeGreaterThan(start.sunElev);

      // Clamps out-of-range u
      expect(sampleCinema3DCutCurve(-0.5)).toEqual(start);
      expect(sampleCinema3DCutCurve(1.8)).toEqual(end);
    });

    it('snapshots camera & renderer state, calls LiveCutPort prepare/restore in finally, and disposes target', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 1000);
      camera.position.set(1, 2, 3);
      camera.rotation.set(0.1, 0.2, 0.3);
      const savedQuat = camera.quaternion.clone();

      const prevTarget = new THREE.WebGLRenderTarget(64, 64);
      const savedViewport = new THREE.Vector4(10, 20, 800, 600);
      const savedScissor = new THREE.Vector4(0, 0, 800, 600);
      let activeTarget: THREE.WebGLRenderTarget | null = prevTarget;
      let scissorTest = true;

      const mockRenderer = {
        capabilities: { isWebGL2: true },
        getDrawingBufferSize: vi.fn((out: THREE.Vector2) => out.set(1600, 900)),
        getRenderTarget: vi.fn(() => activeTarget),
        setRenderTarget: vi.fn((rt: THREE.WebGLRenderTarget | null) => {
          activeTarget = rt;
        }),
        getViewport: vi.fn((out: THREE.Vector4) => out.copy(savedViewport)),
        setViewport: vi.fn(),
        getScissor: vi.fn((out: THREE.Vector4) => out.copy(savedScissor)),
        setScissor: vi.fn(),
        getScissorTest: vi.fn(() => scissorTest),
        setScissorTest: vi.fn((enable: boolean) => {
          scissorTest = enable;
        }),
        clear: vi.fn(),
        render: vi.fn(),
      } as unknown as THREE.WebGLRenderer;

      const ensureReady = vi.fn();
      const prepareFrame = vi.fn();
      const restoreFrame = vi.fn();
      const liveCutPort: LiveCutPort = { ensureReady, prepareFrame, restoreFrame };

      const cutRenderer = createCinema3DCutRenderer({
        renderer: mockRenderer,
        scene,
        camera,
        liveCutPort,
      });

      cutRenderer.warm();
      expect(ensureReady).toHaveBeenCalledTimes(1);

      const tex = cutRenderer.renderCut({ u: 0.5, t: 4.2, dt: 0.016 });
      expect(tex).not.toBeNull();
      expect(prepareFrame).toHaveBeenCalledTimes(1);
      expect(restoreFrame).toHaveBeenCalledTimes(1);

      // Camera and renderer state fully restored
      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(camera.quaternion.x).toBeCloseTo(savedQuat.x, 6);
      expect(camera.quaternion.y).toBeCloseTo(savedQuat.y, 6);
      expect(camera.quaternion.z).toBeCloseTo(savedQuat.z, 6);
      expect(camera.quaternion.w).toBeCloseTo(savedQuat.w, 6);
      expect(camera.fov).toBe(50);
      expect(camera.aspect).toBe(1.6);
      expect(activeTarget).toBe(prevTarget);
      expect(scissorTest).toBe(true);

      // Even if render throws, finally still restores camera, renderer, and calls restoreFrame
      (mockRenderer.render as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new Error('render fault');
      });
      const failedTex = cutRenderer.renderCut({ u: 0.25, t: 5.0, dt: 0.016 });
      expect(failedTex).toBeNull();
      expect(restoreFrame).toHaveBeenCalledTimes(2);
      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(activeTarget).toBe(prevTarget);

      cutRenderer.dispose();
      cutRenderer.dispose();
      prevTarget.dispose();
    });
  });
});
