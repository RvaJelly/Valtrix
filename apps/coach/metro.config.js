// Expo's default Metro config, plus one thing: the language bundles that `npm run i18n` writes
// (src/i18n/generated/bundles/<code>.i18n) are assets, read only when that language is chosen, never part of the
// JavaScript bundle (design-worldwide §1.12). The same file in both apps.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts = [...config.resolver.assetExts, 'i18n'];

module.exports = config;
