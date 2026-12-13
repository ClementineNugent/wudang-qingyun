/**
 * @package @wudang/prologue
 * Public entry point for the 「国风破云 × 实时 3D 飞掠五境 → 落回玄岳门」 Anime Cinema × Live 3D Prologue.
 * Owns timeline decisions, 2-pass plate streaming, dual-slot WebGL2 compositor,
 * 3-cut live 3D fly-through (Zixiao, Xuanwu Summit, Xuanyue 1:1 landing), theater HUD,
 * and port-driven audio choreography.
 */

export {
  MANIFEST_URL,
  DISSOLVE_START,
  MAX_POS,
  HEAD_FRAMES,
  readEdit,
  cutAt,
  lens,
  cinemaBarHeight,
} from './lib/edit-timeline';

export { PROLOGUE_AUDIO_CUES } from './lib/prologue-audio';
export { bindFullscreen } from './lib/theater-hud';
export { createCinema3DCutRenderer, sampleCinema3DCutCurve } from './lib/cinema-3d-cut';
export {
  createGinkgoPrologue3DRenderer,
  type GinkgoPrologue3DOptions,
  type GinkgoPrologue3DRenderer,
} from './lib/ginkgo-prologue-3d';
export {
  createGinkgoTaijiMasterRig,
  type GinkgoTaijiMasterRig,
  type TaijiMasterUpdateArgs,
} from './lib/ginkgo-taiji-master';
export { createPrologueDirector } from './lib/prologue-director';

export type {
  Cinema3DCutCurveSample,
  Cinema3DCutOptions,
  Cinema3DCutRenderArgs,
  Cinema3DCutRenderer,
  CinemaLiveCutMode,
  CropRect,
  Cut3CurveSample,
  CutState,
  LiveCutFrameArgs,
  LiveCutPort,
  PlateStoreState,
  PrologueAudioPort,
  PrologueChapter,
  PrologueDirector,
  PrologueDirectorOptions,
  PrologueDirectorState,
  PrologueEdit,
  PrologueLayerRef,
  PrologueLayers,
  PrologueLive3DMode,
  PrologueManifestRaw,
  PrologueMode,
  ProloguePlayOptions,
  PrologueShot,
  PrologueShotId,
  PrologueVideoSpec,
  Vec2Tuple,
} from './lib/types';
