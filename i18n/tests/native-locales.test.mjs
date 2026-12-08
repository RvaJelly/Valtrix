// The iOS permission texts per language (DESIGN 9.4, Appendix C), through Expo's own writers. For each app, every
// committed apps/<app>/config/locales/<code>.json goes through config/i18n.js and then Expo's iOS writer, as a build
// runs them (@expo/config-plugins, IOSConfig.Locales.setLocalesAsync, on the Xcode project of Expo's template). Each
// InfoPlist.strings it writes must parse back to the catalogue's words, and Android must get nothing from the files.
// Expo writes each value between double quotes as it is (57.0.10, build/ios/Locales.js:70), so the generator escapes
// for it (i18n/tools/lib/targets/native.mjs). The escaping test sends quotes, backslashes and line breaks the same way.
//
// Needs apps/<app>/node_modules (npm ci in the app) and tar; an app without node_modules is skipped.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadAll } from '../tools/lib/catalog.mjs';
import { Compiler } from '../tools/lib/compile.mjs';
import { APPS, PERMISSIONS, localeFile } from '../tools/lib/targets/native.mjs';

const REPO = fileURLToPath(new URL('../..', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'native-locales-'));
after(() => rmSync(temp, { recursive: true, force: true }));

// Expo as the app has it installed, or null.
function expoOf(app) {
  const appDir = join(REPO, 'apps', app);
  if (!existsSync(join(appDir, 'node_modules', '@expo', 'config-plugins'))) return null;
  const require = createRequire(join(appDir, 'package.json'));
  return {
    plugins: require('@expo/config-plugins'),
    locales: require('@expo/config-plugins/build/utils/locales'),
    version: require('@expo/config-plugins/package.json').version,
    template: join(dirname(require.resolve('expo/package.json')), 'template.tgz'),
    withLanguages: require(join(appDir, 'config', 'i18n.js')),
    expo: JSON.parse(readFileSync(join(appDir, 'app.json'), 'utf8')).expo,
  };
}

// A project folder with the iOS project of Expo's template and the given config/locales files.
let projects = 0;
function project(expo, files) {
  const root = join(temp, `p${++projects}`);
  mkdirSync(root);
  const r = spawnSync('tar', ['-xzf', expo.template, '-C', root, 'package/ios'], { encoding: 'utf8' });
  assert.equal(r.status, 0, `tar: ${r.stderr}`);
  const projectRoot = join(root, 'package');
  mkdirSync(join(projectRoot, 'config', 'locales'), { recursive: true });
  for (const [code, text] of Object.entries(files)) writeFileSync(join(projectRoot, 'config', 'locales', `${code}.json`), text);
  return projectRoot;
}

// config/i18n.js, then Expo's writers: the InfoPlist.strings of each language, and what Android would get.
async function runExpo(expo, projectRoot) {
  const { IOSConfig } = expo.plugins;
  const config = expo.withLanguages({ ...expo.expo, plugins: [...(expo.expo.plugins || [])] }, { projectRoot });
  const xcode = IOSConfig.XcodeUtils.getPbxproj(projectRoot);
  const name = IOSConfig.XcodeUtils.getProjectName(projectRoot);
  await IOSConfig.Locales.setLocalesAsync(config, { projectRoot, project: xcode });
  const strings = {};
  for (const code of Object.keys(config.locales)) {
    const file = join(projectRoot, 'ios', name, 'Supporting', `${code}.lproj`, 'InfoPlist.strings');
    strings[code] = existsSync(file) ? readFileSync(file, 'utf8') : null;
    const group = IOSConfig.XcodeUtils.ensureGroupRecursively(xcode, `${name}/Supporting/${code}.lproj`);
    assert.ok(
      group.children.some((c) => c.comment === 'InfoPlist.strings'),
      `${code}.lproj/InfoPlist.strings is a resource of the Xcode project`,
    );
  }
  const { localesMap: android } = await expo.locales.getResolvedLocalesAsync(projectRoot, config.locales, 'android');
  return { config, strings, android };
}

