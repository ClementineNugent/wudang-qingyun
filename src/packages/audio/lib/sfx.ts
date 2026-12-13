/**
 * Wudang Qingyun — Spatial SFX & Tactile Foley Collaborators.
 * Strongly typed implementation operating on AudioEngineInternalState (zero prototype mixins).
 */
import {
  BELL_ALLOWED_RATES,
  EPS_FLOOR,
  MAX_WATER_VOICES,
  PENTATONIC_RATES,
  QING_ALLOWED_RATES,
  SCALE_C_PENTATONIC_HZ,
  SCALE_D_MINOR_PENT_HZ,
  WATER_DROP_COOLDOWN_MS,
  clamp,
  computePanFrom3D,
  lerp,
  quantizePentatonicRate,
} from './constants';
import {
  getNowMs,
  registerActiveOneShot,
  registerActiveWaterVoice,
  type AudioEngineInternalState,
} from './context';
import {
  createPanner,
  duckMusic,
  getPinkNoiseBuffer,
  holdParam,
  isStereoPanner,
  loadBuffer,
  loadBuffers,
} from './graph';
import type {
  AudioBufferLike,
  AudioCameraLike,
  AudioNodeLike,
  AudioScheduledSourceLike,
  AudioTrackKey,
  BiquadFilterNodeLike,
  CelestialSubBreathOptions,
  DaoistQingOptions,
  GainNodeLike,
  IncenseCrackleOptions,
  OscillatorNodeLike,
  PaperFlipOptions,
  ReleaseSealChargeOptions,
  SampleOneShotOptions,
  SealStampOptions,
  SilkWindSwishOptions,
  TempleBellOptions,
  WoodMortiseOptions,
} from './types';

function disconnectAll(nodes: readonly AudioNodeLike[]): void {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
}

/**
 * Preload tactile foley silently in the background (wood/seal/paper ~50 KB total).
 */
export function ensureTactileFoley(state: AudioEngineInternalState): void {
  if (state.sfxRequested || !state.ctx) return;
  state.sfxRequested = true;
  loadBuffers(state, ['wood', 'seal', 'paper']).then(() => {
    if (!state.buffers.wood || !state.buffers.seal || !state.buffers.paper) {
      state.sfxRequested = false;
    }
  });
}

