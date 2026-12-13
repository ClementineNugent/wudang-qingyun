# Deep Module Packages (`src/packages/`)

Every immediate subfolder under `src/packages/<name>/` is a **deep module**: rich implementation hidden behind a small, stable interface.

```text
src/packages/
  <name>/
    index.ts        # Public entry point (import this from outside)
    mesh3d.ts       # Optional secondary entry point (keep each entry point focused)
    lib/            # Private implementation (free to import siblings inside <name>/)
    tests/          # Co-located tests exercising only public entry points
```

**Avoid barrel files.** Do not create a giant `index.ts` that re-exports every internal helper in `lib/`. Expose a small set of cohesive domain operations at root entry points (or split into focused root entry points like `index.ts` + `recall.ts` + `postfx.ts`).

## Enforced Rules (`npm run lint:boundaries`)

1. **Entry-point boundary (`entrypoint-boundary-from-app`, `entrypoint-boundary-across-packages`)**: App code (`src/app/`) and sibling packages may import only a package's root entry points, never anything inside `lib/` or any other subfolder.
2. **Intra-package freedom**: Files inside `src/packages/<name>/lib/` may import each other freely.
3. **Tests through entry points (`tests-through-entrypoints`, `tests-folder-is-private`)**: Files under `<name>/tests/` may import any package's root entry points and their own `tests/` fixtures, never subfolder internals—not even their own.
4. **No cycles & unidirectional layering (`no-circular` + layer rules)**: Zero runtime dependency cycles; `packages/*` never import `src/app/`; `topography` is a pure Layer-0 leaf; `epilogue` stays isolated as a lazy chunk.