// A .strings file as iOS reads it, held to the forms the generator writes: one `Key = "value";` per line, the value's
// only escapes \\ \" \n and \t. Anything else (an unescaped quote, a stray backslash) is refused.
function parseStrings(text) {
  const out = {};
  const line = /([A-Za-z_][A-Za-z0-9_]*) = "((?:[^"\\\n]|\\[\\"nt])*)";(?:\n|$)/y;
  let at = 0;
  while (at < text.length) {
    line.lastIndex = at;
    const m = line.exec(text);
    if (!m) throw new Error(`not a .strings line at ${at}: ${JSON.stringify(text.slice(at, at + 80))}`);
    assert.ok(!(m[1] in out), `${m[1]} twice`);
    out[m[1]] = m[2].replace(/\\([\\"nt])/g, (_, c) => ({ n: '\n', t: '\t' })[c] ?? c);
    at = line.lastIndex;
  }
  return out;
}

const catalog = loadAll(join(REPO, 'i18n'));
const compiler = new Compiler(catalog.en, catalog.tr);

for (const app of APPS) {
  test(`${app}: Expo writes every committed language's permission texts, and they read back as the catalogue's`, async (t) => {
    const expo = expoOf(app);
    if (!expo) return t.skip(`apps/${app}/node_modules is not installed (npm ci in apps/${app})`);
    const dir = join(REPO, 'apps', app, 'config', 'locales');
    const codes = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5))
      .sort();
    assert.ok(codes.includes('en'), 'English is committed');
    const files = Object.fromEntries(codes.map((c) => [c, readFileSync(join(dir, `${c}.json`), 'utf8')]));
    const { config, strings, android } = await runExpo(expo, project(expo, files));

    // config/i18n.js: one file per language, and the same list for the phone's language settings.
    assert.deepEqual(config.locales, Object.fromEntries(codes.map((c) => [c, `./config/locales/${c}.json`])));
    const localization = config.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-localization');
    assert.deepEqual(localization[1].supportedLocales, ['en', ...codes.filter((c) => c !== 'en')]);

    for (const code of codes) {
      assert.deepEqual(Object.keys(JSON.parse(files[code])), ['ios'], `${code}: only "ios", so Android gets no strings`);
      assert.ok(strings[code] !== null, `${code}: Expo wrote ${code}.lproj/InfoPlist.strings`);
      const expected = {};
      for (const [name, [plistKey]] of Object.entries(PERMISSIONS)) {
        const r = compiler.compiled(code, `native.permissions.${app}.${name}`);
        expected[plistKey] = r.compiled;
      }
      assert.deepEqual(parseStrings(strings[code]), expected, `${app} ${code}`);
      assert.deepEqual(android[code], {}, `${code}: nothing for Android`);
    }
    // English is app.json's, word for word (the plugins read it from there).
    const en = parseStrings(strings.en);
    const options = new Map(expo.expo.plugins.filter(Array.isArray).map(([name, o]) => [name, o]));
    for (const [plistKey, from] of Object.values(PERMISSIONS))
      for (const [plugin, option] of from) assert.equal(en[plistKey], options.get(plugin)[option], `${plugin} ${option}`);
  });
}

test('the escaping test: quotes, backslashes and line breaks survive Expo’s writer', async (t) => {
  const app = APPS.find((a) => expoOf(a));
  if (!app) return t.skip('no app has node_modules installed (npm ci in apps/coach or apps/client)');
  const expo = expoOf(app);
  const tricky = [
    'Allow "Voltrix" to use the camera.',
    'A backslash \\ and a path C:\\new\\table, which is not a line break or a tab',
    'Two lines\nof text',
    'A Windows\r\nline break and a lone\rcarriage return',
    'A tab\there',
    '«Voltrix» يريد استخدام “الكاميرا” \\" ; = "Key" = "value";',
    'Ends with a backslash \\',
    '"',
    '\\\\',
    '%@ %d %1$@ and \\U00e9 stay as typed',
    'ⓘ ਕੈਮਰਾ 相机 カメラ 카메라 Камера',
    'x',
  ];
  const names = Object.keys(PERMISSIONS);
  // The generator, given these as a language's translations (two languages, six texts each).
  const files = {};
  const expected = {};
  for (let i = 0; i < tricky.length; i += names.length) {
    const code = `q${String.fromCharCode(97 + i / names.length)}`;
    const ctx = {
      catalog: { en: new Map(names.map((n) => [`native.permissions.${app}.${n}`, { text: 'English' }])) },
      compiler: { compiled: (_locale, key) => ({ compiled: tricky[i + names.indexOf(key.split('.').pop())], from: code }) },
      fail: (message) => {
        throw new Error(message);
      },
    };
    files[code] = `${JSON.stringify(localeFile(ctx, app, code), null, 2)}\n`;
    expected[code] = Object.fromEntries(
      names.map((n, j) => [PERMISSIONS[n][0], tricky[i + j].replace(/\r\n|\r/g, '\n')]),
    );
  }
  const { strings, android } = await runExpo(expo, project(expo, files));
  for (const code of Object.keys(files)) {
    assert.deepEqual(parseStrings(strings[code]), expected[code], code);
    assert.deepEqual(android[code], {});
  }

  // Why the generator escapes: Expo still writes values as they are. When it starts escaping them itself, this
  // fails, and native.mjs must stop escaping (or the texts would show their backslashes).
  const raw = { qz: `${JSON.stringify({ ios: { NSCameraUsageDescription: tricky[0] } })}\n` };
  const unescaped = await runExpo(expo, project(expo, raw));
  assert.throws(() => parseStrings(unescaped.strings.qz), /not a \.strings line/, `@expo/config-plugins ${expo.version}`);
});
