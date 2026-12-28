// Relative times that only CLDR's root gives (DESIGN 3 "Where CLDR is thin", PLAN M5e): "+{0} min" and its like are
// gaps, one for every plural category of the language, filled from en/format/cldr.json's messages, which keep the
// number's place {0}. Shown on languages planted through --locales and --out, then on the committed packs; and what a
// formatsFrom beside CLDR data of the language's own (nso, tn, st, ts) takes and leaves.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { coverage, gapEnglish, I18N, localeList, pack, regions, requireCldr48, textOps } from './fixtures/cldr/helpers.mjs';
import { fillGaps } from '../tools/lib/sources.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');
const { viewOf } = await import('../core/format/pack.ts');

const DIRECTIONS = ['minute', 'hour', 'day'].flatMap((u) => ['future', 'past'].map((d) => `relative.${u}.${d}`));
const PATTERN = /^relative\.\w+\.(future|past)\./;
const ROOT = { 'relative.minute.future': '+{0} min', 'relative.minute.past': '-{0} min', 'relative.hour.future': '+{0} h', 'relative.hour.past': '-{0} h', 'relative.day.future': '+{0} d', 'relative.day.past': '-{0} d' };
const ENGLISH = {
  'relative.minute.future': ['in {0} min.', 'in {0} min.'], 'relative.minute.past': ['{0} min. ago', '{0} min. ago'],
  'relative.hour.future': ['in {0} hour', 'in {0} hours'], 'relative.hour.past': ['{0} hour ago', '{0} hours ago'],
  'relative.day.future': ['in {0} day', 'in {0} days'], 'relative.day.past': ['{0} day ago', '{0} days ago'],
};
const english = (at, cat) => ENGLISH[at][cat === 'one' ? 0 : 1];
const patternGaps = (p) => p.gaps.filter((g) => PATTERN.test(g));
const wanted = (categories) => DIRECTIONS.flatMap((at) => categories.map((c) => `${at}.${c}`)).sort();
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// The pack as a build ships it with every gap translated: "«path» {0}" for a pattern, "«path»" for a word.
const translated = (p) =>
  fillGaps(p, p.lang, {
    en: new Map(p.gaps.map((g) => [`format.cldr.${g}`, { text: '' }])),
    tr: new Map([[p.lang, new Map(p.gaps.map((g) => [`format.cldr.${g}`, { t: `«${g}» {0}` }]))]]),
    // A message with an argument compiles to parts, one without to its text, as compile.mjs gives them.
    compiled: (_l, key) => ({ from: 'tr', compiled: PATTERN.test(key.slice('format.cldr.'.length)) ? [] : `«${key.slice('format.cldr.'.length)}»` }),
  });
const NOW = new Date('2026-06-15T12:00:00Z');
const at = (minutes) => new Date(NOW.getTime() + minutes * 60000);
const DAY = 24 * 60;
const formattersOf = (p, region = p.region) =>
  createFormatters(p, regions, { locale: p.lang, region, hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'UTC' }, textOps, () => NOW);

describe('planted languages', { skip: !fs.existsSync(path.join(I18N, 'node_modules', 'cldr-core')) && 'i18n/node_modules is not installed (npm ci in i18n/)' }, () => {
  let dir;
  const planted = (code) => readJson(path.join(dir, 'out', 'data', 'cldr', `${code}.json`));
  const categories = (code) => readJson(path.join(dir, 'out', 'data', 'plural-categories.json'))[code];

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cldr-relative-'));
    const languages = [
      { code: 'en' },
      { code: 'nd' }, // North Ndebele: root's patterns; one and other
      { code: 'naq' }, // Nama: root's patterns; one, two and other
      { code: 'ig' }, // Igbo: root's patterns; other alone
      { code: 'nr', formatsFrom: 'zu' }, // no data of its own: zu's own patterns are never borrowed
      { code: 'nn' }, // Norwegian Nynorsk: patterns of its own
    ];
    fs.writeFileSync(path.join(dir, 'locales.json'), JSON.stringify({ languages }));
    const r = spawnSync(process.execPath, [path.join(I18N, 'tools', 'cldr.mjs'), '--locales', path.join(dir, 'locales.json'), '--out', path.join(dir, 'out')], { encoding: 'utf8', timeout: 180000 });
    assert.equal(r.status, 0, r.stderr);
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('root\'s patterns are a gap for every plural category, with the English of it or of "other"', () => {
    const made = readJson(path.join(dir, 'out', 'en', 'format', 'cldr.json'));
    for (const [code, cats] of [['nd', ['one', 'other']], ['naq', ['one', 'other', 'two']], ['ig', ['other']], ['nr', ['one', 'other']]]) {
      assert.deepEqual([...categories(code)].sort(), cats, code);
      const p = planted(code);
      assert.deepEqual(patternGaps(p), wanted(cats), code);
      const view = viewOf(p, p.region);
      for (const d of DIRECTIONS) {
        for (const c of cats) {
          assert.equal(view.text(`${d}.${c}`), english(d, c), `${code} ${d}.${c}`);
          assert.equal(made[`${d}.${c}`].text, english(d, c), `${d}.${c}`);
        }
      }
    }
  });

  test('a language with patterns of its own keeps them', () => {
    const p = planted('nn');
    assert.deepEqual(patternGaps(p), []);
    assert.equal(p.relative.hour.future.other, 'om {0} timar');
  });

  test('a translation shows in its plural form with the number in it', () => {
    const f = formattersOf(translated(planted('naq')));
    assert.equal(f.relative(at(1), NOW), '«relative.minute.future.one» 1');
    assert.equal(f.relative(at(2), NOW), '«relative.minute.future.two» 2');
    assert.equal(f.relative(at(-5), NOW), '«relative.minute.past.other» 5');
    assert.equal(f.relative(at(-120), NOW), '«relative.hour.past.two» 2');
    assert.equal(f.relative(at(4 * DAY), NOW), '«relative.day.future.other» 4');
  });
});

