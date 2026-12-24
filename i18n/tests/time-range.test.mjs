// {from, timeRange, to} (PLAN M4a): one message argument that writes the time from one instant to another as the
// formatters' timeRange does (CLDR's interval), through every step that reads arguments: the parser, the types, the
// structural checks of a translation, the renderer with its isolation in a right-to-left line, keys.ts and the
// pseudo-locales.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FSI, LRI, LRM, PDI, RLM } from '../core/bidi.ts';
import { createFormatters } from '../core/format/index.ts';
import { serverPrefs } from '../core/format/server.ts';
import { argProblems, compileText, describe, MessageError, parse } from '../core/message.ts';
import { pluralCategory } from '../core/plural.ts';
import { renderRich, renderText } from '../core/render.ts';
import { loadAll } from '../tools/lib/catalog.mjs';
import { argTypes } from '../tools/lib/codegen.mjs';
import { prunePack } from '../tools/lib/prune.mjs';
import { structuralProblems } from '../tools/lib/shape.mjs';
import { I18N_DIR } from '../tools/lib/util.mjs';
import { arXB, enXA } from '../tools/pseudo.mjs';
import { pack, regions, textOps } from './fixtures/cldr/helpers.mjs';

const MSG = 'Booked {from, timeRange, to}.';
const FROM = '2026-10-19T08:00:00Z';
const TO = '2026-10-19T09:00:00Z';
const AFTERNOON = '2026-10-19T12:30:00Z';

// The real formatters of a language, on a clock in Johannesburg (UTC+2): 10:00 to 11:00.
function envOf(locale, { hourCycle = 'h23', region = 'ZA', digits = 'latn', formats = locale, rtl = false } = {}) {
  const prefs = { locale: formats, region, hourCycle, firstDay: 1, digits, timeZone: 'Africa/Johannesburg' };
  return { locale, rtl, plural: pluralCategory, formatters: createFormatters(pack(formats), regions, prefs, textOps), now: () => new Date(FROM) };
}

test('parse and compile: the start, the kind, then the argument it ends at', () => {
  assert.deepEqual(parse('{from, timeRange, to}'), [{ type: 'timeRange', name: 'from', end: 'to', at: 0 }]);
  assert.deepEqual(parse('{ from ,timeRange , to }')[0].end, 'to');
  assert.deepEqual(compileText(MSG), ['Booked ', [8, 'from', 'to'], '.']);
});

test('a range without its end, with a bad one, with the start again or with a style is refused', () => {
  for (const [text, re] of [
    ['{from, timeRange}', /needs the argument it ends at/],
    ['{from, timeRange, }', /not an argument name/],
    ['{from, timeRange, {to}}', /not an argument name/],
    ['{from, timeRange, to, short}', /not an argument name/],
    ['{from, timeRange, from}', /starts and ends at "from"/],
    ['{from, timeRange, to', /ended/],
    ['{from, timerange, to}', /not supported/],
  ]) {
    assert.throws(() => parse(text), (e) => e instanceof MessageError && re.test(e.message) && typeof e.offset === 'number', text);
  }
});

test('both ends are dates: in the checks, and in keys.ts', () => {
  const nodes = parse(MSG);
  assert.deepEqual([...describe(nodes).args.keys()], ['from', 'to']);
  assert.deepEqual(argProblems(describe(nodes), {}), []);
  assert.deepEqual([...argTypes({}, nodes).props], [['from', 'Date | string'], ['to', 'Date | string']]);
  // A date may show its day beside the range; a text or a number may not be an end.
  assert.deepEqual(argProblems(describe(parse('{from, date, long}, {from, timeRange, to}')), {}), []);
  assert.match(argProblems(describe(parse('{from, timeRange, to} {to}')), {})[0], /"to" is used both as time and text/);
  assert.match(argProblems(describe(nodes), { to: 'name' })[0], /name argument "to" is used as a date/);
});

test('a translation keeps both ends: as the range, or as two times; never one of them', () => {
  const en = parse(MSG);
  const codes = (text) => structuralProblems(en, parse(text)).map((p) => p.message);
  assert.deepEqual(codes('Bespreek {from, timeRange, to}.'), []);
  assert.deepEqual(codes('Kusuka ngo-{from, time} kuya ku-{to, time}.'), []);
  assert.deepEqual(codes('Bespreek {from, time}.'), ['argument {to} is missing']);
  assert.deepEqual(codes('Bespreek {from, timeRange, end}.'), ['argument {end} is not in the English', 'argument {to} is missing']);
});

test('a translation whose range has its ends swapped is an error, anywhere in the message', () => {
  const en = parse('<b>{day, date, long}</b> {who, select, a {{from, timeRange, to}} other {{from, timeRange, to} {other, timeRange, to}}}');
  const found = (text) => structuralProblems(en, parse(text)).filter((p) => /swapped/.test(p.message));
  const swapped = '{day, date} <b>{who, select, a {{from, timeRange, to}} other {{to, timeRange, from} {other, timeRange, to}}}</b>';
  assert.deepEqual(found(swapped), [
    { code: 'args', message: 'the ends of the time range are swapped: {to, timeRange, from} instead of {from, timeRange, to}' },
  ]);
  assert.equal(structuralProblems(en, parse(swapped)).length, 1, 'nothing else is wrong with it');
  assert.deepEqual(found('{day, date} <b>{who, select, a {{from, timeRange, to}} other {{other, timeRange, to} {from, timeRange, to}}}</b>'), []);
  assert.deepEqual(structuralProblems(parse(MSG), parse('{to, timeRange, from}')).map((p) => p.code), ['args']);
});

