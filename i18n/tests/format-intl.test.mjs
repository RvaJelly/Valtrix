// The formatters (core/format) against Node's Intl (ICU 78.3, CLDR 48.0) for every language Node supports, in its
// own region and in each CLDR regional locale of the pack, on a fixed table of dates, times, ranges, numbers,
// percentages, compact numbers, units, amounts, lists, relative times and names (PLAN F1b checks), and narrow weekday
// names, litres and timers (PLAN F1d). U+00A0 and U+202F
// count as U+0020 on both sides (DESIGN 4.3). Not compared: English in region ZA (house rules, the golden test),
// fields that are gaps (translated messages), the languages with formatsFrom or pluralFrom, whose expectations are
// hand-written in format-thin.test.mjs because Node resolves them to en-US, plural-dependent text where ICU's plural
// rules for the region differ from the app language's, and the places where ICU's data leaves CLDR (ICU_DATA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultDigits, localeList, pack, regions, requireCldr48, spaces, supports, tagOf, textOps } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');
const { pluralCategory } = await import('../core/plural.ts');

const NOW = new Date('2026-06-15T12:00:00Z');
const clock = () => NOW;
const ZONE = 'UTC';

const DATES = [
  '2026-01-05T09:07:00Z', // Monday
  '2026-02-10T10:30:00Z',
  '2026-03-18T11:45:00Z',
  '2026-04-23T13:05:00Z',
  '2026-05-29T14:59:00Z',
  '2026-06-13T15:00:00Z', // Saturday
  '2026-07-12T16:20:00Z', // Sunday
  '2026-08-04T17:31:00Z',
  '2026-09-09T19:08:00Z',
  '2026-10-09T20:15:00Z',
  '2026-11-19T21:40:00Z',
  '2026-12-31T23:59:00Z',
  '2025-12-24T10:00:00Z', // another year
  '2027-01-01T11:00:00Z',
].map((s) => new Date(s));

const DATE_OPTIONS = {
  short: [{ year: 'numeric', month: 'numeric', day: 'numeric' }],
  medium: [{ weekday: 'short', month: 'short', day: 'numeric' }, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }],
  weekdayDayMonth: [{ weekday: 'short', month: 'short', day: 'numeric' }],
  long: [{ weekday: 'long', month: 'long', day: 'numeric' }, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }],
  full: [{ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }],
  dayMonth: [{ month: 'long', day: 'numeric' }],
  dayMonthShort: [{ month: 'short', day: 'numeric' }],
  dayMonthYear: [{ month: 'long', day: 'numeric', year: 'numeric' }],
  dayMonthShortOrYear: [{ month: 'short', day: 'numeric' }, { month: 'short', day: 'numeric', year: 'numeric' }],
  monthYear: [{ month: 'long', year: 'numeric' }],
  weekday: [{ weekday: 'long' }],
  weekdayShort: [{ weekday: 'short' }],
  weekdayNarrow: [{ weekday: 'narrow' }],
};

const NUMBERS = [0, 1, -1, 1.5, 12.345, 0.001, 0.0005, 1234, 12345.678, -98765.4321, 1234567.891, 1e9, 2.5, 1.005];
const PERCENTS = [0, 0.5, -0.256, 1, 12.345, 0.0049];
const COMPACT = [0, 5, 12.7, 999, 1000, 1234, 9999, 12345, 99999, 123456, 999999, 1000000, 1234567, 12345678, 123456789, 1234567890, 1e12, 1.5e13, 2e15, -1234, -7654321];
const UNIT_VALUES = [0, 1, 2, 1.5, 5, 21, 1234.5];
// kilocalorie is not a unit ECMA-402 allows, so Node cannot format it; cldr-data.test.mjs checks its patterns.
const UNITS = ['kilogram', 'pound', 'centimeter', 'inch', 'milliliter', 'fluid-ounce', 'gram', 'kilometer', 'mile', 'hour', 'minute', 'second', 'liter'];
const CURRENCIES = ['ZAR', 'NAD', 'BWP', 'USD', 'GBP', 'EUR', 'AUD', 'NZD', 'CAD', 'KES', 'NGN', 'AED'];
const CENTS = [100, 125050, -125000, 99, 100000000, -5];
const REGIONS_SHOWN = ['ZA', 'DE', 'US', 'JP', 'BR', 'EG', 'IN', 'GB', 'CN', 'NG', 'KE', 'FR', 'RU', 'MX', 'AE', 'IR', 'TR', 'HK', 'CI', '419', '001'];
const LISTS = [['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']];
const UNIT_INTL = { 'fluid-ounce': 'fluid-ounce' };

