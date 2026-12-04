import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(frontendDir, '..');
const isWindows = process.platform === 'win32';

// Debug binary produced by `pnpm tauri build --debug --no-bundle` (crate name: photo-manager)
const application = path.join(
  repoDir,
  'src-tauri',
  'target',
  'debug',
  isWindows ? 'photo-manager.exe' : 'photo-manager'
);

// tauri-driver proxies WebDriver requests to the native webview (WebKitWebDriver on Linux)
const tauriDriverPath = path.resolve(
  os.homedir(),
  '.cargo',
  'bin',
  isWindows ? 'tauri-driver.exe' : 'tauri-driver'
);

let tauriDriver;
let closing = false;

function closeTauriDriver() {
  closing = true;
  tauriDriver?.kill();
}

// Never leave a tauri-driver process behind, even when the run is interrupted
process.on('exit', closeTauriDriver);

export const config = {
  runner: 'local',
  host: '127.0.0.1',
  port: 4444,
  specs: ['./e2e-desktop/features/**/*.feature'],
  maxInstances: 1,
  capabilities: [
    {
      maxInstances: 1,
      'tauri:options': { application },
    },
  ],
  logLevel: 'warn',
  reporters: [
    'spec',
    ['junit', { outputDir: 'reports', outputFileFormat: () => 'wdio-desktop.xml' }],
  ],
  framework: 'cucumber',
  cucumberOpts: {
    require: ['./e2e-desktop/steps/**/*.mjs'],
    timeout: 120000,
  },

  // The binary must be rebuilt from the current sources before the run
  onPrepare: () => {
    const build = spawnSync('pnpm', ['tauri', 'build', '--debug', '--no-bundle'], {
      cwd: repoDir,
      stdio: 'inherit',
      shell: true,
    });
    if (build.status !== 0) throw new Error('pnpm tauri build --debug --no-bundle failed');
  },

  beforeSession: () => {
    closing = false;
    tauriDriver = spawn(tauriDriverPath, [], { stdio: [null, process.stdout, process.stderr] });
    tauriDriver.on('error', (error) => {
      console.error('tauri-driver error:', error);
      process.exit(1);
    });
    tauriDriver.on('exit', (code) => {
      if (!closing) {
        console.error('tauri-driver exited with code:', code);
        process.exit(1);
      }
    });
  },

  afterSession: closeTauriDriver,
};
