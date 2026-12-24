// "midnight" for 00:00 on an English 12-hour clock (DESIGN 4.3, PLAN M4c): a message's time argument and its time range
// write it as the apps' time24() and timeRange() do (apps/*/src/lib/format.ts), in t, t.plain and <T>, and in the
// functions, whose packs hold server messages only. Every other clock and language shows the time in figures.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFormatters } from '../core/format/index.ts';
import { createI18n, MIDNIGHT, MIDNIGHT_KEY } from '../core/index.ts';
import { compileText } from '../core/message.ts';
import { pluralCategory } from '../core/plural.ts';
import { loadAll } from '../tools/lib/catalog.mjs';
import { I18N_DIR } from '../tools/lib/util.mjs';
import { pack, regions, spaces as nbspaces, textOps } from './fixtures/cldr/helpers.mjs';

const spaces = (s) => nbspaces(s).replace(/\u2009/g, ' ');
const at = (day, time) => new Date(`2026-10-${day}T${time}:00+02:00`);
const MIDNIGHT_9 = at('09', '00:00');
const MIDNIGHT_10 = at('10', '00:00');
const SEVEN = at('09', '07:00');
const TEN_PM = at('09', '22:00');

const TEXTS = { 'x.time': 'Starts at {at, time, short}.', 'x.range': 'Booked {from, timeRange, to}.', 'x.tag': '<b>{at, time}</b>' };
const prefsOf = (locale, over = {}) => ({ locale, region: 'ZA', hourCycle: 'h12', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg', ...over });

// createI18n as the apps make it; `word` false leaves the message out of the bundle, as in the functions' packs.
function i18n(locale, over = {}, { word = 'midnight', formats = locale } = {}) {
  const texts = word === false ? TEXTS : { ...TEXTS, [MIDNIGHT_KEY]: word };
  const keys = Object.keys(texts);
  const bundle = { v: 1, locale, dir: 'ltr', hash: 'h', keys, messages: keys.map((k) => compileText(texts[k])) };
  const formatters = createFormatters(pack(formats), regions, prefsOf(locale, over), textOps);
  return createI18n({ locale, bundle, plural: pluralCategory, formatters });
}

test('a time argument: "midnight" for 00:00 on an English 12-hour clock, every other time in figures', () => {
  const t = i18n('en');
  assert.equal(t.t('x.time', { at: MIDNIGHT_9 }), 'Starts at midnight.');
  assert.equal(t.t('x.time', { at: MIDNIGHT_9.toISOString() }), 'Starts at midnight.');
  assert.equal(t.plain('x.time', { at: MIDNIGHT_9 }), 'Starts at midnight.');
  assert.deepEqual(t.parts('x.tag', { at: MIDNIGHT_9 }), [{ tag: 'b', children: ['midnight'] }]);
  assert.equal(spaces(t.t('x.time', { at: at('09', '00:01') })), 'Starts at 12:01 am.');
  assert.equal(spaces(t.t('x.time', { at: at('09', '12:00') })), 'Starts at 12:00 pm.');
  // Midnight on the clock shown, not on another zone's.
  const ny = i18n('en', { region: 'US', timeZone: 'America/New_York' });
  assert.equal(spaces(ny.t('x.time', { at: MIDNIGHT_9 })), 'Starts at 6:00 PM.');
  assert.equal(ny.t('x.time', { at: '2026-10-09T04:00:00Z' }), 'Starts at midnight.');
});

test('a range argument: an end at 00:00 says so, with each end in full', () => {
  const t = i18n('en');
  const range = (from, to, i = t) => i.t('x.range', { from, to });
  // The bytes of the apps' timeRange() (apps/*/tests/format-locales.test.ts).
  assert.equal(range(MIDNIGHT_9, SEVEN), 'Booked midnight\u2009–\u20097:00\u202fam.');
  assert.equal(range(TEN_PM, MIDNIGHT_10), 'Booked 10:00\u202fpm\u2009–\u2009midnight.');
  assert.equal(spaces(range(SEVEN, at('09', '08:00'))), 'Booked 7:00 – 8:00 am.', 'no end at midnight: CLDR’s interval');
  assert.equal(range(MIDNIGHT_9, MIDNIGHT_10), 'Booked midnight.', 'the same time twice shows once, as any other');
  assert.equal(t.plain('x.range', { from: MIDNIGHT_9, to: SEVEN }), 'Booked midnight\u2009–\u20097:00\u202fam.');
});

test('the mark beside "midnight" is the one a range across noon has, in every English region', () => {
  for (const region of Object.keys(regions.regions)) {
    const f = createFormatters(pack('en'), regions, prefsOf('en', { region }), textOps);
    // As rangeMark() in apps/*/src/lib/format.ts finds it: the middle of the range from 1 am to 1 pm.
    const [am, pm] = [at('09', '01:00'), at('09', '13:00')];
    const both = f.timeRange(am, pm);
    const mark = both.slice(f.time(am).length, both.length - f.time(pm).length);
    assert.equal(f.timeRange(MIDNIGHT_9, SEVEN, 'midnight'), `midnight${mark}${f.time(SEVEN)}`, region);
    assert.equal(f.timeRange(TEN_PM, MIDNIGHT_10, 'midnight'), `${f.time(TEN_PM)}${mark}midnight`, region);
  }
});

test('figures on a 24-hour clock, in every other language, and where no word is given', () => {
  assert.equal(i18n('en', { hourCycle: 'h23' }).t('x.time', { at: MIDNIGHT_9 }), 'Starts at 00:00.');
  assert.equal(i18n('en', { hourCycle: 'h23' }).t('x.range', { from: MIDNIGHT_9, to: SEVEN }), 'Booked 00:00–07:00.');
  for (const locale of ['de', 'zu', 'ar', 'es', 'ja']) {
    const t = i18n(locale);
    const f = createFormatters(pack(locale), regions, prefsOf(locale), textOps);
    assert.equal(t.plain('x.time', { at: MIDNIGHT_9 }), `Starts at ${f.time(MIDNIGHT_9)}.`, locale);
    assert.equal(t.plain('x.range', { from: MIDNIGHT_9, to: SEVEN }), `Booked ${f.timeRange(MIDNIGHT_9, SEVEN)}.`, locale);
    assert.ok(!t.plain('x.time', { at: MIDNIGHT_9 }).includes('midnight'), locale);
  }
  const f = createFormatters(pack('en'), regions, prefsOf('en'), textOps);
  assert.equal(spaces(f.time(MIDNIGHT_9)), '12:00 am', 'the formatters alone, as time24() calls them');
  assert.equal(spaces(f.timeRange(MIDNIGHT_9, SEVEN)), '12:00 – 7:00 am');
});

test('the word is the message format.app.time.midnight; a pack without that message says the same', () => {
  const entry = loadAll(I18N_DIR).en.get(MIDNIGHT_KEY);
  assert.equal(entry.text, MIDNIGHT);
  assert.equal(entry.translate, false, 'English only');
  assert.equal(i18n('en', {}, { word: 'the stroke of twelve' }).t('x.time', { at: MIDNIGHT_9 }), 'Starts at the stroke of twelve.');
  assert.equal(i18n('en', {}, { word: false }).t('x.time', { at: MIDNIGHT_9 }), 'Starts at midnight.');
});
