// The generated data (PLAN F1b "Data rules"): pack sizes and shape, gaps and their English, coverage, regions,
// zones, plural tables, the language list against F1a's, and the pinned versions. `node i18n/tools/cldr.mjs --check`
// proves the files are what CLDR 48 and corrections.json give (cldr-corrections.test.mjs); this checks what they promise
// to their readers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { coverage, fixtureLocales, gapEnglish, I18N, localeList, normalise, pack, regions, requireCldr48, zones } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { viewOf } = await import('../core/format/pack.ts');

const DIR = path.join(I18N, 'data', 'cldr');
const languages = localeList().filter((l) => !l.pseudo);
const SEGMENT = /^[a-z][a-zA-Z0-9]*$/;
const CURRENCIES = ['ZAR', 'NAD', 'BWP', 'USD', 'GBP', 'EUR', 'AUD', 'NZD', 'CAD', 'KES', 'NGN', 'AED'];

test('one pack per language, each under 40 KB', () => {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'corrections.json').sort();
  assert.deepEqual(files, languages.map((l) => `${l.code}.json`).sort());
  assert.equal(files.length, 99);
  for (const f of files) {
    const size = fs.statSync(path.join(DIR, f)).size;
    assert.ok(size < 40 * 1024, `${f} is ${size} bytes`);
  }
});

test('each pack: its language, CLDR locale, region, digits, gaps and overlays', () => {
  for (const l of languages) {
    const p = pack(l.code);
    assert.equal(p.v, 1, l.code);
    assert.equal(p.lang, l.code);
    assert.equal(typeof p.cldr, 'string');
    if (l.formatsFrom) assert.ok(p.cldr === l.code || p.cldr === l.formatsFrom, `${l.code} cldr ${p.cldr}`);
    assert.ok(regions.regions[p.region], `${l.code} region ${p.region}`);
    assert.match(p.digits, /^[a-z]{4,8}$/);
    for (const system of Object.keys(p.digitChars ?? {})) assert.equal([...p.digitChars[system]].length, 10, `${l.code} ${system}`);
    for (const [region, overlay] of Object.entries(p.overlays ?? {})) {
      assert.ok(regions.regions[region], `${l.code} overlay ${region}`);
      if (overlay['^'] !== undefined) assert.ok(p.overlays[overlay['^']], `${l.code} ${region} ^ ${overlay['^']}`);
      // A chain ends: no overlay is written against itself through others.
      const seen = new Set();
      for (let r = region; r; r = p.overlays[r]?.['^']) {
        assert.ok(!seen.has(r), `${l.code} ${region} loops`);
        seen.add(r);
      }
    }
    // Every field the formatters read is there, through the overlays and the fallbacks.
    const view = viewOf(p, p.region);
    for (const field of ['dates.long', 'dates.longYear', 'dates.dayMonthShortYear', 'dates.dayMonthYear', 'dates.monthYearGenitive', 'times.h23', 'times.h12', 'ranges.h12.a', 'ranges.fallback', 'numbers.latn.decimal', 'numbers.latn.money', 'lists.and.end', 'lists.or.end', 'lists.unit.end', 'units.kilogram.short.other', 'units.kilocalorie.long.other', 'units.liter.short.other', 'units.liter.long.other', 'units.liter.narrow.other', 'relative.day.next', 'relative.now', 'months.format.wide.m1', 'days.standalone.abbr.sun', 'days.standalone.narrow.sun', 'days.standalone.narrow.sat', 'numbers.latn.time', 'periods.am']) {
      assert.equal(typeof view.read(field), 'string', `${l.code} ${field}`);
    }
    for (const code of CURRENCIES) assert.equal(typeof view.text(`currencies.${code}.symbol`), 'string', `${l.code} ${code}`);
  }
});

