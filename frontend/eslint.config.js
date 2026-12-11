import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.features-gen/**',
      'test-results/**',
      'playwright-report/**',
      'coverage/**',
      'coverage-e2e/**',
      'coverage-all/**',
      'reports/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  pluginVue.configs['flat/essential'],
  {
    // `const { raw: _raw, ...rest } = x` : la variable sert à exclure un champ
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: { parser: tseslint.parser },
    },
  },
  {
    // Injected at build time by vite.config.ts (`define`)
    languageOptions: { globals: { ...globals.browser, __APP_VERSION__: 'readonly' } },
  },
  {
    // Configuration et tests qui tournent dans Node (Playwright, WebdriverIO)
    files: [
      'vite.config.ts',
      'eslint.config.js',
      'playwright.config.ts',
      'wdio.conf.mjs',
      'wdio.android.conf.mjs',
      'e2e/**/*.ts',
      'e2e-desktop/**/*.mjs',
      'e2e-android/**/*.mjs',
      'scripts/**/*.mjs',
    ],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
