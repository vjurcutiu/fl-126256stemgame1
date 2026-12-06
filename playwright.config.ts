import { defineConfig, devices } from '@playwright/test';

// fl-validator reserves disjoint local port blocks for managed checkouts.
// Standalone make test retains the default preview port.
const portText = process.env.FL_E2E_PORT_BASE ?? '4173';
if (!/^\d+$/.test(portText)) throw new Error('Invalid Playwright preview port');
const port = Number(portText);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Invalid Playwright preview port');
}
const baseURL = 'http://127.0.0.1:' + port;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        launchOptions: {
          // A software WebGL backend permits headless CI on machines without a GPU.
          args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port ' + port,
    url: baseURL,
    // Always test this checkout's production build, not a stale local server.
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
