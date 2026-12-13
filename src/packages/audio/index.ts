/**
 * @package @wudang/audio
 * Public entry point for the unified Spatial Web Audio Engine, pentatonic constants,
 * default singleton (`wudangAudio`), and 5-act UI/hydration adapter.
 */
import { PENTATONIC_RATES } from './lib/constants';
import { createSpatialAudioEngine } from './lib/engine';
import { createOpeningAudioAdapter } from './lib/opening-adapter';

export { PENTATONIC_RATES, createSpatialAudioEngine, createOpeningAudioAdapter };

export const wudangAudio = createSpatialAudioEngine({
  exposeGlobalDiagnostics: true,
});

export type {
  AmbienceTrackKey,
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioCameraLike,
  AudioContextLike,
  AudioContextStateLike,
  AudioDiagnostics,
  AudioFetchFn,
  AudioFetchResponseLike,
  AudioNodeLike,
  AudioParamLike,
  AudioTrackKey,
  BambooXiaoNoteOptions,
  BambooXiaoStep,
  BiquadFilterNodeLike,
  CancelPendingCuesOptions,
  CelestialSubBreathOptions,
  ConvolverNodeLike,
  CraneCallOptions,
  CreateOpeningAudioAdapterOptions,
  CreateSpatialAudioEngineOptions,
  DaoistQingOptions,
  DynamicsCompressorNodeLike,
  EndPrologueOptions,
  EnsureActStemsOptions,
  EnsureMidTracksOptions,
  FeishuChirpOptions,
  GainNodeLike,
  GuqinNoteSpec,
  GuqinPhraseOptions,
  IncenseCrackleOptions,
  LoopEntry,
  MusicTrackKey,
  OpeningAudioAdapter,
  OpeningAudioInterludePort,
  OpeningAudioStatePort,
  OscillatorNodeLike,
  PaperFlipOptions,
  PentatonicRates,
  ReleaseSealChargeOptions,
  SampleOneShotOptions,
  Scene3DMixInput,
  SceneMode,
  SealStampOptions,
  SetInspectDuckingOptions,
  SfxTrackKey,
  SilkWindSwishOptions,
  SpatialAudioEngine,
  StartPrologueOptions,
  StartScene3DOptions,
  StereoPannerNodeLike,
  TempleBellOptions,
  WoodMortiseOptions,
} from './lib/types';
