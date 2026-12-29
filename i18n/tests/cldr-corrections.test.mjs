// The corrections of CLDR's plain faults (DESIGN 4.2, PLAN M5h): data/cldr/corrections.json, which tools/cldr.mjs puts
// into the packs. How the tool takes and refuses a correction is shown on corrections planted through --corrections,
// --locales and --out; then what the committed corrections give on screen.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { coverage, gapEnglish, I18N, localeList, pack, regions, requireCldr48, textOps } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');
const { viewOf } = await import('../core/format/pack.ts');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const corrections = readJson(path.join(I18N, 'data', 'cldr', 'corrections.json'));
const NOW = new Date('2026-06-15T12:00:00Z');
const formattersOf = (p, region = p.region) =>
  createFormatters(p, regions, { locale: p.lang, region, hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'UTC' }, textOps, () => NOW);

describe('planted corrections', { skip: !fs.existsSync(path.join(I18N, 'node_modules', 'cldr-core')) && 'i18n/node_modules is not installed (npm ci in i18n/)' }, () => {
  let dir;
  const languages = [{ code: 'en' }, { code: 'de' }, { code: 'nn' }, { code: 'st', formatsFrom: 'en-ZA' }];
  // Runs the tool with these corrections (an object, or the text of the file) into <dir>/<name>.
  const run = (name, planted, args = []) => {
    const file = path.join(dir, `${name}-corrections.json`);
    fs.writeFileSync(file, typeof planted === 'string' ? planted : JSON.stringify(planted));
    const r = spawnSync(process.execPath, [path.join(I18N, 'tools', 'cldr.mjs'), '--locales', path.join(dir, 'locales.json'), '--corrections', file, '--out', path.join(dir, name), ...args], { encoding: 'utf8', timeout: 180000 });
    return { status: r.status, text: r.stderr + r.stdout };
  };
  const planted = (name, code) => readJson(path.join(dir, name, 'data', 'cldr', `${code}.json`));
  const files = (name) => {
    const root = path.join(dir, name);
    return Object.fromEntries(fs.readdirSync(root, { recursive: true }).filter((f) => fs.statSync(path.join(root, f)).isFile()).sort().map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
  };

  const GOOD = {
    de: {
      'months.format.abbr.m1': { value: 'Jen.', was: 'Jan.', why: 'planted: a value of the language, which its regions inherit' },
      'days.format.abbr.mon': { value: null, was: 'Mo.', why: 'planted: a format form that falls to the stand-alone one' },
    },
    st: { 'months.standalone.abbr.m6': { value: null, was: 'Jan', why: 'planted: a stand-alone form that falls to the format one' }, 'months.format.abbr.m6': { value: 'Phj', was: 'Jan', why: 'planted' } },
  };

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cldr-corrections-'));
    fs.writeFileSync(path.join(dir, 'locales.json'), JSON.stringify({ languages }));
    for (const [name, c] of [['plain', {}], ['good', GOOD]]) {
      const r = run(name, c);
      assert.equal(r.status, 0, r.text);
    }
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('a correction puts its value in the pack, and changes no other field, language or file', () => {
    const before = files('plain');
    const now = files('good');
    assert.deepEqual(Object.keys(now), Object.keys(before));
    const changed = Object.keys(now).filter((f) => now[f] !== before[f]);
    assert.deepEqual(changed, ['data/cldr/de.json', 'data/cldr/st.json', 'data/coverage.json']);
    // Every field of either pack, read in every region: the corrected ones alone differ.
    const [plain, good] = [planted('plain', 'de'), planted('good', 'de')];
    const leaves = (o, at = '') => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => (k === '^' ? [] : leaves(v, at ? `${at}.${k}` : k))) : [at]);
    const paths = new Set([plain, good].flatMap(({ overlays, gaps, ...base }) => [base, ...Object.values(overlays)].flatMap((o) => leaves(o))));
    assert.ok(paths.size > 500);
    for (const region of ['DE', ...Object.keys(plain.overlays)]) {
      const [was, is] = [viewOf(plain, region), viewOf(good, region)];
      const differ = [...paths].filter((p) => was.read(p) !== is.read(p)).sort();
      assert.deepEqual(differ, region === 'AT' ? ['days.format.abbr.mon'] : ['days.format.abbr.mon', 'months.format.abbr.m1'], region);
    }
    assert.deepEqual([plain.months.format.abbr.m1, good.months.format.abbr.m1], ['Jan.', 'Jen.']);
  });

  test('a value of null drops the field, and it reads as its fallback', () => {
    const [plain, good] = [planted('plain', 'de'), planted('good', 'de')];
    assert.equal(plain.days.format.abbr.mon, 'Mo.');
    assert.ok(!('mon' in good.days.format.abbr), 'dropped, not written as null');
    assert.equal(viewOf(good, 'DE').text('days.format.abbr.mon'), good.days.standalone.abbr.mon);
    // st: its months had one form; the stand-alone June follows the corrected one.
    const st = planted('good', 'st');
    for (const form of ['format', 'standalone']) assert.equal(viewOf(st, 'ZA').text(`months.${form}.abbr.m6`), 'Phj', form);
    assert.equal(st.months.standalone, undefined);
  });

  test('a region that inherits the fault takes the correction; one with a value of its own keeps it', () => {
    const own = readJson(path.join(I18N, 'node_modules', 'cldr-dates-full', 'main', 'de-AT', 'ca-gregorian.json')).main['de-AT'].dates.calendars.gregorian.months;
    assert.equal(own.format.abbreviated['1'], 'Jän.', 'Austria writes January in its own way');
    const p = planted('good', 'de');
    assert.equal(viewOf(p, 'CH').text('months.format.abbr.m1'), 'Jen.');
    assert.equal(viewOf(p, 'CH').text('days.format.abbr.mon'), 'Mo');
    assert.equal(viewOf(p, 'AT').text('months.format.abbr.m1'), 'Jän.');
    assert.equal(viewOf(planted('good', 'st'), 'LS').text('months.format.abbr.m6'), 'Phj');
  });

  test('coverage.json lists each corrected field by its path, and only for the corrected languages', () => {
    const made = readJson(path.join(dir, 'good', 'data', 'coverage.json')).languages;
    assert.deepEqual(made.de.from.corrections, ['days.format.abbr.mon', 'months.format.abbr.m1']);
    assert.deepEqual(made.st.from.corrections, ['months.format.abbr.m6', 'months.standalone.abbr.m6']);
    for (const code of ['en', 'nn']) assert.equal(made[code].from.corrections, undefined, code);
  });

  test('--check passes on CLDR plus the corrections, and fails on packs without them', () => {
    const same = run('good', GOOD, ['--check']);
    assert.equal(same.status, 0, same.text);
    const without = run('plain', GOOD, ['--check']);
    assert.equal(without.status, 1);
    assert.match(without.text, /data\/cldr\/de\.json\n\s+data\/cldr\/st\.json\n\s+data\/coverage\.json/);
  });

  test('the corrections file beside the packs is nobody\'s pack: --check leaves it, and a run does not delete it', () => {
    const file = path.join(dir, 'good', 'data', 'cldr', 'corrections.json');
    fs.writeFileSync(file, '{}');
    try {
      assert.equal(run('good', GOOD, ['--check']).status, 0);
      assert.equal(run('good', GOOD).status, 0);
      assert.ok(fs.existsSync(file));
    } finally {
      fs.rmSync(file, { force: true });
    }
  });

  test('a stale "was" fails, with --check and without, naming every one; nothing is written', () => {
    const stale = {
      de: { ...GOOD.de, 'months.format.abbr.m2': { value: 'Feber', was: 'Febr.', why: 'planted: CLDR gives "Feb."' } },
      nn: { 'relative.day.past.nothing': { value: 'x', was: 'y', why: 'planted: no such field' } },
    };
    for (const args of [['--check'], []]) {
      const r = run('stale', stale, args);
      assert.equal(r.status, 1);
      assert.match(r.text, /2 correction\(s\)/);
      assert.match(r.text, /de months\.format\.abbr\.m2: "was" is "Febr\.", but CLDR 48\.0\.0 gives "Feb\."/);
      assert.match(r.text, /nn relative\.day\.past\.nothing: "was" is "y", but CLDR 48\.0\.0 gives nothing/);
      assert.doesNotMatch(r.text, /months\.format\.abbr\.m1/, 'the good ones are not named');
    }
    assert.ok(!fs.existsSync(path.join(dir, 'stale')));
  });

  test('only a fault in the language\'s own CLDR data can be corrected: not a gap, a borrowed field or English', () => {
    const r = run('refused', {
      st: {
        'relative.now': { value: 'jwale', was: 'now', why: 'planted: a gap, which a translation fills' },
        'dates.monthYear': { value: 'y MMMM', was: 'MMMM y', why: 'planted: en-ZA\'s' },
      },
      de: { 'dates.monthYear': { value: null, was: 'MMMM y', why: 'planted: a field with no fallback' } },
    });
    assert.equal(r.status, 1);
    assert.match(r.text, /st relative\.now: not from the language's own CLDR data but from format\.cldr/);
    assert.match(r.text, /st dates\.monthYear: not from the language's own CLDR data but from en-ZA/);
    assert.match(r.text, /de dates\.monthYear: null drops the field, and no other field takes its place/);
    const english = run('refused', { en: { 'months.format.abbr.m9': { value: 'Sept', was: 'Sep', why: 'planted' } } });
    assert.equal(english.status, 1);
    assert.match(english.text, /en: English follows CLDR/);
  });

  test('a malformed file is refused, each entry by its path', () => {
    const r = run('refused', {
      de: { a: 'x', b: { value: '', was: 'x', why: 'y' }, c: { value: 'x', why: 'y' }, d: { value: 'x', was: 'x', why: 'y' }, e: { value: 'x', was: 'y' }, f: { value: 'x', was: 'y', why: 'z', note: '' } },
      nn: [],
    });
    assert.equal(r.status, 1);
    for (const want of [/de a: an entry has/, /de b: "value" is a text/, /de c: "was" is/, /de d: "value" and "was" are the same/, /de e: "why" is missing/, /de f: an entry has/, /nn is not an object/]) assert.match(r.text, want);
    assert.match(run('refused', '{').text, /corrections\.json is not JSON/);
    assert.ok(!fs.existsSync(path.join(dir, 'refused')));
  });
});

describe('the committed corrections', () => {
  test('each is in its pack and in coverage.json, for a language of the app, with English for none', () => {
    const codes = new Set(localeList().filter((l) => !l.pseudo).map((l) => l.code));
    for (const [code, fields] of Object.entries(corrections)) {
      assert.ok(codes.has(code) && code !== 'en', code);
      assert.deepEqual(coverage.languages[code].from.corrections, Object.keys(fields).sort(), code);
      const p = pack(code);
      for (const region of [p.region, ...Object.keys(p.overlays ?? {})]) {
        for (const [at, c] of Object.entries(fields)) {
          const shown = viewOf(p, region).text(at);
          assert.ok(shown && shown !== c.was, `${code} ${region} ${at}`);
          if (c.value !== null) assert.equal(shown, c.value, `${code} ${region} ${at}`);
        }
      }
    }
    const listed = Object.keys(coverage.languages).filter((code) => coverage.languages[code].from?.corrections);
    assert.deepEqual(listed.sort(), Object.keys(corrections).sort());
    assert.ok(Object.keys(gapEnglish).length > 0);
  });

  test('isiZulu: no relative time ends in a full stop', () => {
    const f = formattersOf(pack('zu'));
    assert.equal(f.relative(new Date('2026-06-12T12:00:00Z')), 'ezinsukwini ezingu-3 ezedlule');
    for (const [unit, dirs] of Object.entries(pack('zu').relative)) {
      for (const dir of ['future', 'past']) for (const text of Object.values(dirs[dir] ?? {})) assert.doesNotMatch(text, /[.]$/, `${unit} ${dir}`);
    }
  });

  test('Sesotho: twelve short months, twelve different names; June is not January', () => {
    const p = pack('st');
    for (const region of ['ZA', 'LS']) {
      const view = viewOf(p, region);
      for (const form of ['format', 'standalone']) {
        const names = Array.from({ length: 12 }, (_, i) => view.text(`months.${form}.abbr.m${i + 1}`));
        assert.deepEqual(names, ['Phe', 'Kol', 'Hlb', 'Mme', 'Mot', 'Phj', 'Upu', 'Pha', 'Leo', 'Mph', 'Pun', 'Tsh'], `${region} ${form}`);
      }
    }
    assert.match(formattersOf(p).date(NOW, 'dayMonthShort'), /^15 Phj$/);
  });

  test('isiXhosa: October and Tuesday are written one way, inside a date and alone', () => {
    const view = viewOf(pack('xh'), 'ZA');
    for (const form of ['format', 'standalone']) {
      assert.equal(view.text(`months.${form}.wide.m10`), 'Okthobha', form);
      assert.equal(view.text(`days.${form}.abbr.tue`), 'Bin', form);
    }
    const tuesday = new Date('2026-10-06T12:00:00Z');
    const f = formattersOf(pack('xh'));
    assert.match(f.date(tuesday, 'monthYear'), /Okthobha/);
    assert.match(f.date(tuesday, 'medium'), /\bBin\b/);
  });
});
