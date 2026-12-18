import { createBdd } from 'playwright-bdd';
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { selectTestImage, waitForFirstUpload } from '../support/upload';

const { Given, When, Then } = createBdd(test);

Given('I am on the upload page for album {string}', async ({ page }, albumId: string) => {
  await page.goto(`/album/${albumId}/upload`);
});

Then('I should see the upload dropzone', async ({ page }) => {
  await expect(page.locator('[data-testid="upload-dropzone"]')).toBeVisible();
});

Then('the global resize options should be visible', async ({ page }) => {
  await expect(page.locator('.resize-options').first()).toBeVisible();
});

When('I upload a test image file', async ({ page }) => {
  await selectTestImage(page, 'demo_1');
});

When('I start the upload', async ({ page }) => {
  await page.locator('[data-testid="start-upload-btn"]').click();
});

Then('the upload queue panel should appear', async ({ page }) => {
  await expect(page.locator('[data-testid="upload-queue-panel"]')).toBeVisible();
});

Then('the queue should contain at least 1 task', async ({ page }) => {
  const tasks = page.locator('[data-testid^="queue-task-"]');
  await expect(tasks.first()).toBeVisible();
});

/** What the mock server received last (see e2e/support/tauri-mock.ts). */
async function lastUpload(page: Page): Promise<{ filename: string; size: number; head: string } | null> {
  return page.evaluate(() => {
    const raw = window.sessionStorage.getItem('tauri-mock-state');
    return raw ? (JSON.parse(raw).lastUpload ?? null) : null;
  });
}

When('I set the photo format to {string}', async ({ page }, format: string) => {
  // The preview of the selected file has its own options (the global ones are copied at selection)
  await page.locator('.previews [data-testid="resize-format"]').first().selectOption(format);
});

Then('the last upload should be the WebP file {string}', async ({ page }, filename: string) => {
  // The first WebP encoding loads the WASM encoder: slower on a CI runner
  await waitForFirstUpload(page);
  await expect.poll(() => lastUpload(page), { timeout: 30000 }).not.toBeNull();
  const upload = await lastUpload(page);
  expect(upload?.filename).toBe(filename);
  // RIFF <size> WEBP: the container of a WebP file
  expect(upload?.head.slice(0, 4)).toBe('RIFF');
  expect(upload?.head.slice(8, 12)).toBe('WEBP');
});

Then('the last upload should be the re-encoded JPEG file {string}', async ({ page }, filename: string) => {
  // The first JPEG encoding loads the MozJPEG encoder: slower on a CI runner
  await waitForFirstUpload(page);
  await expect.poll(() => lastUpload(page), { timeout: 30000 }).not.toBeNull();
  const upload = await lastUpload(page);
  expect(upload?.filename).toBe(filename);
  // JPEG start-of-image marker, then a progressive frame (SOF2, FF C2): written by MozJPEG.
  // The selected test file is a baseline JPEG (FF C0), so this shows that the photo was encoded.
  expect(upload?.head.slice(0, 2)).toBe('ÿØ');
  expect(upload?.head).toContain('\xFF\xC2');
});

Then('the last upload should be the unprocessed JPEG file {string}', async ({ page }, filename: string) => {
  await expect.poll(() => lastUpload(page), { timeout: 30000 }).not.toBeNull();
  const upload = await lastUpload(page);
  expect(upload?.filename).toBe(filename);
  // JPEG start-of-image marker: the bytes are the ones of the selected file
  expect(upload?.head.slice(0, 2)).toBe('ÿØ');
  expect(upload?.size).toBeGreaterThan(0);
});
