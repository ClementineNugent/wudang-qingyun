/**
 * Cinema Audio Choreography for the 5-Cut Anime × 3D Prologue.
 * Drives synchronized temporal cues through the injected `PrologueAudioPort`
 * so `@wudang/prologue` stays decoupled from `@wudang/audio`.
 */

import { DISSOLVE_START, MAX_POS } from './edit-timeline';
import type { PrologueAudioPort } from './types';

export const PROLOGUE_AUDIO_CUES = Object.freeze({
  bell_open: 0.09,
  wipe_master: 0.72,
  qi_arc: 1.08,
  zixiao_3d: 1.48,
  summit_climax: 2.2,
  mirror_drop: 2.66,
  gate_qing: 2.78,
} as const);

const PROLOGUE_RATES = Object.freeze({
  BELL_C3: 1.0,
  QING_E4: 0.8409,
  QING_G4: 1.0,
} as const);

export interface InterludeAudioController {
  start(withSound: boolean, repeat: boolean): void;
  update(pos: number, scrubbing?: boolean): void;
  stop(fadeSec?: number, handoff?: boolean): void;
  isSoundOn(): boolean;
  setSound(on: boolean): void;
  pause(value: boolean): void;
  touch(x: number, y: number): void;
}

function hasAudioBuffer(audio: PrologueAudioPort, key: string): boolean {
  if (typeof audio.hasBuffer === 'function') return audio.hasBuffer(key);
  if (audio.buffers !== undefined) return Boolean(audio.buffers[key]);
  return true;
}

function hasAudioLoop(audio: PrologueAudioPort, key: string): boolean {
  if (typeof audio.hasLoop === 'function') return audio.hasLoop(key);
  return Boolean(audio.loops?.[key]);
}

export function createInterludeAudio(
  audio: PrologueAudioPort | null = null,
): InterludeAudioController {
  let playing = false;
  let enabled = false;
  let held = false;
  let replay = false;
  let last = 0;
  let warmed = false;
  let run = 0;
  const heard = new Set<string>();

  function cue(id: string, at: number, pos: number, play: () => void, sample?: string): void {
    if (!audio || heard.has(id) || pos < at) return;
    if (pos > at + 0.19 || pos - last > 0.14) {
      heard.add(id);
      return;
    }
    if (sample && !hasAudioBuffer(audio, sample)) return;
    heard.add(id);
    play();
  }

  function update(pos: number, scrubbing = false): void {
    if (!playing) return;
    if (audio && enabled && !held) {
      audio.updatePrologueMix(pos, DISSOLVE_START, MAX_POS);
      if (pos > 0.45 && !warmed && !replay) {
        warmed = true;
        void audio.loadBuffer?.('act1');
      }
      if (!scrubbing && pos >= last) {
        // Cut 1 (Peaks Dawn): deep bell opening
        cue(
          'bell_open',
          PROLOGUE_AUDIO_CUES.bell_open,
          pos,
          () =>
            audio.playTempleBell({
              gain: 0.48,
              rate: PROLOGUE_RATES.BELL_C3,
              pan: 0.18,
              duckDb: -2.8,
            }),
          'bell',
        );
        // Cut 1 -> Cut 2 Ink-Splash Wipe (Master): crisp silk wind slash
        cue('wipe_master', PROLOGUE_AUDIO_CUES.wipe_master, pos, () =>
          audio.playSilkWindSwish({ intensity: 0.74, pan: -0.35 }),
        );
        // Cut 2 Mid-Beat (Fly-Whisk Qi Arc): reverse silk rush + resonant qing
        cue('qi_arc', PROLOGUE_AUDIO_CUES.qi_arc, pos, () => {
          audio.playSilkWindSwish({ intensity: 0.64, pan: 0.4 });
          audio.playDaoistQing({ gain: 0.24, rate: PROLOGUE_RATES.QING_E4, pan: 0.22 });
        });
        // Cut 2 -> Cut 3 Ink-Burst into Live 3D Zixiao Hall: grand Zixiao reveal chord
        cue('zixiao_3d', PROLOGUE_AUDIO_CUES.zixiao_3d, pos, () => {
          audio.playZixiaoRevealChord?.();
          audio.playSilkWindSwish({ intensity: 0.56, pan: 0.0 });
        });
        // Cut 3 -> Cut 4 Golden Flare Climax (Tianzhu Summit & Xuanwu): summit climax + deep sub-breath
        cue('summit_climax', PROLOGUE_AUDIO_CUES.summit_climax, pos, () => {
          audio.playSummitCloudBreakClimax?.();
          audio.playCelestialSubBreath?.({ intensity: 0.5, pan: 0.0 });
        });
        // Cut 5 (Mirror Lake & Xuanyue Gate): pure water drop + clear Daoist qing after breath pause
        cue('mirror_drop', PROLOGUE_AUDIO_CUES.mirror_drop, pos, () =>
          audio.playWaterDropChime(-0.8, -3.2),
        );
        cue(
          'gate_qing',
          PROLOGUE_AUDIO_CUES.gate_qing,
          pos,
          () => audio.playDaoistQing({ gain: 0.24, rate: PROLOGUE_RATES.QING_G4, pan: -0.08 }),
          'qing',
        );
      }
    }
    last = pos;
  }

  function sync(first = false): void {
    const token = ++run;
    if (!playing || !audio) return;
    if (!enabled || held) {
      if (first) void audio.startPrologue({ withSound: false });
      else void audio.setSoundEnabled(false, 0.24);
      return;
    }

    audio.unlockFromGesture();
    const prepare = (): void => {
      if (token !== run || !playing || !enabled || held) return;
      audio.updatePrologueMix(last, DISSOLVE_START, MAX_POS);
      if (!hasAudioLoop(audio, 'wind')) {
        void audio.ensurePrologueWind();
      }
    };

    if (!first && hasAudioLoop(audio, 'prologue')) {
      Promise.resolve(audio.setSoundEnabled(true, 0.36))
        .then(prepare)
        .catch(() => {});
    } else {
      Promise.resolve(audio.startPrologue({ withSound: true, playWelcomeQing: false }))
        .then(prepare)
        .catch(() => {});
      if (first) audio.playCelestialSubBreath?.({ intensity: 0.4, pan: -0.06 });
    }
  }

  function start(withSound: boolean, repeat: boolean): void {
    replay = repeat;
    playing = true;
    enabled = withSound;
    held = false;
    warmed = false;
    last = 0;
    heard.clear();
    sync(true);
  }

  function stop(fadeSec = 0.5, handoff = false): void {
    if (!playing) return;
    playing = false;
    run += 1;
    if (!audio) return;
    if (handoff && enabled) return;
    audio.endPrologue({ fadeSec, keepStream: false });
    if (hasAudioLoop(audio, 'wind')) audio.stopLoop('wind', fadeSec);
    if (!enabled || !handoff) void audio.setSoundEnabled(false, fadeSec);
  }

  return {
    start,
    update,
    stop,
    isSoundOn: () => enabled,
    setSound(on: boolean): void {
      enabled = Boolean(on);
      sync();
    },
    pause(value: boolean): void {
      held = value;
      sync();
    },
    touch(x: number, y: number): void {
      if (audio && enabled && !held && playing) {
        audio.playWaterDropChime((x - 0.5) * 11, -2 - 6 * (1 - y));
      }
    },
  };
}
