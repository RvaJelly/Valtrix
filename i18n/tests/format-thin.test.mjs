// Hand-written expectations for the languages Node's Intl cannot check (DESIGN 3 "Where CLDR is thin"): ts, ss, ve,
// nr and ny, which ICU resolves to en-US because it has no format data for them, take their patterns and number
// symbols from their formatsFrom locale where their own CLDR data has none; rw, whose plural rules ICU lacks, takes
// Swahili's. Each value below is worked out from the CLDR 48 sources named beside it, not recorded from our output:
// - ts and ve, from en-ZA: "y/MM/dd", "EEE, dd MMM", "EEEE, dd MMMM", "EEEE, d MMMM y", "HH:mm–HH:mm", decimal ",",
//   group U+00A0, "¤#,##0.00" with "US$", and with "R" set apart by currency spacing ("R 1 250,50"). ts has its own month and weekday names (Nhlangula, Ravuntlhanu) and
//   its own "h:mm–h:mm a"; ve has none, so its names are the English of the gaps.
// - ss and nr, from zu: "y-MM-dd", "EEE, MMM d", "EEEE, MMMM d", "EEEE, MMMM d, y", "HH:mm – HH:mm" (thin spaces),
//   "¤ #,##0.00" for a symbol in letters ("R 1 250,50"), "$" for USD; ss and nr have their own decimal "," and group
//   U+00A0. Every name is a gap, so English until translated.
// - ny, from en-MW: "dd/MM/y", "EEE, d MMM", "EEEE, d MMMM", decimal ".", group ",", "ZAR" and "US$".
// - rw, its own CLDR data (Ukwakira, "Kuwa gatanu", "y MMMM d, EEEE", decimal ",", group "."), with "ejo" for both
//   tomorrow and yesterday.
// - nso, tn and st, from en-ZA since M5e, where their own CLDR data equals root's: "d MMMM y", "MMMM y", decimal ","
//   and group U+00A0, with their own names (Oktobore, Labohlano, gosasa), nso's own "dd-MM-y" and letter H, and tn's
//   own group mark "'"; st has no word for tomorrow or yesterday (their expectations are further down).
// - All nine: units and unit lists from root ("2 kg", "2 l", "7 h, 30 min"), as no source has them in words; relative
//   times ("in 5 min.", "5 days ago"), "AM"/"PM", "or", "now", "tomorrow", "yesterday" and the one-letter weekday names
//   are gaps (English until translated) where the language has none (rw's letters are root's "S M T W T F S", so all
//   seven are gaps, and its "AM"/"PM" are its own data's); names CLDR lacks are English (DESIGN 2.2).
// - All nine: timers with ":" (CLDR's time separator in en-ZA, zu, en-MW and rw), "0:42" and "1:02:03" (PLAN F1d).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gapEnglish, localeList, pack, regions, requireCldr48, textOps } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');
const { pluralCategory } = await import('../core/plural.ts');

const NOW = new Date('2026-06-15T12:00:00Z');
const AT = new Date('2026-10-09T14:05:00Z'); // a Friday
const UNTIL = new Date('2026-10-09T16:30:00Z');
const M = 60000;
const D = 24 * 60 * M;

