import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

const { Given, When, Then } = createBdd();

Then('the upload queue panel should not be visible', async ({ page }) => {
  await expect(page.locator('[data-testid="upload-queue-panel"]')).not.toBeVisible();
});

Given('there is an active upload task', async ({ page }) => {
  // Inject a pending task directly into the Pinia store via page.evaluate
  await page.evaluate(() => {
    window.__pinia?.state?.value?.uploadQueue?.tasks?.push({
      id: 'test-task-1',
      albumId: 'demo_1',
      file: new File([], 'test.jpg'),
      filename: 'test.jpg',
      status: 'uploading',
      progress: 50,
      resizeOptions: { maxWidth: 2000, maxHeight: 2000, quality: 0.85, format: 'original' },
    });
  });
});

When('I click the queue panel header', async ({ page }) => {
  await page.locator('.queue-header').click();
});

Then('the queue body should be hidden', async ({ page }) => {
  await expect(page.locator('.queue-body')).not.toBeVisible();
});

Given('there is a completed upload task', async ({ page }) => {
  await page.evaluate(() => {
    window.__pinia?.state?.value?.uploadQueue?.tasks?.push({
      id: 'test-task-done',
      albumId: 'demo_1',
      file: new File([], 'done.jpg'),
      filename: 'done.jpg',
      status: 'done',
      progress: 100,
      resizeOptions: { maxWidth: 2000, maxHeight: 2000, quality: 0.85, format: 'original' },
    });
  });
});

When('I click {string}', async ({ page }, label: string) => {
  await page.getByRole('button', { name: label }).click();
});

Then('the completed task should be removed from the queue', async ({ page }) => {
  await expect(page.locator('[data-testid="queue-task-test-task-done"]')).not.toBeVisible();
});
