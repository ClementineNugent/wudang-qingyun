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

    it('parses the 5-cut (2 anime + 3 live-3D) public/real_v7/prologue_mix/manifest.json cleanly', () => {
      const raw = loadRealManifestJson();
      const edit = readEdit(raw);
      expect(edit).not.toBeNull();
      if (!edit) return;

      expect(edit.mode).toBe('anime-cinema-3d');
      expect(edit.fps).toBe(24);
      expect(edit.timelineFrames).toBe(480);
      expect(edit.duration).toBe(20);
      expect(edit.handoffSeconds).toBe(2.1);
      expect(edit.chapters).toHaveLength(4);
      expect(edit.chapters.map((c) => c.id)).toEqual(['peaks', 'master', 'zixiao', 'summit']);
      expect(edit.shots).toHaveLength(5);
      expect(edit.shots.map((s) => s.id)).toEqual([
        'anime_peaks',
        'anime_master',
        'live_zixiao_3d',
        'live_summit_3d',
        'live_xuanyue_3d',
      ]);
      expect(edit.shots[2]?.live3d).toBe('zixiao');
      expect(edit.shots[3]?.live3d).toBe('summit');
      expect(edit.shots[4]?.live3d).toBe('xuanyue');
      expect(edit.shots[4]?.place).toBe('实时 3D · 180 m 玄岳第一山门');
      expect(edit.shots[4]?.verse).toBe('归落玄岳叠水天镜，一念入山问道。');
      expect(edit.layers.breath.src).toBe('/real_v7/prologue_mix/breath.webp');
      expect(edit.layers.fgPine.src).toBe('/real_v7/prologue_mix/anime-fg-pine.webp');
      expect(edit.layers.fgPetals.src).toBe('/real_v7/prologue_mix/anime-fg-petals.webp');
      expect('gate' in edit.layers).toBe(false);
    });

    it('rejects malformed manifests, non-local asset URLs, and invalid live3d modes', () => {
      const raw = loadRealManifestJson() as Record<string, unknown>;
      expect(readEdit(null)).toBeNull();
      expect(readEdit({ ...raw, mode: 'other' })).toBeNull();
      expect(readEdit({ ...raw, chapters: [] })).toBeNull();

      const badLayers = {
        ...(raw.layers as Record<string, unknown>),
        breath: { src: 'https://evil.example/breath.webp' },
      };
      expect(readEdit({ ...raw, layers: badLayers })).toBeNull();

      const shots = [...(raw.shots as Array<Record<string, unknown>>)];
      shots[2] = { ...shots[2], live3d: 'invalid_mode' };
      expect(readEdit({ ...raw, shots })).toBeNull();
    });
  });

  describe('cutAt, lens, and cinemaBarHeight', () => {
    const edit = readEdit(loadRealManifestJson()) as PrologueEdit;

    it('resolves cuts across all 5 shots including live-3D-to-live-3D transitions, reduced motion, and fallbacks', () => {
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

      // Shots 2, 3, 4 (all live3d) stay active even if all 2D plates report unloaded
      const s2LiveOnly = cutAt(edit, 1.6, () => false);
      expect(s2LiveOnly).toMatchObject({ a: 2, b: -1, primary: 2, blend: 0, chapter: 2 });

      // Cut 2 -> 3 live-3D-to-live-3D overlap (frame = 334, overlap 324..344)
      const s23 = cutAt(edit, (334 / 480) * 3, () => false);
      expect(s23.a).toBe(2);
      expect(s23.b).toBe(3);
      expect(s23.blend).toBeCloseTo(10 / 21, 5);

      // Shot 3: live_summit_3d
      const s3 = cutAt(edit, 2.4, () => false);
      expect(s3).toMatchObject({ a: 3, b: -1, primary: 3, blend: 0, chapter: 3 });

      // Cut 3 -> 4 live-3D-to-live-3D overlap (frame = 446, overlap 438..454)
      const s34 = cutAt(edit, (446 / 480) * 3, () => false);
      expect(s34.a).toBe(3);
      expect(s34.b).toBe(4);
      expect(s34.blend).toBeCloseTo(8 / 17, 5);

      // Shot 4: live_xuanyue_3d at DISSOLVE_START
      const s4 = cutAt(edit, DISSOLVE_START, () => false);
      expect(s4).toMatchObject({ a: 4, b: -1, primary: 4, blend: 0, chapter: 3 });
    });

    it('computes speed-ramped lens crops across landscape, portrait, all 3 live3d shots, and reduced motion', () => {
      for (const liveIdx of [2, 3, 4]) {
        expect(lens(edit.shots[liveIdx]!, 280, 16 / 9, 16 / 9, false)).toEqual([0, 0, 1, 1]);
      }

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

    it('computes 2.39:1 cinema letterbox height entering on Shot 1 and retracting across 0.15..0.92 on crossing', () => {
      expect(cinemaBarHeight(0, 16 / 9, 0, false)).toBe(0);
      const fullBar = cinemaBarHeight(1.0, 16 / 9, 0, false);
      expect(fullBar).toBeGreaterThan(0.055);
      expect(fullBar).toBeLessThanOrEqual(0.108);

      const ultraWideBar = cinemaBarHeight(1.0, 2.5, 0, false);
      expect(ultraWideBar).toBeCloseTo(0.048, 5);

      expect(cinemaBarHeight(3.0, 16 / 9, 0.1, false)).toBeCloseTo(fullBar, 5);
      expect(cinemaBarHeight(3.2, 16 / 9, 0.5, false)).toBeLessThan(fullBar);
      expect(cinemaBarHeight(3.45, 16 / 9, 0.95, false)).toBe(0);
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
      expect(afterPreload.loadedShots).toBe(3); // Shots 2, 3, 4 live3d are immediately available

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
    it('samples all 3 live-3D camera curves (zixiao, summit, xuanyue) with exact Act 0 p=0.00 landing', () => {
      // Cut 3: zixiao (default mode)
      const zStart = sampleCinema3DCutCurve(0);
      const zMid = sampleCinema3DCutCurve(0.5, 'zixiao');
      const zEnd = sampleCinema3DCutCurve(1, 'zixiao');

      expect(zStart.pos[0]).toBeCloseTo(-4.6, 5);
      expect(zStart.pos[1]).toBeCloseTo(4.95, 5);
      expect(zStart.pos[2]).toBeCloseTo(-68.0, 5);
      expect(zStart.fov).toBeCloseTo(56, 5);
      expect(zStart.look).toEqual([0.65, 7.9, -95.12]);

      expect(zMid.pos[1]).toBeLessThan((4.95 + 9.85) / 2); // sin(pi/2)*0.45 crane dip
      expect(zMid.fov).toBeCloseTo(50, 5);

      expect(zEnd.pos[0]).toBeCloseTo(3.8, 5);
      expect(zEnd.pos[1]).toBeCloseTo(9.85, 5);
      expect(zEnd.pos[2]).toBeCloseTo(-79.4, 5);
      expect(zEnd.fov).toBeCloseTo(44, 5);
      expect(zEnd.look).toEqual([-0.55, 10.9, -95.12]);
      expect(zEnd.sunElev).toBeGreaterThan(zStart.sunElev);

      // Cut 4: summit (1612m Golden Hall + Xuanwu orbit)
      const sStart = sampleCinema3DCutCurve(0, 'summit');
      const sEnd = sampleCinema3DCutCurve(1, 'summit');
      expect(sStart.pos).toEqual([-5.2, 18.8, -196.5]);
      expect(sStart.look).toEqual([0.4, 21.6, -234.0]);
      expect(sStart.fov).toBeCloseTo(52, 5);
      expect(sStart.sunElev).toBeCloseTo(0.44, 5);

      expect(sEnd.pos).toEqual([4.8, 20.2, -206.5]);
      expect(sEnd.look).toEqual([-0.4, 23.2, -239.0]);
      expect(sEnd.fov).toBeCloseTo(45, 5);

      // Cut 5: xuanyue (1:1 landing onto Act 0 p=0.00!)
      const xStart = sampleCinema3DCutCurve(0, 'xuanyue');
      const xEnd = sampleCinema3DCutCurve(1, 'xuanyue');
      expect(xStart.pos).toEqual([0.0, 2.42, 11.4]);
      expect(xStart.look).toEqual([0.0, 1.92, -22.0]);
      expect(xStart.fov).toBeCloseTo(50.5, 5);

      expect(xEnd.pos).toEqual([0.0, 1.42, 5.4]);
      expect(xEnd.look).toEqual([0.0, 1.72, -26.0]);
      expect(xEnd.fov).toBeCloseTo(44.5, 5);

      // Clamps out-of-range u across modes
      expect(sampleCinema3DCutCurve(-0.5, 'zixiao')).toEqual(zStart);
      expect(sampleCinema3DCutCurve(1.8, 'zixiao')).toEqual(zEnd);
      expect(sampleCinema3DCutCurve(2.0, 'xuanyue')).toEqual(xEnd);
    });

    it('supports dual-slot render targets, software WebGL MSAA guard, and finally restoration for all modes', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44.5, 1.6, 0.1, 1000);
      camera.position.set(1, 2, 3);
      camera.rotation.set(0.1, 0.2, 0.3);
      const savedQuat = camera.quaternion.clone();

      const prevTarget = new THREE.WebGLRenderTarget(64, 64);
      const savedViewport = new THREE.Vector4(10, 20, 800, 600);
      const savedScissor = new THREE.Vector4(0, 0, 800, 600);
      let activeTarget: THREE.WebGLRenderTarget | null = prevTarget;
      let scissorTest = true;
      const renderedTargets: THREE.WebGLRenderTarget[] = [];

      const mockRenderer = {
        capabilities: { isWebGL2: true },
        getDrawingBufferSize: vi.fn((out: THREE.Vector2) => out.set(1600, 900)),
        getRenderTarget: vi.fn(() => activeTarget),
        setRenderTarget: vi.fn((rt: THREE.WebGLRenderTarget | null) => {
          activeTarget = rt;
          if (rt && rt !== prevTarget) renderedTargets.push(rt);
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
        isSoftwareWebGL: false,
      });

      cutRenderer.warm();
      expect(ensureReady).toHaveBeenCalledTimes(1);

      // Dual-slot live-3D-to-live-3D render (Cut 3 in slot 0, Cut 4 in slot 1)
      const texA = cutRenderer.renderCut({ slot: 0, mode: 'zixiao', u: 0.9, t: 10.2, dt: 0.016 });
      const texB = cutRenderer.renderCut({ slot: 1, mode: 'summit', u: 0.1, t: 10.2, dt: 0.016 });
      expect(texA).not.toBeNull();
      expect(texB).not.toBeNull();
      expect(texA).not.toBe(texB);
      expect(renderedTargets[0]?.samples).toBe(4);
      expect(renderedTargets[1]?.samples).toBe(4);

      expect(prepareFrame).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ mode: 'zixiao', u: 0.9 }),
      );
      expect(prepareFrame).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ mode: 'summit', u: 0.1 }),
      );
      expect(restoreFrame).toHaveBeenNthCalledWith(1, 'zixiao');
      expect(restoreFrame).toHaveBeenNthCalledWith(2, 'summit');

      // Camera and renderer state fully restored
      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(camera.quaternion.x).toBeCloseTo(savedQuat.x, 6);
      expect(camera.quaternion.y).toBeCloseTo(savedQuat.y, 6);
      expect(camera.quaternion.z).toBeCloseTo(savedQuat.z, 6);
      expect(camera.quaternion.w).toBeCloseTo(savedQuat.w, 6);
      expect(camera.fov).toBe(44.5);
      expect(camera.aspect).toBe(1.6);
      expect(activeTarget).toBe(prevTarget);
      expect(scissorTest).toBe(true);

      // Even if render throws on Cut 5, finally still restores camera, renderer, and calls restoreFrame('xuanyue')
      (mockRenderer.render as ReturnType<typeof vi.fn>).mockImplementationOnce(() => {
        throw new Error('render fault');
      });
      const failedTex = cutRenderer.renderCut({
        slot: 0,
        mode: 'xuanyue',
        u: 0.5,
        t: 15.0,
        dt: 0.016,
      });
      expect(failedTex).toBeNull();
      expect(restoreFrame).toHaveBeenNthCalledWith(3, 'xuanyue');
      expect(camera.position.toArray()).toEqual([1, 2, 3]);
      expect(activeTarget).toBe(prevTarget);

      cutRenderer.dispose();
      cutRenderer.dispose();

      // Software WebGL disables 4x MSAA to prevent SwiftShader stalls
      renderedTargets.length = 0;
      const softCutRenderer = createCinema3DCutRenderer({
        renderer: mockRenderer,
        scene,
        camera,
        liveCutPort,
        isSoftwareWebGL: true,
      });
      const softTex = softCutRenderer.renderCut({
        slot: 0,
        mode: 'xuanyue',
        u: 1,
        t: 18,
        dt: 0.016,
      });
      expect(softTex).not.toBeNull();
      expect(renderedTargets[0]?.samples).toBe(0);
      softCutRenderer.dispose();
      prevTarget.dispose();
    });
  });
});
