#!/usr/bin/env node
/**
 * Portable Full-Quality Screenshot Capture Harness for wudang-qingyun.
 *
 * Local GPU machine (default): uses real hardware WebGL2 (~10-15s for 2 shots).
 * Headless CPU server: pass --software to enable SwiftShader + desktop renderer spoof
 * strictly inside this capture context (never in production src/).
 *
 * Usage:
 *   node docs/handover-art-opt/scripts/capture_shots.mjs \
 *     --out ./tmp-shots \
 *     --shots '[{"name":"act1_a","p":0.01,"waitMs":2000},{"name":"act1_b","p":0.16,"waitMs":2000}]'
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function parseArgs(argv) {
  const args = {
    repo: process.cwd(),
    out: path.join(process.cwd(), 'tmp', 'art-opt-shots'),
    port: 4187,
    width: 1440,
    height: 900,
    dpr: 1,
    hideHud: true,
    software: false,
    shots: [],
  };
  for (let i = 2; i < argv.length; i += 1) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--repo' && v) {
      args.repo = path.resolve(v);
      i += 1;
    } else if (k === '--out' && v) {
      args.out = path.resolve(v);
      i += 1;
    } else if (k === '--port' && v) {
      args.port = Number(v);
      i += 1;
    } else if (k === '--width' && v) {
      args.width = Number(v);
      i += 1;
    } else if (k === '--height' && v) {
      args.height = Number(v);
      i += 1;
    } else if (k === '--dpr' && v) {
      args.dpr = Number(v);
      i += 1;
    } else if (k === '--keep-hud') {
      args.hideHud = false;
    } else if (k === '--software') {
      args.software = true;
    } else if (k === '--shots' && v) {
      args.shots = JSON.parse(v);
      i += 1;
    } else if (k === '--shots-file' && v) {
      args.shots = JSON.parse(fs.readFileSync(path.resolve(v), 'utf8').replace(/^\uFEFF/, ''));
      i += 1;
    }
  }
  return args;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

async function waitAnimationFrames(page, count = 12) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, count);
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.shots.length) {
    throw new Error('No --shots provided');
  }
  const require = createRequire(path.join(args.repo, 'package.json'));
  const { chromium } = require('playwright');

  fs.mkdirSync(args.out, { recursive: true });

  const serverScript = path.join(args.repo, 'tests/e2e/dist-server.mjs');
  const serverProc = spawn(process.execPath, [serverScript, String(args.port)], {
    cwd: args.repo,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverErr = '';
  serverProc.stderr.on('data', (d) => {
    serverErr += d.toString();
  });

  const baseUrl = `http://127.0.0.1:${args.port}`;
  let browser;
  try {
    await waitForServer(baseUrl);
    const launchArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ];
    if (args.software) {
      launchArgs.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
    } else if (process.platform === 'win32') {
      launchArgs.push('--use-gl=angle', '--use-angle=d3d11');
    }

    const launchOpts = {
      headless: true,
      executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
      args: launchArgs,
    };
    if (!args.software && process.platform === 'win32' && !launchOpts.executablePath) {
      launchOpts.channel = 'chromium';
    }
    browser = await chromium.launch(launchOpts);

    const context = await browser.newContext({
      viewport: { width: args.width, height: args.height },
      deviceScaleFactor: args.dpr,
      reducedMotion: 'no-preference',
      bypassCSP: true,
    });

    const t0 = Date.now();
    const log = (msg) => console.log(`[+${((Date.now() - t0) / 1000).toFixed(1)}s] ${msg}`);

    if (args.software) {
      await context.addInitScript(() => {
        const FAKE_RENDERER = 'ANGLE (NVIDIA, NVIDIA RTX A2000 12GB, OpenGL 4.6)';
        const FAKE_VENDOR = 'Google Inc. (NVIDIA)';
        const patch = (Proto) => {
          if (!Proto || !Proto.prototype || Proto.prototype.__wudangPatched) return;
          const origGetParam = Proto.prototype.getParameter;
          Proto.prototype.getParameter = function (pname) {
            if (pname === 0x9246 || pname === 0x1f01) return FAKE_RENDERER;
            if (pname === 0x9245 || pname === 0x1f00) return FAKE_VENDOR;
            return origGetParam.call(this, pname);
          };
          Proto.prototype.__wudangPatched = true;
        };
        patch(window.WebGLRenderingContext);
        patch(window.WebGL2RenderingContext);
      });
    }

    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    log(`Navigating to ${baseUrl} (mode=${args.software ? 'software-swiftshader' : 'hardware-gpu'})...`);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#heroVeil.ready').waitFor({ state: 'visible', timeout: 90000 });
    await page.locator('#enterMutedBtn').click();
    const skipBtn = page.locator('.wdi-btn-skip');
    await skipBtn.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }
    await page.waitForFunction(() => !document.body.classList.contains('locked'), { timeout: 60000 });
    await page.waitForTimeout(2500);
    await waitAnimationFrames(page, 4);

    const perfInit = await page.evaluate(() => window.__WUDANG_PERF__?.getDiagnostics?.() ?? null);
    log(`INITIAL_PERF: ${JSON.stringify(perfInit)}`);

    if (args.hideHud) {
      await page.addStyleTag({
        content: `
          body > *:not(#gl-stage):not(#openingTrack) {
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
          }
        `,
      });
    }

    const cdp = await context.newCDPSession(page);

    for (const shot of args.shots) {
      const p = Number(shot.p);
      log(`Jumping to ${shot.name} (p=${p}, wheelSteps=${shot.wheelSteps ?? 0})...`);
      await page.evaluate((targetP) => {
        const track = document.getElementById('openingTrack');
        const maxS = track ? Math.max(1, track.offsetHeight - window.innerHeight) : 1;
        window.scrollTo(0, Math.round(targetP * maxS));
        window.dispatchEvent(new Event('scroll'));
      }, p);

      await waitAnimationFrames(page, 3);
      if (shot.wheelSteps && Number(shot.wheelSteps) > 0) {
        const steps = Number(shot.wheelSteps);
        const deltaY = Number(shot.wheelDeltaY ?? 320);
        for (let w = 0; w < steps; w += 1) {
          await page.evaluate((dy) => {
            window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, cancelable: true }));
          }, deltaY);
          await waitAnimationFrames(page, 2);
        }
      }

      const waitMs = Number(shot.waitMs ?? 2500);
      await page.waitForTimeout(waitMs);
      await waitAnimationFrames(page, 4);

      const state = await page.evaluate(() => ({
        alt: document.getElementById('altReadoutNum')?.textContent?.trim(),
        place: document.getElementById('altReadoutPlace')?.textContent?.trim(),
        perf: window.__WUDANG_PERF__?.getDiagnostics?.() ?? null,
      }));

      const outPath = path.join(args.out, `${shot.name}.png`);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      log(`CAPTURED ${shot.name}: ${outPath} | ${JSON.stringify(state)}`);
    }

    if (errors.length) {
      console.log('ERRORS:', JSON.stringify(errors));
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    serverProc.kill('SIGTERM');
    if (serverErr.trim()) console.error('SERVER_STDERR:', serverErr.trim());
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
