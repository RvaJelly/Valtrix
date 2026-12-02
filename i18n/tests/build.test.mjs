// The build (DESIGN 1.5, 1.12, 7.1, 13.4, 13.6): bundles in key order with the key-list hash, missing keys filled
// with English and counted, stale hashes found, argument types in keys.ts, gap filling, the two loaders by
// visibility, the functions' packs, --check, --memory, and the Node version guard.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compileText } from '../core/message.ts';
import { main } from '../tools/lib/build-main.mjs';
import { APP_NAMESPACES, keysOf, loadAll } from '../tools/lib/catalog.mjs';
import { keyListHash } from '../tools/lib/util.mjs';
import { REPO, output, read, tmpRepo } from './fixtures/engine/helpers.mjs';

const BUILD = fileURLToPath(new URL('../tools/build.mjs', import.meta.url));
let out;
let gen;
const bundle = (code) => JSON.parse(readFileSync(join(gen, 'bundles', `${code}.i18n`), 'utf8'));
const keys = keysOf(loadAll(join(REPO, 'i18n')).en, APP_NAMESPACES.coach);
const at = (k) => keys.indexOf(k);

before(async () => {
  out = mkdtempSync(join(tmpdir(), 'i18n-build-'));
  const o = output();
  const code = await main(['--app', 'coach', '--functions', '--root', REPO, '--out', out], { log: o.log, error: o.error, env: {} });
  assert.equal(code, 0, o.out.error.join('\n'));
  gen = join(out, 'apps', 'coach', 'src', 'i18n', 'generated');
});
after(() => rmSync(out, { recursive: true, force: true }));

test('the generated folder holds what DESIGN 1.5 lists and ignores itself', () => {
  for (const f of ['keys.ts', 'en.ts', 'languages.ts', 'loaders.web.ts', 'loaders.native.ts', 'core/index.ts', 'core/render.ts', 'data/text-tables.json', 'data/plural-categories.json', 'bundles/zu.i18n', 'bundles/peek/zu.i18n']) {
    assert.ok(existsSync(join(gen, f)), f);
  }
  assert.equal(read(gen, '.gitignore'), '*\n');
  assert.equal(existsSync(join(gen, 'checks.json')), false, 'checks.json only in pseudo builds');
  // The apps' copy of the core imports without .ts; the functions' copy keeps it for Deno.
  assert.match(read(gen, 'core/render.ts'), /from '\.\/bidi';/);
  assert.match(read(join(out, 'supabase/functions/_shared/i18n'), 'core/render.ts'), /from '\.\/bidi\.ts';/);
});

test('bundles: messages in key order with the hash of the key list', () => {
  assert.deepEqual(keys, [...keys].sort());
  assert.ok(!keys.some((k) => k.startsWith('format.cldr.')), 'format.cldr fills format packs, not bundles');
  const zu = bundle('zu');
  assert.equal(zu.v, 1);
  assert.equal(zu.locale, 'zu');
  assert.equal(zu.dir, 'ltr');
  assert.equal(zu.hash, keyListHash(keys));
  assert.equal(zu.messages.length, keys.length);
  assert.equal(zu.keys, undefined, 'a language bundle is read with the English key list');
  assert.equal(zu.messages[at('coach.settings.title')], 'Izilungiselelo');
  assert.equal(zu.messages[at('coach.settings.invite')], 'Thepha “Faka ikhodi yesimemo” ukuze ujoyine.', 'references resolve in the language');
  const en = read(gen, 'en.ts');
  assert.match(en, new RegExp(`"hash":"${keyListHash(keys)}"`));
  assert.match(read(gen, 'keys.ts'), new RegExp(`KEY_HASH = '${keyListHash(keys)}'`));
});

test('missing keys are filled with English and counted; stale hashes are found', () => {
  const zu = bundle('zu');
  assert.equal(zu.messages[at('coach.settings.at')][0], 'Starts at ');
  assert.deepEqual(zu.messages[at('coach.settings.paid.line')], compileText('Paid {method, select, cash {in cash} card {by card} other {by bank transfer}} on {day, date, dayMonth}', { method: { code: ['cash', 'card', 'eft'] } }));
  assert.equal(zu.messages[at('coach.settings.units.title')], 'Units and formats', 'a stale translation shows English');
  assert.equal(zu.stale, 1);
  assert.equal(zu.missing, 9);
  assert.equal(zu.messages[at('coach.settings.offer')], 'Use Voltrix in this language?', 'translate: false stays English');
});

test('keys.ts gives each argument its type and each tagged key its tags', () => {
  const k = read(gen, 'keys.ts');
  assert.match(k, /'coach\.settings\.paid\.line': \{ 'method': 'cash' \| 'card' \| 'eft'; 'day': Date \| string \};/);
  assert.match(k, /'coach\.settings\.clients\.count': \{ 'count': number \};/);
  assert.match(k, /'coach\.settings\.likes': \{ 'n': number \};/);
  assert.match(k, /'coach\.settings\.seen': \{ 'when': Date \| string \};/);
  assert.match(k, /'coach\.settings\.greeting': \{ 'name': string \};/);
  assert.match(k, /'coach\.settings\.terms': 'link';/);
  assert.match(k, /\| 'shared\.chat\.send'/);
  assert.doesNotMatch(k, /client\.home/, 'the coach bundle has no client keys');
});

