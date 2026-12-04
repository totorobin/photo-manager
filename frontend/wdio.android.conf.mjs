import path from 'node:path';

// Debug APK for the emulator (x86_64), built by the android-smoke workflow
const apk = process.env.ANDROID_APK;
if (!apk) throw new Error('Set ANDROID_APK to the path of the debug APK to test');

export const config = {
  runner: 'local',
  // Appium server, started beforehand (`pnpm exec appium`, see the android-smoke workflow)
  hostname: '127.0.0.1',
  port: 4723,
  path: '/',
  specs: ['./e2e-android/features/**/*.feature'],
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': 'android-emulator',
      'appium:app': path.resolve(apk),
      // Tauri derives the Android package from the identifier (dashes become underscores)
      'appium:appPackage': process.env.ANDROID_APP_PACKAGE ?? 'com.photo_manager.app',
      'appium:appActivity': '.MainActivity',
      // Switch to the WebView that displays the app, so the tests use CSS selectors
      'appium:autoWebview': true,
      'appium:autoWebviewTimeout': 60000,
      // The chromedriver must match the emulator's WebView version
      'appium:chromedriverAutodownload': true,
      'appium:newCommandTimeout': 300,
    },
  ],
  logLevel: 'warn',
  reporters: [
    'spec',
    ['junit', { outputDir: 'reports', outputFileFormat: () => 'wdio-android.xml' }],
  ],
  framework: 'cucumber',
  cucumberOpts: {
    require: ['./e2e-android/steps/**/*.mjs'],
    timeout: 180000,
  },
};
