# 0001: Single Shared WebGL2 Renderer and Framebuffer Aperture Crossing

The Prologue Cinema (`src/packages/prologue`) and the five-act Sky-Mirror Terraces (`src/packages/sanctuary`, `src/packages/water`) share one `THREE.WebGLRenderer` instance rather than spawning separate WebGL contexts. Sharing the context avoids mobile WebGL context limits, keeps VRAM bounded, and enables the seamless framebuffer `Aperture Crossing` dissolve into Terrace 1 and Cut-3 live 3D Zixiao fly-through via an injected `LiveCutPort`.

## Consequences

- Only one `Sky-Mirror Terrace` activates its planar `Reflector` at a time; post-processing uses a single 4x MSAA half-float `FullScreenQuad` pass (`sanctuary/postfx.ts`) instead of multi-pass `EffectComposer`.
- The Cut-3 fly-through MUST snapshot and restore camera pose, fog, and active terrace state through `LiveCutPort` so zero prologue state leaks into Act 1.
- The lazy-loaded `Cultural Vitrine` (`src/packages/epilogue`) owns a second isolated `WebGLRenderer` mounted only when scrolled into view via `IntersectionObserver`.
