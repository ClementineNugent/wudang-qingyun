// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MANIFEST_URL,
  bindFullscreen,
  createPrologueDirector,
  type PrologueAudioPort,
} from '../index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(HERE, '../../../../public/real_v7/prologue_mix/manifest.json');

function loadRealManifestJson(): unknown {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as unknown;
}

function createGateLayerFixture(): HTMLElement {
  const layer = document.createElement('div');
  layer.id = 'gateLayer';
  layer.className = 'gate-layer';
  layer.hidden = true;
  layer.innerHTML = `
    <div class="gate-peaks"></div>
    <div class="gate-print"></div>
    <div class="gate-arch-wrap"></div>
    <div class="gate-geese"></div>
    <div class="portal-flash-veil"></div>
  `;
  document.body.append(layer);
  return layer;
}

function createSpyAudioPort(): PrologueAudioPort {
  return {
    buffers: { bell: {}, qing: {} },
    loops: {},
    unlockFromGesture: vi.fn(),
    loadBuffer: vi.fn(() => Promise.resolve(null)),
    startPrologue: vi.fn(() => Promise.resolve()),
    ensurePrologueWind: vi.fn(() => Promise.resolve()),
    updatePrologueMix: vi.fn(),
    endPrologue: vi.fn(),
    setSoundEnabled: vi.fn(() => Promise.resolve(false)),
    stopLoop: vi.fn(),
    playTempleBell: vi.fn(),
    playSilkWindSwish: vi.fn(),
    playDaoistQing: vi.fn(),
    playZixiaoRevealChord: vi.fn(),
    playSummitCloudBreakClimax: vi.fn(),
    playCelestialSubBreath: vi.fn(),
    playWaterDropChime: vi.fn(),
  };
}

function installInstantImageStub(): void {
  class StubImage {
    constructor() {
      const img = document.createElement('img');
      Object.defineProperty(img, 'naturalWidth', { get: () => 1920 });
      Object.defineProperty(img, 'naturalHeight', { get: () => 1080 });
      Object.defineProperty(img, 'decode', { value: () => Promise.resolve() });
      let currentSrc = '';
      Object.defineProperty(img, 'src', {
        get: () => currentSrc,
        set: (value: string) => {
          currentSrc = value;
          queueMicrotask(() => {
            img.onload?.(new Event('load'));
          });
        },
      });
      return img;
    }
  }
  globalThis.Image = StubImage as unknown as typeof Image;
}