// Which languages and regions: each language Node supports in its own region and in every regional overlay.
function cases() {
  const out = [];
  for (const l of localeList()) {
    if (l.pseudo || l.formatsFrom || l.pluralFrom) continue;
    const p = pack(l.code);
    if (!Intl.DateTimeFormat.supportedLocalesOf([l.code]).length) continue;
    const regionsOfPack = [p.region, ...Object.keys(p.overlays ?? {})];
    for (const region of regionsOfPack) {
      if (l.code === 'en' && region === 'ZA') continue; // house rules: format-golden.test.mjs
      const tag = tagOf(l.code, region);
      if (!Intl.DateTimeFormat.supportedLocalesOf([tag]).length) continue;
      // Plural forms follow the app language; ICU takes the region's ("pt-PT" in Brazil is "pt-BR" to ICU).
      const rules = new Intl.PluralRules(tag);
      const samePlural = [0, 1, 2, 5, 11, 1.5, 100].every((n) => rules.select(n) === pluralCategory(l.code, n));
      out.push({ lang: l.code, region, tag, p, samePlural });
    }
  }
  return out;
}

const all = cases();

function formattersFor(c, hourCycle = 'h23') {
  const digits = defaultDigits(c.p, c.region);
  const prefs = { locale: c.lang, region: c.region, hourCycle, firstDay: 1, digits, timeZone: ZONE };
  return { f: createFormatters(c.p, regions, prefs, textOps, clock), intlTag: `${c.tag}-u-ca-gregory-nu-${digits}`, digits };
}

// Values of a pack's gaps: a comparison whose output holds one of them is skipped (the language's translation goes
// there, not CLDR's root word).
function gapTexts(p) {
  const out = [];
  for (const gap of p.gaps) {
    const v = gap.split('.').reduce((o, k) => (o ? o[k] : undefined), p);
    if (typeof v === 'string' && v.length > 1) out.push(v);
  }
  return out;
}

// Where Node's ICU data does not follow cldr-json 48.0.0, which the packs are built from, these comparisons are left
// out, each for exactly the tags and areas it names (an area is the first word of a comparison's name). Each entry
// must still hide a difference, so one that ICU stops needing fails the test.
const EURO_EN = ['en-BE', 'en-DE', 'en-EE', 'en-ES', 'en-FI', 'en-FR', 'en-IT', 'en-LT', 'en-LV', 'en-NL', 'en-PT', 'en-SI', 'en-SK'];
const ICU_DATA = [
  {
    // ICU's DecimalFormatSymbols keeps the pattern and marks of the region's own currency (EUR, with its pattern
    // "¤#,##0.00" in the en-150 family) for every other currency it is given: "US$1,250.50" where CLDR has
    // "1.250,50 US$". The same holds for pt-CV, where the escudo's decimal mark "$" reaches every currency.
    tags: [...EURO_EN, 'pt-CV'],
    areas: ['amounts'],
  },
  {
    // CLDR gives EUR its own pattern in the en-150 family but no marks of its own, so the region's marks apply;
    // ICU's data writes "." and "," with it ("€1,250.50" where CLDR has "€1.250,50" in en-DK).
    tags: ['en-CH', 'en-CZ', 'en-DK', 'en-GE', 'en-HU', 'en-NO', 'en-PL', 'en-RO', 'en-SE', 'en-UA'],
    areas: ['amounts'],
    only: /^EUR /,
  },
  {
    // ICU groups fr-CH numbers with "'" and writes "1'235%"; cldr-json fr-CH groups with U+202F like fr.
    tags: ['fr-CH'],
    areas: ['numbers', 'percentages', 'units', 'amounts'],
  },
  {
    // ICU writes the units of sr-Cyrl-ME in Latin script ("2 sata"); cldr-json has Cyrillic ("2 сата").
    tags: ['sr-Cyrl-ME'],
    areas: ['units', 'durations'],
  },
  {
    // The month alone is a skeleton of its own, and these languages map it to something else than the stand-alone name
    // the packs carry (PLAN M5g): a number in Bulgarian and Lithuanian ("03"), the name in its format form in Greek
    // ("Μαρτίου"), and in zh-Hans-SG "3月" where the wide name is "三月".
    tags: ['bg-BG', 'lt-LT'],
    areas: ['months'],
    only: /^monthShort /,
  },
  {
    tags: ['el-GR', 'el-CY'],
    areas: ['months'],
  },
  {
    tags: ['zh-Hans-SG'],
    areas: ['months'],
    only: /^month /,
  },
];

