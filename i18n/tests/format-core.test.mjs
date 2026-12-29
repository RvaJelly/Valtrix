// The formatters use no Intl but for time-zone offsets (PLAN F1b; DESIGN 4.2: nothing is displayed through Hermes'
// Intl), relative times by context (DESIGN 4.3), chosen digit systems, the date and time inputs they accept, and the
// timer's separator and digits (PLAN F1d).
// Intl is replaced before the core is loaded: every service throws, and DateTimeFormat answers only the zone lookup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { I18N, localeList, pack, regions, requireCldr48, textOps, ZA, zones } from './fixtures/cldr/helpers.mjs';

requireCldr48();

const RealIntl = globalThis.Intl;
const zoneLookups = [];
const refuse = (name) =>
  function () {
    throw new Error(`the formatters called Intl.${name}`);
  };
const fake = {};
for (const name of Object.getOwnPropertyNames(RealIntl)) {
  if (typeof RealIntl[name] === 'function') fake[name] = refuse(name);
}
fake.DateTimeFormat = function DateTimeFormat(locale, options) {
  zoneLookups.push({ locale, options });
  if (locale !== 'en-US' || !options?.timeZone) throw new Error(`the formatters called Intl.DateTimeFormat(${JSON.stringify(locale)}) for display`);
  return new RealIntl.DateTimeFormat(locale, options);
};
globalThis.Intl = fake;
const saved = {
  numberLocale: Number.prototype.toLocaleString,
  dateLocale: Date.prototype.toLocaleString,
  dateLocaleDate: Date.prototype.toLocaleDateString,
  dateLocaleTime: Date.prototype.toLocaleTimeString,
  localeCompare: String.prototype.localeCompare,
  toLocaleUpperCase: String.prototype.toLocaleUpperCase,
  toLocaleLowerCase: String.prototype.toLocaleLowerCase,
};
Number.prototype.toLocaleString = refuse('(Number.prototype.toLocaleString)');
Date.prototype.toLocaleString = refuse('(Date.prototype.toLocaleString)');
Date.prototype.toLocaleDateString = refuse('(Date.prototype.toLocaleDateString)');
Date.prototype.toLocaleTimeString = refuse('(Date.prototype.toLocaleTimeString)');
String.prototype.localeCompare = refuse('(String.prototype.localeCompare)');
String.prototype.toLocaleUpperCase = refuse('(String.prototype.toLocaleUpperCase)');
String.prototype.toLocaleLowerCase = refuse('(String.prototype.toLocaleLowerCase)');

const { cldrZone, createFormatters, ZONE_ALIASES } = await import('../core/format/index.ts');
const { pluralCategory } = await import('../core/plural.ts');
const { serverPrefs } = await import('../core/format/server.ts');

function restore() {
  globalThis.Intl = RealIntl;
  Number.prototype.toLocaleString = saved.numberLocale;
  Date.prototype.toLocaleString = saved.dateLocale;
  Date.prototype.toLocaleDateString = saved.dateLocaleDate;
  Date.prototype.toLocaleTimeString = saved.dateLocaleTime;
  String.prototype.localeCompare = saved.localeCompare;
  String.prototype.toLocaleUpperCase = saved.toLocaleUpperCase;
  String.prototype.toLocaleLowerCase = saved.toLocaleLowerCase;
}

const NOW = new Date('2026-10-09T10:00:00Z');
const prefsOf = (locale, region, digits, timeZone = 'UTC', hourCycle = 'h23') => ({ locale, region, hourCycle, firstDay: 1, digits, timeZone });

function everything(f) {
  const d = new Date('2026-10-09T18:05:00Z');
  const out = [];
  for (const style of ['short', 'medium', 'weekdayDayMonth', 'long', 'full', 'dayMonth', 'dayMonthShort', 'dayMonthYear', 'dayMonthShortOrYear', 'month', 'monthShort', 'monthYear', 'monthYearGenitive', 'weekday', 'weekdayShort', 'weekdayNarrow']) out.push(f.date(d, style), f.date('2026-10-09', style));
  out.push(f.time(d), f.timeRange(d, new Date('2026-10-09T19:30:00Z')), f.relative(new Date(NOW.getTime() - 3 * 3600000), NOW, 'start'));
  out.push(f.number(1234.5), f.number(0.25, 'percent'), f.number(12345, 'compact'), f.number(-3, 'integer', { sign: 'always' }), f.operand(1234, 'compact'));
  out.push(f.unit(2, 'kilocalorie'), f.unit(2.1, 'liter', 'long'), f.duration(3725, 'long'), f.timer(3725), f.timer(42), f.money(125050, 'ZAR'), f.list(['a', 'b', 'c'], 'or'));
  out.push(f.regionName('ZA'), f.languageName('fr'), f.currencyName('EUR', 2), String(f.zoneCity('America/Argentina/Salta')), String(f.parseNumber('1 250,5')), f.digits('2026'));
  out.push(pluralCategory('ar', 3), pluralCategory('ru', '1.5'));
  return out;
}

