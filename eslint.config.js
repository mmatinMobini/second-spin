import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'data',
      'uploads',
      'test-results',
      'playwright-report',
      'blob-report',
      'playwright/.cache',
      'e2e/.artifacts',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true, allowExportNames: ['NAV_ITEMS', 'MEMENTO_SCALES'] },
      ],
    },
  },
  {
    // These modules drive Three.js and 2D canvas objects imperatively (painting
    // textures, flipping needsUpdate), which the compiler-oriented immutability
    // rule cannot model.
    files: ['src/three/**/*.ts', 'src/three/**/*.tsx'],
    rules: {
      'react-hooks/immutability': 'off',
    },
  },
  {
    files: ['server/**/*.ts', 'shared/**/*.ts', 'scripts/**/*.ts', '*.config.{js,ts}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.node,
    },
  },
  {
    files: ['e2e/**/*.ts', 'e2e-demo/**/*.ts', 'vitest.config.ts', 'playwright.config.ts', 'playwright.demo.config.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['src/**/*.tsx', 'server/**/*.ts', 'e2e/**/*.ts', 'e2e-demo/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
);
