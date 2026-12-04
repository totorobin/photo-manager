import { createBdd } from 'playwright-bdd';
import { test, expect } from '../support/fixtures';

const { Given, When, Then } = createBdd(test);

const VALID = {
  host: '127.0.0.1',
  port: '21',
  user: 'www-data',
  password: 'ftppass',
  root: '/var/www/html/photos',
};

async function fillForm(
  page: import('@playwright/test').Page,
  creds: Record<'host' | 'port' | 'user' | 'password' | 'root', string>
) {
  await page.locator('[data-testid="ftp-host"]').fill(creds.host);
  await page.locator('[data-testid="ftp-port"]').fill(creds.port);
  await page.locator('[data-testid="ftp-user"]').fill(creds.user);
  await page.locator('[data-testid="ftp-password"]').fill(creds.password);
  await page.locator('[data-testid="ftp-root"]').fill(creds.root);
}

Given('the app is open at {string}', async ({ page }, path: string) => {
  await page.goto(path);
});

Given('I am connected to the FTP server', async ({ page }) => {
  await page.goto('/connect');
  await fillForm(page, VALID);
  await page.locator('[data-testid="connect-submit"]').click();
  await expect(page).toHaveURL('/');
});

When('I fill in the FTP connection form with valid credentials', async ({ page }) => {
  await fillForm(page, VALID);
});

When(
  'I fill in host {string}, port {string}, user {string}, password {string}, root {string}',
  async ({ page }, host: string, port: string, user: string, password: string, root: string) => {
    await fillForm(page, { host, port, user, password, root });
  }
);

When('I click {string}', async ({ page }, label: string) => {
  await page.getByRole('button', { name: label, exact: true }).click();
});

Then('I should be redirected to the album list page', async ({ page }) => {
  await expect(page).toHaveURL('/');
  await expect(page.locator('[data-testid="album-list"]')).toBeVisible();
});

Then('the connection badge should show {string}', async ({ page }, text: string) => {
  await expect(page.locator('.status-badge.connected')).toContainText(text);
});

Then('I should see an error message containing {string}', async ({ page }, text: string) => {
  await expect(page.locator('[data-testid="connect-error"]')).toContainText(text);
});

Then('I should remain on the connection page', async ({ page }) => {
  await expect(page).toHaveURL('/connect');
});

When('I reload the page', async ({ page }) => {
  await page.reload();
});

Then(
  'I should be redirected to the album list page without entering credentials',
  async ({ page }) => {
    await expect(page).toHaveURL('/');
  }
);