function compare(name, check, service = Intl.DateTimeFormat) {
  const area = name.split(/[ ,:]/)[0];
  const entries = ICU_DATA.filter((d) => d.areas.includes(area));
  test(name, () => {
    const failures = [];
    const hidden = new Set();
    let compared = 0;
    for (const c of all) {
      if (!supports(service, c.tag)) continue;
      const gaps = gapTexts(c.p);
      check(c, (what, ours, theirs) => {
        // A pattern's gap ("in {0} min.") shows with a number in it: each part of it is looked for.
        if (gaps.some((g) => g.split('{0}').every((part) => ours.includes(part)))) return;
        const same = spaces(ours) === spaces(theirs);
        const entry = entries.find((d) => d.tags.includes(c.tag) && (!d.only || d.only.test(what)));
        if (entry) {
          if (!same) hidden.add(entry);
          return;
        }
        compared++;
        if (!same) failures.push(`${c.tag} ${what}: ${JSON.stringify(ours)} ≠ Intl ${JSON.stringify(theirs)}`);
      });
    }
    assert.ok(compared > 0, 'nothing compared');
    for (const d of entries) assert.ok(hidden.has(d), `ICU_DATA entry for ${d.tags.join(', ')} hides no difference in ${area}`);
    if (failures.length) assert.fail(`${failures.length} of ${compared} differ:\n${failures.join('\n')}`);
  });
}

test('the table covers every language Node supports', () => {
  const langs = new Set(all.map((c) => c.lang));
  assert.ok(langs.size >= 90, `${langs.size} languages`);
  assert.ok(all.length >= 300, `${all.length} language and region pairs`);
});

test('each language and region has the default digits ICU resolves', () => {
  const differ = all.filter((c) => defaultDigits(c.p, c.region) !== new Intl.NumberFormat(c.tag).resolvedOptions().numberingSystem);
  assert.deepEqual(differ.map((c) => c.tag), []);
});

compare('dates in every named style', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const [style, [thisYear, otherYear]] of Object.entries(DATE_OPTIONS)) {
    for (const d of DATES) {
      const options = d.getUTCFullYear() === 2026 || !otherYear ? thisYear : otherYear;
      const theirs = new Intl.DateTimeFormat(intlTag, { ...options, timeZone: ZONE }).format(d);
      eq(`${style} ${d.toISOString()}`, f.date(d, style), theirs);
    }
  }
});

compare('months: the name alone, long and short', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const [style, month] of [['month', 'long'], ['monthShort', 'short']]) {
    const intl = new Intl.DateTimeFormat(intlTag, { month, timeZone: ZONE });
    for (const d of DATES.slice(0, 12)) eq(`${style} ${d.toISOString()}`, f.date(d, style), intl.format(d));
  }
});

compare('monthYearGenitive is monthYear with the format-context month', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const d of DATES.slice(0, 12)) {
    const formatMonth = new Intl.DateTimeFormat(intlTag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONE }).formatToParts(d).find((x) => x.type === 'month').value;
    const standalone = new Intl.DateTimeFormat(intlTag, { month: 'long', year: 'numeric', timeZone: ZONE }).formatToParts(d);
    const theirs = standalone.map((x) => (x.type === 'month' ? formatMonth : x.value)).join('');
    eq(`monthYearGenitive ${d.toISOString()}`, f.date(d, 'monthYearGenitive'), theirs);
  }
});

compare('dates given as calendar days and in another zone', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  eq('day key', f.date('2026-10-09', 'long'), new Intl.DateTimeFormat(intlTag, { ...DATE_OPTIONS.long[0], timeZone: 'UTC' }).format(new Date('2026-10-09T00:00:00Z')));
  const digits = defaultDigits(c.p, c.region);
  const kolkata = createFormatters(c.p, regions, { locale: c.lang, region: c.region, hourCycle: 'h23', firstDay: 1, digits, timeZone: 'Asia/Kolkata' }, textOps, clock);
  const late = new Date('2026-10-09T20:15:00Z'); // already 10 October in Kolkata
  eq('Kolkata', kolkata.date(late, 'long'), new Intl.DateTimeFormat(intlTag, { ...DATE_OPTIONS.long[0], timeZone: 'Asia/Kolkata' }).format(late));
});