const EXPECTED = {
  ts: {
    short: '2026/10/09',
    medium: 'Tlh, 09 Nhl',
    long: 'Ravuntlhanu, 09 Nhlangula',
    full: 'Ravuntlhanu, 9 Nhlangula 2026',
    monthYear: 'Nhlangula 2026',
    time: '14:05',
    time12: '2:05\u202fPM',
    range: '14:05\u201316:30',
    range12: '2:05\u20134:30\u202fPM',
    number: '1\u00a0234\u00a0567,891',
    negative: '-12,5',
    percent: '26%',
    compact: '1,2M',
    compactK: '1,5K',
    kg: '2 kg',
    hourLong: '1 h',
    duration: '7 h, 30 min',
    zar: 'R\u00a01\u00a0250,50',
    zarNeg: '-R\u00a01\u00a0250',
    usd: 'US$12,50',
    and: 'a, b, c',
    or: 'a or b',
    inMinutes: 'in 5 min.',
    tomorrow: 'tomorrow',
    yesterday: 'yesterday',
    daysAgo: '5 days ago',
    now: 'now',
    region: 'South Africa',
    language: 'Tsonga',
    currency: 'South African Rand',
    currency2: 'South African rand',
    liter: '2 l',
    literLong: '1,5 l',
    weekdayNarrow: 'F',
    timer: '1:02:03',
    timerShort: '0:42',
  },
  ss: {
    short: '2026-10-09',
    medium: 'Fri, Oct 9',
    long: 'Friday, October 9',
    full: 'Friday, October 9, 2026',
    monthYear: 'October 2026',
    time: '14:05',
    time12: '2:05\u202fPM',
    range: '14:05\u2009\u2013\u200916:30',
    range12: '2:05\u2009\u2013\u20094:30\u202fPM',
    number: '1\u00a0234\u00a0567,891',
    negative: '-12,5',
    percent: '26%',
    compact: '1,2M',
    compactK: '1,5K',
    kg: '2 kg',
    hourLong: '1 h',
    duration: '7 h, 30 min',
    zar: 'R\u00a01\u00a0250,50',
    zarNeg: '-R\u00a01\u00a0250',
    usd: '$12,50',
    and: 'a, b, c',
    or: 'a or b',
    inMinutes: 'in 5 min.',
    tomorrow: 'tomorrow',
    yesterday: 'yesterday',
    daysAgo: '5 days ago',
    now: 'now',
    region: 'South Africa',
    language: 'siSwati',
    currency: 'South African Rand',
    currency2: 'South African rand',
    liter: '2 l',
    literLong: '1,5 l',
    weekdayNarrow: 'F',
    timer: '1:02:03',
    timerShort: '0:42',
  },
  ve: {
    short: '2026/10/09',
    medium: 'Fri, 09 Oct',
    long: 'Friday, 09 October',
    full: 'Friday, 9 October 2026',
    monthYear: 'October 2026',
    time: '14:05',
    time12: '2:05\u202fPM',
    range: '14:05\u201316:30',
    range12: '2:05\u2009\u2013\u20094:30\u202fPM',
    number: '1\u00a0234\u00a0567,891',
    negative: '-12,5',
    percent: '26%',
    compact: '1,2M',
    compactK: '1,5K',
    kg: '2 kg',
    hourLong: '1 h',
    duration: '7 h, 30 min',
    zar: 'R\u00a01\u00a0250,50',
    zarNeg: '-R\u00a01\u00a0250',
    usd: 'US$12,50',
    and: 'a, b, c',
    or: 'a or b',
    inMinutes: 'in 5 min.',
    tomorrow: 'tomorrow',
    yesterday: 'yesterday',
    daysAgo: '5 days ago',
    now: 'now',
    region: 'South Africa',
    language: 'Venda',
    currency: 'South African Rand',
    currency2: 'South African rand',
    liter: '2 l',
    literLong: '1,5 l',
    weekdayNarrow: 'F',
    timer: '1:02:03',
    timerShort: '0:42',
  },
  ny: {
    short: '09/10/2026',
    medium: 'Fri, 9 Oct',
    long: 'Friday, 9 October',
    full: 'Friday, 9 October 2026',
    monthYear: 'October 2026',
    time: '14:05',
    time12: '2:05\u202fPM',
    range: '14:05\u201316:30',
    range12: '2:05\u2009\u2013\u20094:30\u202fPM',
    number: '1,234,567.891',
    negative: '-12.5',
    percent: '26%',
    compact: '1.2M',
    compactK: '1.5K',
    kg: '2 kg',
    hourLong: '1 h',
    duration: '7 h, 30 min',
    zar: 'ZAR\u00a01,250.50',
    zarNeg: '-ZAR\u00a01,250',
    usd: 'US$12.50',
    and: 'a, b, c',
    or: 'a or b',
    inMinutes: 'in 5 min.',
    tomorrow: 'tomorrow',
    yesterday: 'yesterday',
    daysAgo: '5 days ago',
    now: 'now',
    region: 'South Africa',
    language: 'Nyanja',
    currency: 'South African Rand',
    currency2: 'South African rand',
    liter: '2 l',
    literLong: '1.5 l',
    weekdayNarrow: 'F',
    timer: '1:02:03',
    timerShort: '0:42',
  },
  rw: {
    short: '09-10-2026',
    medium: 'Gnu., 9 Ukw.',
    long: 'Kuwa gatanu, 9 Ukwakira',
    full: '2026 Ukwakira 9, Kuwa gatanu',
    monthYear: 'Ukwakira 2026',
    time: '14:05',
    time12: '2:05\u202fPM',
    range: '14:05\u201316:30',
    range12: '2:05\u20134:30\u202fPM',
    number: '1.234.567,891',
    negative: '-12,5',
    percent: '26%',
    compact: '1,2M',
    compactK: '1,5K',
    kg: '2 kg',
    hourLong: '1 h',
    duration: '7 h, 30 min',
    zar: 'ZAR\u00a01.250,50',
    zarNeg: '-ZAR\u00a01.250',
    usd: 'US$\u00a012,50',
    and: 'a, b, c',
    or: 'a or b',
    inMinutes: 'in 5 min.',
    tomorrow: 'ejo',
    yesterday: 'ejo',
    daysAgo: '5 days ago',
    now: 'now',
    region: 'South Africa',
    language: 'Ikinyarwanda',
    currency: 'South African Rand',
    currency2: 'South African Rand',
    liter: '2 l',
    literLong: '1,5 l',
    weekdayNarrow: 'F',
    timer: '1:02:03',
    timerShort: '0:42',
  },
};
// nr reads as ss: both take zu's patterns and have the same symbols of their own; only its own name differs.
EXPECTED.nr = { ...EXPECTED.ss, language: 'South Ndebele' };
// nso, tn and st read as ts, with CLDR data of their own for the names (Oktobore, Labohlano, gosasa, Afrika Borwa),
// nso's own "dd-MM-y" and letter H, and tn's own group mark "'"; st has no word for tomorrow or yesterday.
EXPECTED.nso = {
  ...EXPECTED.ts,
  short: '09-10-2026',
  medium: 'Hla, 09 Okt',
  long: 'Labohlano, 09 Oktobore',
  full: 'Labohlano, 9 Oktobore 2026',
  monthYear: 'Oktobore 2026',
  tomorrow: 'gosasa',
  yesterday: 'maabane',
  region: 'Afrika Borwa',
  language: 'Sesotho sa Leboa',
  weekdayNarrow: 'H',
};
EXPECTED.tn = {
  ...EXPECTED.ts,
  medium: 'Labt, 09 Dip',
  long: 'Labotlhano, 09 Diphalane',
  full: 'Labotlhano, 9 Diphalane 2026',
  monthYear: 'Diphalane 2026',
  number: "1'234'567,891",
  zar: "R\u00a01'250,50",
  zarNeg: "-R\u00a01'250",
  tomorrow: 'kamoso',
  yesterday: 'maabane',
  region: 'Aforika Borwa',
  language: 'Setswana',
};
EXPECTED.st = {
  ...EXPECTED.ts,
  medium: 'Hla, 09 Mph',
  long: 'Labohlano, 09 Mphalane',
  full: 'Labohlano, 9 Mphalane 2026',
  monthYear: 'Mphalane 2026',
  region: 'Afrika Borwa',
  language: 'Sesotho',
};

