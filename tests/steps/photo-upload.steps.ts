import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Given, When, Then } = createBdd();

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
  // Create a minimal test PNG via canvas for upload testing
  const buffer = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 10;
    canvas.height = 10;
    const ctx = canvas.getContext('2d');
    ctx!.fillStyle = '#ff0000';
    ctx!.fillRect(0, 0, 10, 10);
    return new Promise<number[]>((resolve) => {
      canvas.toBlob((blob) => {
        blob!.arrayBuffer().then((buf) => resolve(Array.from(new Uint8Array(buf))));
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
});

Then('the upload queue panel should appear', async ({ page }) => {
  await expect(page.locator('[data-testid="upload-queue-panel"]')).toBeVisible();
});

Then('the queue should contain at least 1 task', async ({ page }) => {
  const tasks = page.locator('[data-testid^="queue-task-"]');
  await expect(tasks.first()).toBeVisible();
});
