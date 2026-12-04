import { test as base } from 'playwright-bdd';
import { installTauriMock } from './tauri-mock';

/**
 * Every scenario starts with the Tauri runtime mocked (see tauri-mock.ts).
 * The `auto` fixture registers the init script before the first navigation.
 */
export const test = base.extend({
  tauriMock: [
    async ({ page }, use) => {
      await page.addInitScript(installTauriMock);
      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
