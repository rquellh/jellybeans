import { defineConfig, devices } from '@playwright/test';
import type { ReporterDescription } from '@playwright/test';

const PORT = 8025;
const SITE = `http://127.0.0.1:${PORT}/`;
// The built site, for the tests of playing offline: the development server has no service worker.
const BUILT_PORT = 8026;
const BUILT_SITE = `http://127.0.0.1:${BUILT_PORT}/`;
const BUILT_DIR = 'tests/out/site';
const OFFLINE_TESTS = '**/offline.test.ts';

// On machines without a GPU, Chrome draws in software, and slowly.
const CI = Boolean(process.env.CI);
const slower = CI ? 3 : 1;
// So the picture is smaller there too: the same shape, with fewer pixels.
const desktop = CI ? { width: 800, height: 500 } : { width: 1280, height: 800 };
const phone = { ...devices['Pixel 7'], ...(CI && { deviceScaleFactor: 1 }) };
const graphics = CI
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--use-angle=metal', '--enable-gpu'];
// the installed Chrome: there is no browser to download
const chrome = { channel: 'chrome', launchOptions: { args: [...graphics, '--mute-audio'] } };

const reporter: Array<ReporterDescription> = [
  ['list'],
  ['html', { outputFolder: 'tests/out/report', open: 'never' }],
];
if (CI) {
  reporter.push(['github']);
}

export default defineConfig({
  outputDir: 'tests/out/results',
  reporter,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  timeout: 60_000 * slower,
  expect: { timeout: 10_000 * slower },
  workers: 1, // each test needs the GPU to itself
  use: { baseURL: SITE, trace: 'retain-on-failure' },
  // Their own servers, so the owner's on port 8002 is left alone. Vite allows one server a project unless told otherwise.
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
      url: SITE,
      reuseExistingServer: false,
    },
    {
      command: `npx vite build --outDir ${BUILT_DIR} --emptyOutDir && npx vite preview --outDir ${BUILT_DIR} --port ${BUILT_PORT} --strictPort`,
      url: BUILT_SITE,
      reuseExistingServer: false,
    },
  ],
  projects: [
    {
      name: 'desktop',
      testDir: 'tests/e2e',
      testIgnore: OFFLINE_TESTS,
      use: { ...chrome, viewport: desktop },
    },
    {
      name: 'phone',
      testDir: 'tests/e2e',
      testIgnore: OFFLINE_TESTS,
      use: { ...phone, ...chrome },
    },
    {
      name: 'offline',
      testDir: 'tests/e2e',
      testMatch: OFFLINE_TESTS,
      use: { ...chrome, viewport: desktop, baseURL: BUILT_SITE },
    },
  ],
});
