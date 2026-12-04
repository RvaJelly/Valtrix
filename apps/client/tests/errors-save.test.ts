/// <reference types="node" />
// What the client app says when a workout, habit or check-in doesn't save (lib/errors.ts saveError; PLAN X1,
// design-worldwide 7.9): the refusals of the functions those screens call, read from the migrations through the error
// map, show their key's words, a count of one in the singular; a `vt:` hint names the key itself; a sentence the map
// doesn't know shows as it came in English and as the fallback in any other language; row-level security wording and
// anything else is the connection. Voltrix only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { RLM } from '@/i18n/generated/core/bidi';
import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { activate, t, type Key } from '@/i18n/runtime';
import { lookup, type ErrorMap } from '@/lib/error-lookup';
import { SAVE_FAILED, saveError, words } from '@/lib/errors';

const map = errorMap as unknown as ErrorMap;
const KEYS = en.keys as readonly string[];
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

type Statement = { def: { name: string }; raise: { code?: string | null }; sentences: { format: string; args: unknown[] }[] };
type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems: string[]): Statement[];
  placeholders(format: string): number;
  sqlFormat(format: string, values: unknown[]): string;
};
const raises = (await import(new URL('../../../i18n/tools/raises.mjs', import.meta.url).href)) as Raises;

const scanned = raises.scan(raises.readMigrations(ROOT));
const STATEMENTS = raises.inventory(scanned.items, scanned.problems);
const refusal = (message: string, code = '22023', more: Record<string, unknown> = {}) => ({
  code,
  message,
  details: null,
  hint: null,
  ...more,
});

test('every sentence the migrations raise shows its key’s words when a save is refused', () => {
  let seen = 0;
  for (const s of STATEMENTS) {
    for (const { format } of s.sentences) {
      const message = raises.sqlFormat(format, Array(raises.placeholders(format)).fill('3'));
      const found = lookup(map, message);
      if (!found || found.key === map.generic) continue;
      seen += 1;
      assert.ok(KEYS.includes(found.key), found.key);
      assert.equal(saveError(refusal(message)), t(found.key as Key, found.args as never), message);
    }
  }
  assert.ok(seen > 100, `only ${seen} sentences`);
  // The habits screen's own function (lib/habits.ts log_habit) is among them.
  const habit = STATEMENTS.filter((s) => s.def.name === 'public.log_habit').flatMap((s) => s.sentences.map((x) => x.format));
  assert.ok(habit.includes('Habits can be logged for the last month only.'), habit.join(' | '));
  assert.equal(
    saveError(refusal('Habits can be logged for the last month only.')),
    t('errors.server.habitsLoggedLastMonth'),
  );
});

test('a count of one reads in the singular, and a vt: hint names the key', () => {
  assert.equal(
    saveError(refusal('You have 1 sessions booked already. Book more after the next one.')),
    'You have 1 session booked already. Book more after the next one.',
  );
  assert.equal(
    saveError(refusal('Anything.', '22023', { hint: 'vt:errors.server.sessionsBookedAlreadyBook', details: '{"count":2}' })),
    'You have 2 sessions booked already. Book more after the next one.',
  );
});

test('the rest: English as it came, the check sentence, the connection', () => {
  assert.equal(saveError(refusal("A newer database's sentence.")), 'A newer database’s sentence.');
  assert.equal(saveError(refusal('new row violates row-level security policy for table "habits"', '42501')), SAVE_FAILED);
  assert.equal(saveError(refusal('new row for relation "habits" violates check constraint "x"', '23514')), t('errors.app.checkNumbers'));
  assert.equal(saveError(new TypeError('Failed to fetch')), SAVE_FAILED);
  assert.equal(saveError(null, 'That didn’t remove.'), 'That didn’t remove.');
  assert.equal(words(SAVE_FAILED), SAVE_FAILED);
});

test('in another language, a sentence the map doesn’t know is the fallback', () => {
  const rtl = {
    v: 1,
    locale: 'ar-XB',
    dir: 'rtl' as const,
    hash: en.hash,
    messages: en.messages.map((m) => (typeof m === 'string' ? RLM + m : [RLM, ...m])),
    format: en.format,
  };
  activate('ar-XB', rtl as never, { formats: null, device: NO_DEVICE });
  try {
    assert.equal(saveError(refusal('A newer database’s sentence.')), `${RLM}${SAVE_FAILED}`);
    assert.equal(saveError(refusal('A refusal from a newer database.', '42501')), `${RLM}${SAVE_FAILED}`);
    assert.equal(saveError(refusal("This client can't be invited.")), `${RLM}This client can’t be invited.`);
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});