test('format packs: gaps filled from format.cldr messages in the language, English otherwise', () => {
  assert.deepEqual(bundle('zu').format, { lang: 'zu', gaps: ['words.today'], decimal: '.', words: { today: 'Namuhla' } });
  assert.match(read(gen, 'en.ts'), /"words":\{"today":"Today"\}/);
  assert.equal(bundle('ru').format, null, 'no pack yet for ru');
});

test('two loaders by visibility: the web lists visible languages, phones visibleOnPhones ones', () => {
  const web = read(gen, 'loaders.web.ts');
  const nat = read(gen, 'loaders.native.ts');
  assert.match(web, /export const locales: readonly string\[\] = \['zu', 'ru'\];/);
  assert.match(nat, /export const locales: readonly string\[\] = \['ru'\];/);
  assert.match(web, /'zu': require\('\.\/bundles\/zu\.i18n'\)/);
  assert.doesNotMatch(nat, /zu\.i18n/);
  // The apps lint their generated folder (expo lint): no blanket disable, which ESLint reports as unused, and the
  // one rule-specific directive only where a require() is there.
  for (const f of ['keys.ts', 'en.ts', 'languages.ts', 'core/message.ts', 'loaders.web.ts']) assert.doesNotMatch(read(gen, f), /eslint-disable \*\//, f);
  assert.match(web, /^\/\* eslint-disable @typescript-eslint\/no-require-imports /);
  assert.equal(existsSync(join(gen, 'bundles', 'ar.i18n')), false, 'ar has translations but is not visible');
  const langs = read(gen, 'languages.ts');
  assert.match(langs, /"code": "zu",[^}]*"web": true,\s*"phones": false/);
});

test('peek bundles hold only peek messages, with their keys', () => {
  const p = JSON.parse(read(gen, 'bundles/peek/zu.i18n'));
  assert.deepEqual(p.keys, ['coach.settings.offer', 'coach.settings.save']);
  assert.deepEqual(p.messages, ['Use Voltrix in this language?', 'Londoloza']);
  assert.equal(p.hash, keyListHash(p.keys));
});

