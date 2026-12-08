// Tests for feed.ts: the calendar link's .ics file, worded from calendar_feed_v2()'s facts in the owner's language
// (docs/worldwide/DESIGN.md 7.4; PLAN.md V1), today's words in English, and calendar_feed() where the database has
// no calendar_feed_v2() yet (PGRST202). supabase/tests/release-c-push-calendar.sql holds the facts to what
// calendar_feed() words for the same sessions. Needs the functions' packs first:
//   node i18n/tools/build.mjs --functions
//   node --test --experimental-strip-types --no-warnings supabase/functions/calendar-feed/feed.test.ts
// Written with node:test and node:assert, which Deno also has.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { handle, wordFeed, type FactEvent, type Facts, type Feed, type Loaders } from './feed.ts';
import { compileText } from '../_shared/i18n/core/message.ts';
import { packs, type Pack } from '../_shared/i18n/packs.ts';

const TOKEN = 'ab'.repeat(32);
const ENV = { rest: 'https://db.example/rest/v1', key: 'service-key' };
const URL_OF = `https://fn.example/functions/v1/calendar-feed/${TOKEN}.ics`;

const at = (day: number, hour: number) => `2099-10-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00+02:00`;
const fact = (id: number, e: Partial<FactEvent>): FactEvent => ({
  id: `0b150000-0000-4000-8000-${String(id).padStart(12, '0')}`,
  starts_at: at(10 + id, 7),
  minutes: 60,
  as: 'trainer',
  client_first: null,
  client_initial: null,
  title: null,
  trainer_first: null,
  business_name: null,
  online: false,
  location: null,
  updated_at: '2099-09-01T08:00:00+02:00',
  ...e,
});

// A trainer's calendar and a client's: every way calendar_feed() words an event
// (20261011120000_round3.sql:3089,3096-3108), with the words it writes for each.
const TRAINER: FactEvent[] = [
  fact(1, { client_first: 'Sipho', client_initial: 'D' }),
  fact(2, { client_first: 'Mia', client_initial: 'v', online: true, location: 'Park' }),
  fact(3, { client_first: 'Ayesha' }),
  fact(4, { client_first: '  Lerato ', client_initial: 'M' }),
  fact(5, { client_first: 'Bongani  ' }),
  fact(6, { title: 'Admin', location: 'Office' }),
  fact(7, {}),
  fact(8, { title: '', online: true }),
  fact(9, { client_first: 'Zoë; the, \\one', client_initial: 'É', location: 'Gym A, Room 2' }),
];
const TRAINER_WORDS: [string, string | null][] = [
  ['Sipho D.', null],
  ['Mia v.', 'Video call in Voltrix'],
  ['Ayesha', null],
  ['Lerato  M.', null],
  ['Bongani', null],
  ['Admin', 'Office'],
  ['Busy', null],
  ['', 'Video call in Voltrix'],
  ['Zoë; the, \\one É.', 'Gym A, Room 2'],
];
const CLIENT: FactEvent[] = [
  fact(1, { as: 'client', trainer_first: 'Thandi' }),
  fact(2, { as: 'client', trainer_first: 'Thandi', business_name: 'Peak Fitness', online: true }),
  fact(3, { as: 'client', business_name: 'Peak Fitness', location: '12 Main Rd' }),
  fact(4, { as: 'client' }),
  fact(5, { as: 'client', business_name: '' }),
];
const CLIENT_WORDS: [string, string | null][] = [
  ['Training with Thandi', null],
  ['Training with Thandi', 'Video call in Voltrix'],
  ['Training with Peak Fitness', '12 Main Rd'],
  ['Training with your trainer', null],
  ['Training with ', null],
];

