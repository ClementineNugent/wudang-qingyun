// @vitest-environment jsdom
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SpatialAudioEngine } from '../packages/audio';
import type { WindowEntry, ZixiaoRoyalPlaza } from '../packages/sanctuary';
import { TERRACE2_Y, WINDOWS, ZIXIAO_HOTSPOTS } from '../packages/topography';
import type { MirrorWaterSystem } from '../packages/water';
import { createAppEventBus } from './event-bus';
import { createHudInspectAdapter } from './hud-inspect-adapter';
import { createAppStore } from './store';

function createHudDomFixture(): void {
  document.body.innerHTML = `
    <div id="hoverPill"><span id="hoverTitle"></span><span id="hoverSub"></span></div>
    <div id="inspectStage" aria-hidden="true" inert>
      <div id="insSeal"></div>
      <div id="insTag"></div>
      <h2 id="insTitle"></h2>
      <div id="insSub"></div>
      <blockquote id="insQuote"></blockquote>
      <div id="insMeta"></div>
      <span id="insIndexLabel"></span>
      <span id="insIndexNum"></span>
      <p id="insHint"></p>
      <button id="insCloseBtn" type="button">Close</button>
      <button id="insPrevBtn" type="button">Prev</button>
      <button id="insNextBtn" type="button">Next</button>
      <button id="insRepaintBtn" type="button">Repaint</button>
      <button id="insExplodeBtn" type="button">Explode</button>
    </div>
    <div id="floatLabels"></div>
    <section id="shichenModal" class="shichen-modal" aria-hidden="true" inert>
      <button id="shichenCloseBtn" type="button">Close Modal</button>
    </section>
    <div id="epiLightbox" class="epi-lightbox" aria-hidden="true" inert></div>
  `;
}

function createStubAudio(): SpatialAudioEngine {
  return {
    setInspectDucking: vi.fn(),
    playDaoistQing: vi.fn(),
    playTempleBell: vi.fn(),
    playWoodMortise: vi.fn(),
    computePanFrom3D: vi.fn(() => 0),
  } as unknown as SpatialAudioEngine;
}