export function playSampleOneShot(
  state: AudioEngineInternalState,
  key: AudioTrackKey,
  {
    gain = 0.45,
    rate = 1.0,
    rateJitter = 0.015,
    gainJitter = 0.06,
    pan = 0,
    duckDb = 0,
  }: SampleOneShotOptions = {},
): void {
  if (!state.ctx || !state.soundOn) return;
  const playWithBuffer = (buf: AudioBufferLike | null) => {
    if (!buf || !state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
    try {
      const ctx = state.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const jitterR = 1 + (Math.random() * 2 - 1) * rateJitter;
      const jitterG = 1 + (Math.random() * 2 - 1) * gainJitter;
      src.playbackRate.setValueAtTime(clamp(rate * jitterR, 0.65, 1.55), ctx.currentTime);

      const g = ctx.createGain();
      g.gain.setValueAtTime(clamp(gain * jitterG, 0.01, 1.0), ctx.currentTime);

      const panner = createPanner(state, pan);
      const nodes: AudioNodeLike[] = [src, g];
      src.connect(g);
      if (panner) {
        g.connect(panner);
        panner.connect(state.nodes.sfxBus);
        nodes.push(panner);
      } else {
        g.connect(state.nodes.sfxBus);
      }

      if (duckDb < -0.5) {
        duckMusic(state, duckDb, 0.16, 0.6);
      }

      registerActiveOneShot(state, src, nodes, { fadeGain: g, oscs: [src] });
      src.start(0);
    } catch {
      // Ignore AudioNode scheduling failures on closed contexts
    }
  };

  const cached = state.buffers[key];
  if (cached) {
    playWithBuffer(cached);
  } else {
    loadBuffer(state, key).then((buf) => {
      if (buf) playWithBuffer(buf);
    });
  }
}

/**
 * 1. Grand Ming Yongle Bronze Temple Bell (9.5s C3 open-fifth hum + slow azimuthal beat).
 *    Quantized to C/Am/Dm pentatonic harmonic intervals so legacy callers never detune.
 */
export function playTempleBell(
  state: AudioEngineInternalState,
  { gain = 0.56, rate = PENTATONIC_RATES.BELL_C3, pan = 0, duckDb = -3.2 }: TempleBellOptions = {},
): void {
  const safeRate = quantizePentatonicRate(rate, BELL_ALLOWED_RATES);
  playSampleOneShot(state, 'bell', {
    gain,
    rate: safeRate,
    rateJitter: 0.002,
    gainJitter: 0.05,
    pan,
    duckDb,
  });
}

/**
 * 2. Delicate Daoist Bronze Qing (G4/D5 open fifth, crisp restrained gallery shimmer).
 *    Quantized to C/Am/Dm pentatonic harmonic intervals so legacy callers never detune.
 */
export function playDaoistQing(
  state: AudioEngineInternalState,
  { gain = 0.3, rate = PENTATONIC_RATES.QING_G4, pan = 0 }: DaoistQingOptions = {},
): void {
  const safeRate = quantizePentatonicRate(rate, QING_ALLOWED_RATES);
  playSampleOneShot(state, 'qing', {
    gain,
    rate: safeRate,
    rateJitter: 0.002,
    gainJitter: 0.08,
    pan,
    duckDb: 0,
  });
}

/**
 * 3. Aged Nanmu Mortise-and-Tenon Wood Foley (Twelve-Beams inspection & explode/lock).
 */
export function playWoodMortise(
  state: AudioEngineInternalState,
  { exploded = false, gain = 0.48, pan = 0 }: WoodMortiseOptions = {},
): void {
  playSampleOneShot(state, 'wood', {
    gain,
    rate: exploded ? 1.08 : 0.94,
    rateJitter: 0.035,
    gainJitter: 0.07,
    pan,
    duckDb: 0,
  });
}

/**
 * 4. Shoushan Stone Seal Stamp onto Xuan Paper (Postcard seal + Taiji commit).
 */
export function playSealStamp(
  state: AudioEngineInternalState,
  { gain = 0.54, pan = 0 }: SealStampOptions = {},
): void {
  playSampleOneShot(state, 'seal', {
    gain,
    rate: 1.0,
    rateJitter: 0.025,
    gainJitter: 0.05,
    pan,
    duckDb: -2.0,
  });
}

/**
 * 5. Handmade Xuan Paper Flip Foley (Dual-sided postcard turn).
 */
export function playPaperFlip(
  state: AudioEngineInternalState,
  { gain = 0.44, pan = 0 }: PaperFlipOptions = {},
): void {
  playSampleOneShot(state, 'paper', {
    gain,
    rate: 1.0,
    rateJitter: 0.045,
    gainJitter: 0.07,
    pan,
    duckDb: 0,
  });
}

/**
 * 5B. Golden Summit 1.2s Gather-Qi Bronze Qing Swell & Cinnabar Seal Release Ritual.
 *     Locked strictly to Act 4 D-minor pentatonic (D4/A4/D5 + bronze singing-bowl partial).
 */
export function startSealCharge(state: AudioEngineInternalState): boolean {
  releaseSealCharge(state, { completed: false, immediate: true });
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return false;
  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    ensureTactileFoley(state);

    // Feather-soft wooden mallet kiss on bronze qing rim at touch-down
    playDaoistQing(state, { gain: 0.09, rate: PENTATONIC_RATES.QING_G4, pan: -0.05 });

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(EPS_FLOOR, now);
    masterGain.gain.linearRampToValueAtTime(0.016, now + 0.08);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(1.1, now);
    lpf.frequency.setValueAtTime(460, now);

    // Gentle singing-bowl tremolo LFO (2.2 Hz -> 5.2 Hz as qi intensifies)
    const bowlAmp = ctx.createGain();
    bowlAmp.gain.setValueAtTime(0.84, now);
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(2.2, now);
    lfoDepth.gain.setValueAtTime(0.14, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(bowlAmp.gain);

    // 4 Dm-pentatonic bronze qing bowl partials (D4, A4, D5, luminous bronze overtone ~1486Hz)
    const partialSpecs: readonly [number, number, OscillatorType][] = [
      [293.66, 0.44, 'sine'],
      [440.0, 0.24, 'sine'],
      [587.33, 0.22, 'sine'],
      [1486.0, 0.1, 'sine'],
    ];
    const oscNodes: OscillatorNodeLike[] = [];
    const gainNodes: GainNodeLike[] = [];
    for (const [hz, amp, type] of partialSpecs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, now);
      g.gain.setValueAtTime(amp, now);
      osc.connect(g);
      g.connect(bowlAmp);
      osc.start(now);
      oscNodes.push(osc);
      gainNodes.push(g);
    }

    // Subtle converging summit cloud-mist breath (bandpass pink noise rising with charge)
    let windSrc: ReturnType<typeof ctx.createBufferSource> | null = null;
    let windBp: BiquadFilterNodeLike | null = null;
    let windGain: GainNodeLike | null = null;
    const noiseBuf = getPinkNoiseBuffer(state);
    if (noiseBuf) {
      windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      windBp = ctx.createBiquadFilter();
      windBp.type = 'bandpass';
      windBp.frequency.setValueAtTime(300, now);
      windBp.Q.setValueAtTime(1.55, now);
      windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.01, now);
      windSrc.connect(windBp);
      windBp.connect(windGain);
      windGain.connect(masterGain);
      windSrc.start(now, Math.random() * 0.6);
    }

    bowlAmp.connect(lpf);
    lpf.connect(masterGain);
    masterGain.connect(state.nodes.sfxBus);
    lfo.start(now);

    if (state.nodes.musicDuckBus) {
      try {
        const mg = state.nodes.musicDuckBus.gain;
        holdParam(mg, now);
        mg.setTargetAtTime(0.7, now, 0.2);
      } catch {
        // Ignore AudioParam error
      }
    }

    state.sealCharge = {
      masterGain,
      lpf,
      bowlAmp,
      lfo,
      lfoDepth,
      oscNodes,
      gainNodes,
      windSrc,
      windBp,
      windGain,
      midShimmerPlayed: false,
      peakShimmerPlayed: false,
      lastUpdateMs: 0,
    };
    state.sealChargeActive = true;
    return true;
  } catch {
    state.sealCharge = null;
    state.sealChargeActive = false;
    return false;
  }
}

