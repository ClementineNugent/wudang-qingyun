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
      Object.defineProperty(img, 'naturalWidth', { get: () => 1280 });
      Object.defineProperty(img, 'naturalHeight', { get: () => 544 });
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

  it('renders #wudangInterlude with CSSOM-only style updates, video-backed audio handoff without double music, per-shot Xuanyue override, quiet mode, keyboard controls, and dispose', async () => {
    vi.useFakeTimers();
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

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
    expect(root?.querySelector('.wdi-location')?.textContent).toContain('破卷序幕');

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

    // Video-backed mode unlocks gesture & preloads act1 without double-playing prologue.mp3
    expect(audioPort.unlockFromGesture).toHaveBeenCalled();
    expect(audioPort.loadBuffer).toHaveBeenCalledWith('act1');
    expect(audioPort.startPrologue).not.toHaveBeenCalled();

    // Step through timeline via seek() to trigger Xuanyue handoff wind, water drop, and Daoist qing
    for (let p = 0.08; p <= 2.9; p += 0.08) {
      director.seek(p);
    }
    expect(audioPort.ensurePrologueWind).toHaveBeenCalledTimes(1);
    expect(audioPort.playWaterDropChime).toHaveBeenCalledTimes(1);
    expect(audioPort.playDaoistQing).toHaveBeenCalledTimes(1);
    expect(audioPort.playTempleBell).not.toHaveBeenCalled();
    expect(audioPort.playSummitCloudBreakClimax).not.toHaveBeenCalled();

    // Verify Chapter 4 default (cranes over snowy Tianzhu) vs per-shot override (live_xuanyue_3d)
    const kicker = root?.querySelector<HTMLElement>('.wdi-story span');
    const verse = root?.querySelector<HTMLElement>('.wdi-subtitle');
    const credit = root?.querySelector<HTMLElement>('.wdi-shot-credit');

    director.seek(2.35); // frame 313 -> film_rift inside chapter 'gate'
    expect(kicker?.textContent).toBe('鹤掠紫金 · 溶雾归山');
    expect(verse?.textContent).toBe('群鹤穿云掠雪峰，轻岚化雾降玄岳。');
    expect(credit?.textContent).toBe('破卷入山 · 序幕影片');
    expect(root?.classList.contains('is-landing')).toBe(false);

    director.seek(2.85); // frame 380 -> live_xuanyue_3d overrides place & verse cleanly and dissolves cinema chrome
    expect(kicker?.textContent).toBe('实时 3D · 180 m 玄岳第一山门');
    expect(verse?.textContent).toBe('云散归落玄岳门，一念踏水入武当。');
    expect(credit?.textContent).toBe('实时 3D · 玄岳门');
    expect(root?.classList.contains('is-landing')).toBe(true);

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

  it('stops active 3D scene loops when replaying Rift film prologue so video audio never overlaps scene BGM', async () => {
    installInstantImageStub();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});

    const rawManifest = loadRealManifestJson();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => rawManifest,
    })) as unknown as typeof fetch;

    const gateLayer = createGateLayerFixture();
    const audioPort: PrologueAudioPort = {
      ...createSpyAudioPort(),
      loops: { act23: {}, stream: {}, wind: {} },
    };

    const director = createPrologueDirector({
      renderer: null,
      audioPort,
      gateLayer,
      prefersReduced: false,
      manifestUrl: MANIFEST_URL,
    });

    await director.preloadPass1();
    await director.play({ withSound: true, replay: true });

    expect(audioPort.startPrologue).not.toHaveBeenCalled();
    expect(audioPort.stopLoop).toHaveBeenCalledWith('act23', 0.35);
    expect(audioPort.stopLoop).toHaveBeenCalledWith('stream', 0.35);
    expect(audioPort.stopLoop).toHaveBeenCalledWith('wind', 0.35);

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