test('no Intl, Number or Date locale method, and no locale-sensitive string method: only the zone offsets', () => {
  try {
    const cases = [
      [pack('en'), ZA],
      [pack('en'), prefsOf('en', 'US', 'latn', 'America/New_York', 'h12')],
      [pack('ar'), prefsOf('ar', 'EG', 'arab', 'Africa/Cairo', 'h12')],
      [pack('fa'), prefsOf('fa', 'IR', 'arabext', 'Asia/Tehran')],
      [pack('ru'), prefsOf('ru', 'RU', 'latn', 'Europe/Moscow')],
      [pack('ja'), prefsOf('ja', 'JP', 'latn', 'Asia/Tokyo')],
      [pack('hi'), prefsOf('hi', 'IN', 'deva', 'Asia/Kolkata', 'h12')],
      [pack('ss'), prefsOf('ss', 'ZA', 'latn', 'Africa/Johannesburg')],
    ];
    for (const [p, prefs] of cases) {
      const f = createFormatters(p, regions, prefs, textOps, () => NOW);
      for (const x of everything(f)) assert.equal(typeof x, 'string');
    }
    assert.equal(serverPrefs({ locale: 'ar', country: 'EG' }, regions, pack('ar')).digits, 'arab');
  } finally {
    restore();
  }
  assert.ok(zoneLookups.length > 0);
  assert.ok(zoneLookups.every((z) => z.locale === 'en-US' && z.options.timeZone));
});

