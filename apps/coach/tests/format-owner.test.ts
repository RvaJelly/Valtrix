/// <reference types="node" />
// The owner centre's dates, times and "just now" (PLAN M03e; decision 19, design-worldwide 5.4): lib/format.ts
// inEnglish() runs the helpers in English, region ZA, with nothing chosen, whatever the person's language and Units
// and formats. With Arabic and with Afrikaans active and a 12-hour clock chosen, the English way gives the English rows
// of tests/format-golden.test.ts (read from that file, so they are its rows); with English active in region ZA it gives
// what the helpers called directly give; and nothing outside the scope sees English: not the calls before, between or
// after, not the language's listeners, not what keeps state, not an async function's later steps. The same file in
// both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';

import { en } from '@/i18n/generated/en';
import {
  accountLocale,
  activate,
  applyFormats,
  chosenFormats,
  dir,
  fmt,
  formatPrefs,
  inEnglish as runtimeInEnglish,
  isRTL,
  locale,
  onLanguageChange,
  t,
  type LanguageChange,
} from '@/i18n/runtime';
import { KEPT, type DeviceFormats, type Formats } from '@/i18n/storage';
import * as format from '@/lib/format';

const { ago, dayMonthShort, inEnglish, longDate, monthYear, shortDate, time24 } = format;

process.env.TZ = 'Africa/Johannesburg';
const CLOCK = '2026-10-09T08:00:00.000Z';
mock.timers.enable({ apis: ['Date'], now: Date.parse(CLOCK) });

const NO_DEVICE: DeviceFormats = { region: null, hourCycle: null, firstDay: null };

// ---------------------------------------------------------------------------------------------------------------
// The golden table's rows for the helpers the owner centre calls.

const HELPERS = { ago, time24, shortDate, longDate, dayMonthShort, monthYear } as const;
type Helper = keyof typeof HELPERS;
type Row = { helper: Helper; args: Date[]; expected: string; clock: string | null; line: string };

