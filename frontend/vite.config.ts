import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';
import istanbul from 'vite-plugin-istanbul';
import { execSync } from 'child_process';

/**
 * Version shown in the app footer: the tag of the built commit (GitHub tag push, or a local tag on HEAD),
 * otherwise the CI run number, otherwise the short commit.
 */
function appVersion(): string {
  if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME) {
    return process.env.GITHUB_REF_NAME;
  }
  const git = (args: string) => {
    try {
      return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      return '';
    }
  };
  const tag = git('describe --exact-match --tags HEAD');
  if (tag) return tag;
  if (process.env.GITHUB_RUN_NUMBER) return `build ${process.env.GITHUB_RUN_NUMBER}`;
  const sha = git('rev-parse --short HEAD');
  return sha ? `build ${sha}` : 'dev';
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
  },
  plugins: [
    vue(),
    // E2E coverage: the dev server instruments the app sources (see e2e/support/fixtures.ts)
    ...(process.env.E2E_COVERAGE
      ? [
          istanbul({
            include: 'src/**',
            exclude: ['src/tests/**'],
            extension: ['.ts', '.vue'],
            requireEnv: false,
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // No proxy needed — backend logic runs as Tauri Rust commands
  },
  // The encoders are only imported by the worker: pre-bundle them at start-up. Otherwise Vite finds
  // them at the first upload, reloads the page and the upload queue is lost.
  optimizeDeps: {
    include: ['@jsquash/webp/encode.js', '@jsquash/jpeg/encode.js'],
  },
  build: {
    outDir: 'dist',
  },
  worker: {
    format: 'es',
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['src/**/*.test.ts'],
    // Reports for the GitHub Actions summary and the per-test checks (see .github/workflows)
    reporters: ['default', 'junit'],
    outputFile: { junit: 'reports/vitest-junit.xml' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/tests/**', 'src/**/*.d.ts'],
      // 'json' (coverage-final.json) is merged with the E2E coverage by scripts/coverage-merge.mjs
      reporter: ['text', 'html', 'json-summary', 'json'],
      reportsDirectory: 'coverage',
    },
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
});
