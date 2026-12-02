import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

const { Given, When, Then } = createBdd();

Given('the app is open at {string}', async ({ page }, path: string) => {
  await page.goto(path);
});

Given('I am connected to the FTP server', async ({ page }) => {
  // Set FTP config in localStorage then navigate to trigger auto-connect check
  await page.goto('/connect');
  await page.evaluate(() => {
    localStorage.setItem(
      'photo-manager-ftp-config',
      JSON.stringify({
        host: 'localhost',
        port: 21,
        user: 'www-data',
        password: 'ftppass',
        root: '/',
      })
    );
  });
  await page.locator('[data-testid="ftp-host"]').fill('localhost');
  await page.locator('[data-testid="ftp-port"]').fill('21');
  await page.locator('[data-testid="ftp-user"]').fill('www-data');
  await page.locator('[data-testid="ftp-password"]').fill('ftppass');
  await page.locator('[data-testid="ftp-root"]').fill('/var/www/html/photos');
  await page.locator('[data-testid="connect-submit"]').click();
  await expect(page).toHaveURL('/');
});

When('I fill in the FTP connection form with valid credentials', async ({ page }) => {
  await page.locator('[data-testid="ftp-host"]').fill('localhost');
  await page.locator('[data-testid="ftp-port"]').fill('21');
  await page.locator('[data-testid="ftp-user"]').fill('www-data');
  await page.locator('[data-testid="ftp-password"]').fill('ftppass');
  await page.locator('[data-testid="ftp-root"]').fill('/var/www/html/photos');
});

When(
  'I fill in host {string}, port {string}, user {string}, password {string}, root {string}',
  async ({ page }, host, port, user, password, root) => {
    await page.locator('[data-testid="ftp-host"]').fill(host);
    await page.locator('[data-testid="ftp-port"]').fill(port);
    await page.locator('[data-testid="ftp-user"]').fill(user);
    await page.locator('[data-testid="ftp-password"]').fill(password);
    await page.locator('[data-testid="ftp-root"]').fill(root);
  }
);

When('I click {string}', async ({ page }, label: string) => {
  await page.getByRole('button', { name: label }).click();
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
