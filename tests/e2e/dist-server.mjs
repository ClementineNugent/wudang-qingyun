#!/usr/bin/env node
/**
 * Local static server for Playwright E2E verification against `./dist`.
 * Parses and applies the exact HTTP headers from `dist/_headers` (including
 * strict Content-Security-Policy & Cache-Control rules) and supports HTTP Range
 * requests for `<video>` media playback so E2E tests verify real Cloudflare
 * Workers Static Assets response semantics.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../dist');
const PORT = Number(process.argv[2] || 4177);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.hdr': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function parseHeadersFile(headersPath) {
  if (!fs.existsSync(headersPath)) return [];
  const rules = [];
  let current = null;
  for (const rawLine of fs.readFileSync(headersPath, 'utf8').split('\n')) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      current = { pattern: trimmed, headers: [] };
      rules.push(current);
    } else if (current) {
      const idx = trimmed.indexOf(':');
      if (idx > 0) {
        current.headers.push([trimmed.slice(0, idx).trim(), trimmed.slice(idx + 1).trim()]);
      }
    }
  }
  return rules;
}

function matchesPattern(urlPath, pattern) {
  if (pattern === '/*') return true;
  if (pattern.endsWith('/*')) {
    return urlPath.startsWith(pattern.slice(0, -1));
  }
  return urlPath === pattern;
}

const headerRules = parseHeadersFile(path.join(DIST_DIR, '_headers'));

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const clean = path.posix.normalize(urlPath);
  if (clean.includes('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
  const filePath = path.join(DIST_DIR, rel);
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      const notFoundPath = path.join(DIST_DIR, '404.html');
      if (fs.existsSync(notFoundPath)) {
        const nfBody = fs.readFileSync(notFoundPath);
        const nfHeaders = {
          'Content-Type': MIME['.html'],
          'Content-Length': nfBody.length,
        };
        for (const rule of headerRules) {
          if (matchesPattern('/404.html', rule.pattern)) {
            for (const [k, v] of rule.headers) nfHeaders[k] = v;
          }
        }
        res.writeHead(404, nfHeaders);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(nfBody);
        return;
      }
      res.writeHead(404);
      res.end(`Not Found: ${urlPath}`);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Content-Length': stat.size,
    };
    for (const rule of headerRules) {
      if (matchesPattern(clean, rule.pattern)) {
        for (const [k, v] of rule.headers) headers[k] = v;
      }
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
      const [rawStart, rawEnd] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
      const end = rawEnd ? Math.min(stat.size - 1, Number.parseInt(rawEnd, 10)) : stat.size - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
      headers['Content-Length'] = end - start + 1;
      res.writeHead(206, headers);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[e2e-dist-server] serving ${DIST_DIR} at http://127.0.0.1:${PORT}/`);
});
