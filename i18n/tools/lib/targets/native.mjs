// The iOS permission texts per language (DESIGN 9.4, Appendix C), written by `node i18n/tools/build.mjs --native`:
// apps/<app>/config/locales/<code>.json for English and each language visible on phones, as { "ios": { <plist key>:
// <text> } } and nothing at the top level, so Android gets no unused strings. config/i18n.js gives the files to Expo
// as `expo.locales` and their codes to expo-localization as `supportedLocales`.
//
// Expo writes each value into <code>.lproj/InfoPlist.strings as `<key> = "<value>";` without escaping
// (@expo/config-plugins 57.0.10, build/ios/Locales.js:70), so the values here are already escaped for that format:
// backslash, double quote and line breaks. The English stays in apps/*/app.json, where the plugins read it, and the
// build stops when the catalogue differs from it.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const APPS = ['client', 'coach'];

// name -> [plist key, [plugin, option]...] (DESIGN Appendix C).
export const PERMISSIONS = {
  photos: ['NSPhotoLibraryUsageDescription', [['expo-image-picker', 'photosPermission'], ['expo-media-library', 'photosPermission']]],
  camera: ['NSCameraUsageDescription', [['expo-image-picker', 'cameraPermission'], ['expo-camera', 'cameraPermission']]],
  microphone: [
    'NSMicrophoneUsageDescription',
    [['expo-image-picker', 'microphonePermission'], ['expo-audio', 'microphonePermission'], ['expo-camera', 'microphonePermission']],
  ],
  faceId: ['NSFaceIDUsageDescription', [['expo-local-authentication', 'faceIDPermission']]],
  location: ['NSLocationWhenInUseUsageDescription', [['expo-location', 'locationWhenInUsePermission']]],
  savePhotos: ['NSPhotoLibraryAddUsageDescription', [['expo-media-library', 'savePhotosPermission']]],
};

// A value for a .strings file's double quotes.
export function escapeStrings(text) {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r\n|\r|\n/g, '\\n').replace(/\t/g, '\\t');
}

export function localeFile(ctx, app, locale) {
  const ios = {};
  for (const [name, [plistKey]] of Object.entries(PERMISSIONS)) {
    const key = `native.permissions.${app}.${name}`;
    if (!ctx.catalog.en.has(key)) ctx.fail(`native: i18n/en/native/permissions.json has no ${key}`);
    const r = ctx.compiler.compiled(locale, key);
    if (r.error && r.from === 'en') ctx.fail(`native: ${key}: ${r.error.message}`);
    if (typeof r.compiled !== 'string' || r.compiled.trim() === '') ctx.fail(`native: ${key} must be plain text in ${locale}`);
    ios[plistKey] = escapeStrings(r.compiled);
  }
  return { ios };
}

// Each plugin option of app.json holds the English of its message.
function checkEnglish(ctx, app) {
  const file = join(ctx.root, 'apps', app, 'app.json');
  if (!existsSync(file)) ctx.fail(`native: apps/${app}/app.json is missing`);
  const options = new Map();
  for (const p of JSON.parse(readFileSync(file, 'utf8')).expo?.plugins || []) if (Array.isArray(p)) options.set(p[0], p[1] || {});
  for (const [name, [, from]] of Object.entries(PERMISSIONS)) {
    const key = `native.permissions.${app}.${name}`;
    const want = ctx.catalog.en.get(key)?.text;
    for (const [plugin, option] of from) {
      const have = options.get(plugin)?.[option];
      if (have !== want)
        ctx.fail(`native: ${key} (i18n/en/native/permissions.json) differs from apps/${app}/app.json ${plugin} ${option}; the English stays in app.json, so change both together (DESIGN 9.4)`);
    }
  }
}

export default async function native(ctx) {
  const codes = ctx.visible('phones');
  for (const app of APPS) {
    checkEnglish(ctx, app);
    const dir = `apps/${app}/config/locales`;
    for (const code of codes) ctx.write(`${dir}/${code}.json`, `${JSON.stringify(localeFile(ctx, app, code), null, 2)}\n`);
    const keep = new Set(codes.map((c) => `${c}.json`));
    const path = ctx.path(dir);
    if (existsSync(path)) for (const name of readdirSync(path)) if (!keep.has(name)) ctx.remove(`${dir}/${name}`);
  }
  ctx.log(`native: ${codes.join(' ')}`);
}
