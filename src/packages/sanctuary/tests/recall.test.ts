import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TERRACE4_Y,
  selectMemory,
  type MemoryFlags,
  type MemoryKind,
  type MemorySelection,
  type MemoryStopRef,
} from '../../topography';
import {
  buildSummitRecallProfile,
  createSummitRecall,
  paintInk,
  paintMortiseBlueprint,
  type RecallMirrorWaterPort,
  type RecallStatePort,
  type RecallTerrace4PoolPort,
} from '../recall';

const STOPS: readonly MemoryStopRef[] = [
  { id: 'taizipo_wall', motifId: 'taizipo_redwall' },
  { id: 'zixiao_plaque', motifId: 'zixiao_music' },
  { id: 'golden_hall', motifId: 'jinding_dawn' },
];

function createStubRecallHarness(
  opts: { readonly squirrel?: boolean; readonly kind?: MemoryKind } = {},
) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 400);
  camera.position.set(0, TERRACE4_Y + 3.25, -209.5);
  camera.lookAt(0, TERRACE4_Y + 4.15, -229.2);
  camera.updateMatrixWorld();

  const uInk: THREE.IUniform<THREE.Texture | null> = { value: null };
  const uMemory: THREE.IUniform<THREE.Vector4> = { value: new THREE.Vector4(-1, 0, 0, 1) };
  const uLanding: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2(0.2, -221.8) };

  const mirrorTerrace4: RecallTerrace4PoolPort = {
    yPos: TERRACE4_Y,
    refl: {
      material: {
        uniforms: { uInk, uMemory, uLanding },
      },
    },
  };

  const rippleCalls: Array<{ wx: number; wz: number; strength: number; nowSec: number }> = [];
  const mirrorWater: RecallMirrorWaterPort<RecallTerrace4PoolPort> = {
    mirrorTerrace4,
    triggerRipple(_target, wx, wz, strength, nowSec) {
      rippleCalls.push({ wx, wz, strength, nowSec });
    },
  };

  const state: RecallStatePort = {
    currentP: 0.9,
    entered: true,
    inspecting: null,
    inEpilogue: false,
    interludeActive: false,
    portalZooming: false,
    audioOn: true,
    beamsOpened: opts.kind === 'beams',
    masterSeen: opts.kind === 'sleeve',
  };

  const memory: MemorySelection = {
    kind: opts.kind ?? 'steps',
    squirrel: Boolean(opts.squirrel),
  };

  const playWaterDropChime = vi.fn();
  const playDaoistQing = vi.fn();
  const playSilkWindSwish = vi.fn();

  const recall = createSummitRecall({
    scene,
    state,
    camera,
    scrollCtrl: {
      getMemory: () => memory,
      getBehaviorStats: () => ({
        stops: STOPS,
        dwellByWindow: { taizipo_wall: 6 },
        unlockedWonders: opts.squirrel ? ['feishu_nanyan'] : [],
        topStopId: 'taizipo_wall',
      }),
      holding: () => false,
    },
    cloudIp: null,
    mirrorWater,
    adaptiveQuality: { getTier: () => 'high' },
    prefersReduced: false,
    playWaterDropChime,
    wudangAudio: { playDaoistQing, playSilkWindSwish },
  });

  return {
    scene,
    state,
    recall,
    uInk,
    uMemory,
    uLanding,
    rippleCalls,
    playWaterDropChime,
    playDaoistQing,
    playSilkWindSwish,
  };
}

function createMock2DContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    closePath: noop,
    stroke: noop,
    fill: noop,
    save: noop,
    restore: noop,
    setLineDash: noop,
    fillText: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;
}