describe('the committed packs', () => {
  const all = localeList().filter((l) => !l.pseudo);
  const cats = readJson(path.join(I18N, 'data', 'plural-categories.json'));

  test('no language shows root\'s relative patterns, in any region', () => {
    for (const { code } of all) {
      const p = pack(code);
      for (const region of [p.region, ...Object.keys(p.overlays ?? {})]) {
        const view = viewOf(p, region);
        for (const d of DIRECTIONS) for (const c of cats[code]) assert.notEqual(view.text(`${d}.${c}`), ROOT[d], `${code} ${region} ${d}.${c}`);
      }
    }
  });

  test('the 17 languages with root\'s patterns ask for every form; af, zu and the rest for none', () => {
    const asked = all.filter(({ code }) => patternGaps(pack(code)).length).map((l) => l.code).sort();
    assert.deepEqual(asked, ['ckb', 'ig', 'lg', 'ln', 'mg', 'nr', 'nso', 'ny', 'rw', 'sn', 'ss', 'st', 'tn', 'ts', 've', 'xh', 'yo']);
    for (const code of asked) assert.deepEqual(patternGaps(pack(code)), wanted(cats[code]), code);
    assert.equal(pack('af').relative.day.past.one, '{0} dag gelede');
    assert.equal(pack('zu').relative.minute.past.other, '{0} amaminithi edlule');
  });

  test('en/format/cldr.json holds the gaps of all languages and nothing else, each pattern with its {0} once', () => {
    assert.deepEqual(Object.keys(gapEnglish).sort(), [...new Set(all.flatMap((l) => pack(l.code).gaps))].sort());
    for (const [key, entry] of Object.entries(gapEnglish)) assert.equal(entry.text.split('{0}').length - 1, PATTERN.test(key) ? 1 : 0, key);
  });

  test('coverage.json counts a root pattern with one letter ("{0} h")', () => {
    for (const width of ['long', 'short', 'narrow']) assert.ok(coverage.languages.xh.from.root.includes(`units.hour.${width}.other`), width);
  });
});

describe('nso, tn and st: en-ZA\'s formats beside names of their own', () => {
  const AT = new Date('2026-10-09T14:05:00Z'); // a Friday
  const LATER = new Date('2027-01-08T14:05:00Z');

  test('the day comes before the month and the year last', () => {
    const month = { nso: 'Oktobore', tn: 'Diphalane', st: 'Mphalane' };
    for (const [code, name] of Object.entries(month)) {
      const f = formattersOf(pack(code));
      assert.equal(f.date(AT, 'monthYear'), `${name} 2026`, code);
      assert.equal(f.date(AT, 'dayMonthYear'), `9 ${name} 2026`, code);
      assert.equal(f.date(AT, 'dayMonth'), `9 ${name}`, code);
      for (const style of ['medium', 'long', 'full', 'dayMonthShortOrYear']) assert.match(f.date(LATER, style), /\D 2027$/, `${code} ${style}`);
    }
  });

  test('numbers are written as in South Africa: a decimal comma, no comma between thousands', () => {
    const number = { nso: '1\u00a0250,5', st: '1\u00a0250,5', tn: "1'250,5" }; // tn's group mark is CLDR tn's own
    for (const [code, want] of Object.entries(number)) assert.equal(formattersOf(pack(code)).number(1250.5), want, code);
  });

  test('names stay their own: letters, cities, and the pula\'s "P" in Botswana', () => {
    assert.deepEqual(pack('nso').gaps.filter((g) => g.startsWith('days.') || g.startsWith('months.')), []);
    for (const code of ['nso', 'tn', 'st', 'ts']) assert.equal(pack(code).zoneCities.Asia.Calcutta, 'Kolkata', code);
    assert.equal(viewOf(pack('tn'), 'BW').text('currencies.BWP.symbol'), 'P');
    assert.equal(formattersOf(pack('tn'), 'BW').date(AT, 'monthYear'), 'Diphalane 2026');
  });
});