test('EXPO_PUBLIC_I18N_ALL lists every language with translations; EXPO_PUBLIC_I18N_PSEUDO adds the pseudo-locales', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'i18n-build-all-'));
  try {
    const o = output();
    const code = await main(['--app', 'coach', '--root', REPO, '--out', dir], { ...o, env: { EXPO_PUBLIC_I18N_ALL: '1', EXPO_PUBLIC_I18N_PSEUDO: 'true' } });
    assert.equal(code, 0, o.out.error.join('\n'));
    const g = join(dir, 'apps/coach/src/i18n/generated');
    assert.match(read(g, 'loaders.native.ts'), /locales: readonly string\[\] = \['zu', 'ru', 'ar', 'en-XA', 'ar-XB'\]/);
    const xb = JSON.parse(read(g, 'bundles/ar-XB.i18n'));
    assert.equal(xb.dir, 'rtl');
    assert.ok(xb.messages[at('coach.settings.title')].startsWith('\u200F\u202E'));
    const xa = JSON.parse(read(g, 'bundles/en-XA.i18n'));
    assert.match(xa.messages[at('coach.settings.title')], /^\[Šéţţîñĝš/);
    assert.equal(xa.messages[at('coach.settings.offer')], 'Use Voltrix in this language?');
    assert.ok(o.out.log.some((l) => /no i18n\/tests\/fixtures\/cldr\/golden\.json yet/.test(l)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('functions: a pack per visible language with its server keys, and packs.ts with literal imports', () => {
  const dir = join(out, 'supabase/functions/_shared/i18n');
  const zu = JSON.parse(read(dir, 'zu.json'));
  assert.deepEqual(zu.keys, ['server.push.booked', 'server.push.count']);
  assert.deepEqual(zu.messages[0], ['Ukubhuka okusha: ', [0, 'who']]);
  assert.equal(zu.missing, 1);
  assert.equal(zu.hash, keyListHash(zu.keys));
  const packs = read(dir, 'packs.ts');
  for (const c of ['en', 'zu', 'ru']) assert.match(packs, new RegExp(`'${c}': \\(\\) => import\\('\\./${c}\\.json', \\{ with: \\{ type: 'json' \\} \\}\\)`));
  assert.match(packs, /export const locales: readonly string\[\] = \['en', 'zu', 'ru'\];/);
  assert.ok(existsSync(join(dir, 'data/text-tables.json')));
  assert.equal(read(dir, '.gitignore'), '*\n');
});

test('a functions pack over 40 KB fails', async () => {
  const big = 'word '.repeat(9000);
  const r = tmpRepo({ en: { 'server/push.json': { long: { text: big, note: 'Too long.' } } } });
  try {
    const o = output();
    const code = await main(['--functions', '--root', r.root, '--out', join(r.root, 'out')], { ...o, env: {} });
    assert.equal(code, 1);
    assert.match(o.out.error.join('\n'), /functions pack en is \d+ KB, over the 40 KB budget/);
  } finally {
    r.done();
  }
});

test('--check passes on a fresh build and names a file that differs', async () => {
  const o = output();
  assert.equal(await main(['--app', 'coach', '--functions', '--check', '--root', REPO, '--out', out], { ...o, env: {} }), 0);
  assert.ok(o.out.log.includes('check: generated files match'));
  writeFileSync(join(gen, 'keys.ts'), '// changed\n');
  writeFileSync(join(gen, 'stray.ts'), '');
  const p = output();
  assert.equal(await main(['--app', 'coach', '--check', '--root', REPO, '--out', out], { ...p, env: {} }), 1);
  const err = p.out.error.join('\n');
  assert.match(err, /differs: apps\/coach\/src\/i18n\/generated\/keys\.ts/);
  assert.match(err, /should not exist: apps\/coach\/src\/i18n\/generated\/stray\.ts/);
  assert.equal(read(gen, 'keys.ts'), '// changed\n', '--check writes nothing');
  assert.equal(await main(['--app', 'coach', '--root', REPO, '--out', out], { ...output(), env: {} }), 0);
  assert.equal(existsSync(join(gen, 'stray.ts')), false, 'a file the build no longer makes is removed');
});

test('--site, --store and --native are skipped until W1 writes their targets', async () => {
  for (const t of ['site', 'store', 'native']) {
    if (existsSync(new URL(`../tools/lib/targets/${t}.mjs`, import.meta.url))) continue;
    const o = output();
    assert.equal(await main([`--${t}`, '--root', REPO, '--out', out], { ...o, env: {} }), 0);
    assert.ok(o.out.log.includes(`skipped: ${t}`));
  }
});

test('--memory fills missing and stale messages from identical English already translated', async () => {
  const r = tmpRepo({
    en: {
      'coach/a.json': { save: { text: 'Save', note: 'n' }, keep: { text: 'Save', note: 'n' }, stale: { text: 'Save', note: 'n' }, other: { text: 'Cancel', note: 'n' } },
      'client/b.json': { save: { text: 'Save', note: 'n' } },
    },
    tr: { zu: { 'coach/a.json': { save: { t: 'Londoloza', by: 'review' }, stale: { t: 'Old', stale: true } } } },
  });
  try {
    const o = output();
    assert.equal(await main(['--memory', '--locale', 'zu', '--root', r.root], { ...o, env: {} }), 0);
    const a = JSON.parse(read(r.root, 'i18n/tr/zu/coach/a.json'));
    assert.deepEqual(Object.keys(a), ['save', 'keep', 'stale'], 'English key order');
    assert.equal(a.keep.t, 'Londoloza');
    assert.equal(a.keep.by, 'memory');
    assert.equal(a.stale.t, 'Londoloza');
    assert.equal(a.save.by, 'review', 'a usable translation is left alone');
    assert.equal(JSON.parse(read(r.root, 'i18n/tr/zu/client/b.json')).save.by, 'memory');
    assert.ok(o.out.log.includes('memory: 3 messages filled'));
    const p = output();
    assert.equal(await main(['--memory', '--locale', 'en-XA', '--root', r.root], { ...p, env: {} }), 1);
    assert.deepEqual(p.out.error, ['--memory: "en-XA" is not a language that takes translations']);
  } finally {
    r.done();
  }
});

test('English errors stop the build; usage errors exit 2', async () => {
  const r = tmpRepo({ en: { 'coach/a.json': { bad: { text: '{n, selectordinal, other {#}}' } } } });
  try {
    const o = output();
    assert.equal(await main(['--app', 'coach', '--root', r.root, '--out', join(r.root, 'o')], { ...o, env: {} }), 1);
    assert.match(o.out.error.join('\n'), /English messages that do not compile:\n {2}coach\.a\.bad: selectordinal/);
  } finally {
    r.done();
  }
  for (const argv of [[], ['--app', 'owner'], ['--locale', 'zu', '--app', 'coach'], ['--nope']]) {
    const o = output();
    assert.equal(await main(argv, { ...o, env: {} }), 2, argv.join(' '));
  }
});

test('Node older than 22.18 stops with a clear message', () => {
  const r = spawnSync(process.execPath, ['--import', 'data:text/javascript,Object.defineProperty(process.versions,"node",{value:"22.17.1"})', BUILD, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /needs Node 22\.18 or newer.*this is Node 22\.17\.1/);
  const ok = execFileSync(process.execPath, [BUILD, '--help'], { encoding: 'utf8' });
  assert.match(ok, /^usage: node i18n\/tools\/build\.mjs/);
});
