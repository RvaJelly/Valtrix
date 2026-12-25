// Tests for localize.ts: push_render()'s answers worded in the person's language before they are sent
// (docs/worldwide/DESIGN.md 4.1, 7.2; PLAN.md V1). The answers are the database's own: supabase/tests/golden/
// push-render-i18n.json, which supabase/tests/release-c-push-calendar.sql holds to push_render() as it is, beside
// push-render.json, the words push_render() made before Release C. Needs the functions' packs first:
//   node i18n/tools/build.mjs --functions
//   node --test --experimental-strip-types --no-warnings supabase/functions/send-push/localize.test.ts
// Written with node:test and node:assert, which Deno also has.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { applePayload } from './apns.ts';
import { CAPTION_GRAPHEMES, clip, localize, PREVIEW_GRAPHEMES, type Loaders } from './localize.ts';
import { message, type Ready } from './send.ts';
import { compileText } from '../_shared/i18n/core/message.ts';
import { locales, packs, type Pack } from '../_shared/i18n/packs.ts';

type Result = Record<string, unknown> & { data?: Record<string, string>; i18n?: Record<string, unknown>; skip?: string };
type Case = { case: string; result: Result };
const read = (name: string): Case[] =>
  JSON.parse(readFileSync(new URL(`../../tests/golden/${name}`, import.meta.url), 'utf8')) as Case[];
const before = new Map(read('push-render.json').map((c) => [c.case, c.result]));
const after = read('push-render-i18n.json').filter((c) => !c.result.skip);
const one = (name: string) => {
  const c = after.find((x) => x.case === name);
  if (!c) throw new Error(`no case ${name}`);
  return c.result;
};
// An item as push_claim() hands it over, with the i18n object changed as a test needs.
const item = (r: Result, i18n: Record<string, unknown> = {}): Ready & { i18n?: unknown } =>
  ({ id: 7, ...r, i18n: { ...r.i18n, ...i18n } }) as unknown as Ready & { i18n?: unknown };
const sentAs = (name: string) => ({ id: 7, ...before.get(name) });

const CLOCK = () => new Date('2026-12-08T10:00:00Z');
const FSI = '⁨';
const PDI = '⁩';
const NNBSP = ' ';
const US_PHONE = { region: 'US', hourCycle: 'h12', firstDay: 7, digits: 'latn' };
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const graphemes = (s: string) => Array.from(segmenter.segment(s), (x) => x.segment);

// German, made here from the English pack and German CLDR (no translation is visible yet, so the build makes only
// English): a few keys in German, every other key English, as the build fills a language's gaps.
const en = (await packs.en()).default;
const de: Pack = structuredClone(en);
(de as { locale: string }).locale = 'de';
(de as { format: unknown }).format = JSON.parse(readFileSync(new URL('../../../i18n/data/cldr/de.json', import.meta.url), 'utf8'));
const GERMAN: Record<string, string> = {
  'server.push.title.newBooking': 'Neue Buchung',
  'server.push.booked.named': 'Neue Buchung von {name}: {when, date, medium} um {when, time, short}.',
  'server.push.title.sessionUpdated': 'Termin geändert',
  'server.push.session.changed.named': '{name} hat deinen Termin am {when, date, medium} um {when, time, short} geändert.',
  'server.push.series.new.named':
    '{name} hat dich ab {first, date, dayMonthShort} jeden {weekday, select, mon {Montag} tue {Dienstag} wed {Mittwoch} ' +
    'thu {Donnerstag} fri {Freitag} sat {Samstag} other {Sonntag}} um {first, time, short} eingetragen',
  'server.push.chat.newMessages': '{count, plural, one {# neue Nachricht} other {# neue Nachrichten}}',
  'server.push.chat.photoCaption': 'Foto: {caption}',
};
const messages = [...de.messages];
for (const [key, text] of Object.entries(GERMAN)) messages[de.keys!.indexOf(key)] = compileText(text);
(de as { messages: unknown }).messages = messages;
const withGerman: Loaders = { ...packs, de: async () => ({ default: de }) };

test('the build made the English pack with every server.push key', () => {
  assert.ok(locales.includes('en'));
  assert.ok(en.keys!.includes('server.push.booked.named'));
  assert.ok(en.keys!.includes('server.calendar.event.trainingWith'));
});

test('a null locale: exactly the golden English data, today\'s look, for every kind', async () => {
  assert.ok(after.length >= 60);
  for (const c of after) {
    assert.equal(c.result.i18n?.locale, null, c.case);
    const out = await localize(item(c.result), packs, CLOCK);
    assert.deepEqual(out, sentAs(c.case), c.case);
    assert.ok(!('i18n' in out), c.case);
  }
});

