/// <reference types="node" />
// Booking refusals by key (PLAN K3). When public.book_slot refuses a time, the Book screen tells a taken or closed
// time, a reached limit and a trainer who can't take bookings apart by the refusal's key in the error map, found the
// way i18n/tools/raises.mjs finds it, never by its English words, which may be in another language. book_slot's
// refusals (and those of the self_booker check it calls) are read from the migrations with raises.mjs itself, and so
// is public.ask_trainer's out-of-reach refusal, which the ask sheet tells by its key the same way. And the times the
// database answers stay 'HH:MM' in ASCII digits whatever clock the person reads.
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { bookingRefusal, clockTime, dayParts, NOT_TAKING_KEY, REFUSAL_KEYS } from '@/lib/book-times';
import { errorKey } from '@/lib/errors';

process.env.TZ = 'Africa/Johannesburg';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const KEYS = new Set(en.keys as readonly string[]);

// What this test reads of i18n/tools/raises.mjs.
type Statement = { def: { name: string }; sentences: { format: string }[] };
type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems?: string[]): Statement[];
  placeholders(format: string): number;
  sqlFormat(format: string, values?: unknown[]): string;
  lookup(map: unknown, message: string): { key: string } | null;
};
const raises = (await import(pathToFileURL(`${ROOT}i18n/tools/raises.mjs`).href)) as Raises;

// The refusals of these functions as the database sends them.
function sentencesOf(...names: string[]): string[] {
  const { items, problems } = raises.scan(raises.readMigrations(ROOT));
  assert.deepEqual(problems, []);
  const out: string[] = [];
  for (const s of raises.inventory(items, problems)) {
    if (!names.includes(s.def.name)) continue;
    for (const sentence of s.sentences) {
      const values = Array.from({ length: raises.placeholders(sentence.format) }, () => '12');
      out.push(raises.sqlFormat(sentence.format, values));
    }
  }
  return out;
}

// As supabase-js throws it: a PostgrestError with message, code, details and hint.
const refused = (message: string) => ({ message, code: 'P0001', details: null, hint: null });

test('every key the Book screen compares is in the catalogue', () => {
  for (const keys of Object.values(REFUSAL_KEYS)) {
    for (const key of keys) assert.ok(KEYS.has(key), key);
  }
});

test("book_slot's refusals are told apart by their keys", () => {
  const sentences = sentencesOf('public.book_slot', 'public.self_booker');
  assert.ok(sentences.length >= 8, 'book_slot refuses many ways');
  const found = { times: new Set<string>(), limit: new Set<string>(), info: new Set<string>() };
  for (const message of sentences) {
    const key = raises.lookup(errorMap, message)?.key ?? null;
    const kind = bookingRefusal(refused(message));
    const expected = (['times', 'limit', 'info'] as const).find((k) => key && REFUSAL_KEYS[k].includes(key)) ?? null;
    assert.equal(kind, expected, message);
    if (kind && key) found[kind].add(key);
  }
  // Every key the screen compares comes from the database, so none of the lists names a refusal that isn't there.
  for (const kind of ['times', 'limit', 'info'] as const) {
    for (const key of REFUSAL_KEYS[kind]) assert.ok(found[kind].has(key), `${kind}: ${key} is never raised`);
  }
});

test("ask_trainer's out-of-reach refusal is told by its key", () => {
  assert.ok(KEYS.has(NOT_TAKING_KEY), NOT_TAKING_KEY);
  const sentences = sentencesOf('public.ask_trainer');
  const matching = sentences.filter((message) => raises.lookup(errorMap, message)?.key === NOT_TAKING_KEY);
  assert.ok(matching.length >= 1, `public.ask_trainer never raises ${NOT_TAKING_KEY}`);
  for (const message of matching) assert.equal(errorKey(refused(message)), NOT_TAKING_KEY, message);
  // Its other refusals are not taken for this one: the sheet shows them as errors.
  for (const message of sentences) {
    if (!matching.includes(message)) assert.notEqual(errorKey(refused(message)), NOT_TAKING_KEY, message);
  }
});

test('other failures are not booking refusals', () => {
  for (const error of [null, undefined, new Error('boom'), { message: 'TypeError: Failed to fetch' }, 'Pick a time']) {
    assert.equal(bookingRefusal(error), null, String(error));
  }
});

test("open times stay 'HH:MM' and group by part of day on every clock", () => {
  for (const formats of [{ ...KEPT }, { ...KEPT, hourCycle: 'h12' as const }, { ...KEPT, digits: 'arab' }]) {
    applyFormats(formats);
    const at = clockTime('18:30');
    assert.equal(at.getHours(), 18);
    assert.equal(at.getMinutes(), 30);
    const parts = dayParts([{ local_time: '06:45' }, { local_time: '13:00' }, { local_time: '18:30' }]);
    assert.deepEqual(
      parts.map((p) => [p.part, p.times.map((one) => one.local_time)]),
      [
        ['morning', ['06:45']],
        ['afternoon', ['13:00']],
        ['evening', ['18:30']],
      ],
    );
  }
  applyFormats({ ...KEPT });
});
