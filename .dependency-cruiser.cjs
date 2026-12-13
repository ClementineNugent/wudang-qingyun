// @ts-check
// Deep-module enforcement for dependency-cruiser.
//
// Each package under `src/packages` is a DEEP MODULE: a lot of behaviour
// behind a small interface. A package's PUBLIC SURFACE is its ENTRY POINTS:
// the files at the package root. Implementation lives in SUBFOLDERS (`lib/`)
// and is private; tests live in `tests/` and exercise only public entry points.

const PACKAGES_ROOT = 'src/packages';
const R = PACKAGES_ROOT;
const PACKAGE_INTERNALS = `^${R}/[^/]+/[^/]+/`;

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // --- 4 Core Deep-Module Boundary Rules + No Cycles ---
    {
      name: 'entrypoint-boundary-from-app',
      comment:
        'App/root code may import a package entry point (its root files), never anything inside its subfolders.',
      severity: 'error',
      from: { pathNot: `^${R}/` },
      to: { path: PACKAGE_INTERNALS },
    },
    {
      name: 'entrypoint-boundary-across-packages',
      comment:
        'A package own files import each other freely, but may reach OTHER packages only through their entry points, never their internals.',
      severity: 'error',
      from: { path: `^${R}/([^/]+)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/`,
      },
    },
    {
      name: 'tests-through-entrypoints',
      comment:
        'A package tests exercise it through its entry points like everyone else: they may import any package entry points and their own tests/ fixtures, never any package subfolder internals.',
      severity: 'error',
      from: { path: `^${R}/([^/]+)/tests/` },
      to: {
        path: PACKAGE_INTERNALS,
        pathNot: `^${R}/$1/tests/`,
      },
    },
    {
      name: 'tests-folder-is-private',
      comment: 'A package tests/ folder is reachable only from tests.',
      severity: 'error',
      from: { pathNot: `^${R}/[^/]+/tests/` },
      to: { path: `^${R}/[^/]+/tests/` },
    },
    {
      name: 'no-circular',
      comment: 'No runtime dependency cycles.',
      severity: 'error',
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } },
    },

    // --- Unidirectional Domain Layering DAG ---
    {
      name: 'packages-may-not-depend-on-app',
      comment: 'Deep domain packages must never depend back on the src/app shell.',
      severity: 'error',
      from: { path: `^${R}/` },
      to: { path: '^src/app/' },
    },
    {
      name: 'topography-is-pure-leaf',
      comment: 'topography is Layer 0 pure domain math: no sibling packages, no Three.js, no GSAP.',
      severity: 'error',
      from: { path: `^${R}/topography/`, pathNot: `^${R}/topography/tests/` },
      to: { path: `^(${R}/(?!topography/)|node_modules/(three|gsap)/)` },
    },
    {
      name: 'audio-layer-isolation',
      comment: 'audio may depend only on topography among packages.',
      severity: 'error',
      from: { path: `^${R}/audio/`, pathNot: `^${R}/audio/tests/` },
      to: { path: `^${R}/(water|prologue|sanctuary|shichen|epilogue)/` },
    },
    {
      name: 'shichen-layer-isolation',
      comment: 'shichen may depend only on topography among packages.',
      severity: 'error',
      from: { path: `^${R}/shichen/`, pathNot: `^${R}/shichen/tests/` },
      to: { path: `^${R}/(audio|water|prologue|sanctuary|epilogue)/` },
    },
    {
      name: 'scene-domains-decoupled',
      comment: 'water, prologue, and sanctuary stay decoupled from epilogue and from each other (wire via ports in src/app).',
      severity: 'error',
      from: { path: `^${R}/(water|prologue|sanctuary)/`, pathNot: `^${R}/[^/]+/tests/` },
      to: {
        path: `^${R}/(water|prologue|sanctuary|epilogue)/`,
        pathNot: `^${R}/$1/`,
      },
    },
    {
      name: 'epilogue-is-lazy-isolated',
      comment: 'epilogue lazy chunk must not depend on water, prologue, or sanctuary.',
      severity: 'error',
      from: { path: `^${R}/epilogue/`, pathNot: `^${R}/epilogue/tests/` },
      to: { path: `^${R}/(water|prologue|sanctuary)/` },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