test('gaps: valid key segments, each with English in en/format/cldr.json and that English in the pack', () => {
  const all = new Set();
  for (const l of languages) {
    const p = pack(l.code);
    assert.deepEqual([...p.gaps], [...p.gaps].sort(), `${l.code} gaps sorted`);
    for (const gap of p.gaps) {
      all.add(gap);
      for (const segment of gap.split('.')) assert.match(segment, SEGMENT, `${l.code} ${gap}`);
      const entry = gapEnglish[gap];
      assert.ok(entry, `${l.code} ${gap} has no English`);
      // The pack may leave a gap out where its fallback reads the same English (days.format from days.standalone);
      // the build writes each gap's message at its path either way.
      assert.equal(viewOf(p, p.region).read(gap), entry.text, `${l.code} ${gap}`);
    }
  }
  // The English holds every gap of any language and nothing else; each entry is a message with a note.
  assert.deepEqual(Object.keys(gapEnglish).sort(), [...all].sort());
  for (const [key, entry] of Object.entries(gapEnglish)) {
    assert.equal(typeof entry.text, 'string', key);
    assert.ok(entry.note && entry.note.length > 20, `${key} note`);
  }
  assert.equal(pack('en').gaps.length, 0, 'English has no gaps');
});

test('the formatsFrom languages borrow patterns and symbols, never names (DESIGN 3)', () => {
  const NAMES = /^(months|days|periods|relative\.now|relative\.\w+\.(prev|this|next)|lists\.orWord|regionNames|languageNames|zoneCities|currencies\.\w+\.(name|zero|one|two|few|many|other))\b/;
  for (const l of languages.filter((x) => x.formatsFrom)) {
    const borrowed = coverage.languages[l.code].from[l.formatsFrom];
    assert.ok(borrowed.some((x) => x.startsWith('dates')), `${l.code} borrows no date patterns`);
    assert.ok(borrowed.some((x) => x.startsWith('numbers')), `${l.code} borrows no number symbols`);
    assert.deepEqual(borrowed.filter((x) => NAMES.test(x)), [], `${l.code} borrows names from ${l.formatsFrom}`);
  }
});

test('coverage.json: every language, its sources, and the fields filled from elsewhere', () => {
  assert.equal(coverage.v, 1);
  assert.deepEqual(Object.keys(coverage.languages).sort(), languages.map((l) => l.code).sort());
  for (const l of languages) {
    const c = coverage.languages[l.code];
    assert.equal(c.cldr, pack(l.code).cldr, l.code);
    assert.equal(c.formatsFrom, l.formatsFrom, l.code);
    assert.equal(c.pluralFrom, l.pluralFrom, l.code);
    const from = c.from ?? {};
    for (const [source, fields] of Object.entries(from)) {
      assert.ok(['root', 'en', 'format.cldr', 'corrections', 'house rules (DESIGN 4.1)', l.formatsFrom].includes(source) || source.startsWith('house rules'), `${l.code} source ${source}`);
      assert.deepEqual(fields, [...fields].sort(), `${l.code} ${source} sorted`);
    }
    // Each gap is listed under format.cldr.
    const listed = from['format.cldr'] ?? [];
    for (const gap of pack(l.code).gaps) {
      assert.ok(listed.some((x) => x === gap || (x.endsWith('.*') && gap.startsWith(x.slice(0, -1)))), `${l.code} ${gap} not in coverage`);
    }
    if (l.formatsFrom) assert.ok(from[l.formatsFrom]?.length, `${l.code} lists nothing from ${l.formatsFrom}`);
  }
  assert.match(JSON.stringify(coverage.languages.en.from), /house rules/);
});