describe('sanctuary recall — buildSummitRecallProfile (#32)', () => {
  it('migrates scripts/test_summit_memory.mjs profile & memory selection assertions', () => {
    const mBeams = selectMemory(
      {
        stops: STOPS,
        dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 },
        unlockedWonders: ['feishu_nanyan'],
      },
      { beamsOpened: true },
    );
    const prof = buildSummitRecallProfile(
      {
        stops: STOPS,
        dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 },
        unlockedWonders: ['feishu_nanyan'],
      },
      { beamsOpened: true },
      mBeams,
    );
    expect(prof.left.kind).toBe('beams');
    expect(prof.right.kind).not.toBe(prof.left.kind);
    expect(prof.epigraph).toContain('十二梁');
    expect(prof.epigraph).toContain('灵鼯');

    const mDefault = selectMemory({ stops: STOPS, dwellByWindow: {}, unlockedWonders: [] }, {});
    const profDef = buildSummitRecallProfile(
      { stops: STOPS, dwellByWindow: {}, unlockedWonders: [] },
      {},
      mDefault,
    );
    expect(profDef.left.kind).toBe('steps');
    expect(Array.isArray(profDef.left.uvCrop)).toBe(true);
    expect(profDef.left.uvCrop).toHaveLength(4);
    expect(profDef.right.kind).toBe('cloudsea');
  });

  const cases: ReadonlyArray<{
    readonly kind: MemoryKind;
    readonly flags: MemoryFlags;
    readonly dwell: Record<string, number>;
    readonly wonders: string[];
    readonly expectedPhrase: string;
    readonly expectedUrlPart: string | null;
  }> = [
    {
      kind: 'beams',
      flags: { beamsOpened: true },
      dwell: { twelve_beams: 9 },
      wonders: [],
      expectedPhrase: '十二梁',
      expectedUrlPart: null,
    },
    {
      kind: 'sleeve',
      flags: { masterSeen: true },
      dwell: { taiji_master: 10 },
      wonders: [],
      expectedPhrase: '孤崖太极势',
      expectedUrlPart: 'wudang_kungfu_fuchen.webp',
    },
    {
      kind: 'cloud',
      flags: {},
      dwell: { taiji_cloud: 8 },
      wonders: ['taiji_cloud'],
      expectedPhrase: '紫霄云幕',
      expectedUrlPart: 'zixiao_taichi_dawn.webp',
    },
    {
      kind: 'wall',
      flags: {},
      dwell: { taizipo_wall: 7 },
      wonders: [],
      expectedPhrase: '九曲丹墙',
      expectedUrlPart: 'taizipo_a.webp',
    },
    {
      kind: 'roof',
      flags: {},
      dwell: { zixiao_plaque: 11 },
      wonders: [],
      expectedPhrase: '紫霄重檐',
      expectedUrlPart: 'zixiao_panorama.webp',
    },
    {
      kind: 'steps',
      flags: {},
      dwell: {},
      wonders: [],
      expectedPhrase: '天柱破晓',
      expectedUrlPart: 'map_01_songxu_ming_wudang.webp',
    },
  ];

  for (const c of cases) {
    for (const squirrel of [false, true] as const) {
      it(`builds distinct dual-wing profile for kind="${c.kind}" with squirrel=${String(squirrel)}`, () => {
        const wonders = squirrel ? [...c.wonders, 'feishu_nanyan'] : c.wonders;
        const prof = buildSummitRecallProfile(
          { stops: STOPS, dwellByWindow: c.dwell, unlockedWonders: wonders },
          c.flags,
          { kind: c.kind, squirrel },
        );
        expect(prof.left.kind).toBe(c.kind);
        expect(prof.right.kind).not.toBe(prof.left.kind);
        expect(prof.squirrel).toBe(squirrel);
        expect(prof.key).toBe(`${c.kind}|${prof.right.kind}|${squirrel ? '1' : '0'}`);
        if (c.expectedUrlPart === null) {
          expect(prof.left.url).toBeNull();
        } else {
          expect(prof.left.url).toContain(c.expectedUrlPart);
        }
        if (squirrel) {
          expect(prof.epigraph).toContain('灵鼯');
        } else {
          expect(prof.epigraph).toContain(c.expectedPhrase);
        }
      });
    }
  }
});