const facts = (app: 'coach' | 'client', events: FactEvent[], more: Partial<Facts> = {}): Facts => ({
  app,
  locale: null,
  formats: null,
  country: 'ZA',
  time_zone: 'Africa/Johannesburg',
  events,
  ...more,
});
// calendar_feed()'s answer for the same sessions: its own words.
const today = (app: 'coach' | 'client', events: FactEvent[], words: [string, string | null][]): Feed => ({
  name: app === 'coach' ? 'Voltrix Coach' : 'Voltrix',
  time_zone: 'Africa/Johannesburg',
  events: events.map((e, n) => ({
    id: e.id,
    starts_at: e.starts_at,
    minutes: e.minutes,
    summary: words[n][0],
    location: words[n][1],
    updated_at: e.updated_at,
  })),
});

// A PostgREST stand-in: answers each rpc from `answers` (a value, or [status, body]) and keeps the calls.
function rest(answers: Record<string, unknown>) {
  const calls: { fn: string; body: unknown; headers: Record<string, string> }[] = [];
  const fetchFn = (async (url: string | URL, init?: RequestInit) => {
    const fn = String(url).slice(`${ENV.rest}/rpc/`.length);
    calls.push({ fn, body: JSON.parse(String(init?.body)), headers: init?.headers as Record<string, string> });
    if (!(fn in answers)) return new Response(JSON.stringify({ code: 'PGRST202', message: 'no such function' }), { status: 404 });
    const a = answers[fn];
    if (Array.isArray(a)) return new Response(JSON.stringify(a[1]), { status: a[0] as number });
    return new Response(JSON.stringify(a), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { fetchFn, calls };
}
const get = (headers: Record<string, string> = {}) => new Request(URL_OF, { headers });

// German, made here from the English pack and German CLDR (no translation is visible yet, so the build makes only
// English): the calendar's keys in German, every other key English.
const en = (await packs.en()).default;
const de: Pack = structuredClone(en);
(de as { locale: string }).locale = 'de';
(de as { format: unknown }).format = JSON.parse(readFileSync(new URL('../../../i18n/data/cldr/de.json', import.meta.url), 'utf8'));
const GERMAN: Record<string, string> = {
  'server.calendar.name': '{app, select, coach {Voltrix Coach} other {Voltrix}}',
  'server.calendar.event.busy': 'Belegt',
  'server.calendar.event.trainingWith': 'Training mit {name}',
  'server.calendar.event.trainingWithNoName': 'Training mit deinem Trainer',
  'server.calendar.event.online': 'Videoanruf in Voltrix',
};
const messages = [...de.messages];
for (const [key, text] of Object.entries(GERMAN)) messages[de.keys!.indexOf(key)] = compileText(text);
(de as { messages: unknown }).messages = messages;
const withGerman: Loaders = { ...packs, de: async () => ({ default: de }) };

test('English: calendar_feed()\'s words for every kind of event, and the calendar\'s name', async () => {
  const coach = await wordFeed(facts('coach', TRAINER));
  assert.deepEqual(coach, today('coach', TRAINER, TRAINER_WORDS));
  const client = await wordFeed(facts('client', CLIENT));
  assert.deepEqual(client, today('client', CLIENT, CLIENT_WORDS));
  // No isolation marks: the words leave the app (DESIGN 1.7).
  assert.ok(![...coach.events, ...client.events].some((e) => /[⁦-⁩]/.test(e.summary)));
});

test('feed.ts in English writes today\'s calendar text: the same file from the facts as from calendar_feed()', async () => {
  for (const [app, events, words] of [
    ['coach', TRAINER, TRAINER_WORDS],
    ['client', CLIENT, CLIENT_WORDS],
  ] as const) {
    const now = rest({ calendar_feed: today(app, events, words) });
    const old = await handle(get(), ENV, now.fetchFn);
    for (const more of [
      {},
      { locale: 'en' },
      { locale: 'en', formats: { region: 'US', hourCycle: 'h12', firstDay: 7, digits: 'latn' }, country: 'US' },
      { locale: 'af' }, // not a language this build shows: English
      { locale: 'xx-unknown' },
    ]) {
      const v2 = rest({ calendar_feed_v2: facts(app, events, more) });
      const res = await handle(get(), ENV, v2.fetchFn);
      assert.equal(res.status, 200);
      assert.deepEqual(v2.calls.map((c) => c.fn), ['calendar_feed_v2']);
      assert.deepEqual(v2.calls[0].body, { p_token: TOKEN });
      assert.equal(await res.clone().text(), await old.clone().text(), `${app} ${JSON.stringify(more)}`);
      assert.deepEqual([...res.headers], [...old.headers]);
    }
  }
  const res = await handle(get(), ENV, rest({ calendar_feed_v2: facts('coach', TRAINER) }).fetchFn);
  const body = await res.text();
  assert.match(res.headers.get('content-disposition')!, /filename="voltrix-coach\.ics"/);
  assert.ok(body.includes('\r\nX-WR-CALNAME:Voltrix Coach\r\n'));
  assert.ok(body.includes('\r\nSUMMARY:Sipho D.\r\nSTATUS:CONFIRMED\r\n'));
  assert.ok(body.includes('\r\nSUMMARY:Mia v.\r\nLOCATION:Video call in Voltrix\r\n'));
  assert.ok(body.includes('\r\nSUMMARY:Zoë\\; the\\, \\\\one É.\r\nLOCATION:Gym A\\, Room 2\r\n'));
  assert.ok(body.includes('\r\nSUMMARY:Busy\r\n'));
  const client = await handle(get(), ENV, rest({ calendar_feed_v2: facts('client', CLIENT) }).fetchFn);
  assert.match(client.headers.get('content-disposition')!, /filename="voltrix\.ics"/);
  assert.ok((await client.text()).includes('\r\nX-WR-CALNAME:Voltrix\r\n'));
});

test('another language through its pack: the owner\'s words; names, titles and places as typed', async () => {
  const coach = await wordFeed(facts('coach', TRAINER, { locale: 'de' }), withGerman);
  assert.equal(coach.name, 'Voltrix Coach');
  assert.deepEqual(coach.events.map((e) => [e.summary, e.location]), [
    ['Sipho D.', null], // server.calendar.event.client is English in this pack: "{first} {initial}."
    ['Mia v.', 'Videoanruf in Voltrix'],
    ['Ayesha', null],
    ['Lerato  M.', null],
    ['Bongani', null],
    ['Admin', 'Office'],
    ['Belegt', null],
    ['', 'Videoanruf in Voltrix'],
    ['Zoë; the, \\one É.', 'Gym A, Room 2'],
  ]);
  const client = await wordFeed(facts('client', CLIENT, { locale: 'de' }), withGerman);
  assert.deepEqual(client.events.map((e) => e.summary), [
    'Training mit Thandi',
    'Training mit Thandi',
    'Training mit Peak Fitness',
    'Training mit deinem Trainer',
    'Training mit ',
  ]);
  const res = await handle(get(), ENV, rest({ calendar_feed_v2: facts('client', CLIENT, { locale: 'de' }) }).fetchFn, withGerman);
  assert.equal(res.status, 200);
  assert.ok((await res.text()).includes('\r\nSUMMARY:Training mit deinem Trainer\r\n'));
  // The same facts for an owner whose language this build doesn't show: English.
  const hidden = await wordFeed(facts('client', CLIENT, { locale: 'fr' }), withGerman);
  assert.deepEqual(hidden.events.map((e) => e.summary), CLIENT_WORDS.map((w) => w[0]));
});

test('PGRST202: a database without calendar_feed_v2() gets calendar_feed() and its words, as before', async () => {
  const feed = today('coach', TRAINER, TRAINER_WORDS);
  const db = rest({ calendar_feed: feed });
  const res = await handle(get(), ENV, db.fetchFn);
  assert.equal(res.status, 200);
  assert.deepEqual(db.calls.map((c) => c.fn), ['calendar_feed_v2', 'calendar_feed']);
  assert.deepEqual(db.calls.map((c) => c.body), [{ p_token: TOKEN }, { p_token: TOKEN }]);
  assert.deepEqual(db.calls[1].headers, { apikey: 'service-key', 'Content-Type': 'application/json', Authorization: 'Bearer service-key' });
  assert.match(res.headers.get('content-disposition')!, /filename="voltrix-coach\.ics"/);
  const body = await res.text();
  assert.ok(body.includes('\r\nSUMMARY:Sipho D.\r\n'));
  assert.equal(body, await (await handle(get(), ENV, rest({ calendar_feed_v2: facts('coach', TRAINER) }).fetchFn)).text());
  // A token calendar_feed() doesn't know: the dead link's answer.
  const gone = await handle(get(), ENV, rest({ calendar_feed: null }).fetchFn);
  assert.equal(gone.status, 404);
  assert.match(await gone.text(), /^This calendar link no longer works\./);
  // calendar_feed() failing after the fallback: try later.
  const later = await handle(get(), ENV, rest({ calendar_feed: [500, { code: 'XX000' }] }).fetchFn);
  assert.equal(later.status, 503);
});

test('calendar_feed_v2() failing in any other way: try later, without calling calendar_feed()', async () => {
  const errors: unknown[][] = [];
  const log = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  try {
    for (const answer of [[500, { code: 'XX000', message: `token ${TOKEN}` }], [404, { code: 'PGRST116' }], [401, 'no']]) {
      const db = rest({ calendar_feed_v2: answer, calendar_feed: today('coach', TRAINER, TRAINER_WORDS) });
      const res = await handle(get(), ENV, db.fetchFn);
      assert.equal(res.status, 503);
      assert.equal(res.headers.get('retry-after'), '600');
      assert.deepEqual(db.calls.map((c) => c.fn), ['calendar_feed_v2']);
    }
    const thrown = await handle(get(), ENV, (async () => {
      throw new TypeError('network');
    }) as typeof fetch);
    assert.equal(thrown.status, 503);
  } finally {
    console.error = log;
  }
  // The log names the status and the code only: never the token or the database's words.
  assert.deepEqual(errors, [
    ['calendar_feed failed', 500, 'XX000'],
    ['calendar_feed failed', 404, 'PGRST116'],
    ['calendar_feed failed', 401, ''],
    ['calendar_feed failed', 'TypeError'],
  ]);
});

test('a token that opens nothing, a malformed one, and the method: as before', async () => {
  const db = rest({ calendar_feed_v2: null });
  const gone = await handle(get(), ENV, db.fetchFn);
  assert.equal(gone.status, 404);
  assert.deepEqual(db.calls.map((c) => c.fn), ['calendar_feed_v2']);
  const bad = rest({});
  for (const url of ['https://fn.example/functions/v1/calendar-feed/nope.ics', `https://fn.example/functions/v1/calendar-feed/${TOKEN}x`]) {
    assert.equal((await handle(new Request(url), ENV, bad.fetchFn)).status, 404);
  }
  assert.equal(bad.calls.length, 0);
  const post = await handle(new Request(URL_OF, { method: 'POST' }), ENV, bad.fetchFn);
  assert.equal(post.status, 405);
  // A new-style secret key goes in apikey only.
  const sb = rest({ calendar_feed_v2: facts('coach', TRAINER) });
  await handle(get(), { ...ENV, key: 'sb_secret_x' }, sb.fetchFn);
  assert.deepEqual(sb.calls[0].headers, { apikey: 'sb_secret_x', 'Content-Type': 'application/json' });
});

test('the ETag: a calendar that asks again with it gets 304; HEAD gets no body', async () => {
  const answer = { calendar_feed_v2: facts('coach', TRAINER, { locale: 'de' }) };
  const first = await handle(get(), ENV, rest(answer).fetchFn, withGerman);
  const etag = first.headers.get('etag')!;
  assert.match(etag, /^"[0-9a-f]{32}"$/);
  const again = await handle(get({ 'If-None-Match': `W/${etag}` }), ENV, rest(answer).fetchFn, withGerman);
  assert.equal(again.status, 304);
  // In another language the words differ, and so does the ETag.
  const english = await handle(get(), ENV, rest({ calendar_feed_v2: facts('coach', TRAINER) }).fetchFn);
  assert.notEqual(english.headers.get('etag'), etag);
  const head = await handle(new Request(URL_OF, { method: 'HEAD' }), ENV, rest(answer).fetchFn, withGerman);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});