function outputs(lang) {
  const p = pack(lang);
  const prefs = (hourCycle) => ({ locale: lang, region: p.region, hourCycle, firstDay: 1, digits: 'latn', timeZone: 'UTC' });
  const f = createFormatters(p, regions, prefs('h23'), textOps, () => NOW);
  const g = createFormatters(p, regions, prefs('h12'), textOps, () => NOW);
  const at = (ms) => new Date(NOW.getTime() + ms);
  return {
    short: f.date(AT, 'short'),
    medium: f.date(AT, 'medium'),
    long: f.date(AT, 'long'),
    full: f.date(AT, 'full'),
    monthYear: f.date(AT, 'monthYear'),
    time: f.time(AT),
    time12: g.time(AT),
    range: f.timeRange(AT, UNTIL),
    range12: g.timeRange(AT, UNTIL),
    number: f.number(1234567.891),
    negative: f.number(-12.5),
    percent: f.number(0.256, 'percent'),
    compact: f.number(1234567, 'compact'),
    compactK: f.number(1500, 'compact'),
    kg: f.unit(2, 'kilogram'),
    hourLong: f.unit(1, 'hour', 'long'),
    duration: f.duration(7 * 3600 + 30 * 60),
    zar: f.money(125050, 'ZAR'),
    zarNeg: f.money(-125000, 'ZAR'),
    usd: f.money(1250, 'USD'),
    and: f.list(['a', 'b', 'c']),
    or: f.list(['a', 'b'], 'or'),
    inMinutes: f.relative(at(5 * M), NOW),
    tomorrow: f.relative(at(D), NOW),
    yesterday: f.relative(at(-D), NOW),
    daysAgo: f.relative(at(-5 * D), NOW),
    now: f.relative(NOW, NOW),
    region: f.regionName('ZA'),
    language: f.languageName(lang),
    currency: f.currencyName('ZAR'),
    currency2: f.currencyName('ZAR', 2),
    liter: f.unit(2, 'liter'),
    literLong: f.unit(1.5, 'liter', 'long'),
    weekdayNarrow: f.date(AT, 'weekdayNarrow'),
    timer: f.timer(3723),
    timerShort: g.timer(42),
  };
}