test('only zone.ts names Intl among the core\'s formatter sources', () => {
  const dir = path.join(I18N, 'core', 'format');
  const files = [...fs.readdirSync(dir).map((f) => path.join(dir, f)), path.join(I18N, 'core', 'plural.ts')];
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const uses = /\bIntl\s*\.|\btoLocale\w*\(|\blocaleCompare\(/.test(code);
    assert.equal(uses, path.basename(file) === 'zone.ts', path.relative(I18N, file));
  }
});

test('relative times by context: middle as CLDR gives it, start with a capital, standalone by CLDR contextTransforms', () => {
  const at = (h) => new Date(NOW.getTime() + h * 3600000);
  const f = (lang, region) => createFormatters(pack(lang), regions, prefsOf(lang, region, 'latn'), textOps, () => NOW);
  const ru = f('ru', 'RU'); // contextTransforms: stand-alone relative times capitalised
  assert.equal(ru.relative(at(24), NOW), 'завтра');
  assert.equal(ru.relative(at(24), NOW, 'middle'), 'завтра');
  assert.equal(ru.relative(at(24), NOW, 'start'), 'Завтра');
  assert.equal(ru.relative(at(24), NOW, 'standalone'), 'Завтра');
  const de = f('de', 'DE'); // German has no such transform; "morgen" stays lower case standing alone
  assert.equal(de.relative(at(24), NOW, 'standalone'), 'morgen');
  assert.equal(de.relative(at(24), NOW, 'start'), 'Morgen');
  assert.equal(de.relative(at(-3), NOW, 'start'), 'Vor 3 Stunden');
  const tr = f('tr', 'TR');
  assert.equal(tr.relative(at(24), NOW, 'start'), 'Yarın');
  const ar = f('ar', 'EG'); // no case in Arabic script
  assert.equal(ar.relative(at(24), NOW, 'start'), ar.relative(at(24), NOW, 'middle'));
  const za = createFormatters(pack('en'), regions, ZA, textOps, () => NOW);
  assert.equal(za.relative(at(3), NOW), 'in 3 h');
  assert.equal(za.relative(at(3), NOW, 'start'), 'In 3 h');
});

test('a chosen digit system: the language\'s native digits or ASCII, in numbers, dates and times', () => {
  const nf = (tag, digits) => new Intl.NumberFormat(`${tag}-u-nu-${digits}`);
  for (const [lang, region, digits] of [['ar', 'EG', 'latn'], ['ar', 'MA', 'arab'], ['fa', 'IR', 'latn'], ['hi', 'IN', 'deva'], ['bn', 'BD', 'latn'], ['mr', 'IN', 'latn'], ['my', 'MM', 'latn'], ['ne', 'NP', 'latn'], ['ps', 'AF', 'latn']]) {
    const f = createFormatters(pack(lang), regions, prefsOf(lang, region, digits), textOps, () => NOW);
    const tag = `${lang}-${region}`;
    const space = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
    assert.equal(space(f.number(1234567.891)), space(nf(tag, digits).format(1234567.891)), `${tag} ${digits} number`);
    assert.equal(f.digits('0123456789'), [...Array(10).keys()].map((n) => nf(tag, digits).format(n)).join(''), `${tag} ${digits} digits`);
    const d = new Date('2026-10-09T18:05:00Z');
    const intlDate = new Intl.DateTimeFormat(`${tag}-u-ca-gregory-nu-${digits}`, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(d);
    assert.equal(space(f.date(d, 'long')), space(intlDate), `${tag} ${digits} date`);
    const intlTime = new Intl.DateTimeFormat(`${tag}-u-nu-${digits}`, { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: 'UTC' }).format(d);
    assert.equal(space(f.time(d)), space(intlTime), `${tag} ${digits} time`);
    // A timer: the chosen digits, and here ":" between them, as in the time.
    const n = (x, min = 1) => new Intl.NumberFormat(`${tag}-u-nu-${digits}`, { useGrouping: false, minimumIntegerDigits: min }).format(x);
    assert.equal(f.timer(3723), `${n(1)}:${n(2, 2)}:${n(3, 2)}`, `${tag} ${digits} timer`);
    assert.equal(f.timer(42), `${n(0)}:${n(42, 2)}`, `${tag} ${digits} timer`);
  }
});

// Each value is worked out from CLDR 48 (cldr-numbers-full timeSeparator and digits), not recorded from the output.
test('the timer writes CLDR\'s time separator of the digit system in use, and its digits', () => {
  const timer = (lang, region, digits, seconds) => createFormatters(pack(lang), regions, prefsOf(lang, region, digits), textOps, () => NOW).timer(seconds);
  const cases = [
    ['fi', 'FI', 'latn', 42, '0.42'], // fi, da, id and si separate with "."
    ['fi', 'FI', 'latn', 3723, '1.02.03'],
    ['da', 'DK', 'latn', 600, '10.00'],
    ['id', 'ID', 'latn', 3723, '1.02.03'],
    ['si', 'LK', 'latn', 42, '0.42'],
    ['sr', 'RS', 'latn', 3723, '1:02:03'], // ":" as sr's time separator (its duration patterns write ".")
    ['ar', 'EG', 'arab', 3723, '١:٠٢:٠٣'],
    ['fa', 'IR', 'arabext', 42, '۰:۴۲'],
    ['ur', 'PK', 'latn', 42, '0:42'],
    ['ur', 'PK', 'arabext', 42, '۰\u066b۴۲'], // Urdu's arabext time separator is U+066B
    ['ur', 'IN', 'arabext', 3723, '۱\u066b۰۲\u066b۰۳'],
    ['hi', 'IN', 'deva', 90061, '२५:०१:०१'],
    ['bn', 'BD', 'beng', 42, '০:৪২'],
    ['zh-Hans', 'CN', 'hanidec', 3723, '一:〇二:〇三'],
    ['en', 'US', 'latn', 0, '0:00'],
    ['en', 'US', 'latn', 59.01, '1:00'],
  ];
  for (const [lang, region, digits, seconds, want] of cases) assert.equal(timer(lang, region, digits, seconds), want, `${lang}-${region} ${digits} ${seconds}`);
  // A digit system the pack does not carry reads as ASCII, with the latn separator.
  assert.equal(timer('fi', 'FI', 'thai', 42), '0.42');
});

test('a calendar day in relative() counts in days from the date on the wall clock of now, in any zone', () => {
  const ny = createFormatters(pack('en'), regions, prefsOf('en', 'US', 'latn', 'America/New_York', 'h12'), textOps, () => NOW);
  const noon = new Date('2026-10-09T16:00:00Z'); // 9 October, 12:00 in New York
  assert.equal(ny.relative('2026-10-10', noon), 'tomorrow');
  assert.equal(ny.relative('2026-10-09', noon), 'today');
  assert.equal(ny.relative('2026-10-08', noon), 'yesterday');
  assert.equal(ny.relative('2026-10-12', noon), 'in 3 days');
  assert.equal(ny.relative('2026-10-05', noon), '4 days ago');
  assert.equal(ny.relative(' 2026-10-10 ', noon), 'tomorrow');
  const late = new Date('2026-10-09T03:00:00Z'); // still 8 October, 23:00, in New York
  assert.equal(ny.relative('2026-10-09', late), 'tomorrow');
  const tokyo = createFormatters(pack('en'), regions, { ...ZA, timeZone: 'Asia/Tokyo' }, textOps, () => NOW);
  assert.equal(tokyo.relative('2026-10-10', new Date('2026-10-09T20:00:00Z')), 'today'); // 10 October, 05:00 in Tokyo
  const ru = createFormatters(pack('ru'), regions, prefsOf('ru', 'RU', 'latn', 'America/New_York'), textOps, () => NOW);
  assert.equal(ru.relative('2026-10-10', noon, 'standalone'), 'Завтра');
  assert.equal(ru.relative('2026-10-09', noon), 'сегодня');
  // An instant keeps today's thresholds; text that is no date at all is empty.
  assert.equal(ny.relative('2026-10-10T02:00:00Z', noon), 'in 10 hours');
  assert.equal(ny.relative('not a day', noon), '');
});

test('dates as Date, as a calendar day "YYYY-MM-DD" (any zone), and as an ISO instant', () => {
  const tokyo = createFormatters(pack('en'), regions, { ...ZA, timeZone: 'Asia/Tokyo' }, textOps, () => NOW);
  const la = createFormatters(pack('en'), regions, { ...ZA, timeZone: 'America/Los_Angeles' }, textOps, () => NOW);
  // A calendar day is that day in every zone.
  assert.equal(tokyo.date('2026-10-09', 'long'), 'Friday 9\u00a0October');
  assert.equal(la.date('2026-10-09', 'long'), 'Friday 9\u00a0October');
  // An instant is the wall clock of the zone.
  assert.equal(tokyo.date('2026-10-09T20:00:00Z', 'long'), 'Saturday 10\u00a0October');
  assert.equal(la.date(new Date('2026-10-09T03:00:00Z'), 'long'), 'Thursday 8\u00a0October');
  assert.equal(tokyo.time('2026-10-09T20:00:00Z'), '05:00');
});

test('zone cities for the IANA names phones report ("Asia/Kolkata"), through the aliases of zones.json', () => {
  // The core's table is the one tools/cldr.mjs writes into zones.json.
  assert.deepEqual({ ...ZONE_ALIASES }, zones.aliases);
  assert.equal(cldrZone('Asia/Kolkata'), 'Asia/Calcutta');
  assert.equal(cldrZone('Asia/Calcutta'), 'Asia/Calcutta');
  assert.equal(cldrZone('toString'), 'toString');
  const city = (lang, zone) => {
    const p = pack(lang);
    return createFormatters(p, regions, prefsOf(lang, p.region, 'latn'), textOps, () => NOW).zoneCity(zone);
  };
  const cases = [
    ['ru', 'Asia/Kolkata', 'Калькутта'],
    ['de', 'Asia/Kolkata', 'Kalkutta'],
    ['ja', 'Asia/Kolkata', 'コルカタ'],
    ['ar', 'Asia/Kolkata', 'كالكتا'],
    ['en', 'Asia/Kolkata', 'Kolkata'],
    ['ru', 'Europe/Kyiv', 'Киев'],
    ['uk', 'Europe/Kyiv', 'Київ'],
    ['de', 'Europe/Kyiv', 'Kiew'],
    ['en', 'Europe/Kyiv', 'Kyiv'],
    ['vi', 'Asia/Ho_Chi_Minh', 'TP Hồ Chí Minh'],
    ['de', 'Asia/Ho_Chi_Minh', 'Ho-Chi-Minh-Stadt'],
    ['ja', 'America/Nuuk', 'ヌーク'],
    ['hi', 'Asia/Kathmandu', city('hi', 'Asia/Katmandu')],
  ];
  for (const [lang, zone, want] of cases) {
    assert.notEqual(want, null, `${lang} ${zone}`);
    assert.equal(city(lang, zone), want, `${lang} ${zone}`);
  }
  // Every alias reads as its CLDR id, in every language; an id that is neither has no city.
  for (const l of localeList().filter((x) => !x.pseudo)) {
    const p = pack(l.code);
    const f = createFormatters(p, regions, prefsOf(l.code, p.region, 'latn'), textOps, () => NOW);
    for (const [name, id] of Object.entries(zones.aliases)) assert.equal(f.zoneCity(name), f.zoneCity(id), `${l.code} ${name}`);
    assert.equal(f.zoneCity('Mars/Olympus_Mons'), null, l.code);
  }
});
