// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
// The voltrix rules (docs/worldwide/DESIGN.md 10.2) and their one scope list (10.1). This file is the same in both apps.
const voltrix = require('../../i18n/eslint/index.cjs');
const scope = require('../../i18n/eslint/scope.cjs');

// All errors since the English freeze (DESIGN 10.2, 14): neither app has a place left that they report.
const rules = {
  'voltrix/no-literal-text': 'error',
  'voltrix/no-plural-ternary': 'error',
  'voltrix/no-concat-text': 'error',
  'voltrix/no-top-level-t': 'error',
  'voltrix/no-physical-sides': 'error',
  'voltrix/no-static-fonts': 'error',
  'voltrix/font-with-weight': 'error',
};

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
    files: scope.files,
    ignores: scope.ignores(module.path),
    plugins: { voltrix },
    rules,
  },
  {
    // The owner centre stays English (decision 19), so the rules about words leave it out; it is drawn like any screen,
    // so the rules about drawing check it, at the same levels (PLAN M03c).
    files: scope.ownerCentreFiles,
    ignores: scope.ownerCentreIgnores(module.path),
    plugins: { voltrix },
    rules: Object.fromEntries(scope.OWNER_CENTRE_RULES.map((r) => [`voltrix/${r}`, rules[`voltrix/${r}`]])),
  },
]);
