import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

// Generates Playwright specs from the Gherkin features (output: .features-gen/)
const testDir = defineBddConfig({
  features: 'e2e/features/*.feature',
  steps: ['e2e/steps/*.ts', 'e2e/support/fixtures.ts'],
});

export default defineConfig({
  testDir,
  timeout: 30000,
  // Assertions wait longer on a slow CI runner (coverage instrumentation, first WASM load)
  expect: { timeout: 15000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'reports/playwright-junit.xml' }],
  ],
  use: {
    baseURL: 'http://localhost:5173',
    // PLAYWRIGHT_CHANNEL=chrome runs the scenarios with an installed Google Chrome
    channel: process.env.PLAYWRIGHT_CHANNEL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm run dev',
    url: 'http://localhost:5173',
    // A server started without E2E_COVERAGE cannot provide coverage: start a new one
    reuseExistingServer: !process.env.CI && !process.env.E2E_COVERAGE,
  },
});