test('English with null formats, or today\'s look kept: the same golden words', async () => {
  for (const c of after) {
    for (const i18n of [
      { locale: 'en', device: null, account: null, country: 'ZA' },
      { locale: 'en', device: null, account: { region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', kept: true } },
      { locale: 'en', device: { region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' }, country: 'US' },
    ]) {
      assert.deepEqual(await localize(item(c.result, i18n), packs, CLOCK), sentAs(c.case), `${c.case} ${JSON.stringify(i18n)}`);
    }
  }
});

test('English with the formats an en-US phone sent: that phone\'s dates and times, the same English words', async () => {
  const words = async (name: string) => (await localize(item(one(name), { locale: 'en', device: US_PHONE }), packs, CLOCK)).data;
  assert.equal((await words('booked')).message, `${FSI}Sipho${PDI} booked Fri, Oct 9, 2099 at 7:00${NNBSP}AM.`);
  assert.equal((await words('booked.noName')).message, `A client booked Fri, Oct 9, 2099 at 7:00${NNBSP}AM.`);
  assert.equal((await words('requested')).message, `${FSI}أحمد${PDI} asked for Thu, Dec 31, 2099 at 6:30${NNBSP}PM. Approve or decline.`);
  assert.equal((await words('bookingDeclined')).message,
    `${FSI}Thandi${PDI} can’t do Sat, Oct 10, 2099 at 4:00${NNBSP}PM. Pick another time.`);
  assert.equal((await words('session.cancelled')).message, `${FSI}Thandi${PDI} cancelled your session on Sun, Jan 4, 2099 at 4:15${NNBSP}AM.`);
  assert.equal((await words('session.series')).message, `${FSI}Thandi${PDI} booked you in every Friday at 6:00${NNBSP}AM, from Oct 16, 2099.`);
  assert.equal((await words('session.series.noName')).message, `Your trainer booked you in every Monday at 5:30${NNBSP}PM, from Oct 12, 2099.`);
  assert.equal((await words('session.newMany')).message, `${FSI}Thandi${PDI} booked you in for 4 sessions, from Oct 16, 2099.`);
  assert.equal((await words('session.cancelledMany')).message, `${FSI}Thandi${PDI} cancelled 3 sessions, from Jan 4, 2099.`);
  // The account's formats count where the phone sent none, and the country where neither has a field.
  const byAccount = await localize(item(one('booked'), { locale: 'en', account: { hourCycle: 'h12' } }), packs, CLOCK);
  assert.equal(byAccount.data.message, `${FSI}Sipho${PDI} booked Fri 9 Oct 2099 at 7:00${NNBSP}am.`);
  const byCountry = await localize(item(one('booked'), { locale: 'en', country: 'US' }), packs, CLOCK);
  assert.equal(byCountry.data.message, `${FSI}Sipho${PDI} booked Fri, Oct 9, 2099 at 7:00${NNBSP}AM.`);
});

test('every sentence without a date: the catalogue\'s English is the database\'s, word for word', async () => {
  let compared = 0;
  for (const c of after) {
    const args = ((c.result.i18n?.message as [string, Record<string, unknown>]) ?? [])[1] ?? {};
    if ('when' in args || 'first' in args || c.case === 'message.quiet') continue;
    const out = await localize(item(c.result, { locale: 'en', device: US_PHONE }), packs, CLOCK);
    const plain = Object.fromEntries(Object.entries(out.data).map(([k, v]) => [k, v.replaceAll(FSI, '').replaceAll(PDI, '')]));
    assert.deepEqual(plain, before.get(c.case)!.data, c.case);
    compared++;
  }
  assert.ok(compared >= 45, `${compared} compared`);
});

test('another language through its pack: its words, its dates, its plurals; keys it lacks in English', async () => {
  const words = async (name: string) => (await localize(item(one(name), { locale: 'de' }), withGerman, CLOCK)).data;
  assert.deepEqual(await words('booked'), {
    ...before.get('booked')!.data,
    title: 'Neue Buchung',
    message: `Neue Buchung von ${FSI}Sipho${PDI}: Fr., 9. Okt. 2099 um 07:00.`,
  });
  assert.equal((await words('session.series')).message, `${FSI}Thandi${PDI} hat dich ab 16. Okt. jeden Freitag um 06:00 eingetragen`);
  const burst = await words('message.burst');
  assert.equal(burst.subtitle, '3 neue Nachrichten');
  assert.equal(burst.message, 'Be there in ten minutes', 'the chat message itself is never translated');
  assert.equal(burst.title, 'Mia van der Merwe', 'a name as the title stays as it is');
  assert.equal((await words('message.photoCaption')).message, `Foto: ${FSI}My form on the last set${PDI}`);
  assert.equal((await words('plan')).message, `${FSI}Thandi${PDI} updated your training plan.`, 'not translated yet: English');
  // German formats under the server rule: the country ZA's 24-hour clock unless the phone says otherwise.
  const us = await localize(item(one('booked'), { locale: 'de', device: US_PHONE }), withGerman, CLOCK);
  assert.equal(us.data.message, `Neue Buchung von ${FSI}Sipho${PDI}: Fr., 9. Okt. 2099 um 7:00${NNBSP}AM.`);
});

test('an unknown or hidden locale, or an unknown key: English, as the database wrote it', async () => {
  for (const locale of ['xx', 'en-XA', 'ar-XB', 'de', 'EN', '', 7]) {
    for (const name of ['booked', 'session.series', 'message.burst', 'call.video']) {
      assert.deepEqual(await localize(item(one(name), { locale }), packs, CLOCK), sentAs(name), `${String(locale)} ${name}`);
    }
  }
  const unknown = item(one('booked'), { locale: 'de', message: ['server.push.booked.later', {}] });
  assert.deepEqual(await localize(unknown, withGerman, CLOCK), sentAs('booked'));
  const bad = item(one('booked'), { locale: 'de', title: 'New booking' });
  assert.deepEqual(await localize(bad, withGerman, CLOCK), sentAs('booked'));
  const broken: Loaders = { de: () => Promise.reject(new Error('no file')) };
  assert.deepEqual(await localize(item(one('booked'), { locale: 'de' }), broken, CLOCK), sentAs('booked'));
  // An item from a database before Release C: no i18n at all.
  assert.deepEqual(await localize(sentAs('booked') as Ready, packs, CLOCK), sentAs('booked'));
});

test('an iPhone notification through applePayload carries the translated title and body', async () => {
  const r = one('session.changed');
  assert.equal(r.platform, 'ios');
  const out = await localize(item(r, { locale: 'de' }), withGerman, CLOCK);
  const p = applePayload(out);
  assert.ok('json' in p);
  const sent = JSON.parse(p.json);
  assert.equal(sent.aps.alert.title, 'Termin geändert');
  assert.equal(sent.aps.alert.body, `${FSI}Thandi${PDI} hat deinen Termin am Fr., 9. Okt. 2099 um 07:00 geändert.`);
  assert.equal(sent.body.kind, 'session');
});

test('i18n is gone from what is sent, to Firebase and to Apple', async () => {
  for (const c of after) {
    for (const i18n of [{}, { locale: 'de' }, { locale: 'en', device: US_PHONE }, { locale: 'xx' }]) {
      const out = await localize(item(c.result, i18n), withGerman, CLOCK);
      assert.ok(!('i18n' in out), c.case);
      const firebase = JSON.stringify(message(out));
      assert.ok(!firebase.includes('i18n') && !firebase.includes('server.push.'), c.case);
      const apple = applePayload(out);
      if ('json' in apple) assert.ok(!apple.json.includes('i18n') && !apple.json.includes('server.push.'), c.case);
    }
  }
});

test('a chat preview is cut at 300 graphemes, never inside one', async () => {
  // The text cut inside a pair of emoji by today's SQL: in German, whole.
  const quiet = one('message.quiet');
  assert.ok((before.get('message.quiet')!.data!.message as string).endsWith('👍…'));
  const out = await localize(item(quiet, { locale: 'de' }), withGerman, CLOCK);
  assert.equal(out.data.message, 'a'.repeat(298) + '👍🏽…');
  assert.equal(graphemes(out.data.message).length, PREVIEW_GRAPHEMES);
  // Clusters of many code points: a family, a flag, a Devanagari conjunct, a letter with two marks.
  const units = ['👨‍👩‍👧‍👦', '🇿🇦', 'क्षि', 'ệ́', 'x'];
  const long = Array.from({ length: 400 }, (_, i) => units[i % units.length]).join('');
  const text = await localize(item(one('message.text'), { locale: 'de', message: ['server.push.chat.text', { text: long }] }), withGerman, CLOCK);
  const g = graphemes(text.data.message);
  assert.equal(g.length, PREVIEW_GRAPHEMES);
  assert.equal(g.at(-1), '…');
  assert.deepEqual(g.slice(0, -1), graphemes(long).slice(0, PREVIEW_GRAPHEMES - 1));
  // A caption at 280, inside its sentence.
  const caption = await localize(item(one('message.photoCaption'), { locale: 'de', message: ['server.push.chat.photoCaption', { caption: long }] }), withGerman, CLOCK);
  assert.equal(graphemes(caption.data.message.slice('Foto: '.length + 1, -1)).length, CAPTION_GRAPHEMES);
  // As push_clip(): on one line, and nothing cut when it fits.
  assert.equal(clip('  Be there in \t ten\nminutes ', 300), 'Be there in ten minutes');
  assert.equal(clip('x'.repeat(300), 300), 'x'.repeat(300));
  assert.equal(clip('x'.repeat(301), 300), 'x'.repeat(299) + '…');
  assert.equal(clip('x'.repeat(298) + ' yz', 300), 'x'.repeat(298) + '…');
});
