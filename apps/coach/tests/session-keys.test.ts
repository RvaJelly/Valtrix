/// <reference types="node" />
// Sessions by key and by code (design-worldwide 7.9, 1.9, 4.8; PLAN C4). Moving "this and later" of a repeat to a day
// outside the session's week is refused by public.change_series; the session page tells that refusal apart by its key
// in the error map (errors.server.pickDayInSame), found the way i18n/tools/raises.mjs finds it, never by its English
// words, which may be in another language. change_series's refusals are read from the migrations with raises.mjs
// itself. And the values the database and the booking form store stay the same whatever the person's formats: start
// times are 'HH:MM' in ASCII digits, weekdays go into sentences as codes, and weeks start on the person's first day.
// A session with no name is counted in a list of names, and its word is never a sentence's {name} (design-worldwide 1.9).
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { isSameWeekRefusal, repeatLabel, SAME_WEEK_KEY, weekdayCode } from '@/lib/repeat-rules';
import {
  combine,
  lengthLabel,
  namesOf,
  ownName,
  sessionName,
  START_TIMES,
  startOfWeek,
  timeKey,
} from '@/lib/sessions';

process.env.TZ = 'Africa/Johannesburg';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const KEYS = new Set(en.keys as readonly string[]);
// The isolation marks t() puts around its arguments.
const bare = (s: string) => s.replace(/[⁦-⁩]/g, '');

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

// change_series's refusals as the database sends them.
function changeSeriesSentences(): string[] {
  const { items, problems } = raises.scan(raises.readMigrations(ROOT));
  assert.deepEqual(problems, []);
  const out: string[] = [];
  for (const s of raises.inventory(items, problems)) {
    if (s.def.name !== 'public.change_series') continue;
    for (const sentence of s.sentences) {
      const values = Array.from({ length: raises.placeholders(sentence.format) }, () => '12');
      out.push(raises.sqlFormat(sentence.format, values));
    }
  }
  return out;
}

test("change_series's refusals: only the same-week one is the same-week refusal, by its key", () => {
  assert.ok(KEYS.has(SAME_WEEK_KEY), 'the key the session page compares is in the catalogue');
  const sentences = changeSeriesSentences();
  assert.ok(sentences.length >= 2, 'change_series refuses more than one way');
  const sameWeek = sentences.filter((s) => raises.lookup(errorMap, s)?.key === SAME_WEEK_KEY);
  assert.equal(sameWeek.length, 1, 'exactly one refusal of change_series is the same-week one');
  for (const message of sentences) {
    // As supabase-js throws it: a PostgrestError with message, code, details and hint.
    const error = { message, code: 'P0001', details: null, hint: null };
    assert.equal(isSameWeekRefusal(error), sameWeek.includes(message), message);
  }
});

test('other failures are not the same-week refusal', () => {
  for (const error of [null, undefined, new Error('boom'), { message: 'TypeError: Failed to fetch' }, 'Pick a day']) {
    assert.equal(isSameWeekRefusal(error), false, String(error));
  }
});

test("start times stay 'HH:MM' in ASCII digits on every clock", () => {
  const day = new Date(2026, 9, 12);
  for (const formats of [{ ...KEPT }, { ...KEPT, hourCycle: 'h12' as const }, { ...KEPT, digits: 'arab' }]) {
    applyFormats(formats);
    assert.equal(timeKey(combine(day, '06:45')), '06:45');
    assert.equal(timeKey(combine(day, '18:00')), '18:00');
    assert.ok(START_TIMES.includes(timeKey(combine(day, '06:45'))));
  }
  applyFormats({ ...KEPT });
});

test('weeks start on the first day asked for; Monday unless said', () => {
  // Wednesday 14 October 2026.
  const wednesday = new Date(2026, 9, 14, 15);
  assert.equal(startOfWeek(wednesday).getDate(), 12);
  assert.equal(startOfWeek(wednesday, 1).getDate(), 12);
  assert.equal(startOfWeek(wednesday, 7).getDate(), 11);
  assert.equal(startOfWeek(wednesday, 6).getDate(), 10);
  // A Sunday starts its own week when weeks start on Sunday, and ends the week when they start on Monday.
  const sunday = new Date(2026, 9, 18, 9);
  assert.equal(startOfWeek(sunday, 7).getDate(), 18);
  assert.equal(startOfWeek(sunday, 1).getDate(), 12);
});

test('weekdays go into sentences as codes', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map(weekdayCode),
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  );
  applyFormats({ ...KEPT });
  assert.equal(bare(repeatLabel(2, '07:00')), 'Every Tuesday at 07:00');
  assert.equal(bare(repeatLabel(7, '18:30')), 'Every Sunday at 18:30');
});

test('a session with no name is counted under a row, never named in the sentence', () => {
  applyFormats({ ...KEPT });
  const client = (first_name: string, last_name: string) => ({
    title: null,
    clients: { first_name, last_name, user_id: null },
  });
  const sam = client('Sam', 'Jones');
  const pieter = client('Pieter', 'Botha');
  const gym = { title: 'Gym', clients: null };
  const blocked = { title: null, clients: null };
  const names = (list: Parameters<typeof namesOf>[0]) => bare(namesOf(list));
  assert.equal(names([sam, gym]), 'Sam Jones and Gym');
  assert.equal(names([sam, pieter, gym]), 'Sam Jones, Pieter Botha and 1 more');
  assert.equal(names([sam, blocked, pieter]), 'Sam Jones, Pieter Botha and 1 more');
  assert.equal(names([blocked, sam]), 'Sam Jones and 1 more');
  assert.equal(names([sam, blocked, blocked]), 'Sam Jones and 2 more');
  assert.equal(names([blocked]), 'Session');
  assert.equal(names([blocked, blocked]), '2 sessions');
  // The word for a session with no name is a title on its own, and never a sentence's {name}.
  assert.equal(sessionName(blocked), 'Session');
  assert.equal(ownName(blocked), '');
  assert.equal(ownName(gym), 'Gym');
  assert.equal(ownName(sam), 'Sam Jones');
});

test("a session's length in words", () => {
  applyFormats({ ...KEPT });
  assert.deepEqual(
    [30, 45, 60, 90, 120].map((m) => bare(lengthLabel(m))),
    // A short unit stays on the line with its number (a no-break space).
    ['30 min', '45 min', '1 hour', '1.5 hours', '2 hours'],
  );
});
