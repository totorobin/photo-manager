import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';
import { selectTestImage } from '../support/upload';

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