describe('@wudang/prologue theater HUD & CSP invariants', () => {
  const originalFetch = globalThis.fetch;
  const originalImage = globalThis.Image;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.Image = originalImage;
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders #wudangInterlude with CSSOM-only style updates, per-shot place/verse overrides, cues, quiet mode, keyboard controls, and dispose', async () => {
    vi.useFakeTimers();
    installInstantImageStub();
    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort = createSpyAudioPort();
    const onReveal3D = vi.fn();
    const onComplete = vi.fn();
    const director = createPrologueDirector({
      gateLayer,
      audioPort,
      manifestUrl: MANIFEST_URL,
      onReveal3D,
      onComplete,
    });

    await director.play({ withSound: true });

    const root = document.getElementById('wudangInterlude');
    expect(root).not.toBeNull();
    expect(root?.classList.contains('wdi-root')).toBe(true);

    // Strict CSP compliance: zero inline style="..." attributes in theater-hud.ts source
    const hudSource = fs.readFileSync(path.resolve(HERE, '../lib/theater-hud.ts'), 'utf8');
    expect(hudSource).not.toMatch(/\sstyle\s*=/i);

    // Only CSSOM-animated elements (.wdi-story-block and .wdi-bar-item i) ever carry inline style properties
    const styledEls = Array.from(root?.querySelectorAll('[style]') ?? []);
    expect(
      styledEls.every(
        (el) =>
          el.classList.contains('wdi-story-block') ||
          (el.tagName === 'I' && el.parentElement?.classList.contains('wdi-bar-item')),
      ),
    ).toBe(true);

    const bars = root?.querySelectorAll('.wdi-bar-item');
    expect(bars?.length).toBe(4);

    // Auto-quiet triggers after 2200ms of inactivity while playing well before crossing
    expect(root?.classList.contains('is-quiet')).toBe(false);
    vi.advanceTimersByTime(2250);
    expect(root?.classList.contains('is-quiet')).toBe(true);

    // Space wakes chrome and toggles pause/resume
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(root?.classList.contains('is-quiet')).toBe(false);
    expect(director.getState().paused).toBe(true);
    expect(root?.classList.contains('is-paused')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(director.getState().paused).toBe(false);

    // Sound toggle updates aria-pressed
    const soundBtn = root?.querySelector<HTMLButtonElement>('.wdi-btn-sound');
    expect(soundBtn?.getAttribute('aria-pressed')).toBe('true');
    soundBtn?.click();
    expect(director.getState().soundOn).toBe(false);
    expect(soundBtn?.getAttribute('aria-pressed')).toBe('false');
    soundBtn?.click();
    expect(director.getState().soundOn).toBe(true);

    // Step through timeline via seek() to trigger all 7 synchronized prologue audio cues
    for (let p = 0.08; p <= 2.86; p += 0.08) {
      director.seek(p);
    }
    expect(audioPort.playTempleBell).toHaveBeenCalledTimes(1);
    expect(audioPort.playSilkWindSwish).toHaveBeenCalledTimes(3);
    expect(audioPort.playDaoistQing).toHaveBeenCalledTimes(2);
    expect(audioPort.playZixiaoRevealChord).toHaveBeenCalledTimes(1);
    expect(audioPort.playSummitCloudBreakClimax).toHaveBeenCalledTimes(1);
    expect(audioPort.playCelestialSubBreath).toHaveBeenCalledTimes(2);
    expect(audioPort.playWaterDropChime).toHaveBeenCalledTimes(1);

    // Verify Chapter 4 default (Shot 3: live_summit_3d) vs per-shot place/verse override (Shot 4: live_xuanyue_3d)
    const kicker = root?.querySelector<HTMLElement>('.wdi-story span');
    const verse = root?.querySelector<HTMLElement>('.wdi-subtitle');
    const credit = root?.querySelector<HTMLElement>('.wdi-shot-credit');

    director.seek(2.45); // frame 392 -> live_summit_3d (chapter 'summit')
    expect(kicker?.textContent).toBe('实时 3D · 1,612 m 天柱金顶');
    expect(verse?.textContent).toBe('七十二峰朝大顶，玄武破雾照铜殿。');
    expect(credit?.textContent).toBe('实时 3D · 玄武金顶');

    director.seek(2.92); // frame 467 -> live_xuanyue_3d (same chapter 'summit', overrides place & verse!)
    expect(kicker?.textContent).toBe('实时 3D · 180 m 玄岳第一山门');
    expect(verse?.textContent).toBe('归落玄岳叠水天镜，一念入山问道。');
    expect(credit?.textContent).toBe('实时 3D · 玄岳门');

    // Seeking past DISSOLVE_START starts live-3D Xuanyue landing crossing without premature onReveal3D
    director.seek(3.05);
    expect(director.getState().crossing).toBe(true);
    expect(root?.classList.contains('is-crossing')).toBe(true);
    expect(onReveal3D).not.toHaveBeenCalled();

    // Escape key skips the prologue cleanly, fires onReveal3D + onComplete once, and removes HUD root
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onReveal3D).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(document.getElementById('wudangInterlude')).toBeNull();
    expect(gateLayer.hidden).toBe(true);

    director.dispose();
  });

  it('binds fullscreen button cleanly when fullscreenEnabled is true', () => {
    const btn = document.createElement('button');
    btn.id = 'entryScreen';
    btn.hidden = true;
    document.body.append(btn);

    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: true,
    });

    const unbind = bindFullscreen();
    expect(btn.hidden).toBe(false);

    document.dispatchEvent(new Event('fullscreenchange'));
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    unbind();
  });
});
