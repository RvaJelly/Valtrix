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
import { renderText } from '../core/render.ts';
import { main } from '../tools/lib/build-main.mjs';
import { APP_NAMESPACES, keysOf, loadAll } from '../tools/lib/catalog.mjs';
import { prunePack } from '../tools/lib/prune.mjs';
import { keyListHash } from '../tools/lib/util.mjs';
import { REPO, output, read, stubPlural, tmpRepo } from './fixtures/engine/helpers.mjs';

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
  for (const f of ['keys.ts', 'en.ts', 'languages.ts', 'loaders.web.ts', 'loaders.native.ts', 'loaders.ts', 'core/index.ts', 'core/render.ts', 'data/text-tables.json', 'data/plural-categories.json', 'bundles/zu.i18n', 'bundles/peek/zu.i18n']) {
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

test('peek bundles hold only peek messages, with their keys; keys.ts gives their key list and hash', () => {
  const p = JSON.parse(read(gen, 'bundles/peek/zu.i18n'));
  assert.deepEqual(p.keys, ['coach.settings.offer', 'coach.settings.save']);
  assert.deepEqual(p.messages, ['Use Voltrix in this language?', 'Londoloza']);
  assert.equal(p.hash, keyListHash(p.keys));
  const ts = read(gen, 'keys.ts');
  assert.ok(ts.includes(`export const PEEK_HASH = '${p.hash}';`));
  assert.ok(ts.includes("export const PEEK_KEYS: readonly Key[] = [\n  'coach.settings.offer',\n  'coach.settings.save',\n];"));
});

test('loaders.ts: the fallback TypeScript and Node resolve, with the platform files\' exports and no language', () => {
  const ts = read(gen, 'loaders.ts');
  for (const e of ['export const bundles: Record<string, number> = {};', 'export const peeks: Record<string, number> = {};', 'export const locales: readonly string[] = [];']) {
    assert.ok(ts.includes(e), e);
  }
  assert.doesNotMatch(ts, /require\(/);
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

// A stand-in for F1b's formatters that keys its data as F1b's packs do: an overlay per region ("^" names the region it
// builds on), digits per numbering system, and month names that only one region's pattern needs.
function stubCreate(pack, _regions, prefs) {
  const layers = [];
  for (let r = prefs.region, n = 0; typeof r === 'string' && n < 5; n++) {
    const o = pack.overlays[r];
    if (!o) break;
    layers.push(o);
    r = o['^'];
  }
  layers.push(pack);
  const get = (path) => {
    for (const l of layers) {
      let v = l;
      for (const s of path.split('.')) v = v && typeof v === 'object' ? v[s] : undefined;
      if (v !== undefined) return v;
    }
    return undefined;
  };
  const chars = prefs.digits === 'latn' ? null : pack.digitChars[prefs.digits];
  const dig = (s) => (chars ? s.replace(/[0-9]/g, (c) => [...chars][Number(c)]) : s);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    number: (n) => dig(String(n).replace('.', get('numbers.decimal'))),
    operand: (n) => String(n),
    date: (d) => {
      const t = new Date(d);
      const tokens = { y: String(t.getUTCFullYear()), MMM: () => pack.months[t.getUTCMonth()], MM: pad(t.getUTCMonth() + 1), M: String(t.getUTCMonth() + 1), dd: pad(t.getUTCDate()), d: String(t.getUTCDate()) };
      return dig(get('dates.short').replace(/y+|M+|d+/g, (k) => (typeof tokens[k] === 'function' ? tokens[k]() : tokens[k])));
    },
    time: (d) => {
      const t = new Date(d);
      return dig(`${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`);
    },
    relative: () => 'soon',
  };
}

// The server rule's use of a pack: a region's overlay may name its digits, else the pack's default.
const stubServerPrefs = (input, _regions, pack) => ({
  locale: input.locale, region: input.country, hourCycle: 'h23', firstDay: 1,
  digits: pack.overlays[input.country]?.digits || pack.digits, timeZone: input.zone,
});

const STUB_PACK = {
  lang: 'xx',
  gaps: [],
  digits: 'latn',
  dates: { short: 'M/d/y' },
  numbers: { decimal: '.' },
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  overlays: {
    '001': { dates: { short: 'd/M/y' } },
    GB: { '^': '001', dates: { short: 'dd/MM/y' } },
    AU: { '^': 'GB' },
    CA: { dates: { short: 'y-MM-dd' } },
    SE: { dates: { short: 'y-MM-dd' }, numbers: { decimal: ',' } },
    XK: { dates: { short: 'd MMM y' } },
    BD: { digits: 'beng' },
  },
  digitChars: { gujr: '૦૧૨૩૪૫૬૭૮૯', beng: '০১২৩৪৫৬৭৮৯' },
  regionNames: { AU: 'Australia', CA: 'Canada', SE: 'Sweden', XK: 'Kosovo' },
};

test('functions packs: pruning drops unread fields only, never data keyed by region or numbering system', () => {
  const messages = [compileText('{who} booked {day, date, short} at {at, time, short}, {n, number}', { who: 'name' })];
  const args = [new Map([['who', { type: 'text' }], ['day', { type: 'date' }], ['at', { type: 'date' }], ['n', { type: 'number' }]])];
  const regions = { regions: { ZA: {}, US: {}, AU: {}, BD: {} } };
  const now = new Date('2026-11-16T07:00:00Z');
  const base = { pack: STUB_PACK, locale: 'xx', dir: 'ltr', messages, args, regions, text: null, createFormatters: stubCreate, plural: stubPlural() };
  const pr = prunePack({ ...base, serverPrefs: stubServerPrefs });
  assert.equal(pr.pruned, true, pr.reason);
  assert.deepEqual(pr.dropped, ['regionNames']);
  assert.deepEqual(pr.pack.overlays, STUB_PACK.overlays, 'every overlay, those of regions no fixed list names too');
  assert.deepEqual(pr.pack.digitChars, STUB_PACK.digitChars, 'every numbering system');
  assert.deepEqual(pr.pack.months, STUB_PACK.months, 'only the XK overlay needs month names');
  const values = { who: 'Thabo', day: '2026-11-03T10:00:00Z', at: '2026-11-03T10:00:00Z', n: 1234.5 };
  const show = (pack, region, digits) => renderText(messages[0], values, { locale: 'xx', rtl: false, plural: stubPlural(), formatters: stubCreate(pack, regions, { locale: 'xx', region, hourCycle: 'h23', firstDay: 1, digits }), now: () => now }, 'plain');
  for (const [region, digits, want] of [
    ['AU', 'latn', 'Thabo booked 03/11/2026 at 10:00, 1234.5'],
    ['CA', 'latn', 'Thabo booked 2026-11-03 at 10:00, 1234.5'],
    ['SE', 'latn', 'Thabo booked 2026-11-03 at 10:00, 1234,5'],
    ['XK', 'latn', 'Thabo booked 3 Nov 2026 at 10:00, 1234.5'],
    ['NZ', 'gujr', 'Thabo booked ૧૧/૩/૨૦૨૬ at ૧૦:૦૦, ૧૨૩૪.૫'],
    ['AU', 'beng', 'Thabo booked ০৩/১১/২০২৬ at ১০:০০, ১২৩৪.৫'],
  ]) {
    assert.equal(show(STUB_PACK, region, digits), want);
    assert.equal(show(pr.pack, region, digits), want, `${region} ${digits}`);
  }
  // The server rule reads the default digits, and the pruned pack gives it the same answers.
  for (const country of ['BD', 'AU', 'ZA']) {
    const input = { locale: 'xx', country, zone: 'Africa/Johannesburg' };
    assert.deepEqual(stubServerPrefs(input, regions, pr.pack), stubServerPrefs(input, regions, STUB_PACK));
  }
  assert.ok(prunePack(base).dropped.includes('digits'), 'without serverPrefs nothing reads the default digits');
});

test('functions packs: the whole pack is kept when the formatters list its fields or fail', () => {
  const messages = [compileText('{n, number}')];
  const args = [new Map([['n', { type: 'number' }]])];
  const base = { pack: STUB_PACK, locale: 'xx', dir: 'ltr', messages, args, regions: {}, text: null, plural: stubPlural() };
  const listing = prunePack({ ...base, createFormatters: (pack, r, prefs) => (Object.keys(pack), stubCreate(pack, r, prefs)) });
  assert.equal(listing.pruned, false);
  assert.equal(listing.pack, STUB_PACK);
  const failing = prunePack({ ...base, createFormatters: (pack, r, prefs) => (prefs.region === 'XK' ? null.x : stubCreate(pack, r, prefs)) });
  assert.equal(failing.pruned, false);
  assert.match(failing.reason, /createFormatters failed for XK/);
  assert.deepEqual(prunePack({ ...base, createFormatters: undefined }), { pack: STUB_PACK, pruned: false, reason: 'F1b formatters not present', dropped: [] });
});

// After wave 0.1 merges, the same comparison with F1b's own formatters and packs, in every region of regions.json and
// every numbering system a pack has digits for.
const F1B = existsSync(new URL('../core/format/index.ts', import.meta.url)) && existsSync(new URL('../data/regions.json', import.meta.url));
test("functions packs pruned with F1b's formatters format like the whole pack everywhere", { skip: !F1B && 'F1b formatters not present yet' }, async () => {
  const { createFormatters } = await import('../core/format/index.ts');
  const { serverPrefs } = await import('../core/format/server.ts');
  const { pluralCategory } = await import('../core/plural.ts');
  const { textOps } = await import('../core/text.ts');
  const { computeTextTables } = await import('../tools/lib/text-tables.mjs');
  const text = textOps(computeTextTables());
  const regions = JSON.parse(readFileSync(new URL('../data/regions.json', import.meta.url), 'utf8'));
  const source = '{who} booked a session on {day, date, short} at {at, time, short}: {n, number}, {r, relative}';
  const messages = [compileText(source, { who: 'name' })];
  const args = [new Map([['who', { type: 'text' }], ['day', { type: 'date' }], ['at', { type: 'date' }], ['n', { type: 'number' }], ['r', { type: 'date' }]])];
  const values = { who: 'Thabo', day: '2026-11-03T19:00:00Z', at: '2026-11-03T19:00:00Z', n: 1234.5, r: '2026-11-13T07:00:00Z' };
  const now = new Date('2026-11-16T07:00:00Z');
  for (const code of ['en', 'gu', 'ta', 'bn', 'ar', 'fr', 'zh-Hant']) {
    const pack = JSON.parse(readFileSync(new URL(`../data/cldr/${code}.json`, import.meta.url), 'utf8'));
    const pr = prunePack({ pack, locale: code, dir: 'ltr', messages, args, regions, text, createFormatters, plural: pluralCategory, serverPrefs });
    assert.equal(pr.pruned, true, `${code}: ${pr.reason}`);
    const systems = ['latn', ...Object.keys(pack.digitChars || {})];
    for (const region of Object.keys(regions.regions)) {
      for (const digits of systems) {
        const prefs = { locale: code, region, hourCycle: 'h12', firstDay: 1, digits, timeZone: 'Asia/Kolkata' };
        const show = (p) => renderText(messages[0], values, { locale: code, rtl: false, plural: pluralCategory, formatters: createFormatters(p, regions, prefs, text), now: () => now }, 'plain');
        assert.equal(show(pr.pack), show(pack), `${code} ${region} ${digits}`);
      }
      const input = { locale: code, country: region };
      assert.deepEqual(serverPrefs(input, regions, pr.pack), serverPrefs(input, regions, pack), `${code} serverPrefs ${region}`);
    }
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
