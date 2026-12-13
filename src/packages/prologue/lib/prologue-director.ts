/**
 * Wudang Prologue Director — 「青绿破云 · 一息入山」 Anime Cinema × Live 3D Prologue Orchestrator.
 * Coordinates streaming anime plates, single-pass WebGL2 compositor stage, Cut-3 live 3D crane arc,
 * theater HUD, and synchronized audio choreography through injected ports.
 */

import type * as THREE from 'three';
import {
  DISSOLVE_START,
  MANIFEST_URL,
  MAX_POS,
  MOTION_QUERY,
  clamp01,
  cutAt,
  gatePose,
} from './edit-timeline';
import { createFilmStage, type FilmStage } from './film-stage';
import { createPlateStore } from './plate-store';
import { createInterludeAudio } from './prologue-audio';
import { createInterludeRootDOM, type InterludeHUD } from './theater-hud';
import type {
  PrologueDirector,
  PrologueDirectorOptions,
  PrologueDirectorState,
  ProloguePlayOptions,
} from './types';

function detectReducedMotion(fallback: boolean): boolean {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return Boolean(fallback) || window.matchMedia(MOTION_QUERY).matches;
  }
  return Boolean(fallback);
}

function detectSoftwareGL(renderer: THREE.WebGLRenderer | null | undefined): boolean {
  try {
    const gl = renderer?.getContext();
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rawInfo = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const info = String(rawInfo ?? '');
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(info);
  } catch {
    return false;
  }
}