export function updateSealCharge(state: AudioEngineInternalState, progress = 0): void {
  const ch = state.sealCharge;
  if (!ch || !state.ctx || !state.soundOn) return;
  const u = clamp(Number(progress) || 0, 0, 1);
  const nowMs = getNowMs();
  if (u < 0.995 && nowMs - ch.lastUpdateMs < 28) return;
  ch.lastUpdateMs = nowMs;

  try {
    const now = state.ctx.currentTime;
    const curve = Math.pow(u, 1.32);
    const targetGain = 0.016 + curve * 0.155;
    const targetLpf = 460 + Math.pow(u, 1.18) * 2180;
    const targetLfoHz = 2.2 + u * 3.1;

    ch.masterGain.gain.setTargetAtTime(targetGain, now, 0.055);
    ch.lpf.frequency.setTargetAtTime(targetLpf, now, 0.06);
    ch.lfo.frequency.setTargetAtTime(targetLfoHz, now, 0.07);
    const overtoneOsc = ch.oscNodes[3];
    if (overtoneOsc) {
      overtoneOsc.frequency.setTargetAtTime(1486.0 * (1 + u * 0.0052), now, 0.06);
    }
    if (ch.windBp && ch.windGain) {
      ch.windBp.frequency.setTargetAtTime(300 + u * 720, now, 0.06);
      ch.windGain.gain.setTargetAtTime(0.012 + curve * 0.095, now, 0.06);
    }

    if (!ch.midShimmerPlayed && u >= 0.56) {
      ch.midShimmerPlayed = true;
      playDaoistQing(state, { gain: 0.13, rate: PENTATONIC_RATES.QING_A4, pan: 0.12 });
    }
    if (!ch.peakShimmerPlayed && u >= 0.995) {
      ch.peakShimmerPlayed = true;
      playDaoistQing(state, { gain: 0.2, rate: PENTATONIC_RATES.QING_C5, pan: -0.06 });
    }
  } catch {
    // Ignore AudioParam error
  }
}

