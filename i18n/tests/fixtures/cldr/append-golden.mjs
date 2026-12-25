// Adds to golden.json the vectors of the two date styles PLAN M4c brought, after the 803 that record-golden.mjs wrote,
// which keep their ids. record-golden.mjs ran the apps' own code from before Release C, which is gone (lib/format.ts
// asks the core now), so it cannot run again; what that code wrote is in its vectors, and these are made from them.
// Running this again writes the same file:
//
//   node i18n/tests/fixtures/cldr/append-golden.mjs
//
//   dayMonthYear         English in ZA: the recorded longDate with its year ("Friday 9 October 2026") without its
//                        weekday, the date the version of the Terms had ("13 October 2026").
//   dayMonthShortOrYear  English in ZA: the recorded dayMonthShort, and in another year the recorded shortDate with its
//                        year ("Fri 1 Jan 2027") without its weekday, as push_day() writes a day ("8 Jan 2027").
//
// The other locales are from Node's Intl (CLDR 48), as in record-golden.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { I18N, requireCldr48 } from './helpers.mjs';

requireCldr48();
const RECORDED = 803;
const FILE = path.join(I18N, 'tests', 'fixtures', 'cldr', 'golden.json');
const golden = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const vectors = golden.vectors.slice(0, RECORDED);
const add = (v) => vectors.push({ id: `${v.prefs}-${vectors.length + 1}`, ...v });
const noWeekday = (text) => text.slice(text.indexOf(' ') + 1);

const recorded = vectors.filter((v) => v.prefs === 'ZA' && v.call === 'date');
const like = (v, style, expected) => add({ prefs: v.prefs, from: v.from, now: v.now, call: 'date', args: [v.args[0], style], expected, match: 'exact' });
for (const v of recorded.filter((x) => x.args[1] === 'full')) like(v, 'dayMonthYear', noWeekday(v.expected));
for (const v of recorded.filter((x) => x.args[1] === 'medium')) {
  if (/\u00a0\d{4}$/.test(v.expected)) like(v, 'dayMonthShortOrYear', noWeekday(v.expected));
  else {
    const short = recorded.find((x) => x.args[1] === 'dayMonthShort' && JSON.stringify(x.args[0]) === JSON.stringify(v.args[0]));
    like(short, 'dayMonthShortOrYear', short.expected);
  }
}

const NOW = '2026-10-09T08:00:00.000Z';
const LATE = '2026-10-09T21:45:00.000Z';
const NEXT_YEAR = '2027-01-08T10:00:00.000Z';
for (const key of ['de-DE', 'en-US', 'fr-FR', 'ar-EG', 'fa-IR', 'hi-IN-deva', 'ja-JP', 'ru-RU', 'pt-BR', 'zu-ZA']) {
  const p = golden.prefs[key];
  const tag = `${p.locale === 'pt-BR' ? 'pt' : p.locale}-${p.region}-u-ca-gregory-nu-${p.digits}`;
  const intl = (iso, style, options) =>
    add({
      prefs: key,
      from: `Node ${process.version} Intl (CLDR ${process.versions.cldr})`,
      now: NOW,
      call: 'date',
      args: [{ date: iso }, style],
      expected: new Intl.DateTimeFormat(tag, { ...options, timeZone: p.timeZone }).format(new Date(iso)),
      match: 'spaces',
    });
  intl(LATE, 'dayMonthYear', { day: 'numeric', month: 'long', year: 'numeric' });
  intl(LATE, 'dayMonthShortOrYear', { day: 'numeric', month: 'short' });
  intl(NEXT_YEAR, 'dayMonthShortOrYear', { day: 'numeric', month: 'short', year: 'numeric' });
}

// One vector a line, as record-golden.mjs writes them.
const head = JSON.stringify({ ...golden, vectors: [] }, null, 1).replace(/\n "vectors": \[\]\n\}$/, '');
fs.writeFileSync(FILE, `${head}\n "vectors": [\n${vectors.map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n ]\n}\n`);
console.log(`append-golden: ${vectors.length - RECORDED} vectors after the ${RECORDED} recorded`);