compare('times on both clocks', (c, eq) => {
  for (const cycle of ['h23', 'h12']) {
    const { f, intlTag } = formattersFor(c, cycle);
    for (const d of [...DATES, new Date('2026-10-09T00:05:00Z'), new Date('2026-10-09T12:00:00Z')]) {
      // The skeletons Hm and hm (DESIGN 4.3); "2-digit" minutes would ask for Hmm, another skeleton.
      const theirs = new Intl.DateTimeFormat(intlTag, { hour: 'numeric', minute: 'numeric', hourCycle: cycle, timeZone: ZONE }).format(d);
      eq(`${cycle} ${d.toISOString()}`, f.time(d), theirs);
    }
  }
});

compare('time ranges', (c, eq) => {
  const pairs = [
    ['2026-10-09T10:05:00Z', '2026-10-09T11:30:00Z'],
    ['2026-10-09T10:05:00Z', '2026-10-09T10:45:00Z'],
    ['2026-10-09T10:05:00Z', '2026-10-09T14:30:00Z'],
    ['2026-10-09T13:00:00Z', '2026-10-09T13:00:00Z'],
    ['2026-10-09T18:00:00Z', '2026-10-09T19:00:00Z'],
    ['2026-10-09T08:00:00Z', '2026-10-09T09:15:00Z'],
  ].map(([a, b]) => [new Date(a), new Date(b)]);
  for (const cycle of ['h23', 'h12']) {
    const { f, intlTag } = formattersFor(c, cycle);
    for (const [a, b] of pairs) {
      const theirs = new Intl.DateTimeFormat(intlTag, { hour: 'numeric', minute: 'numeric', hourCycle: cycle, timeZone: ZONE }).formatRange(a, b);
      eq(`${cycle} ${a.toISOString()}–${b.toISOString()}`, f.timeRange(a, b), theirs);
    }
  }
});

compare('numbers, with fraction digits and signs', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const n of NUMBERS) {
    if (n === 0.0005 || n === 1.005) continue; // halves at the last digit: below
    eq(`${n}`, f.number(n), new Intl.NumberFormat(intlTag).format(n));
    eq(`${n} 2..2`, f.number(n, 'decimal', { min: 2, max: 2 }), new Intl.NumberFormat(intlTag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n));
    eq(`${n} integer`, f.number(n, 'integer'), new Intl.NumberFormat(intlTag, { maximumFractionDigits: 0 }).format(n));
    if (n !== 0) {
      eq(`${n} always`, f.number(n, 'decimal', { sign: 'always' }), new Intl.NumberFormat(intlTag, { signDisplay: 'always' }).format(n));
      eq(`${n} exceptZero`, f.number(n, 'decimal', { sign: 'exceptZero' }), new Intl.NumberFormat(intlTag, { signDisplay: 'exceptZero' }).format(n));
    }
  }
  eq('half', f.number(1.005, 'decimal', { max: 2 }), new Intl.NumberFormat(intlTag, { maximumFractionDigits: 2 }).format(1.005));
  eq('0 exceptZero', f.number(0, 'decimal', { sign: 'exceptZero' }), new Intl.NumberFormat(intlTag, { signDisplay: 'exceptZero' }).format(0));
  eq('0 always', f.number(0, 'decimal', { sign: 'always' }), new Intl.NumberFormat(intlTag, { signDisplay: 'always' }).format(0));
}, Intl.NumberFormat);

compare('percentages', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const n of PERCENTS) {
    eq(`${n}`, f.number(n, 'percent'), new Intl.NumberFormat(intlTag, { style: 'percent' }).format(n));
    eq(`${n} 1..1`, f.number(n, 'percent', { min: 1, max: 1 }), new Intl.NumberFormat(intlTag, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n));
  }
}, Intl.NumberFormat);