describe('sanctuary recall — createSummitRecall headless smoke (#32)', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('updates uMemory across 0.90 / 0.94 / 0.955 / 0.98 / 0.99 and returns finite pitch without throwing', () => {
    const {
      state,
      recall,
      uMemory,
      uLanding,
      rippleCalls,
      playWaterDropChime,
      playDaoistQing,
      playSilkWindSwish,
    } = createStubRecallHarness({ squirrel: true, kind: 'beams' });

    expect(uLanding.value.x).toBeCloseTo(0.2, 6);
    expect(uLanding.value.y).toBeCloseTo(-221.8, 6);

    const progressSteps = [
      { p: 0.9, t: 1.0 },
      { p: 0.94, t: 2.0 },
      { p: 0.955, t: 3.0 },
      { p: 0.98, t: 4.0 },
      { p: 0.99, t: 5.0 },
    ] as const;

    const snapshots: Array<{
      p: number;
      memory: [number, number, number, number];
      pitch: number;
      fovBoost: number;
    }> = [];

    for (const step of progressSteps) {
      state.currentP = step.p;
      recall.update(step.t);
      const pitch = recall.pitch(step.p);
      const fovBoost = recall.fovBoost(step.p);
      expect(Number.isFinite(pitch)).toBe(true);
      expect(Number.isFinite(fovBoost)).toBe(true);
      snapshots.push({
        p: step.p,
        memory: uMemory.value.toArray() as [number, number, number, number],
        pitch,
        fovBoost,
      });
    }

    // 0.90 <= VIEW: recall inactive
    expect(snapshots[0]!.memory).toEqual([-1, 0, 0, 1]);
    expect(snapshots[0]!.pitch).toBe(0);

    // 0.94 (VIEW < p < HIT): starfall vein active, pre-impact uMemory phase=-1
    expect(snapshots[1]!.memory[0]).toBe(-1);
    expect(snapshots[1]!.pitch).toBeGreaterThan(0);

    // 0.955 (HIT <= p < 0.986): 3 concentric ripples centered on uLanding + shockwave active
    expect(snapshots[2]!.memory[0]).toBeGreaterThan(0);
    expect(snapshots[2]!.memory[1]).toBeGreaterThan(0.4);
    expect(snapshots[2]!.pitch).toBeGreaterThan(0);
    expect(snapshots[2]!.fovBoost).toBeGreaterThan(0);
    expect(rippleCalls).toHaveLength(3);
    expect(rippleCalls[0]).toMatchObject({ wx: 0.2, wz: -221.8, strength: 1.18, nowSec: 3.0 });
    expect(playWaterDropChime).toHaveBeenCalledWith(0.2, -221.8);

    // 0.98: late shockwave near full 44m rim
    expect(snapshots[3]!.memory[0]).toBeGreaterThan(1.5);
    expect(snapshots[3]!.memory[1]).toBeGreaterThan(10);

    // 0.99 === SEAL: shockwave resets cleanly, pitch returns to 0
    expect(snapshots[4]!.memory).toEqual([-1, 0, 0, 1]);
    expect(snapshots[4]!.pitch).toBe(0);

    // Continuous climb starting at VIEW (0.92) triggers detach qing at 0.925 and silk wind at 0.953
    state.currentP = 0.0;
    recall.update(6.0);
    state.currentP = 0.92;
    recall.update(7.0);
    state.currentP = 0.93;
    recall.update(8.0);
    expect(playDaoistQing).toHaveBeenCalledTimes(1);
    state.currentP = 0.951;
    recall.update(9.0);
    state.currentP = 0.954;
    recall.update(10.0);
    expect(playSilkWindSwish).toHaveBeenCalledTimes(1);

    recall.chord();
    recall.dispose();
  });

  it('paints uInk astrolabe, blueprint canvas, and #summitVerse HUD when DOM 2D canvas is present', () => {
    const bodyClasses = new Set<string>();
    const verseProps: Record<string, string> = {};
    const verseStyle = {
      opacity: '0',
      setProperty(k: string, v: string) {
        verseProps[k] = v;
      },
    };
    const verseAEl = { style: { opacity: '0' } };
    const verseBEl = { style: { opacity: '0' } };
    const noteEl = { textContent: '', style: { opacity: '0' } };
    let ariaHidden = 'true';
    const verseEl = {
      style: verseStyle,
      firstElementChild: verseAEl,
      querySelector: (sel: string) =>
        sel === '.sv-a' ? verseAEl : sel === '.sv-b' ? verseBEl : null,
      getAttribute: (name: string) => (name === 'aria-hidden' ? ariaHidden : null),
      setAttribute: (name: string, val: string) => {
        if (name === 'aria-hidden') ariaHidden = val;
      },
    };

    const mockCtx = createMock2DContext();
    globalThis.document = {
      hidden: false,
      body: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            const on = force === undefined ? !bodyClasses.has(cls) : force;
            if (on) bodyClasses.add(cls);
            else bodyClasses.delete(cls);
            return on;
          },
          remove: (...classes: string[]) => {
            for (const c of classes) bodyClasses.delete(c);
          },
        },
      },
      getElementById: (id: string) =>
        id === 'summitVerse' ? verseEl : id === 'summitNote' ? noteEl : null,
      createElement: (tag: string) =>
        tag === 'canvas'
          ? {
              width: 512,
              height: 512,
              getContext: (kind: string) => (kind === '2d' ? mockCtx : null),
            }
          : {},
    } as unknown as Document;

    const blueprintCanvas = document.createElement('canvas');
    blueprintCanvas.width = 1024;
    blueprintCanvas.height = 640;
    expect(() => paintMortiseBlueprint(blueprintCanvas)).not.toThrow();

    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = 512;
    inkCanvas.height = 512;
    expect(() => paintInk(inkCanvas, 'beams', true)).not.toThrow();

    const { state, recall, uInk, uMemory } = createStubRecallHarness({
      squirrel: false,
      kind: 'wall',
    });

    state.currentP = 0.955;
    recall.update(1.5);
    expect(uInk.value).not.toBeNull();
    expect(uMemory.value.z).toBeGreaterThan(0);
    expect(bodyClasses.has('summit-recall')).toBe(true);
    expect(bodyClasses.has('summit-water')).toBe(true);
    expect(noteEl.textContent).toContain('九曲丹墙');

    state.currentP = 0.985;
    recall.update(2.5);
    expect(bodyClasses.has('summit-finale')).toBe(true);
    expect(ariaHidden).toBe('false');

    recall.dispose();
    expect(uInk.value).toBeNull();
  });
});
