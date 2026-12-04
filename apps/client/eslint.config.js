// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
// The voltrix rules (docs/worldwide/DESIGN.md 10.2) and their one scope list (10.1). This file is the same in both apps.
const voltrix = require('../../i18n/eslint/index.cjs');
const scope = require('../../i18n/eslint/scope.cjs');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // The icon library's main file brings in all fifteen of its icon sets; the apps use only Ionicons (lib/ionicons).
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@expo/vector-icons',
              message:
                "Use import { Ionicons } from '@/lib/ionicons'. One barrel import brings back 15 icon sets (+418 KB web, +3.6 MB fonts).",
            },
          ],
        },
      ],
    },
  },
  {
    // Warnings until the freeze, errors after it (DESIGN 10.2, 14). The fonts' rules are errors already: neither app
    // has a place left that they report (PLAN M03b).
    files: scope.files,
    ignores: scope.ignores(module.path),
    plugins: { voltrix },
    rules: {
      'voltrix/no-literal-text': 'warn',
      'voltrix/no-plural-ternary': 'warn',
      'voltrix/no-concat-text': 'warn',
      'voltrix/no-top-level-t': 'warn',
      'voltrix/no-physical-sides': 'error',
      'voltrix/no-static-fonts': 'error',
      'voltrix/font-with-weight': 'error',
    },
  },
]);
