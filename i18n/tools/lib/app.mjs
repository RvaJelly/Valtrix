// build.mjs --app coach|client: apps/<app>/src/i18n/generated/ (DESIGN 1.5, 1.12, 11, 12.2).

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dirOf } from '../../core/bidi.ts';
import { APP_NAMESPACES, keysOf } from './catalog.mjs';
import { HEADER, coreFiles, enTs, keysTs, languagesTs, loadersTs, stripTsSpecifiers } from './codegen.mjs';
import { DATA_FILES, envFlag, fillGaps, loaderLists, readData, readPack, readStatus } from './sources.mjs';
import { keyListHash } from './util.mjs';
import { pseudo as pseudoOf } from '../pseudo.mjs';

export const BUNDLE_MAX = 400 * 1024;
export const PEEK_MAX = 8 * 1024;

export class BuildError extends Error {}

export function appOutDir(root, app) {
  return join(root, 'apps', app, 'src', 'i18n', 'generated');
}

// loaders*.ts: the maps codegen.mjs writes, and `formatPacks`: each listed language's format pack as an asset of its own
// (bundles/format/<code>.i18n), which peek() reads instead of the language's full bundle (DESIGN 1.12).
export function loadersWithPacks(platform, codes) {
  return [
    loadersTs(platform, codes) + '// The format pack of each language, for its peek: its formatters without its full bundle (DESIGN 1.12).',
    'export const formatPacks: Record<string, number> = {',
    ...codes.map((c) => `  '${c}': require('./bundles/format/${c}.i18n'),`),
    '};',
    '',
  ].join('\n');
}