test('regions.json: every region with a first day and a clock; ZA is Monday and 24-hour; the 12 currencies have cents', () => {
  const table = regions.regions;
  assert.ok(Object.keys(table).length > 240);
  for (const [region, r] of Object.entries(table)) {
    assert.match(region, /^([A-Z]{2}|\d{3})$/);
    assert.ok(Number.isInteger(r.firstDay) && r.firstDay >= 1 && r.firstDay <= 7, region);
    assert.ok(r.hourCycle === 'h12' || r.hourCycle === 'h23', region);
  }
  assert.deepEqual([table.ZA.firstDay, table.ZA.hourCycle, table.ZA.currency, table.ZA.calling], [1, 'h23', 'ZAR', '27']);
  assert.deepEqual([table.US.firstDay, table.US.hourCycle, table.US.measurement], [7, 'h12', 'US']);
  assert.deepEqual([table.DE.firstDay, table.IR.firstDay, table.EG.firstDay], [1, 6, 6]);
  for (const code of CURRENCIES) assert.equal(regions.currencyDigits[code] ?? regions.currencyDigits.DEFAULT, 2, code);
  // The regions' first days and clocks are Node's ICU's (Intl.Locale week info and hour cycles).
  for (const region of ['US', 'DE', 'GB', 'EG', 'IR', 'BR', 'JP', 'IN', 'AE', 'KE', 'NG']) {
    const locale = new Intl.Locale(`und-${region}`).maximize();
    const week = locale.getWeekInfo?.() ?? locale.weekInfo;
    assert.equal(table[region].firstDay, week.firstDay, `${region} first day`);
  }
});

test('zones.json: Johannesburg and the zones the apps offer, with their offsets in minutes', () => {
  assert.deepEqual(zones.zones['Africa/Johannesburg'].offsets, [120, 120]);
  assert.ok(zones.zones['Etc/UTC']);
  const ny = zones.zones['America/New_York'].offsets;
  assert.deepEqual([...ny].sort((a, b) => a - b), [-300, -240]);
  for (const [zone, z] of Object.entries(zones.zones)) {
    assert.ok(Array.isArray(z.offsets) && z.offsets.length === 2 && z.offsets.every(Number.isInteger), zone);
  }
  for (const [alias, target] of Object.entries(zones.aliases ?? {})) assert.ok(zones.zones[target], `${alias} → ${target}`);
  assert.ok(Object.keys(zones.zones).length > 300);
});

test('plural tables: every app language has rules and categories in CLDR order', async () => {
  const categories = JSON.parse(fs.readFileSync(path.join(I18N, 'data', 'plural-categories.json'), 'utf8'));
  const order = ['zero', 'one', 'two', 'few', 'many', 'other'];
  const { pluralCategories } = await import('../core/plural.ts');
  for (const l of languages) {
    const list = pluralCategories(l.code);
    assert.ok(list.includes('other'), l.code);
    assert.deepEqual(list, order.filter((c) => list.includes(c)), l.code);
  }
  for (const [code, list] of Object.entries(categories)) {
    if (code === 'v' || code === 'note') continue;
    assert.ok(Array.isArray(list) && list.at(-1) === 'other', code);
  }
});

test('the language list fixture agrees with i18n/locales.json when F1a has written it', (t) => {
  const real = path.join(I18N, 'locales.json');
  const fixture = fixtureLocales();
  assert.equal(fixture.filter((l) => !l.pseudo).length, 99);
  if (!fs.existsSync(real)) {
    t.diagnostic('i18n/locales.json does not exist yet (F1a); the fixture stands in for it.');
    return;
  }
  const theirs = normalise(JSON.parse(fs.readFileSync(real, 'utf8')));
  // The languages agree exactly. A pseudo-locale's formatsFrom picks the pack F1a's build gives it, and F1b writes
  // no pack for it, so only its code and its plural source (DESIGN 1.8: en-XA as en, ar-XB as ar) are compared.
  const byCode = (a, b) => (a.code < b.code ? -1 : 1);
  const pick = (list) =>
    list
      .filter((l) => !l.pseudo)
      .map((l) => ({ code: l.code, formatsFrom: l.formatsFrom ?? null, pluralFrom: l.pluralFrom ?? null }))
      .sort(byCode);
  assert.deepEqual(pick(theirs), pick(fixture));
  const pseudo = (list) => list.filter((l) => l.pseudo).map((l) => l.code).sort();
  assert.deepEqual(pseudo(theirs), pseudo(fixture));
  const PSEUDO_PLURALS = { 'en-XA': 'en', 'ar-XB': 'ar' };
  for (const l of theirs.filter((x) => x.pseudo)) {
    if (l.pluralFrom !== undefined) assert.equal(l.pluralFrom, PSEUDO_PLURALS[l.code], `${l.code} pluralFrom (DESIGN 1.8)`);
  }
});