compare('compact numbers, rounded toward zero', (c, eq) => {
  if (!c.samePlural) return;
  const { f, intlTag } = formattersFor(c);
  const nf = new Intl.NumberFormat(intlTag, { notation: 'compact', roundingMode: 'trunc' });
  for (const n of COMPACT) eq(`${n}`, f.number(n, 'compact'), nf.format(n));
}, Intl.NumberFormat);

compare('units in three widths', (c, eq) => {
  if (!c.samePlural) return;
  const { f, intlTag } = formattersFor(c);
  for (const unit of UNITS) {
    for (const width of ['short', 'long', 'narrow']) {
      const nf = new Intl.NumberFormat(intlTag, { style: 'unit', unit: UNIT_INTL[unit] ?? unit, unitDisplay: width });
      for (const n of UNIT_VALUES) eq(`${n} ${unit} ${width}`, f.unit(n, unit, width), nf.format(n));
    }
  }
}, Intl.NumberFormat);

// The day unit (M2c), and a unit with its sign (fmt().unit's sign option, formats.md 3.7): '+1.2 kg', '−3 days'.
compare('units: days in three widths, and signed units', (c, eq) => {
  if (!c.samePlural) return;
  const { f, intlTag } = formattersFor(c);
  for (const width of ['short', 'long', 'narrow']) {
    const nf = new Intl.NumberFormat(intlTag, { style: 'unit', unit: 'day', unitDisplay: width });
    for (const n of UNIT_VALUES) eq(`${n} day ${width}`, f.unit(n, 'day', width), nf.format(n));
  }
  for (const unit of ['kilogram', 'centimeter', 'day']) {
    for (const sign of ['auto', 'always', 'exceptZero']) {
      const nf = new Intl.NumberFormat(intlTag, { style: 'unit', unit, unitDisplay: 'short', signDisplay: sign });
      for (const n of [-1.5, -21, 0, 2, 1234.5]) eq(`${n} ${unit} ${sign}`, f.unit(n, unit, 'short', { sign }), nf.format(n));
    }
  }
}, Intl.NumberFormat);

compare('durations: hours, minutes and seconds in the unit list', (c, eq) => {
  if (!c.samePlural) return;
  const { f, intlTag } = formattersFor(c);
  const listType = { short: 'short', long: 'long', narrow: 'narrow' };
  for (const width of ['short', 'long', 'narrow']) {
    const lf = new Intl.ListFormat(intlTag, { type: 'unit', style: listType[width] });
    const u = (n, unit) => new Intl.NumberFormat(intlTag, { style: 'unit', unit, unitDisplay: width }).format(n);
    eq(`7h30 ${width}`, f.duration(7 * 3600 + 30 * 60, width), lf.format([u(7, 'hour'), u(30, 'minute')]));
    eq(`1h0m5s ${width}`, f.duration(3605, width), lf.format([u(1, 'hour'), u(5, 'second')]));
    eq(`45s ${width}`, f.duration(45, width), lf.format([u(45, 'second')]));
    eq(`2h1m1s ${width}`, f.duration(7261, width), lf.format([u(2, 'hour'), u(1, 'minute'), u(1, 'second')]));
    eq(`0 ${width}`, f.duration(0, width), lf.format([u(0, 'minute')]));
  }
}, Intl.ListFormat);

compare('amounts in the 12 currencies, cents only when not whole', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const code of CURRENCIES) {
    for (const cents of CENTS) {
      const whole = cents % 100 === 0;
      const nf = new Intl.NumberFormat(intlTag, { style: 'currency', currency: code, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
      eq(`${code} ${cents}`, f.money(cents, code), nf.format(cents / 100));
    }
  }
  const signed = new Intl.NumberFormat(intlTag, { style: 'currency', currency: 'EUR', signDisplay: 'always' });
  eq('EUR +12.50', f.money(1250, 'EUR', { sign: 'always' }), signed.format(12.5));
  eq('EUR -12.50 always', f.money(-1250, 'EUR', { sign: 'always' }), signed.format(-12.5));
}, Intl.NumberFormat);

