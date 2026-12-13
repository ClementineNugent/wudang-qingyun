# 0003: GPU Shader Vertex Articulation and Dedicated Scene vs Vitrine GLB Contracts

The three Cloud-Wonder sculptures (`wudang_taiji_master.glb`, `wudang_feishu.glb`, `wudang_xuanwu.glb`) animate via custom `onBeforeCompile` vertex shaders driven by baked node names, vertex colors (`COLOR_0`), and secondary UV (`uv1`) articulation weights rather than `SkinnedMesh` skeletons. Scene GLBs (`wudang_xuanwu`, `wudang_taiji_master`, `twelve_beams_baked`) remain distinct from their collector `Cultural Vitrine` counterparts (`vitrine_*`) because the scene versions omit obsidian museum plinths, encode custom `uv1` vapor/flex weights, and enforce lighter Act 1 budgets and pure-wood historical constraints; only `wudang_feishu.glb` is shared via a runtime-generated flight stand in the vitrine.

## Consequences

- GLB node names (`Body_Plush`, `Wing_Patagium_L/R`, `Cliff_And_Pine`, `Tortoise_Carapace`, `Eye_Catchlights`, etc.) are part of the shader contract and must not be renamed without updating `src/packages/sanctuary/lib/ip-apparitions/`.
- `MeshBasicMaterial` eye catchlight patches must declare `_fPosSync` unconditionally because `MeshBasicMaterial` lacks `<beginnormal_vertex>`.
