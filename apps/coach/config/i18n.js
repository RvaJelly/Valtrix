// Languages (design-worldwide §2.7). The same file in both apps.
//
// - expo-localization's config plugin, with supportedLocales: English plus each language that has a committed
//   config/locales/<code>.json (the languages visible on phones; `build.mjs --native` writes them, W1 commits the
//   first). It writes Android's per-app language list (android:localeConfig, Android 13 and later) and iOS's
//   CFBundleLocalizations. Taking the list from the committed files keeps the phone's list and its permission texts
//   the same: they change together, at merges.
// - "Allow RTL" off natively, so only the app's own language decides the direction, never the phone's (§2.6, §5.1).
//   expo-localization has no option that sets "allow" alone: its supportsRTL also writes forceRTL(false) at every
//   start on iOS, which would undo the app's choice. So plugins/with-app-direction.js does it, and expo-localization's
//   supportsRTL and forcesRTL stay unset.
// - expo.locales (the iOS permission texts per language, §9.4) comes with W1.
const fs = require('node:fs');
const path = require('node:path');

function phoneLocales(projectRoot) {
  const folder = path.join(projectRoot, 'config', 'locales');
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
    .filter((code) => code !== 'en')
    .sort();
}

module.exports = (config, context) => {
  const projectRoot = (context && context.projectRoot) || path.join(__dirname, '..');
  const supportedLocales = ['en', ...phoneLocales(projectRoot)];
  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      ['expo-localization', { supportedLocales }],
      ['./plugins/with-app-direction.js', { allowRTL: false }],
    ],
  };
};