compare('lists: and, or, unit', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  for (const items of LISTS) {
    eq(`and ${items.length}`, f.list(items), new Intl.ListFormat(intlTag, { type: 'conjunction' }).format(items));
    eq(`or ${items.length}`, f.list(items, 'or'), new Intl.ListFormat(intlTag, { type: 'disjunction' }).format(items));
    eq(`unit ${items.length}`, f.list(items, 'unit'), new Intl.ListFormat(intlTag, { type: 'unit' }).format(items));
  }
  const contextual = [['agua', 'hielo'], ['siete', 'ocho'], ['uno', 'once'], ['agua', 'hierba'], ['dos', '11'], ['שלום', 'Bob'], ['א', 'ב']];
  for (const items of contextual) {
    eq(`and ${items}`, f.list(items), new Intl.ListFormat(intlTag, { type: 'conjunction' }).format(items));
    eq(`or ${items}`, f.list(items, 'or'), new Intl.ListFormat(intlTag, { type: 'disjunction' }).format(items));
  }
}, Intl.ListFormat);

// Timers (PLAN F1d): "m:ss" under an hour and "h:mm:ss" from an hour. Intl has no timer (DurationFormat is not in
// Node 22), so the expectation is built from Intl: its digits, and between them the mark Intl puts between the minutes
// and the seconds of a time (skeleton Hms). That mark is CLDR's time separator, which the timer writes, everywhere but
// in TIME_SEPARATOR, where the locale's time patterns write another mark or words; there the separator is CLDR's,
// written by hand (the test below checks that each entry is still needed).
const TIMERS = [0, 5, 42, 59, 60, 61, 600, 3599, 3600, 3723, 36000, 90061];
const TIME_SEPARATOR = {
  'en-ID': ':', // time patterns "HH.mm.ss"; CLDR en-ID's time separator is ":", as its duration patterns ("h:mm:ss")
  'fr-CA': ':', // time patterns in words, "HH 'h' mm 'min' ss 's'"; the time separator is ":"
  'ur-IN': '\u066b', // default digits arabext, whose CLDR time separator is U+066B; ICU's time patterns write ":"
};

function intlTimeMark(intlTag) {
  const parts = new Intl.DateTimeFormat(intlTag, { hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(2026, 0, 1, 1, 2, 3)));
  const next = parts[parts.findIndex((x) => x.type === 'minute') + 1];
  return next?.type === 'literal' ? next.value : null;
}

compare('timers: minutes and seconds, and hours from an hour, in the locale\'s digits', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  const sep = TIME_SEPARATOR[c.tag] ?? intlTimeMark(intlTag);
  const one = new Intl.NumberFormat(intlTag, { useGrouping: false });
  const two = new Intl.NumberFormat(intlTag, { useGrouping: false, minimumIntegerDigits: 2 });
  for (const seconds of TIMERS) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const theirs = h ? `${one.format(h)}${sep}${two.format(m)}${sep}${two.format(s)}` : `${one.format(m)}${sep}${two.format(s)}`;
    eq(`${seconds}`, f.timer(seconds), theirs);
  }
}, Intl.NumberFormat);

test('TIME_SEPARATOR lists only languages and regions compared whose time patterns do not write CLDR\'s time separator', () => {
  for (const [tag, sep] of Object.entries(TIME_SEPARATOR)) {
    const c = all.find((x) => x.tag === tag);
    assert.ok(c, `${tag} is not compared`);
    const { intlTag } = formattersFor(c);
    assert.notEqual(intlTimeMark(intlTag), sep, `${tag}: Intl's time patterns now write ${JSON.stringify(sep)}; drop the entry`);
  }
});

