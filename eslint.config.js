import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: [ 'dist/**', 'build/**' ] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        // Set up in index.html.
        javascripture: 'readonly',
        worker: 'readonly',
        timer: 'writable',
        // Google Analytics, if it's loaded.
        ga: 'readonly',
      },
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: 'detect' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/jsx-no-target-blank': 'off',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      'semi': ['error', 'always'],
    },
  },
  {
    // The search web worker...
    files: [ 'public/workers/**/*.js', 'public/api/**/*.js' ],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.worker, javascripture: 'off' },
    },
  },
  {
    // ...and the search code it loads with importScripts, which uses its globals.
    files: [ 'public/api/**/*.js' ],
    languageOptions: {
      globals: { javascripture: 'readonly', allBooks: 'readonly' },
    },
  },
  {
    // Node scripts and config.
    files: [ 'scripts/**/*.js', '*.config.js' ],
    languageOptions: { globals: globals.node },
  },
];