test('kilocalories, which Intl cannot format, follow cldr-units-full where it is installed', (t) => {
  const units = path.join(I18N, 'node_modules', 'cldr-units-full', 'main');
  if (!fs.existsSync(units)) {
    t.skip('i18n/node_modules is not installed (npm ci in i18n/)');
    return;
  }
  for (const l of languages.filter((x) => !x.formatsFrom)) {
    const p = pack(l.code);
    const file = path.join(units, p.cldr, 'units.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8')).main[p.cldr].units;
    const view = viewOf(p, p.region);
    for (const width of ['long', 'short', 'narrow']) {
      const theirs = data[width]['energy-kilocalorie']?.['unitPattern-count-other'];
      // English in ZA aside (house rules), the base region reads CLDR's own pattern.
      if (theirs && !(l.code === 'en' && p.region === 'ZA')) assert.equal(view.read(`units.kilocalorie.${width}.other`), theirs, `${l.code} ${width}`);
    }
  }
  assert.equal(viewOf(pack('en'), 'ZA').read('units.kilocalorie.short.other'), '{0}\u00a0kcal');
});

test('litres follow CLDR volume-liter in every width and plural form, root\'s where a formatsFrom language has none (PLAN F1d)', async (t) => {
  const units = path.join(I18N, 'node_modules', 'cldr-units-full', 'main');
  if (!fs.existsSync(units)) {
    t.skip('i18n/node_modules is not installed (npm ci in i18n/)');
    return;
  }
  const { pluralCategories } = await import('../core/plural.ts');
  const read = (id) => JSON.parse(fs.readFileSync(path.join(units, id, 'units.json'), 'utf8')).main[id].units;
  let checked = 0;
  for (const l of languages) {
    const p = pack(l.code);
    // A formatsFrom language takes unit patterns from its own CLDR data, else from root, never from its source (F1b).
    const id = l.formatsFrom && p.cldr === l.formatsFrom ? 'und' : p.cldr;
    const data = read(id);
    const view = viewOf(p, p.region);
    for (const width of ['long', 'short', 'narrow']) {
      const u = data[width]['volume-liter'];
      for (const cat of pluralCategories(l.code)) {
        const theirs = u[`unitPattern-count-${cat}`] ?? u['unitPattern-count-other'];
        assert.equal(view.read(`units.liter.${width}.${cat}`), theirs, `${l.code} ${width} ${cat}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 99 * 3 * 2, `${checked} patterns`);
  // English in ZA: today's "2.1 L" (house rules, DESIGN 4.1), and CLDR en-ZA's other widths.
  const za = viewOf(pack('en'), 'ZA');
  assert.equal(za.read('units.liter.short.one'), '{0}\u00a0L');
  assert.equal(za.read('units.liter.short.other'), '{0}\u00a0L');
  assert.equal(za.read('units.liter.long.other'), '{0} litres');
  assert.equal(za.read('units.liter.narrow.other'), '{0}l');
});

test('pinned versions: CLDR 48.0.0 for every cldr package, make-plural exactly, node_modules ignored', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(I18N, 'package.json'), 'utf8'));
  for (const name of ['cldr-core', 'cldr-dates-full', 'cldr-numbers-full', 'cldr-localenames-full', 'cldr-units-full', 'cldr-misc-full']) {
    assert.equal(pkg.devDependencies[name], '48.0.0', name);
  }
  assert.match(pkg.devDependencies['make-plural'], /^\d+\.\d+\.\d+$/);
  const lock = JSON.parse(fs.readFileSync(path.join(I18N, 'package-lock.json'), 'utf8'));
  assert.equal(lock.packages['node_modules/cldr-core'].version, '48.0.0');
  assert.equal(lock.packages['node_modules/make-plural'].version, pkg.devDependencies['make-plural']);
  assert.match(fs.readFileSync(path.join(I18N, '.gitignore'), 'utf8'), /^node_modules$/m);
});

test('cldr.mjs refuses a language with neither CLDR data nor formatsFrom, or neither plural rules nor pluralFrom', (t) => {
  if (!fs.existsSync(path.join(I18N, 'node_modules', 'cldr-core'))) {
    t.skip('i18n/node_modules is not installed (npm ci in i18n/)');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cldr-refuse-'));
  try {
    const run = (languages) => {
      fs.writeFileSync(path.join(dir, 'locales.json'), JSON.stringify({ languages }));
      return spawnSync(process.execPath, [path.join(I18N, 'tools', 'cldr.mjs'), '--locales', path.join(dir, 'locales.json'), '--out', path.join(dir, 'out')], { encoding: 'utf8', timeout: 60000 });
    };
    const noFormats = run([{ code: 'xx', pluralFrom: 'sw' }, { code: 'en' }]);
    assert.equal(noFormats.status, 1);
    assert.match(noFormats.stderr + noFormats.stdout, /xx has no CLDR data and no formatsFrom/);
    // cldr-json lists ss, but only as a stub with root's month names: without its formatsFrom it is refused too.
    const stub = run([{ code: 'ss' }, { code: 'en' }]);
    assert.equal(stub.status, 1);
    assert.match(stub.stderr + stub.stdout, /ss has no CLDR data and no formatsFrom/);
    const stubSource = run([{ code: 'zu' }, { code: 'xh', formatsFrom: 'nr' }, { code: 'en' }]);
    assert.equal(stubSource.status, 1);
    assert.match(stubSource.stderr + stubSource.stdout, /xh: formatsFrom nr has no CLDR data/);
    const noPlurals = run([{ code: 'xx', formatsFrom: 'en-ZA' }, { code: 'en' }]);
    assert.equal(noPlurals.status, 1);
    assert.match(noPlurals.stderr + noPlurals.stdout, /xx has no CLDR plural rules and no pluralFrom/);
    assert.ok(!fs.existsSync(path.join(dir, 'out', 'data')), 'nothing written');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cldr.mjs refuses an English pack without languageNames or without a name for an app language (O1, M2c)', async () => {
  const { englishNamesProblem } = await import('../tools/cldr.mjs');
  // The app languages cldr.mjs makes packs for (the pseudo-locales are not among them).
  const codes = languages.map((l) => l.code);
  const en = JSON.parse(fs.readFileSync(path.join(I18N, 'data', 'cldr', 'en.json'), 'utf8'));
  assert.equal(englishNamesProblem(en, codes), null, 'the English pack names every app language');
  for (const code of codes) assert.ok(en.languageNames[code].trim(), code);
  const { languageNames, ...pruned } = en;
  assert.ok(languageNames);
  assert.match(englishNamesProblem(pruned, codes), /no languageNames/);
  assert.match(englishNamesProblem({ ...en, languageNames: [] }, codes), /no languageNames/);
  const { zu, ...short } = en.languageNames;
  assert.ok(zu);
  assert.match(englishNamesProblem({ ...en, languageNames: short }, codes), /no name for zu\./);
  assert.match(englishNamesProblem({ ...en, languageNames: { ...en.languageNames, xh: ' ' } }, codes), /no name for xh\./);
});