compare('relative times', (c, eq) => {
  if (!c.samePlural) return;
  const { f, intlTag } = formattersFor(c);
  const now = new Date('2026-06-15T12:00:00Z');
  const at = (ms) => new Date(now.getTime() + ms);
  const M = 60000;
  const H = 60 * M;
  const D = 24 * H;
  const short = new Intl.RelativeTimeFormat(intlTag, { style: 'short' });
  const long = new Intl.RelativeTimeFormat(intlTag);
  const words = new Intl.RelativeTimeFormat(intlTag, { numeric: 'auto' });
  for (const n of [1, 2, 5, 25, 59]) {
    eq(`in ${n} min`, f.relative(at(n * M), now), short.format(n, 'minute'));
    eq(`${n} min ago`, f.relative(at(-n * M), now), short.format(-n, 'minute'));
  }
  for (const n of [1, 2, 3, 11]) {
    eq(`in ${n} h`, f.relative(at(n * H), now), long.format(n, 'hour'));
    eq(`${n} h ago`, f.relative(at(-n * H), now), long.format(-n, 'hour'));
  }
  for (const n of [2, 3, 4, 6, 15, 21, 100]) {
    eq(`in ${n} days`, f.relative(at(n * D), now), long.format(n, 'day'));
    eq(`${n} days ago`, f.relative(at(-n * D), now), long.format(-n, 'day'));
  }
  eq('tomorrow', f.relative(at(D), now), words.format(1, 'day'));
  eq('yesterday', f.relative(at(-D), now), words.format(-1, 'day'));
  eq('now', f.relative(now, now), words.format(0, 'second'));
  // Calendar days: the date of now on the wall clock of the zone is "today".
  const today = Date.UTC(2026, 5, 15) / D;
  const dayOf = (k) => new Date((today + k) * D).toISOString().slice(0, 10);
  eq('today (a day)', f.relative(dayOf(0), now), words.format(0, 'day'));
  eq('tomorrow (a day)', f.relative(dayOf(1), now), words.format(1, 'day'));
  eq('yesterday (a day)', f.relative(dayOf(-1), now), words.format(-1, 'day'));
  for (const n of [2, 5, 30]) {
    eq(`in ${n} days (a day)`, f.relative(dayOf(n), now), long.format(n, 'day'));
    eq(`${n} days ago (a day)`, f.relative(dayOf(-n), now), long.format(-n, 'day'));
  }
}, Intl.RelativeTimeFormat);

// Names follow the language, not the region (the packs keep them out of the regional overlays), so they are compared
// in the pack's own region; a name ICU lacks (it answers with the code) is English in the pack (DESIGN 2.2).
compare('names of regions, languages and currencies', (c, eq) => {
  if (c.region !== c.p.region) return;
  const { f, intlTag } = formattersFor(c);
  const tag = c.p.cldr; // the pack's CLDR locale: "ar" is ar-001, whose names the pack holds
  // ICU answers with the code, or composes a name from codes ("es (419)"), where it has none.
  const known = (theirs, code) => theirs && theirs !== code && !code.split('-').slice(1).some((sub) => theirs.includes(`(${sub})`));
  const regionNames = new Intl.DisplayNames(tag, { type: 'region' });
  for (const r of REGIONS_SHOWN) if (known(regionNames.of(r), r)) eq(`region ${r}`, f.regionName(r), regionNames.of(r));
  const languageNames = new Intl.DisplayNames(tag, { type: 'language' });
  for (const l of localeList()) {
    if (l.pseudo) continue;
    const theirs = languageNames.of(l.code);
    if (known(theirs, l.code)) eq(`language ${l.code}`, f.languageName(l.code), theirs);
  }
  const currencyNames = new Intl.DisplayNames(tag, { type: 'currency' });
  for (const code of CURRENCIES) {
    if (!known(currencyNames.of(code), code)) continue;
    eq(`currency ${code}`, f.currencyName(code), currencyNames.of(code));
    if (!c.samePlural) continue;
    for (const n of [1, 2, 5]) {
      const part = new Intl.NumberFormat(intlTag, { style: 'currency', currency: code, currencyDisplay: 'name', minimumFractionDigits: 0, maximumFractionDigits: 0 })
        .formatToParts(n)
        .find((x) => x.type === 'currency')?.value;
      // Where a currency has its own pattern in the locale (tr, the en-150 family), ICU shows the symbol instead.
      const symbol = new Intl.NumberFormat(intlTag, { style: 'currency', currency: code }).formatToParts(n).find((x) => x.type === 'currency')?.value;
      if (part && part !== code && part !== symbol) eq(`currency ${code} ×${n}`, f.currencyName(code, n), part);
    }
  }
}, Intl.DisplayNames);

compare('digits and the typed numbers they come back from', (c, eq) => {
  const { f, intlTag } = formattersFor(c);
  const nf = new Intl.NumberFormat(intlTag);
  eq('digits', f.digits('0123456789'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => nf.format(d)).join(''));
  // The tests' TextOps reads the Nd digits the packs carry; hanidec's are letters, not Nd (PLAN F1b).
  if (defaultDigits(c.p, c.region) === 'hanidec') return;
  for (const n of [0, 1.5, 62.5, 1250.5, 1234567.891, -12.25, 1000, 10000, 125000, 1234567]) {
    const shown = f.number(n);
    const back = f.parseNumber(shown);
    eq(`parse ${shown}`, String(back), String(n));
  }
}, Intl.NumberFormat);