export function releaseSealCharge(
  state: AudioEngineInternalState,
  { completed = false, immediate = false }: ReleaseSealChargeOptions = {},
): void {
  const ch = state.sealCharge;
  state.sealCharge = null;
  state.sealChargeActive = false;

  if (ch && state.ctx) {
    try {
      const now = state.ctx.currentTime;
      const fadeSec = immediate ? 0.03 : completed ? 0.24 : 0.36;
      holdParam(ch.masterGain.gain, now);
      ch.masterGain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.015, fadeSec * 0.34));
      if (ch.windGain) {
        holdParam(ch.windGain.gain, now);
        ch.windGain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.015, fadeSec * 0.28));
      }
      const teardown = () => {
        for (const o of ch.oscNodes) {
          try {
            o.stop();
          } catch {
            // Ignore already stopped
          }
          try {
            o.disconnect();
          } catch {
            // Ignore disconnect
          }
        }
        for (const g of ch.gainNodes) {
          try {
            g.disconnect();
          } catch {
            // Ignore disconnect
          }
        }
        try {
          ch.lfo.stop();
        } catch {
          // Ignore already stopped
        }
        disconnectAll([ch.lfo, ch.lfoDepth, ch.bowlAmp, ch.lpf, ch.masterGain]);
        if (ch.windSrc) {
          try {
            ch.windSrc.stop();
          } catch {
            // Ignore already stopped
          }
          try {
            ch.windSrc.disconnect();
          } catch {
            // Ignore disconnect
          }
        }
        if (ch.windBp) {
          try {
            ch.windBp.disconnect();
          } catch {
            // Ignore disconnect
          }
        }
        if (ch.windGain) {
          try {
            ch.windGain.disconnect();
          } catch {
            // Ignore disconnect
          }
        }
      };

      if (immediate) {
        teardown();
      } else {
        const tid = setTimeout(
          () => {
            state.sfxTimers.delete(tid);
            teardown();
          },
          Math.round((fadeSec + 0.14) * 1000),
        );
        state.sfxTimers.add(tid);
      }
    } catch {
      // Ignore release errors
    }
  }

  if (state.ctx && state.nodes.musicDuckBus && !completed) {
    try {
      const now = state.ctx.currentTime;
      holdParam(state.nodes.musicDuckBus.gain, now);
      state.nodes.musicDuckBus.gain.setTargetAtTime(1.0, now, 0.22);
    } catch {
      // Ignore AudioParam error
    }
  }

  if (completed && state.ctx && state.soundOn) {
    playSealStamp(state, { gain: 0.62, pan: 0 });
    playPaperFlip(state, { gain: 0.3, pan: 0.06 });
    const cueGen = state.cueGen;
    const cid = setTimeout(() => {
      state.cueTimers.delete(cid);
      if (!state.ctx || !state.soundOn || cueGen !== state.cueGen) return;
      playDaoistQing(state, { gain: 0.34, rate: PENTATONIC_RATES.QING_C5, pan: -0.08 });
      playTempleBell(state, {
        gain: 0.46,
        rate: PENTATONIC_RATES.BELL_D3,
        pan: 0.05,
        duckDb: -2.6,
      });
    }, 68);
    state.cueTimers.add(cid);
  }
}

/**
 * 6. Spatial Water-Drop & Guqin Silk-String Harmonic (水镜抚琴).
 *    Harmonically locked to active act (C-pentatonic in Acts 1-3, Dm-pentatonic in Act 4).
 */
