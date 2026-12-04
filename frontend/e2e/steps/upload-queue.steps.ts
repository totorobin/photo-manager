import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';
import { selectTestImage, waitForFirstUpload } from '../support/upload';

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
  await waitForFirstUpload(page);
  await expect(page.locator('.queue-badge.done')).toContainText('1 done');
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
