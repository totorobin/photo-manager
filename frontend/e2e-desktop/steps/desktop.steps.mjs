import { Given, When, Then } from '@wdio/cucumber-framework';
import { $, $$, browser, expect } from '@wdio/globals';
import { FTP, STORED_PHOTO_NAME, testPhotoPath } from '../support/ftp.mjs';

const byTestId = (id) => $(`[data-testid="${id}"]`);

async function fillConnectionForm({ host, port, user, password, root }) {
  await (await byTestId('ftp-host')).setValue(host);
  await (await byTestId('ftp-port')).setValue(port);
  await (await byTestId('ftp-user')).setValue(user);
  await (await byTestId('ftp-password')).setValue(password);
  await (await byTestId('ftp-root')).setValue(root);
}

async function connectWith(creds) {
  await fillConnectionForm(creds);
  await (await byTestId('connect-submit')).click();
}

Given('the desktop app is started', async () => {
  await (await $('body')).waitForExist({ timeout: 30000 });
  // The application process is shared by all scenarios of a feature file: close the
  // FTP session held by the Rust side, otherwise the app reopens on the album list
  await browser.executeAsync((done) => {
    window.__TAURI_INTERNALS__.invoke('ftp_disconnect').finally(() => done());
  });
  // And start each scenario from an empty saved-server list
  await browser.execute(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await browser.refresh();
  await (await byTestId('ftp-host')).waitForDisplayed({ timeout: 30000 });
});

Given('I am connected to the FTP server', async () => {
  await connectWith(FTP);
  await (await byTestId('album-list')).waitForDisplayed({ timeout: 30000 });
});

When('I connect with the valid FTP credentials', async () => {
  await connectWith(FTP);
});

When('I connect with password {string}', async (password) => {
  await connectWith({ ...FTP, password });
});

Then('I should see the error {string}', async (text) => {
  const error = await byTestId('connect-error');
  await error.waitForDisplayed({ timeout: 30000 });
  expect(await error.getText()).toContain(text);
});

Then('I should see album {string}', async (id) => {
  await expect(await byTestId(`album-card-${id}`)).toBeDisplayed();
});

When('I open album {string}', async (id) => {
  await (await byTestId(`album-card-${id}`)).click();
  await (await byTestId('album-title')).waitForDisplayed({ timeout: 30000 });
});

When('I change the album title to {string}', async (title) => {
  await (await byTestId('info-title')).setValue(title);
});

When('I save the album info', async () => {
  await (await byTestId('save-btn')).click();
});

Then('I should see the save confirmation', async () => {
  await expect(await byTestId('save-success')).toBeDisplayed();
});

When('I create an album named {string} with title {string}', async (name, title) => {
  await (await byTestId('create-album-btn')).click();
  await (await byTestId('album-name-input')).setValue(name);
  await (await byTestId('album-title-input')).setValue(title);
  await (await $('//button[normalize-space()="Create"]')).click();
});

/**
 * Waits for the upload queue to report a finished upload. Fails at once with the
 * app's own error message, and otherwise with the whole queue panel text.
 */
async function waitForUploadToFinish(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const error of await $$('.task-error')) {
      if (await error.isExisting()) {
        throw new Error(`upload failed in the app: ${await error.getText()}`);
      }
    }
    const badge = await $('.queue-badge.done');
    if ((await badge.isExisting()) && (await badge.getText()).includes('1 done')) return;
    await browser.pause(500);
  }
  const panel = await $('.queue-panel');
  const state = (await panel.isExisting()) ? await panel.getText() : 'no upload queue panel';
  await browser.saveScreenshot('reports/upload-timeout.png');
  throw new Error(`upload did not finish after ${timeoutMs} ms. Queue: ${state}`);
}

When('I upload the test photo to album {string}', async (id) => {
  await (await byTestId(`album-card-${id}`)).click();
  await (await byTestId('upload-btn')).click();
  // Native file pickers cannot be driven: the hidden file input receives the path directly
  await (await $('input[type="file"]')).addValue(testPhotoPath());
  await (await byTestId('start-upload-btn')).click();
  await waitForUploadToFinish();
  // The photo grid lives on the album page
  await (await $('.back-link')).click();
  await (await byTestId('photo-grid')).waitForDisplayed({ timeout: 30000 });
});

Then('the photo should be listed in the album', async () => {
  await expect(await byTestId(`photo-card-${STORED_PHOTO_NAME}`)).toBeDisplayed();
});

When('I delete the test photo', async () => {
  const card = await byTestId(`photo-card-${STORED_PHOTO_NAME}`);
  await card.moveTo();
  await (await card.$('.btn-delete')).click();
  // The app asks for confirmation with a native dialog
  await browser.acceptAlert();
});

Then('the photo should not be listed in the album', async () => {
  await expect(await byTestId(`photo-card-${STORED_PHOTO_NAME}`)).not.toBeExisting();
});
