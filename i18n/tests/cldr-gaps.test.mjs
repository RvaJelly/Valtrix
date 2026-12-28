// The gaps of languages with CLDR data of their own (DESIGN 3 "Where CLDR is thin", PLAN M5d): what cldr-json fills
// in from root in English is a gap, translated through en/format/cldr.json, where one word can take its place. Each
// rule is shown on languages planted through --locales and --out, which the app does not have, and then on the
// committed packs.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gapEnglish, I18N, localeList, pack, regions, requireCldr48, textOps } from './fixtures/cldr/helpers.mjs';
import { fillGaps } from '../tools/lib/sources.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');
const { viewOf } = await import('../core/format/pack.ts');

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const NARROW = DAYS.map((d) => `days.standalone.narrow.${d}`);
const at = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
const narrowOf = (p) => NARROW.map((n) => at(p, n)).join(' ');

// The pack as a build ships it when every gap is translated: "«path»" stands for the translation of each.
const translated = (p) =>
  fillGaps(p, p.lang, { en: new Map(p.gaps.map((g) => [`format.cldr.${g}`, { text: '' }])), compiled: (_l, key) => ({ from: 'tr', compiled: `«${key.slice('format.cldr.'.length)}»` }) });
const formattersOf = (p, region = p.region) =>
  createFormatters(p, regions, { locale: 'en', region, hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'UTC' }, textOps, () => new Date('2026-06-15T12:00:00Z'));

describe('planted languages', { skip: !fs.existsSync(path.join(I18N, 'node_modules', 'cldr-core')) && 'i18n/node_modules is not installed (npm ci in i18n/)' }, () => {
  let dir;
  const planted = (code) => JSON.parse(fs.readFileSync(path.join(dir, 'out', 'data', 'cldr', `${code}.json`), 'utf8'));
  const sources = (code) => JSON.parse(fs.readFileSync(path.join(dir, 'out', 'data', 'coverage.json'), 'utf8')).languages[code].from;

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cldr-gaps-'));
    const languages = [
      { code: 'en' },
      { code: 'haw' }, // Hawaiian: root's "or" and root's seven letters
      { code: 'nd' }, // North Ndebele: root's "or"; letters of its own, "S M S S S S M", two of them root's
      { code: 'pcm' }, // Nigerian Pidgin: an "or" of its own; root's seven letters
      { code: 'nn' }, // Norwegian Nynorsk: an "or" and letters of its own, five of them root's
      { code: 'ps' }, // Pashto: root's "{0} or {1}" for two, its own pattern for the end of a list
      { code: 'pap' }, // Papiamento, with a regional locale of its own (AW)
      { code: 'nr', formatsFrom: 'en-ZA' }, // the formatsFrom branch keeps its rule
    ];
    fs.writeFileSync(path.join(dir, 'locales.json'), JSON.stringify({ languages }));
    const r = spawnSync(process.execPath, [path.join(I18N, 'tools', 'cldr.mjs'), '--locales', path.join(dir, 'locales.json'), '--out', path.join(dir, 'out')], { encoding: 'utf8', timeout: 180000 });
    assert.equal(r.status, 0, r.stderr);
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('root\'s "or" in a list is the gap lists.orWord; an "or" of the language\'s own is not', () => {
    for (const code of ['haw', 'nd', 'pap', 'nr']) {
      const p = planted(code);
      assert.ok(p.gaps.includes('lists.orWord'), code);
      // Root's own pattern with the word taken out, comma included; the formatsFrom branch has none.
      const comma = code === 'nr' ? '' : ',';
      assert.deepEqual([p.lists.or.two, p.lists.or.end, p.lists.orWord], ['{0} {w} {1}', `{0}${comma} {w} {1}`, 'or'], code);
      assert.ok(sources(code)['format.cldr'].includes('lists.orWord'), code);
      const f = formattersOf(translated(p));
      assert.equal(f.list(['a', 'b'], 'or'), 'a «lists.orWord» b', code);
      assert.equal(f.list(['a', 'b', 'c'], 'or'), `a, b${comma} «lists.orWord» c`, code);
    }
    for (const [code, two] of [['pcm', '{0} ọ {1}'], ['nn', '{0} eller {1}'], ['en', '{0} or {1}']]) {
      const p = planted(code);
      assert.ok(!p.gaps.includes('lists.orWord'), code);
      assert.equal(p.lists.or.two, two, code);
      assert.equal(p.lists.orWord, undefined, code);
    }
  });

  test('only the pattern root gives takes the gap: Pashto keeps its own end of a list', () => {
    const p = planted('ps');
    assert.ok(p.gaps.includes('lists.orWord'));
    assert.deepEqual([p.lists.or.two, p.lists.or.end], ['{0} {w} {1}', '{0}, یا {1}']);
  });

  test('narrow weekdays are gaps when all seven are root\'s, and never one by one', () => {
    for (const code of ['haw', 'pcm', 'pap', 'nr']) {
      const p = planted(code);
      assert.deepEqual(p.gaps.filter((g) => g.includes('.narrow.')), [...NARROW].sort(), code);
      assert.equal(narrowOf(p), 'S M T W T F S', `${code} shows English until translated`);
      assert.ok(sources(code)['format.cldr'].some((x) => x === 'days.standalone.narrow.*' || x === 'days.*'), code);
      assert.equal(formattersOf(translated(p)).date(new Date('2026-10-09T14:05:00Z'), 'weekdayNarrow'), '«days.standalone.narrow.fri»', code);
    }
    for (const [code, letters] of [['nd', 'S M S S S S M'], ['nn', 'S M T O T F L'], ['en', 'S M T W T F S']]) {
      const p = planted(code);
      assert.deepEqual(p.gaps.filter((g) => g.includes('.narrow.')), [], code);
      assert.equal(narrowOf(p), letters, code);
    }
  });

  test('a region with nothing but root\'s English of its own shows the translation too', () => {
    const p = planted('pap');
    const f = formattersOf(translated(p), 'AW');
    assert.equal(f.list(['a', 'b'], 'or'), 'a «lists.orWord» b');
    assert.equal(f.date(new Date('2026-10-09T14:05:00Z'), 'weekdayNarrow'), '«days.standalone.narrow.fri»');
  });

  test('AM and PM stay, and so do root\'s relative patterns, which a gap could only ask for with a placeholder', () => {
    const p = planted('nd');
    for (const gap of p.gaps) assert.doesNotMatch(gap, /^periods\.|^relative\.\w+\.(future|past)/);
    assert.equal(at(p, 'relative.minute.future.other'), '+{0} min');
  });

  test('every gap a planted language can have has its English in the locked catalogue', () => {
    const made = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'en', 'format', 'cldr.json'), 'utf8'));
    for (const [key, entry] of Object.entries(made)) assert.deepEqual(entry, gapEnglish[key], key);
  });
});