export function createPrologueDirector({
  renderer = null,
  cinema3D = null,
  audioPort = null,
  gateLayer = null,
  prefersReduced = false,
  manifestUrl = MANIFEST_URL,
  shots = null,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {},
}: PrologueDirectorOptions = {}): PrologueDirector {
  const media = createPlateStore({ manifestUrl, shots });
  const audio = createInterludeAudio(audioPort);

  let active = false;
  let paused = false;
  let crossingStarted = false;
  let crossingT = 0;
  let crossingElapsed = 0;
  let pos = 0;
  let target = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let scrubPauseUntil = 0;
  let revealFired = false;
  let completeFired = false;
  let playGen = 0;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let currentShotIdx = 0;
  let stage: FilmStage | null = null;
  let ui: InterludeHUD | null = null;

  function resolveGateLayer(): HTMLElement | null {
    if (gateLayer) return gateLayer;
    if (typeof document !== 'undefined') return document.getElementById('gateLayer');
    return null;
  }

  function hasUsableGL(): boolean {
    return Boolean(
      renderer &&
      typeof renderer.render === 'function' &&
      typeof renderer.getPixelRatio === 'function',
    );
  }

  function clearCleanupTimer(): void {
    if (cleanupTimer !== null) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
  }

  function scheduleMediaRelease(): void {
    clearCleanupTimer();
    cleanupTimer = setTimeout(() => {
      cleanupTimer = null;
      if (!active) media.release();
    }, 700);
  }

  function handleResize(): void {
    if (!active) return;
    media.resize(currentShotIdx);
    stage?.resize();
  }

  function attachWindowEvents(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
  }

  function detachWindowEvents(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
  }

  function teardownStageAndUI(): void {
    if (rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = 0;
    detachWindowEvents();
    stage?.dispose();
    stage = null;
    ui?.dispose();
    ui = null;
  }

  function finish({
    handoff = true,
    fadeSec = 0.5,
    emitComplete = true,
  }: {
    readonly handoff?: boolean;
    readonly fadeSec?: number;
    readonly emitComplete?: boolean;
  } = {}): void {
    if (completeFired && emitComplete) return;
    if (emitComplete) completeFired = true;
    playGen += 1;
    active = false;
    paused = false;
    crossingStarted = false;

    stage?.homeDpr();
    teardownStageAndUI();
    audio.stop(fadeSec, handoff);

    if (emitComplete && !revealFired) {
      revealFired = true;
      try {
        onReveal3D();
      } catch {
        // Ignore host reveal errors during teardown handoff.
      }
    }

    scheduleMediaRelease();

    if (emitComplete) {
      try {
        onComplete();
      } catch {
        // Ignore host completion errors during teardown handoff.
      }
    }
  }

  function beginCrossing(): void {
    if (crossingStarted || !active) return;
    crossingStarted = true;
    crossingT = 0;
    crossingElapsed = 0;
    paused = false;
    pos = Math.max(DISSOLVE_START, pos);
    target = pos;

    ui?.crossing();
    stage?.homeDpr();

    if (!revealFired) {
      revealFired = true;
      try {
        onReveal3D();
      } catch {
        // Ignore host reveal errors during crossing start.
      }
    }

    stage?.capture();
    if (typeof performance !== 'undefined') lastTs = performance.now();
  }

  function renderAt(dt: number, nowTs: number): void {
    const edit = media.getEdit();
    if (!edit || !stage) return;
    const reduced = detectReducedMotion(prefersReduced);
    const aspect =
      typeof window !== 'undefined' ? window.innerWidth / Math.max(1, window.innerHeight) : 16 / 9;

    const cut = cutAt(
      edit,
      crossingStarted ? DISSOLVE_START : pos,
      (i) => Boolean(media.get(i)),
      reduced,
    );
    if (cut.primary >= 0) currentShotIdx = cut.primary;

    const pose = gatePose(pos, aspect, crossingStarted ? crossingT : 0, reduced);
    stage.render(cut, pos, elapsed, dt, crossingStarted ? crossingT : 0);

    if (!crossingStarted) {
      ui?.update(cut, pos, pose.arrive > 0.12, reduced);
    }
    audio.update(pos, !crossingStarted && nowTs < scrubPauseUntil);
  }

  function tick(ts: number): void {
    if (!active) return;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }

    if (typeof document !== 'undefined' && document.hidden) {
      lastTs = ts;
      return;
    }

    const rawDt = lastTs ? Math.max(0.001, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const simDt = Math.min(0.05, rawDt);
    const clockDt = Math.min(0.25, rawDt);

    const edit = media.getEdit();
    if (!edit) {
      finish({ handoff: true, fadeSec: 0.35 });
      return;
    }

    const reduced = detectReducedMotion(prefersReduced);
    if (!paused) elapsed += simDt;

    if (!crossingStarted) {
      if (!paused && ts >= scrubPauseUntil) {
        const storySpeed = 3.0 / Math.max(6, edit.duration || 20);
        target = Math.min(DISSOLVE_START, target + storySpeed * clockDt);
      }
      const damp = 1 - Math.exp(-5.4 * clockDt);
      pos += (target - pos) * damp;
      if (Math.abs(target - pos) < 0.0005) pos = target;

      if (pos >= DISSOLVE_START - 0.003) {
        beginCrossing();
      }
    } else {
      const handoffDur = reduced ? 0.35 : Math.max(0.6, edit.handoffSeconds || 2.7);
      crossingElapsed += Math.min(0.5, rawDt);
      crossingT = clamp01(crossingElapsed / handoffDur);
      pos = DISSOLVE_START + crossingT * (MAX_POS - DISSOLVE_START);
      target = pos;
    }

    renderAt(simDt, ts);

    if (crossingStarted && crossingT >= 1) {
      finish({ handoff: true, fadeSec: 0.65 });
    }
  }

  function preloadPass1(): Promise<void> {
    clearCleanupTimer();
    return media.preload();
  }

  function seek(nextPos: number): void {
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    if (active && !crossingStarted && clamped >= DISSOLVE_START - 0.003) {
      beginCrossing();
    } else if (active && !crossingStarted) {
      const edit = media.getEdit();
      if (edit) {
        const cut = cutAt(
          edit,
          clamped,
          (i) => Boolean(media.get(i)),
          detectReducedMotion(prefersReduced),
        );
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      }
    }
  }

  function scrubBy(delta: number): void {
    if (!active || crossingStarted) return;
    target = Math.max(0, Math.min(DISSOLVE_START, target + delta));
    scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 1150;
    if (target >= DISSOLVE_START - 0.003) {
      beginCrossing();
    }
  }

  function togglePause(): void {
    if (!active || crossingStarted) return;
    paused = !paused;
    audio.pause(paused);
    ui?.showPause(paused);
  }

  function setSound(on: boolean): void {
    const enabled = Boolean(on);
    audio.setSound(enabled);
    ui?.showSound(enabled);
    try {
      onSoundChange(enabled);
    } catch {
      // Ignore host sound change errors.
    }
  }

  function skip(): void {
    if (!active) return;
    finish({ handoff: true, fadeSec: 0.45, emitComplete: true });
  }

  function stop(): void {
    if (!active) return;
    finish({ handoff: false, fadeSec: 0.25, emitComplete: false });
  }

  async function play({
    withSound = true,
    replay = false,
  }: ProloguePlayOptions = {}): Promise<void> {
    clearCleanupTimer();
    if (active) teardownStageAndUI();

    const gen = ++playGen;
    active = true;
    paused = false;
    crossingStarted = false;
    crossingT = 0;
    crossingElapsed = 0;
    pos = 0;
    target = 0;
    elapsed = 0;
    lastTs = 0;
    scrubPauseUntil = 0;
    revealFired = false;
    completeFired = false;
    currentShotIdx = 0;

    audio.start(Boolean(withSound), Boolean(replay));
    cinema3D?.warm();

    await media.preload();
    if (!active || gen !== playGen) return;

    const edit = media.getEdit();
    const hostGateLayer = resolveGateLayer();
    if (!edit || !hostGateLayer) {
      finish({ handoff: true, fadeSec: 0.35, emitComplete: true });
      return;
    }

    media.stream(1);
    const reduced = detectReducedMotion(prefersReduced);
    const glUsable = hasUsableGL();
    const software = glUsable ? detectSoftwareGL(renderer) : false;

    stage = createFilmStage({
      renderer: glUsable ? renderer : null,
      media,
      cinema3D,
      reduced,
      software,
      gateLayer: hostGateLayer,
      onLoss: () => {},
    });

    ui = createInterludeRootDOM(edit, {
      onSeek: (chapterPos: number) => {
        if (crossingStarted) return;
        const clamped = Math.max(0, Math.min(DISSOLVE_START - 0.01, chapterPos));
        target = clamped;
        pos = clamped;
        scrubPauseUntil = (typeof performance !== 'undefined' ? performance.now() : 0) + 600;
        const cut = cutAt(edit, clamped, (i) => Boolean(media.get(i)), reduced);
        media.stream(Math.max(0, cut.primary));
        renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);
      },
      onSound: () => setSound(!audio.isSoundOn()),
      onSkip: skip,
      onPause: togglePause,
      onPress: (nx: number, ny: number) => {
        stage?.pulse(nx, ny);
        audio.touch(nx, ny);
      },
      onMove: (nx: number, ny: number) => {
        if (stage) stage.pointer.set((nx - 0.5) * 2, (ny - 0.5) * 2);
      },
      onScrub: scrubBy,
    });

    ui.showSound(audio.isSoundOn());
    ui.showPause(false);
    attachWindowEvents();
    renderAt(0.016, typeof performance !== 'undefined' ? performance.now() : 0);

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function getState(): PrologueDirectorState {
    const ms = media.getState();
    return {
      active,
      paused,
      crossing: crossingStarted,
      pos,
      target,
      currentShotIdx,
      soundOn: audio.isSoundOn(),
      ...ms,
    };
  }

  function dispose(): void {
    clearCleanupTimer();
    playGen += 1;
    active = false;
    teardownStageAndUI();
    audio.stop(0.1, false);
    media.release();
  }

  return {
    preloadPass1,
    play,
    skip,
    stop,
    seek,
    setSound,
    getState,
    dispose,
  };
}
