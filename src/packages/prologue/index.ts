/**
 * @package @wudang/prologue
 * Public entry point for the 「青绿破云 · 一息入山」 Anime Cinema × Live 3D Prologue.
 * Owns timeline decisions, 2-pass plate streaming, single-pass WebGL2 compositor,
 * Cut-3 live 3D crane fly-through, theater HUD, and port-driven audio choreography.
 */

export {
  MANIFEST_URL,
  DISSOLVE_START,
  MAX_POS,
  HEAD_FRAMES,
  readEdit,
  cutAt,
  lens,
  gatePose,
  cinemaBarHeight,
} from './lib/edit-timeline';

export { PROLOGUE_AUDIO_CUES } from './lib/prologue-audio';
export { bindFullscreen } from './lib/theater-hud';
export { createCinema3DCutRenderer, sampleCinema3DCutCurve } from './lib/cinema-3d-cut';
export { createPrologueDirector } from './lib/prologue-director';

export type {
  Cinema3DCutOptions,
  Cinema3DCutRenderArgs,
  Cinema3DCutRenderer,
  CropRect,
  Cut3CurveSample,
  CutState,
  GatePose,
  LiveCutFrameArgs,
  LiveCutPort,
  PlateStoreState,
  PrologueAudioPort,
  PrologueChapter,
  PrologueDirector,
  PrologueDirectorOptions,
  PrologueDirectorState,
  PrologueGateLayerRef,
  PrologueLayerRef,
  PrologueLayers,
  PrologueManifestRaw,
  PrologueEdit,
  ProloguePlayOptions,
  PrologueShot,
  PrologueShotId,
  Vec2Tuple,
} from './lib/types';