export function playWaterDropChime(
  state: AudioEngineInternalState,
  wx = 0,
  wz = 0,
  camera: AudioCameraLike | null = null,
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  const nowMs = getNowMs();
  if (nowMs - state.lastWaterDropTs < WATER_DROP_COOLDOWN_MS) return;
  if (state.activeWaterVoices >= MAX_WATER_VOICES) return;
  state.lastWaterDropTs = nowMs;

  const oscNodes: AudioScheduledSourceLike[] = [];
  const allNodes: AudioNodeLike[] = [];
  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const scale = state.currentProgress >= 0.75 ? SCALE_D_MINOR_PENT_HZ : SCALE_C_PENTATONIC_HZ;
    const rawIdx = Math.abs(Math.floor(wx * 1.15 + wz * 0.65)) % scale.length;
    let idx = rawIdx;
    if (rawIdx === state.lastWaterNoteIdx || rawIdx === state.lastWaterHashIdx) {
      const step = Math.random() < 0.62 ? 1 : 2;
      idx = ((state.lastWaterNoteIdx >= 0 ? state.lastWaterNoteIdx : rawIdx) + step) % scale.length;
    }
    state.lastWaterHashIdx = rawIdx;
    state.lastWaterNoteIdx = idx;
    const centFactor = Math.pow(2, ((Math.random() * 2 - 1) * 5) / 1200);
    const chosenHz = scale[idx] ?? scale[0] ?? 523.25;
    const baseHz = chosenHz * centFactor;
    const dist3d = camera?.position
      ? Math.hypot(wx - camera.position.x, wz - camera.position.z)
      : 6.0;
    const distGain = 1.0 - clamp((dist3d - 4.0) / 42.0, 0, 1) * 0.58;
    const vel = (0.86 + Math.random() * 0.24) * distGain;
    const pan = camera ? computePanFrom3D(wx, wz, camera) : clamp(wx * 0.09, -0.62, 0.62);

    const voiceBus = ctx.createGain();
    const panner = createPanner(state, pan);
    allNodes.push(voiceBus);
    voiceBus.gain.setValueAtTime(vel, now);
    if (panner) {
      allNodes.push(panner);
      voiceBus.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      voiceBus.connect(state.nodes.sfxBus);
    }

    // A. Organic water-droplet bubble cavity
    const dropOsc = ctx.createOscillator();
    const dropBp = ctx.createBiquadFilter();
    const dropGain = ctx.createGain();
    allNodes.push(dropOsc, dropBp, dropGain);
    dropOsc.type = 'sine';
    dropOsc.frequency.setValueAtTime(baseHz * 0.78, now);
    dropOsc.frequency.exponentialRampToValueAtTime(baseHz * 1.18, now + 0.036);
    dropBp.type = 'bandpass';
    dropBp.frequency.setValueAtTime(baseHz * 1.05, now);
    dropBp.Q.setValueAtTime(2.6, now);
    dropGain.gain.setValueAtTime(EPS_FLOOR, now);
    dropGain.gain.exponentialRampToValueAtTime(0.085, now + 0.006);
    dropGain.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + 0.11);
    dropOsc.connect(dropBp);
    dropBp.connect(dropGain);
    dropGain.connect(voiceBus);
    dropOsc.start(now);
    oscNodes.push(dropOsc);
    dropOsc.stop(now + 0.13);

    // B. Silk-string Guqin harmonic (3 damped partials through warm dynamic LPF)
    const stringLPF = ctx.createBiquadFilter();
    allNodes.push(stringLPF);
    stringLPF.type = 'lowpass';
    stringLPF.frequency.setValueAtTime(Math.min(4800, baseHz * 4.5), now + 0.012);
    stringLPF.frequency.exponentialRampToValueAtTime(Math.max(680, baseHz * 1.35), now + 1.45);
    stringLPF.Q.setValueAtTime(0.7, now + 0.012);
    stringLPF.connect(voiceBus);

    const partials: readonly [number, number, number][] = [
      [1.0, 0.058, 1.75],
      [2.001, 0.022, 0.92],
      [3.004, 0.008, 0.36],
    ];
    let longestOsc: OscillatorNodeLike | null = null;
    let longestEnd = -Infinity;
    for (const [mult, amp, decaySec] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      allNodes.push(osc, g);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * mult, now + 0.012);
      g.gain.setValueAtTime(EPS_FLOOR, now + 0.012);
      g.gain.exponentialRampToValueAtTime(amp, now + 0.032);
      g.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + 0.032 + decaySec);
      osc.connect(g);
      g.connect(stringLPF);
      const stopAt = now + 0.06 + decaySec;
      osc.start(now + 0.012);
      oscNodes.push(osc);
      osc.stop(stopAt);
      if (stopAt > longestEnd) {
        longestEnd = stopAt;
        longestOsc = osc;
      }
    }

    registerActiveWaterVoice(state, longestOsc, oscNodes, allNodes);
  } catch {
    for (const o of oscNodes) {
      try {
        o.stop();
      } catch {
        // Ignore already stopped
      }
    }
    disconnectAll(allNodes);
  }
}

/**
 * 7. Zero-byte Synthesized Silk-Sleeve / Feishu Wing-Glide Air Whoosh (御风掠云).
 *    Accepts either (pan, intensity) or ({ pan, intensity }).
 */