test('ICU has no format data for ts, ss, ve, nr and ny, and no plural rules for rw (why Intl cannot check them)', () => {
  for (const lang of ['ts', 'ss', 've', 'nr', 'ny']) {
    for (const Service of [Intl.DateTimeFormat, Intl.NumberFormat, Intl.RelativeTimeFormat]) {
      assert.equal(new Service(lang).resolvedOptions().locale, 'en-US', `${Service.name} ${lang}`);
    }
  }
  assert.equal(new Intl.PluralRules('rw').resolvedOptions().locale, 'en-US');
  assert.equal(new Intl.DateTimeFormat('rw').resolvedOptions().locale, 'rw');
});

test('the language list names these sources (DESIGN 3)', () => {
  const byCode = Object.fromEntries(localeList().map((l) => [l.code, l]));
  assert.deepEqual(
    Object.fromEntries(['ts', 'ss', 've', 'nr', 'ny', 'nso', 'tn', 'st'].map((c) => [c, byCode[c].formatsFrom])),
    { ts: 'en-ZA', ss: 'zu', ve: 'en-ZA', nr: 'zu', ny: 'en-MW', nso: 'en-ZA', tn: 'en-ZA', st: 'en-ZA' },
  );
  assert.equal(byCode.rw.pluralFrom, 'sw');
  // The pseudo-locales name sources too (en-XA from en; ar-XB with Arabic plurals), but they are made from English at
  // build time (DESIGN 11) and need no CLDR expectations of their own.
  const others = localeList().filter(
    (l) => !l.pseudo && (l.formatsFrom || l.pluralFrom) && !['ts', 'ss', 've', 'nr', 'ny', 'rw', 'nso', 'tn', 'st'].includes(l.code),
  );
  assert.deepEqual(others.map((l) => l.code), [], 'a thin language without hand-written expectations');
});

for (const [lang, expected] of Object.entries(EXPECTED)) {
  test(`${lang}: dates, times, numbers, units, amounts, lists, relative times and names`, () => {
    assert.deepEqual(outputs(lang), expected);
  });
}

test('the words a thin language lacks are gaps holding the English of en/format/cldr.json', () => {
  for (const lang of ['ts', 'ss', 've', 'nr', 'ny']) {
    const p = pack(lang);
    for (const gap of ['periods.am', 'periods.pm', 'relative.now', 'relative.day.next', 'relative.day.prev', 'lists.orWord', 'days.standalone.narrow.fri']) {
      assert.ok(p.gaps.includes(gap), `${lang} ${gap}`);
      const value = gap.split('.').reduce((o, k) => o?.[k], p);
      assert.equal(value, gapEnglish[gap]?.text, `${lang} ${gap}`);
    }
  }
  // ve has no names of its own at all; ts has its own months and weekdays (CLDR ts), so they are not gaps.
  assert.ok(pack('ve').gaps.includes('months.format.wide.m10'));
  assert.ok(!pack('ts').gaps.includes('months.format.wide.m10'));
  assert.equal(pack('ts').months.format.wide.m10, 'Nhlangula');
});

test('rw counts with Swahili\'s rules: one for 1 with no visible fraction, other for the rest', () => {
  for (const n of [0, 1, 2, 5, 11, 100, 1.5, '1.0', '1c3']) assert.equal(pluralCategory('rw', n), pluralCategory('sw', n), String(n));
  assert.equal(pluralCategory('rw', 1), 'one');
  assert.equal(pluralCategory('rw', '1.0'), 'other');
  assert.equal(pluralCategory('rw', 2), 'other');
});
