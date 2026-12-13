# 0004: Vite + TypeScript Deep Modules and Offline Pre-Baked PBR Textures

We replaced raw importmap ESM (`?v=` manual cache busting, `public/` symlinks, regex vendor pruning in `build_cf_pages.mjs`, and mechanical `<= 950`-line file caps) with Vite + strict TypeScript + `dependency-cruiser` deep-module boundary enforcement, and moved the three procedural architectural PBR sets (chiseled bluestone, peacock-blue glazed tile, emerald glazed tile) to seven deterministic offline-baked WebP assets in `public/pbr/baked/`. This eliminates the 64-file uncompressed cold-start JS waterfall, removes 1.33M pixels of main-thread startup canvas baking, and lets Cloudflare Workers Static Assets serve immutable content-hashed bundles with a strict `'unsafe-inline'`-free CSP.

## Consequences

- Re-baking architectural PBR textures is reproducible via `npm run bake:pbr` (`scripts/bake_pbr_textures.mjs`).
- Runtime normal/roughness WebP maps MUST remain in linear space (`THREE.NoColorSpace`), while diffuse maps MUST use `THREE.SRGBColorSpace`.