function goldenRows(): Row[] {
  const source = readFileSync(new URL('./format-golden.test.ts', import.meta.url), 'utf8');
  // A deliberate change to one of these helpers (format-golden's CHANGED) would make a row's English other than today's.
  assert.doesNotMatch(source, /name: 'format\.(ago|time24|shortDate|longDate|dayMonthShort|monthYear)'/);
  const names = Object.keys(HELPERS).join('|');
  const start = new RegExp(`^\\s*\\['format\\.(${names})',`);
  const row = new RegExp(`^\\s*\\['format\\.(${names})', \\[(.*)\\], '((?:[^'\\\\]|\\\\.)*)'(?:, '([^']*)')?\\],\\s*$`);
  const rows: Row[] = [];
  for (const line of source.split('\n')) {
    if (!start.test(line)) continue;
    const m = row.exec(line);
    assert.ok(m, `a golden row this test cannot read: ${line}`);
    const dates = [...m[2].matchAll(/D\('([^']+)'\)/g)].map((d) => d[1]);
    assert.equal(m[2], dates.map((d) => `D('${d}')`).join(', '), `arguments other than dates: ${line}`);
    const expected = JSON.parse(`"${m[3].replace(/\\'/g, "'").replace(/"/g, '\\"')}"`) as string;
    rows.push({ helper: m[1] as Helper, args: dates.map((d) => new Date(d)), expected, clock: m[4] ?? null, line: line.trim() });
  }
  return rows;
}

const ROWS = goldenRows();

test('the golden table has the rows the spec names', () => {
  const count = (h: Helper) => ROWS.filter((r) => r.helper === h).length;
  for (const h of Object.keys(HELPERS) as Helper[]) assert.ok(count(h) >= 16, `${h}: ${count(h)} rows`);
  // "just now", and a week before ("on 2 Oct").
  assert.ok(ROWS.some((r) => r.helper === 'ago' && r.expected === 'just now'));
  assert.ok(ROWS.some((r) => r.helper === 'ago' && r.expected === 'on 2 Oct' && r.args[0].toISOString() === '2026-10-02T08:00:00.000Z' && r.args[1].toISOString() === CLOCK));
  assert.ok(ROWS.some((r) => r.helper === 'time24' && r.expected === '18:00'));
  assert.ok(ROWS.some((r) => r.helper === 'shortDate' && r.expected === 'Fri 9 Oct'));
  assert.ok(ROWS.some((r) => r.helper === 'longDate' && r.expected === 'Friday 9 October'));
});

// A row's helper called with its arguments at its clock (the golden table's fourth field), else the table's own clock.
function call(r: Row): string {
  mock.timers.setTime(Date.parse(r.clock ?? CLOCK));
  return (HELPERS[r.helper] as (...a: Date[]) => string)(...r.args);
}
const direct = (r: Row) => call(r);
const english = (r: Row) => inEnglish(() => call(r));

// ---------------------------------------------------------------------------------------------------------------
// Test languages: the language's CLDR pack (i18n/data/cldr), the English messages but for the words of lib/format.ts,
// which take test words in the language, as a translation would give them.

const keys = en.keys as readonly string[];
const onDayArgs = (en.messages[keys.indexOf('format.app.ago.onDay')] as readonly unknown[]).slice(1);

function bundleOf(lang: string, words: { justNow: string; on: string; today: string; yesterday: string; tomorrow: string }) {
  const pack = JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
  const own: Record<string, unknown> = {
    'format.app.ago.justNow': words.justNow,
    'format.app.ago.onDay': [words.on, ...onDayArgs],
    'format.app.day.today': words.today,
    'format.app.day.yesterday': words.yesterday,
    'format.app.day.tomorrow': words.tomorrow,
  };
  const messages = en.messages.map((m, i) => (keys[i] in own ? own[keys[i]] : m));
  return { v: 1, locale: lang, dir: lang === 'ar' ? 'rtl' : 'ltr', hash: en.hash, messages, format: pack } as unknown as typeof en;
}

const AR = bundleOf('ar', { justNow: 'الآن', on: 'في ', today: 'اليوم', yesterday: 'أمس', tomorrow: 'غدًا' });
const AF = bundleOf('af', { justNow: 'nou net', on: 'op ', today: 'Vandag', yesterday: 'Gister', tomorrow: 'Môre' });
const BUNDLES: Record<'ar' | 'af', typeof en> = { ar: AR, af: AF };

const formats = (f: Partial<Formats>): Formats => ({ region: null, hourCycle: null, firstDay: null, digits: null, ...f });

// The person's choices tried with each language: a 12-hour clock (PLAN M03e), more of Units and formats, and the
// phone's own 12-hour clock, Sunday and region. The phone's come first, so the scope's English is first made while the
// phone says 12-hour, Sunday and US: it takes none of the device's formats.
type Choice = { name: string; formats: Formats | null; device: DeviceFormats };
const H12_CHOSEN: Choice = { name: 'a 12-hour clock chosen', formats: formats({ hourCycle: 'h12' }), device: NO_DEVICE };
const CHOICES: Choice[] = [
  { name: "the phone's 12-hour clock, Sunday and region US", formats: null, device: { region: 'US', hourCycle: 'h12', firstDay: 7 } },
  H12_CHOSEN,
  { name: 'another region, a 12-hour clock, Sunday and Arabic digits chosen', formats: formats({ region: 'SA', hourCycle: 'h12', firstDay: 7, digits: 'arab' }), device: NO_DEVICE },
];

function inLanguage(lang: 'ar' | 'af', choice: Choice) {
  activate(lang, BUNDLES[lang], { formats: choice.formats, device: choice.device });
}

const EN_ZA = { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' };

// ---------------------------------------------------------------------------------------------------------------

for (const lang of ['ar', 'af'] as const) {
  for (const choice of CHOICES) {
    test(`${lang}, ${choice.name}: the English way gives the golden rows, and nothing outside it sees English`, () => {
      inLanguage(lang, choice);
      assert.equal(formatPrefs().locale, lang);
      assert.equal(formatPrefs().hourCycle, 'h12');
      // The language's own output, before any scope.
      const own = ROWS.map(direct);

      const failures: string[] = [];
      for (const r of ROWS) {
        const got = english(r);
        if (got !== r.expected) failures.push(`${r.line}: ${JSON.stringify(got)}`);
      }
      assert.deepEqual(failures, []);

      // The calls outside: the same as before any scope, and the same right after each one.
      assert.deepEqual(ROWS.map(direct), own);
      ROWS.forEach((r, i) => {
        assert.equal(english(r), r.expected);
        assert.equal(direct(r), own[i], `${r.line}: outside, right after the scope`);
      });
      assert.equal(locale(), lang);
      assert.equal(formatPrefs().locale, lang);

      // And the language is really there: its own words and formats, not English, on every kind of row.
      const differ = (h: Helper, pick: (r: Row) => boolean = () => true) =>
        ROWS.forEach((r, i) => {
          if (r.helper === h && pick(r)) assert.notEqual(own[i], r.expected, `${r.line}: ${lang} gave the English`);
        });
      differ('time24');
      differ('ago', (r) => r.expected === 'just now' || r.expected.startsWith('on ') || r.expected.endsWith(' ago'));
      differ('dayMonthShort');
      differ('shortDate');
      differ('longDate');
      if (lang === 'ar') ROWS.forEach((r, i) => assert.notEqual(own[i], r.expected, `${r.line}: ar gave the English`));
    });
  }
}

test('English active in region ZA: the English way gives what the helpers called directly give', () => {
  const states: { name: string; formats: Formats | null; device: DeviceFormats }[] = [
    { name: 'today’s look (KEPT)', formats: { ...KEPT }, device: NO_DEVICE },
    { name: 'region ZA chosen, the rest automatic', formats: formats({ region: 'ZA' }), device: NO_DEVICE },
    { name: 'nothing chosen, a phone in region ZA', formats: null, device: { region: 'ZA', hourCycle: null, firstDay: null } },
  ];
  for (const s of states) {
    activate('en', en, { formats: s.formats, device: s.device });
    const failures: string[] = [];
    for (const r of ROWS) {
      const plain = direct(r);
      const scoped = english(r);
      if (scoped !== plain || plain !== r.expected) failures.push(`${s.name}: ${r.line}: ${JSON.stringify(plain)} and ${JSON.stringify(scoped)}`);
    }
    assert.deepEqual(failures, []);
  }
});

test('English active with other Units and formats: the English way still gives the golden rows', () => {
  activate('en', en, { formats: formats({ region: 'US', hourCycle: 'h12', firstDay: 7 }), device: NO_DEVICE });
  for (const r of ROWS) assert.equal(english(r), r.expected, r.line);
  // Directly, the person's formats: month first and a 12-hour clock, 'midnight' included.
  const at = (iso: string) => ROWS.find((r) => r.helper === 'time24' && r.args[0].toISOString() === iso)!;
  assert.equal(direct(at('2026-06-09T16:00:00.000Z')), '6:00 PM');
  assert.equal(direct(at('2026-02-13T22:00:00.000Z')), 'midnight');
  assert.equal(english(at('2026-02-13T22:00:00.000Z')), '00:00');
});

test('inside the scope the runtime reads English, region ZA, with nothing chosen; outside, the active language', () => {
  inLanguage('ar', H12_CHOSEN);
  const prefs = formatPrefs();
  const chosen = chosenFormats();
  const inside = inEnglish(() => ({
    locale: locale(),
    dir: dir(),
    rtl: isRTL(),
    prefs: { ...formatPrefs() },
    justNow: t('format.app.ago.justNow'),
    today: t('format.app.day.today'),
    // What keeps state reads the active language, in the scope too.
    account: accountLocale(),
    chosen: chosenFormats(),
  }));
  assert.deepEqual(inside, { locale: 'en', dir: 'ltr', rtl: false, prefs: EN_ZA, justNow: 'just now', today: 'Today', account: 'ar', chosen });
  assert.equal(locale(), 'ar');
  assert.equal(dir(), 'rtl');
  assert.equal(isRTL(), true);
  assert.equal(formatPrefs(), prefs);
  assert.equal(t('format.app.ago.justNow'), 'الآن');
  assert.equal(t('format.app.day.today'), 'اليوم');
  // lib/format.ts's inEnglish is the runtime's.
  assert.equal(format.inEnglish, runtimeInEnglish);
});

test('the scope returns what it runs, ends when it returns or throws, and a scope inside a scope ends in the outer one', () => {
  inLanguage('ar', H12_CHOSEN);
  const now = new Date(CLOCK);
  mock.timers.setTime(Date.parse(CLOCK));
  assert.equal(inEnglish(() => 42), 42);
  const nested = inEnglish(() => {
    const inner = inEnglish(() => ago(now, now));
    return [inner, ago(now, now), locale()];
  });
  assert.deepEqual(nested, ['just now', 'just now', 'en']);
  assert.equal(ago(now, now), 'الآن');
  assert.throws(
    () =>
      inEnglish(() => {
        assert.equal(ago(now, now), 'just now');
        throw new Error('stop');
      }),
    /stop/,
  );
  assert.equal(ago(now, now), 'الآن');
  assert.equal(locale(), 'ar');
});

test('no listener hears of the scope, and the active language keeps its formatters', () => {
  inLanguage('ar', H12_CHOSEN);
  const heard: LanguageChange[] = [];
  const stop = onLanguageChange((c) => heard.push(c));
  try {
    const now = new Date(CLOCK);
    const plain = fmt();
    const clocked = fmt(now);
    for (const r of ROWS) english(r);
    inEnglish(() => {
      assert.notEqual(fmt(), plain);
      assert.notEqual(fmt(now), clocked);
      assert.equal(fmt(now), fmt(now));
    });
    assert.deepEqual(heard, []);
    assert.equal(fmt(), plain);
    // The formatters at `now`'s clock are kept per language: the scope's use of its own leaves the active one's.
    assert.equal(fmt(now), clocked);
  } finally {
    stop();
  }
});

test('a language change made inside the scope: the listeners hear the new language, the scope stays English, the app shows it after', () => {
  inLanguage('ar', H12_CHOSEN);
  const at = new Date('2026-06-09T16:00:00.000Z');
  const heard: { change: LanguageChange; locale: string; justNow: string; time: string }[] = [];
  const stop = onLanguageChange((change) => heard.push({ change, locale: locale(), justNow: t('format.app.ago.justNow'), time: time24(at) }));
  try {
    const inside = inEnglish(() => {
      const before = time24(at);
      activate('af', AF, { formats: formats({ hourCycle: 'h12' }), device: NO_DEVICE });
      const afterActivate = [time24(at), t('format.app.ago.justNow'), locale()];
      applyFormats(formats({ hourCycle: 'h23' }));
      return [before, ...afterActivate, time24(at)];
    });
    assert.deepEqual(inside, ['18:00', '18:00', 'just now', 'en', '18:00']);
    // Each change was heard once, in its own language and formats, outside the scope's English.
    assert.equal(heard.length, 2);
    assert.equal(heard[0].change.locale, 'af');
    assert.equal(heard[0].change.prefs.hourCycle, 'h12');
    assert.deepEqual([heard[0].locale, heard[0].justNow], ['af', 'nou net']);
    assert.notEqual(heard[0].time, '18:00');
    assert.equal(heard[1].change.prefs.hourCycle, 'h23');
    assert.deepEqual([heard[1].locale, heard[1].justNow], ['af', 'nou net']);
    // After the scope, the new language and its latest formats.
    assert.equal(locale(), 'af');
    assert.equal(formatPrefs().hourCycle, 'h23');
    assert.equal(t('format.app.ago.justNow'), 'nou net');
  } finally {
    stop();
  }
});

test('a language change in progress: English inside the scope before, during and after; outside, the language active then', async () => {
  inLanguage('ar', H12_CHOSEN);
  const now = new Date(CLOCK);
  mock.timers.setTime(Date.parse(CLOCK));
  // As the provider changes language (apply()): read the bundle and fonts first, then activate.
  let release: () => void = () => {};
  const read = new Promise<void>((resolve) => {
    release = resolve;
  });
  const change = (async () => {
    await read;
    activate('af', AF, { formats: formats({ hourCycle: 'h12' }), device: NO_DEVICE });
  })();
  assert.equal(inEnglish(() => ago(now, now)), 'just now');
  assert.equal(ago(now, now), 'الآن');
  release();
  await change;
  assert.equal(inEnglish(() => ago(now, now)), 'just now');
  assert.equal(ago(now, now), 'nou net');
  for (const r of ROWS) assert.equal(english(r), r.expected, r.line);
});

test('only what the scope runs before it returns is English: an async function’s later steps are outside', async () => {
  inLanguage('ar', H12_CHOSEN);
  const now = new Date(CLOCK);
  mock.timers.setTime(Date.parse(CLOCK));
  const steps = await inEnglish(async () => {
    const first = ago(now, now);
    await Promise.resolve();
    return [first, ago(now, now)];
  });
  assert.deepEqual(steps, ['just now', 'الآن']);
  assert.equal(ago(now, now), 'الآن');
});