describe('the committed packs', () => {
  const others = localeList().filter((l) => !l.pseudo && l.code !== 'en').map((l) => l.code);

  test('no language but English shows "or", or root\'s seven letters, without a gap for it', () => {
    for (const code of others) {
      const p = pack(code);
      for (const region of [p.region, ...Object.keys(p.overlays ?? {})]) {
        const view = viewOf(p, region);
        for (const part of ['two', 'end']) assert.doesNotMatch(view.text(`lists.or.${part}`), /\bor\b/, `${code} ${region} ${part}`);
        if (NARROW.map((n) => view.text(n)).join(' ') === 'S M T W T F S') {
          for (const n of NARROW) assert.ok(p.gaps.includes(n), `${code} ${region} ${n}`);
        }
      }
    }
  });

  test('a translated gap reaches every region of its language: no overlay holds a value at a gap', () => {
    for (const code of others) {
      const p = translated(pack(code));
      for (const region of Object.keys(p.overlays ?? {})) {
        const view = viewOf(p, region);
        for (const gap of p.gaps) assert.equal(view.text(gap), `«${gap}»`, `${code} ${region}`);
      }
    }
  });

  test('wave A: the languages\' own letters stay (nso, zu, xh, af)', () => {
    const letters = { nso: 'L M B R N H M', zu: 'S M B T S H M', af: 'S M D W D V S' };
    for (const [code, want] of Object.entries(letters)) assert.equal(narrowOf(pack(code)), want, code);
    for (const code of [...Object.keys(letters), 'xh']) assert.deepEqual(pack(code).gaps.filter((g) => g.includes('.narrow.')), [], code);
    for (const code of ['tn', 'st']) assert.equal(pack(code).gaps.filter((g) => g.includes('.narrow.')).length, 7, code);
  });
});