export function playSilkWindSwish(
  state: AudioEngineInternalState,
  panOrOpts: number | SilkWindSwishOptions = 0,
  intensityArg = 0.65,
): void {
  let pan = 0;
  let intensity = intensityArg;
  if (typeof panOrOpts === 'object' && panOrOpts !== null) {
    intensity = panOrOpts.intensity ?? 0.65;
    pan = panOrOpts.pan ?? 0;
  } else {
    pan = panOrOpts;
  }
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  const noiseBuf = getPinkNoiseBuffer(state);
  if (!noiseBuf) return;

  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const lvl = clamp(Number(intensity) || 0.65, 0.1, 1.0);
    const startPan = clamp(Number(pan) || 0, -0.75, 0.75);
    const dur = lerp(0.58, 0.96, lvl);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const offset = Math.random() * Math.max(0.1, noiseBuf.duration - dur);

    const bpMain = ctx.createBiquadFilter();
    bpMain.type = 'bandpass';
    bpMain.Q.setValueAtTime(1.65, now);
    bpMain.frequency.setValueAtTime(lerp(340, 480, lvl), now);
    bpMain.frequency.exponentialRampToValueAtTime(lerp(1150, 1780, lvl), now + dur * 0.36);
    bpMain.frequency.exponentialRampToValueAtTime(420, now + dur);

    const bpAir = ctx.createBiquadFilter();
    bpAir.type = 'bandpass';
    bpAir.Q.setValueAtTime(2.3, now);
    bpAir.frequency.setValueAtTime(1100, now);
    bpAir.frequency.exponentialRampToValueAtTime(lerp(2400, 3600, lvl), now + dur * 0.32);
    bpAir.frequency.exponentialRampToValueAtTime(1350, now + dur);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.32, now);

    const envGain = ctx.createGain();
    const peakGain = 0.26 * lvl;
    envGain.gain.setValueAtTime(EPS_FLOOR, now);
    envGain.gain.exponentialRampToValueAtTime(peakGain, now + dur * 0.28);
    envGain.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

    const panner = createPanner(state, startPan);
    if (isStereoPanner(panner)) {
      const endPan = clamp(startPan + (startPan <= 0 ? 0.22 : -0.22), -0.78, 0.78);
      panner.pan.linearRampToValueAtTime(endPan, now + dur);
    }

    const nodes: AudioNodeLike[] = [src, bpMain, bpAir, airGain, envGain];
    src.connect(bpMain);
    src.connect(bpAir);
    bpMain.connect(envGain);
    bpAir.connect(airGain);
    airGain.connect(envGain);
    if (panner) {
      nodes.push(panner);
      envGain.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      envGain.connect(state.nodes.sfxBus);
    }

    registerActiveOneShot(state, src, nodes, { fadeGain: envGain, oscs: [src] });
    src.start(now, offset, dur + 0.04);
  } catch {
    // Ignore playback failures
  }
}

/**
 * 8. Zero-byte Synthesized Celestial Xuanwu Sub-Harmonic Breath (玄武云穹低频共鸣).
 *    Accepts either (intensity) or ({ pan, intensity }).
 */
