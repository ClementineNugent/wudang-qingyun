/**
 * @package @wudang/prologue
 * Public entry point for the 「听风入山 · 实时 3D 银杏太极 → 落回玄岳门」 Prologue Cinema.
 * Active default mode (`ginkgo-cinema-3d`) renders a 4-chapter real-time WebGL2 3D
 * Ginkgo-Taiji sequence (`createGinkgoPrologue3DRenderer` + `createGinkgoTaijiMasterRig`)
 * dissolving via radial water-ripple portal into 1:1 live-3D Xuanyue landing (`LiveCutPort`),
 * while retaining `rift-film-3d` and `anime-cinema-3d` compatibility pipelines.
 * Owns timeline decisions, 2-pass plate streaming, single-pass WebGL2 compositor,
 * live 3D cut rendering, theater HUD, and port-driven audio choreography.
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
