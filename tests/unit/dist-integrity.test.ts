import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PUBLIC_DIR = path.join(ROOT, 'public');

function walkFiles(dir: string): { files: string[]; symlinks: string[] } {
  const files: string[] = [];
  const symlinks: string[] = [];
  if (!fs.existsSync(dir)) return { files, symlinks };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      symlinks.push(full);
    } else if (entry.isDirectory()) {
      const sub = walkFiles(full);
      files.push(...sub.files);
      symlinks.push(...sub.symlinks);
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return { files, symlinks };
}

describe('asset hygiene, Cloudflare Workers config & headers integrity', () => {
  it('contains zero symlinks in public/ and has all 7 pre-baked PBR WebP assets', () => {
    const { symlinks } = walkFiles(PUBLIC_DIR);
    expect(symlinks).toEqual([]);

    const baked = [
      'bluestone_diff.webp',
      'bluestone_nor.webp',
      'bluestone_rough.webp',
      'glazed_peacock_diff.webp',
      'glazed_emerald_diff.webp',
      'glazed_tile_nor.webp',
      'glazed_tile_rough.webp',
    ];
    for (const file of baked) {
      const full = path.join(PUBLIC_DIR, 'pbr/baked', file);
      expect(fs.existsSync(full), `missing ${file}`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(500);
    }
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'models/twelve_beams_baked.glb'))).toBe(true);
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'twelve_beams_baked.glb'))).toBe(false);
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'vendor'))).toBe(false);
  });

  it('verifies all 34 atlas images, prologue manifest plates, and figurine GLBs exist cleanly', () => {
    const atlas = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'real_v7/wudang_atlas.json'), 'utf8'),
    ) as { count: number; items: Array<{ img: string; credit?: string }> };
    expect(atlas.items.length).toBe(34);
    for (const item of atlas.items) {
      const rel = item.img.replace(/^\/+/, '');
      expect(fs.existsSync(path.join(PUBLIC_DIR, rel)), `missing atlas image ${rel}`).toBe(true);
    }

    const manifest = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'real_v7/prologue_mix/manifest.json'), 'utf8'),
    ) as {
      shots: Array<{ photo?: string; portrait?: string; field?: string }>;
      layers: Record<string, { file?: string }>;
    };
    const mixDir = path.join(PUBLIC_DIR, 'real_v7/prologue_mix');
    const resolvePublic = (p: string): string =>
      p.startsWith('/') ? path.join(PUBLIC_DIR, p.replace(/^\/+/, '')) : path.join(mixDir, p);
    for (const shot of manifest.shots) {
      for (const f of [shot.photo, shot.portrait, shot.field]) {
        if (f) expect(fs.existsSync(resolvePublic(f)), `missing prologue ${f}`).toBe(true);
      }
    }
    for (const layer of Object.values(manifest.layers)) {
      if (layer.file) {
        expect(fs.existsSync(resolvePublic(layer.file)), `missing layer ${layer.file}`).toBe(true);
      }
    }

    const figurines = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'data/wudang-figurines.json'), 'utf8'),
    ) as { items: Array<{ glbUrl: string | null }> };
    expect(figurines.items.length).toBe(5);
    for (const item of figurines.items) {
      if (item.glbUrl) {
        expect(item.glbUrl).not.toContain('?v=');
        const rel = item.glbUrl.replace(/^\/+/, '');
        expect(fs.existsSync(path.join(PUBLIC_DIR, rel)), `missing figurine ${rel}`).toBe(true);
      }
    }
  });

  it('enforces strict CSP, immutable /assets/* cache, no wildcard CORS, and valid wrangler.jsonc', () => {
    const headers = fs.readFileSync(path.join(PUBLIC_DIR, '_headers'), 'utf8');
    expect(headers).not.toContain('Access-Control-Allow-Origin: *');
    expect(headers).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(headers).toContain("style-src 'self'");
    expect(headers).not.toContain("'unsafe-inline'");
    expect(headers).toContain('/assets/*');
    expect(headers).toContain('Cache-Control: public, max-age=31536000, immutable');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toContain('importmap');
    expect(indexHtml).not.toMatch(/\?v=\d+/);
    expect(indexHtml).not.toMatch(/\sstyle="/);

    const geeseSvg = fs.readFileSync(
      path.join(PUBLIC_DIR, 'real_v7/prologue_mix/geese.svg'),
      'utf8',
    );
    expect(geeseSvg).not.toContain('<style>');

    const wranglerRaw = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');
    const stripped = wranglerRaw.replace(/^\s*\/\/.*$/gm, '');
    const wrangler = JSON.parse(stripped) as {
      name: string;
      assets: { directory: string };
      observability: {
        enabled: boolean;
        logs?: { enabled: boolean };
        traces?: { enabled: boolean };
      };
    };
    expect(wrangler.name).toBe('wudang-qingyun');
    expect(wrangler.assets.directory).toBe('./dist');
    expect(wrangler.observability.enabled).toBe(true);
    expect(wrangler.observability.logs?.enabled).toBe(true);
    expect(wrangler.observability.traces?.enabled).toBe(true);
  });
});
