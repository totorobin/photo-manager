import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';
import { selectTestImage } from '../support/upload';

const { Given, When, Then } = createBdd(test);

Then('the upload queue panel should not be visible', async ({ page }) => {
  await expect(page.locator('[data-testid="upload-queue-panel"]')).not.toBeVisible();
});

Given('there is an active upload task', async ({ page }) => {
  await selectTestImage(page, 'demo_1');
  await page.locator('[data-testid="start-upload-btn"]').click();
  await expect(page.locator('[data-testid="upload-queue-panel"]')).toBeVisible();
});

Given('there is a completed upload task', async ({ page }) => {
  await selectTestImage(page, 'demo_1');
  await page.locator('[data-testid="start-upload-btn"]').click();
  // First upload: the WASM encoder loads now, which can be slow on a CI runner.
  // Stop on the first outcome so a failure reports the app's own error message.
  const done = page.locator('.queue-badge.done');
  const failed = page.locator('.task-error');
  await expect(done.or(failed)).toBeVisible({ timeout: 30000 });
  if (await failed.count()) {
    throw new Error(`upload failed in the app: ${await failed.first().innerText()}`);
  }
  await expect(done).toContainText('1 done');
});

When('I click the queue panel header', async ({ page }) => {
  await page.locator('.queue-header').click();
});

Then('the queue body should be hidden', async ({ page }) => {
  await expect(page.locator('.queue-body')).not.toBeVisible();
});

Then('the completed task should be removed from the queue', async ({ page }) => {
  // The panel is hidden once the queue is empty
  await expect(page.locator('.queue-item')).toHaveCount(0);
});