// ctx: { app, root, i18nDir, out, writer, env, log, catalog: { locales, en, tr }, compiler, tables }
export function buildApp(ctx) {
  const { app, i18nDir, writer, log } = ctx;
  const { locales, en, tr } = ctx.catalog;
  const compiler = ctx.compiler;
  const env = ctx.env || process.env;
  const all = envFlag('EXPO_PUBLIC_I18N_ALL', env);
  const pseudo = envFlag('EXPO_PUBLIC_I18N_PSEUDO', env);
  const dir = ctx.out || appOutDir(ctx.root, app);
  const keys = keysOf(en, APP_NAMESPACES[app]);
  const hash = keyListHash(keys);
  const files = new Map();
  const problems = [];

  const english = compiler.language('en', keys);
  if (english.errors.length) {
    throw new BuildError(
      `English messages that do not compile:\n${english.errors.map((e) => `  ${e.key}: ${e.error.message}`).join('\n')}`,
    );
  }
  const packFor = (code) => {
    const p = readPack(i18nDir, code, locales);
    return p ? fillGaps(p.pack, locales.find((l) => l.code === code)?.pseudo ? 'en' : code, compiler, problems) : null;
  };

  // English, in the JavaScript bundle.
  files.set('en.ts', enTs({ v: 1, locale: 'en', dir: 'ltr', hash, keys, messages: english.messages, format: packFor('en'), missing: 0, stale: 0 }));
  const peekKeys = keys.filter((k) => en.get(k).peek === true);
  const peekHash = keyListHash(peekKeys);
  files.set('keys.ts', keysTs(keys, en, compiler, hash, { keys: peekKeys, hash: peekHash }));

  // Every other language listed by either loader.
  const lists = loaderLists({ locales, tr, i18nDir, all, pseudo, keys: new Set(keys) });
  const codes = locales.map((l) => l.code).filter((c) => lists.web.includes(c) || lists.phones.includes(c));
  const index = new Map(keys.map((k, i) => [k, i]));
  const summary = [];
  for (const code of codes) {
    const l = locales.find((x) => x.code === code);
    let messages;
    let counts = { missing: 0, stale: 0, broken: 0 };
    if (l.pseudo) {
      messages = english.messages.map((c, i) => pseudoOf(code, c, en.get(keys[i])));
    } else {
      const r = compiler.language(code, keys);
      messages = r.messages;
      counts = { missing: r.missing.length, stale: r.stale.length, broken: r.broken.length };
    }
    const dirn = l.dir || dirOf(code);
    const format = packFor(code);
    const bundle = { v: 1, locale: code, dir: dirn, hash, messages, format, missing: counts.missing + counts.broken, stale: counts.stale };
    const json = JSON.stringify(bundle);
    if (Buffer.byteLength(json) > BUNDLE_MAX) {
      throw new BuildError(`${app} bundle ${code} is ${Math.round(Buffer.byteLength(json) / 1024)} KB, over the 400 KB budget (DESIGN 1.12)`);
    }
    files.set(`bundles/${code}.i18n`, json);
    const peekMessages = peekKeys.map((k) => messages[index.get(k)]);
    const peekJson = JSON.stringify({ v: 1, locale: code, dir: dirn, hash: peekHash, keys: peekKeys, messages: peekMessages });
    if (Buffer.byteLength(peekJson) > PEEK_MAX) {
      throw new BuildError(`${app} peek bundle ${code} is ${Buffer.byteLength(peekJson)} bytes, over the 8 KB budget (DESIGN 1.12)`);
    }
    files.set(`bundles/peek/${code}.i18n`, peekJson);
    // The pack again, on its own: a peek's formatters need it, and the full bundle is many times its size. null when
    // the language has no pack yet, as in the bundle.
    files.set(`bundles/format/${code}.i18n`, JSON.stringify({ v: 1, locale: code, format }));
    summary.push(l.pseudo ? code : `${code} (missing ${counts.missing}, stale ${counts.stale}${counts.broken ? `, broken ${counts.broken}` : ''})`);
  }
  files.set('loaders.web.ts', loadersWithPacks('web', lists.web));
  files.set('loaders.native.ts', loadersWithPacks('native', lists.phones));
  files.set('loaders.ts', loadersWithPacks('fallback', []));

  // languages.ts: English and every language in either loader.
  const rows = [];
  for (const l of locales) {
    if (l.code !== 'en' && !codes.includes(l.code)) continue;
    const s = l.code === 'en' ? null : readStatus(i18nDir, l.code);
    rows.push({
      code: l.code,
      own: l.own,
      english: l.english,
      dir: l.dir,
      script: l.script,
      machine: l.code === 'en' ? false : s ? s.machine !== false : true,
      legalShort: s && s.legalShort === 'summary' ? 'summary' : 'english',
      healthNative: l.code === 'en' ? true : !!(s && s.healthNative === true),
      web: l.code === 'en' || lists.web.includes(l.code),
      phones: l.code === 'en' || lists.phones.includes(l.code),
      pseudo: !!l.pseudo,
    });
  }
  files.set('languages.ts', languagesTs(rows));

  // core/ and data/ as siblings, so relative imports such as ../data/plurals survive the copy.
  for (const [rel, content] of coreFiles({ strip: true })) files.set(rel, content);
  for (const name of DATA_FILES) {
    const buf = readData(i18nDir, name);
    if (!buf) continue;
    files.set(`data/${name}`, name.endsWith('.ts') ? HEADER('(a copy of i18n/data/' + name + ')') + stripTsSpecifiers(buf.toString('utf8')) : buf);
  }
  files.set('data/text-tables.json', JSON.stringify(ctx.tables));

  // Test builds: the on-device golden vectors (DESIGN 12.2), from F1b's golden.json, with the format pack of every
  // locale their prefs name (not its messages), so /i18n-check runs every vector whatever languages the build lists.
  // A store build has no checks.json, and only its own languages' packs, in their bundles.
  if (pseudo) {
    const golden = join(i18nDir, 'tests', 'fixtures', 'cldr', 'golden.json');
    if (existsSync(golden)) {
      const checks = JSON.parse(readFileSync(golden, 'utf8'));
      const packs = {};
      for (const prefs of Object.values(checks.prefs ?? {})) {
        const code = prefs.locale;
        if (code in packs) continue;
        const pack = packFor(code);
        if (pack) packs[code] = pack;
        else problems.push(`checks.json: no format pack for ${code} (i18n/data/cldr/${code}.json), which golden.json's prefs name`);
      }
      files.set('checks.json', JSON.stringify({ ...checks, packs }));
    } else log(`  ${app}: no i18n/tests/fixtures/cldr/golden.json yet, so no checks.json`);
  }

  if (problems.length) throw new BuildError(problems.join('\n'));
  writer.folder(dir, files, { label: ctx.label || `apps/${app}/src/i18n/generated` });
  log(`${app}: ${keys.length} keys (hash ${hash}); web: ${['en', ...lists.web].join(' ')}; phones: ${['en', ...lists.phones].join(' ')}`);
  if (summary.length) log(`  bundles: ${summary.join(', ')}`);
  return { keys, hash, lists, files };
}
