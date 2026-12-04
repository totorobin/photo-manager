import fs from 'node:fs';
import path from 'node:path';
import { test as base } from 'playwright-bdd';
import { installTauriMock } from './tauri-mock';
import { installCoverageCollector, readCoverageFromPage } from './coverage';

const COVERAGE_DIR = path.join(process.cwd(), 'coverage-e2e', 'raw');

/**
 * Every scenario starts with the Tauri runtime mocked (see tauri-mock.ts).
 * The `auto` fixtures register the init scripts before the first navigation.
 * With E2E_COVERAGE set, each scenario also writes its coverage counters to
 * coverage-e2e/raw/ (merged afterwards by scripts/coverage-merge.mjs).
 */
export const test = base.extend({
  tauriMock: [
    async ({ page }, use) => {
      await page.addInitScript(installTauriMock);
      await use();
    },
    { auto: true },
  ],
  coverage: [
    async ({ page }, use, testInfo) => {
      const enabled = Boolean(process.env.E2E_COVERAGE);
      if (enabled) await page.addInitScript(installCoverageCollector);
      await use();
      if (!enabled) return;
      const snapshots = await page.evaluate(readCoverageFromPage).catch(() => []);
      fs.mkdirSync(COVERAGE_DIR, { recursive: true });
      const file = path.join(COVERAGE_DIR, `${testInfo.testId}.json`);
      fs.writeFileSync(file, JSON.stringify(snapshots));
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