export function playCelestialSubBreath(
  state: AudioEngineInternalState,
  intensityOrOpts: number | CelestialSubBreathOptions = 0.72,
): void {
  let pan = 0;
  let intensity = 0.72;
  if (typeof intensityOrOpts === 'object' && intensityOrOpts !== null) {
    pan = intensityOrOpts.pan ?? 0;
    intensity = intensityOrOpts.intensity ?? 0.72;
  } else {
    intensity = intensityOrOpts;
  }
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;

  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const lvl = clamp(Number(intensity) || 0.72, 0.1, 1.0);
    const dur = 3.4;

    const masterEnv = ctx.createGain();
    const peakGain = 0.21 * lvl;
    masterEnv.gain.setValueAtTime(EPS_FLOOR, now);
    masterEnv.gain.exponentialRampToValueAtTime(peakGain, now + 1.15);
    masterEnv.gain.linearRampToValueAtTime(peakGain * 0.82, now + 1.95);
    masterEnv.gain.setValueAtTime(peakGain * 0.82, now + 1.95);
    masterEnv.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(0.85, now);
    lpf.frequency.setValueAtTime(190, now);
    lpf.frequency.exponentialRampToValueAtTime(360, now + 1.25);
    lpf.frequency.exponentialRampToValueAtTime(140, now + dur);

    const panner = createPanner(state, clamp(Number(pan) || 0, -0.5, 0.5));
    lpf.connect(masterEnv);
    if (panner) {
      masterEnv.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      masterEnv.connect(state.nodes.sfxBus);
    }

    const isAct4Dm = state.targetMusicKey === 'act4' || state.currentProgress >= 0.72;
    const rootHz = isAct4Dm ? 73.416 : 65.406;
    const fifthHz = isAct4Dm ? 110.0 : 97.999;

    const oscRoot = ctx.createOscillator();
    const gRoot = ctx.createGain();
    oscRoot.type = 'sine';
    oscRoot.frequency.setValueAtTime(rootHz, now);
    gRoot.gain.setValueAtTime(0.64, now);
    oscRoot.connect(gRoot);
    gRoot.connect(lpf);

    const oscFifth = ctx.createOscillator();
    const gFifth = ctx.createGain();
    oscFifth.type = 'sine';
    oscFifth.frequency.setValueAtTime(fifthHz, now);
    gFifth.gain.setValueAtTime(0.36, now);
    oscFifth.connect(gFifth);
    gFifth.connect(lpf);

    let windSrc: ReturnType<typeof ctx.createBufferSource> | null = null;
    let windGain: GainNodeLike | null = null;
    const noiseBuf = getPinkNoiseBuffer(state);
    if (noiseBuf) {
      windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.24, now);
      windSrc.connect(windGain);
      windGain.connect(lpf);
      windSrc.start(now, 0, dur + 0.08);
    }

    if (lvl >= 0.5) {
      duckMusic(state, -1.8, 0.35, 1.35);
    }

    const nodes: AudioNodeLike[] = [oscRoot, oscFifth, gRoot, gFifth, lpf, masterEnv];
    const oscs: AudioScheduledSourceLike[] = [oscRoot, oscFifth];
    if (panner) nodes.push(panner);
    if (windSrc) {
      nodes.push(windSrc);
      oscs.push(windSrc);
    }
    if (windGain) nodes.push(windGain);

    registerActiveOneShot(state, oscRoot, nodes, { fadeGain: masterEnv, oscs });
    oscRoot.start(now);
    oscFifth.start(now);
    oscRoot.stop(now + dur + 0.08);
    oscFifth.stop(now + dur + 0.08);
  } catch {
    // Ignore playback failures
  }
}

/**
 * 11. Zero-byte Warm Sandalwood Incense Ember Crackle & Soft Bronze Hum (紫霄宝鼎燃香).
 */
export function playIncenseCrackle(
  state: AudioEngineInternalState,
  panOrOpts: number | IncenseCrackleOptions = {},
  intensityArg = 0.65,
): void {
  if (!state.ctx || !state.soundOn || !state.nodes.sfxBus) return;
  let pan = 0.0;
  let intensity = 0.65;
  if (typeof panOrOpts === 'object' && panOrOpts !== null) {
    pan = panOrOpts.pan ?? 0.0;
    intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.65;
  } else {
    pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : 0.0;
    intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.65;
  }
  const noiseBuf = getPinkNoiseBuffer(state);
  if (!noiseBuf) return;

  try {
    const ctx = state.ctx;
    const now = ctx.currentTime;
    const lvl = clamp(Number(intensity) || 0.65, 0.15, 1.0);
    const dur = 0.82;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2600, now);
    hp.Q.setValueAtTime(1.8, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(EPS_FLOOR, now);
    env.gain.exponentialRampToValueAtTime(0.08 * lvl, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.03 * lvl, now + 0.35);
    env.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

    const panner = createPanner(state, clamp(Number(pan) || 0, -0.65, 0.65));
    const nodes: AudioNodeLike[] = [src, hp, env];
    src.connect(hp);
    hp.connect(env);
    if (panner) {
      nodes.push(panner);
      env.connect(panner);
      panner.connect(state.nodes.sfxBus);
    } else {
      env.connect(state.nodes.sfxBus);
    }

    registerActiveOneShot(state, src, nodes, { fadeGain: env, oscs: [src] });
    src.start(now, Math.random() * 0.6, dur + 0.03);
  } catch {
    // Ignore playback failures
  }
}
