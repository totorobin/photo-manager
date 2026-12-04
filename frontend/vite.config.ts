import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';

export default defineConfig({
  plugins: [vue()],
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
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      // Starting threshold, deliberately low: raise it as the coverage grows.
      // Below this value, `vitest run --coverage` fails and blocks the CI.
      thresholds: { lines: 10, functions: 10, branches: 10, statements: 10 },
    },
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
});
