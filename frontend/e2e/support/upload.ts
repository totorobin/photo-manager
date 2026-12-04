import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Opens the upload page of an album and selects one generated JPEG via the dropzone. */
export async function selectTestImage(page: Page, albumId: string) {
  await page.goto(`/album/${albumId}/upload`);
  const buffer = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 10;
    canvas.height = 10;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 10, 10);
    return new Promise<number[]>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error('toBlob failed'));
        blob.arrayBuffer().then((buf) => resolve(Array.from(new Uint8Array(buf))));
      }, 'image/jpeg');
    });
  });

  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.locator('[data-testid="upload-dropzone"]').click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles({
    name: 'test.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(buffer),
  });
}

/**
 * Waits for the first upload task to finish. A failed task throws the message the app
 * shows for it, so the CI log says why (the WASM encoder, the mock, ...).
 */
export async function waitForFirstUpload(page: Page) {
  const done = page.locator('.queue-badge.done');
  const failed = page.locator('.task-error');
  // The first WebP encoding loads the WASM encoder: slower on a CI runner
  await expect(done.or(failed)).toBeVisible({ timeout: 30000 });
  if (await failed.count()) {
    throw new Error(`upload failed in the app: ${await failed.first().innerText()}`);
  }
}
