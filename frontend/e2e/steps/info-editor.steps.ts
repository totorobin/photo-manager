import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';

const { Given, When, Then } = createBdd(test);

Given('I am viewing album {string}', async ({ page }, albumId: string) => {
  await page.goto(`/album/${albumId}`);
  await page.waitForSelector('[data-testid="info-editor"]');
});

When('I clear and type {string} in the title field', async ({ page }, text: string) => {
  const input = page.locator('[data-testid="info-title"]');
  await input.clear();
  await input.fill(text);
});

Then('the unsaved changes indicator should be visible', async ({ page }) => {
  await expect(page.locator('[data-testid="unsaved-indicator"]')).toBeVisible();
});

When('I click the save button', async ({ page }) => {
  await page.locator('[data-testid="save-btn"]').click();
});

Then('the success message should appear', async ({ page }) => {
  await expect(page.locator('[data-testid="save-success"]')).toBeVisible();
});

Then('the unsaved changes indicator should be gone', async ({ page }) => {
  await expect(page.locator('[data-testid="unsaved-indicator"]')).not.toBeVisible();
});

When('I click the choose thumbnail button', async ({ page }) => {
  await page.getByRole('button', { name: 'Choose' }).click();
});

Then('the thumbnail picker should be visible', async ({ page }) => {
  await expect(page.locator('[data-testid="thumbnail-picker"]')).toBeVisible();
});