describe('src/app/hud-inspect-adapter — overlay modal priority & focus RAF cleanup', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('yields Escape/Tab to open overlay modals, blocks float-label clicks while modal is open, and cancels focus RAF on close/dispose', () => {
    createHudDomFixture();

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    const cancelRafSpy = vi.fn((id: number) => {
      rafQueue.delete(id);
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(cancelRafSpy);

    const store = createAppStore();
    store.state.runtime.entered = true;
    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;
    const firstWin = WINDOWS[0]!;
    const windowEntry: WindowEntry = {
      win: firstWin,
      group: new THREE.Group(),
      basePos: new THREE.Vector3(0, 2, -10),
      normal: new THREE.Vector3(0, 0, 1),
      isPortal: false,
      animVal: 1,
    } as unknown as WindowEntry;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      artifactGroup: new THREE.Group(),
      windowEntries: [windowEntry],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const shichenCloseBtn = document.getElementById('shichenCloseBtn')!;
    const insCloseBtn = document.getElementById('insCloseBtn')!;
    const floatBtn = document.querySelector<HTMLButtonElement>('#floatLabels button')!;
    expect(floatBtn).not.toBeNull();

    // While #shichenModal or #epiLightbox is open, clicking a float-label must NOT open #inspectStage
    document.body.classList.add('shichen-open');
    floatBtn.click();
    expect(store.state.interaction.inspecting).toBeNull();
    document.body.classList.remove('shichen-open');
    document.body.classList.add('lightbox-open');
    floatBtn.click();
    expect(store.state.interaction.inspecting).toBeNull();
    document.body.classList.remove('lightbox-open');

    // Even if inspect was already open when an overlay modal stacks on top, Escape & Tab must yield to the modal
    floatBtn.click();
    expect(store.state.interaction.inspecting).not.toBeNull();
    expect(rafQueue.size).toBe(1);

    document.body.classList.add('shichen-open');
    shichenCloseBtn.focus();
    const escWhileModalOpen = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    window.dispatchEvent(escWhileModalOpen);
    expect(store.state.interaction.inspecting).not.toBeNull();

    const tabWhileModalOpen = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    window.dispatchEvent(tabWhileModalOpen);
    expect(tabWhileModalOpen.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(shichenCloseBtn);

    // Once modal closes, Escape closes #inspectStage and cancels pending focus RAF
    document.body.classList.remove('shichen-open');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(store.state.interaction.inspecting).toBeNull();
    expect(cancelRafSpy).toHaveBeenCalledTimes(1);
    expect(rafQueue.size).toBe(0);

    // Re-opening inspect and disposing cancels pending focus RAF so insCloseBtn is never focused post-dispose
    adapter.inspectWindow(firstWin);
    expect(rafQueue.size).toBe(1);
    const focusSpy = vi.spyOn(insCloseBtn, 'focus');
    adapter.dispose();
    expect(cancelRafSpy).toHaveBeenCalledTimes(2);
    expect(rafQueue.size).toBe(0);
    expect(focusSpy).not.toHaveBeenCalled();
  });

  it('reveals Act 2 紫霄宝鼎 before the 3 Zixiao Main Hall detail tags upon entering the plaza', () => {
    createHudDomFixture();

    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const store = createAppStore();
    store.state.runtime.entered = true;
    store.state.route.currentP = 0.405;
    store.state.interaction.act2CurtainVis = 0;

    const eventBus = createAppEventBus();
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    const canvas = document.createElement('canvas');
    const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;

    const censerPos = new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.1);
    const hotspotWorldPositions = [
      new THREE.Vector3(0, TERRACE2_Y + 5.8, -94.8),
      new THREE.Vector3(-4.2, TERRACE2_Y + 6.4, -94.8),
      new THREE.Vector3(4.2, TERRACE2_Y + 7.2, -94.8),
    ];
    const zixiaoDiorama = {
      censerPos,
      hotspotEntries: ZIXIAO_HOTSPOTS.map((spot, idx) => ({
        spot,
        worldPos: hotspotWorldPositions[idx]!,
      })),
    } as unknown as ZixiaoRoyalPlaza;

    const adapter = createHudInspectAdapter({
      store,
      eventBus,
      camera,
      renderer,
      acts34: null,
      zixiaoDiorama,
      artifactGroup: new THREE.Group(),
      windowEntries: [],
      interactables: [],
      raycaster: new THREE.Raycaster(),
      mirrorWater: {} as MirrorWaterSystem,
      wudangAudio: createStubAudio(),
    });

    const getTagByTitle = (title: string): HTMLButtonElement => {
      const btn = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#floatLabels button'),
      ).find((b) => b.querySelector('em')?.textContent === title);
      expect(btn).toBeDefined();
      return btn!;
    };

    const censerBtn = getTagByTitle('紫霄宝鼎');
    const hallBtns = ZIXIAO_HOTSPOTS.map((spot) => getTagByTitle(spot.shortLabel));

    // Entry into Zixiao Square (p=0.405, camZ=-68.8): 紫霄宝鼎 appears first; 3 hall tags remain hidden
    camera.position.set(0, 5.28, -68.8);
    camera.lookAt(0, 8.2, -95.1);
    camera.updateMatrixWorld();
    adapter.updateFloatingArtworkLabels();

    expect(Number(censerBtn.style.opacity)).toBeGreaterThan(0.8);
    expect(censerBtn.classList.contains('is-live')).toBe(true);
    for (const hb of hallBtns) {
      expect(Number(hb.style.opacity || '0')).toBe(0);
      expect(hb.classList.contains('is-live')).toBe(false);
    }

    // Stepping into the 780M 紫霄崇台 view (p=0.44, camZ=-74.1): all 3 Zixiao Main Hall tags are now live
    store.state.route.currentP = 0.44;
    camera.position.set(-1.55, 5.55, -74.1);
    camera.lookAt(0.2, 8.7, -95.1);
    camera.updateMatrixWorld();
    adapter.updateFloatingArtworkLabels();

    for (const hb of hallBtns) {
      expect(Number(hb.style.opacity)).toBeGreaterThan(0.8);
      expect(hb.classList.contains('is-live')).toBe(true);
    }

    adapter.dispose();
  });
});