test('a functions pack pruned for a message with a range keeps what the range reads (PLAN M4c)', () => {
  const messages = [compileText(MSG)];
  const args = [argTypes({}, parse(MSG)).props].map((m) => new Map([...m].map(([name]) => [name, { type: 'date' }])));
  for (const code of ['en', 'de', 'ar', 'ja', 'zu']) {
    const whole = pack(code);
    const pr = prunePack({ pack: whole, locale: code, dir: 'ltr', messages, args, regions, text: textOps, createFormatters, plural: pluralCategory, serverPrefs });
    assert.equal(pr.pruned, true, `${code}: ${pr.reason}`);
    assert.deepEqual(pr.pack.ranges, whole.ranges, `${code}: the interval patterns`);
    assert.ok(pr.dropped.includes('months'), `${code}: a time needs no month names`);
    for (const region of ['ZA', 'US', 'GB', whole.region]) {
      for (const hourCycle of ['h23', 'h12']) {
        const prefs = { locale: code, region, hourCycle, firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' };
        for (const [from, to] of [[FROM, TO], [FROM, AFTERNOON], ['2026-10-19T22:00:00Z', '2026-10-20T05:00:00Z']]) {
          const show = (p) => renderText(messages[0], { from, to }, { locale: code, rtl: false, plural: pluralCategory, formatters: createFormatters(p, regions, prefs, textOps), now: () => new Date(FROM), midnight: 'midnight' });
          assert.notEqual(show(whole), 'Booked .');
          assert.equal(show(pr.pack), show(whole), `${code} ${region} ${hourCycle} ${from}`);
        }
      }
    }
  }
});

test('the range is what the formatters write, as strings or Dates; nothing without both ends', () => {
  const c = compileText(MSG);
  const e = envOf('en');
  assert.equal(renderText(c, { from: FROM, to: TO }, e), 'Booked 10:00–11:00.');
  const h12 = envOf('en', { hourCycle: 'h12' });
  for (const to of [TO, AFTERNOON]) {
    const range = h12.formatters.timeRange(new Date(FROM), new Date(to));
    assert.equal(renderText(c, { from: new Date(FROM), to: new Date(to) }, h12), `Booked ${range}.`);
  }
  // One "am" for both, as the session rows write it, and one each across noon.
  const spaces = (s) => s.replace(/[\u2009\u202f\u00a0]/g, ' ');
  assert.equal(spaces(renderText(c, { from: FROM, to: TO }, h12)), 'Booked 10:00 – 11:00 am.');
  assert.equal(spaces(renderText(c, { from: FROM, to: AFTERNOON }, h12)), 'Booked 10:00 am – 2:30 pm.');
  for (const values of [{}, { from: FROM }, { to: TO }, { from: FROM, to: '' }, { from: new Date(NaN), to: TO }]) {
    assert.equal(renderText(c, values, e), 'Booked .');
    assert.equal(renderText(c, values, { ...e, rtl: true }), 'Booked .', 'no marks around nothing');
  }
});

test('in a right-to-left language the range is one isolated unit, in t and <T>; t.plain adds no marks', () => {
  const c = compileText('<b>{from, timeRange, to}</b>');
  const values = { from: FROM, to: TO };
  for (const locale of ['ar', 'he', 'fa', 'ur']) {
    for (const hourCycle of ['h23', 'h12']) {
      const e = envOf(locale, { rtl: true, hourCycle });
      const range = e.formatters.timeRange(FROM, TO);
      assert.ok(range.length > 0);
      assert.equal(renderText(c, values, e), FSI + range + PDI, `${locale} ${hourCycle}`);
      assert.deepEqual(renderRich(c, values, e), [{ tag: 'b', children: [FSI + range + PDI] }]);
      const plain = renderText(c, values, e, 'plain');
      assert.equal(plain, range);
      // The same marks as a range passed as text, as the session rows' sentences do.
      assert.equal(renderText(compileText('{range}'), { range }, e), FSI + range + PDI);
    }
  }
  assert.ok(!renderText(c, values, envOf('en')).includes(FSI), 'a left-to-right line needs none');
});

test('pseudo-locales: ar-XB holds the whole range in one LRI ... PDI, en-XA keeps the argument', () => {
  assert.deepEqual(arXB(compileText('{from, timeRange, to}')), [RLM + LRI, [8, 'from', 'to'], PDI]);
  assert.ok(enXA(compileText(MSG)).some((p) => Array.isArray(p) && p[0] === 8 && p[1] === 'from' && p[2] === 'to'));
  const e = envOf('ar-XB', { formats: 'en', rtl: true });
  const shown = renderText(arXB(compileText(MSG)), { from: FROM, to: TO }, e);
  assert.ok(shown.includes(`${LRI}${FSI}10:00–11:00${PDI}${PDI}`), JSON.stringify(shown));
  assert.ok(!shown.includes(LRM));
});

test('the four messages that show a time from its start to its end use the range, and their notes say how', () => {
  const { en } = loadAll(I18N_DIR);
  for (const key of ['client.home.next.spoken', 'client.home.waiting.when', 'client.workouts.plan.request.title', 'client.workouts.plan.request.spoken']) {
    const e = en.get(key);
    assert.match(e.text, /\{from, timeRange, to\}/, key);
    assert.doesNotMatch(e.text, /\{(from|to), time[,}]/, key);
    assert.match(e.note, /\{from, timeRange, to\}/, key);
  }
  // No message puts a dash of its own between two times.
  for (const [key, e] of en) assert.doesNotMatch(e.text, /, time(, short)?\}\s*[–-]\s*\{\w+, time/, key);
});
