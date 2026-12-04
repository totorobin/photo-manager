import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Given, When, Then } from '@wdio/cucumber-framework';
import { $, browser, expect } from '@wdio/globals';
import { FTP, PIXEL_PNG } from '../../e2e-desktop/support/ftp.mjs';

const run = promisify(execFile);
const byTestId = (id) => $(`[data-testid="${id}"]`);

// The emulator reaches the host machine through 10.0.2.2
const EMULATOR_FTP = { ...FTP, host: process.env.ANDROID_FTP_HOST ?? '10.0.2.2' };
const PHOTO_NAME = 'smoke-android.png';
// The app stores the photo as WebP
const STORED_NAME = 'smoke-android.webp';
const PHOTO_PATH_ON_FTP = `${FTP.root}/demo_2/${STORED_NAME}`;

Given('the Android app is started', async () => {
  await (await byTestId('ftp-host')).waitForDisplayed({ timeout: 120000 });
});

When('I connect to the FTP server from the emulator', async () => {
  await (await byTestId('ftp-host')).setValue(EMULATOR_FTP.host);
  await (await byTestId('ftp-port')).setValue(EMULATOR_FTP.port);
  await (await byTestId('ftp-user')).setValue(EMULATOR_FTP.user);
  await (await byTestId('ftp-password')).setValue(EMULATOR_FTP.password);
  await (await byTestId('ftp-root')).setValue(EMULATOR_FTP.root);
  await (await byTestId('connect-submit')).click();
  await (await byTestId('album-list')).waitForDisplayed({ timeout: 60000 });
});

Then('I should see album {string}', async (id) => {
  await expect(await byTestId(`album-card-${id}`)).toBeDisplayed();
});

When('I upload a test photo to album {string}', async (id) => {
  await (await byTestId(`album-card-${id}`)).click();
  await (await byTestId('upload-btn')).click();
  // The native Android picker cannot be driven: the WebView's file input receives the image
  await browser.execute(
    (base64, name) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type: 'image/png' }));
      const input = document.querySelector('input[type="file"]');
      if (!(input instanceof HTMLInputElement)) throw new Error('file input not found');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    PIXEL_PNG,
    PHOTO_NAME
  );
  await (await byTestId('start-upload-btn')).click();
  await (await $('.queue-badge.done')).waitForDisplayed({ timeout: 60000 });
});

Then('the uploaded photo should exist on the FTP server with a non-zero size', async () => {
  // The server runs in the docker container: read the size of the file it actually stored
  const { stdout } = await run('docker', [
    'exec',
    'photo-manager-ftp',
    'stat',
    '-c',
    '%s',
    PHOTO_PATH_ON_FTP,
  ]);
  const size = Number(stdout.trim());
  expect(size).toBeGreaterThan(0);
  await run('docker', ['exec', 'photo-manager-ftp', 'rm', '-f', PHOTO_PATH_ON_FTP]);
});
