import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';

const { When, Then } = createBdd(test);

When('I navigate to the home page', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('[data-testid="album-list"]');
});

Then('I should see at least 1 album card', async ({ page }) => {
  const cards = page.locator('[data-testid^="album-card-"]');
  await expect(cards.first()).toBeVisible();
});

Then('each album card should display a title', async ({ page }) => {
  const cards = page.locator('[data-testid^="album-card-"]');
  const count = await cards.count();
  for (let i = 0; i < count; i++) {
    await expect(cards.nth(i).locator('.album-title')).not.toBeEmpty();
  }
});

When('I click on the first album card', async ({ page }) => {
  await page.locator('[data-testid^="album-card-"]').first().click();
  await page.waitForURL(/\/album\//);
});

Then('I should see the album view', async ({ page }) => {
  await expect(page.locator('[data-testid="album-title"]')).toBeVisible();
});

Then('I should see the photo grid', async ({ page }) => {
  await expect(page.locator('[data-testid="photo-grid"]')).toBeVisible();
});

Then('the info editor should be visible', async ({ page }) => {
  await expect(page.locator('[data-testid="info-editor"]')).toBeVisible();
});

Then('the page should load successfully', async ({ page }) => {
  await expect(page).not.toHaveURL('/connect');
  await expect(page.locator('body')).not.toContainText('Album not found');
});

When('I delete the album', async ({ page }) => {
  // The app confirms with a native dialog, which Playwright dismisses (cancels) by default
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('[data-testid="delete-album-btn"]').click();
});

Then('I should be on the home page', async ({ page }) => {
  await expect(page).toHaveURL('/');
  await page.waitForSelector('[data-testid="album-list"]');
});

Then('the album card {string} should not be listed', async ({ page }, albumId: string) => {
  await expect(page.locator(`[data-testid="album-card-${albumId}"]`)).toHaveCount(0);
});

Then('the album card {string} should be listed', async ({ page }, albumId: string) => {
  await expect(page.locator(`[data-testid="album-card-${albumId}"]`)).toBeVisible();
});
