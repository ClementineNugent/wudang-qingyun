import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const systemChrome = process.env.PLAYWRIGHT_CHROME_PATH ?? '/usr/bin/google-chrome';
const executablePath = fs.existsSync(systemChrome) ? systemChrome : undefined;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  expect: { timeout: 25_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4177',
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--autoplay-policy=no-user-gesture-required',
      ],
    },
  },
  webServer: {
    command: 'node tests/e2e/dist-server.mjs 4177',
    url: 'http://127.0.0.1:4177/',
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
