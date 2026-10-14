// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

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
]);
