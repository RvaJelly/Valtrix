/// <reference types="node" />
// lib/error-lookup.ts and lib/errors.ts (PLAN X1, design-worldwide 7.9), with the real error map (i18n/data/error-map.json,
// copied into src/i18n/generated/data) and the sentences the migrations raise, read by i18n/tools/raises.mjs, which
// wrote the map: the apps' lookup() answers as raises.mjs's does for every sentence; every sentence the map knows shows
// its key's English, with a count of one in the singular; then the order of 7.9: the `vt:` hint, the request gate,
// sign-in, the app's own timeouts, the connection, the map, the code. In another language a sentence the map does not
// know never shows in English. The same file in both apps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { RLM } from '@/i18n/generated/core/bidi';
import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { activate, inEnglish, t, type Key } from '@/i18n/runtime';
import { APP_KEYS, CODES, curly, findWords, lookup, type ErrorMap, type Found } from '@/lib/error-lookup';
import { errorKey, isWords, plainError, SUSPENDED, TRY_AGAIN, words } from '@/lib/errors';

const map = errorMap as unknown as ErrorMap;
const KEYS = en.keys as readonly string[];
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const straight = (s: string) => s.replace(/’/g, "'");
const ungrouped = (s: string) => s.replace(/(\d)[,   ](?=\d{3}\b)/g, '$1');

// What these tests use of i18n/tools/raises.mjs (loaded by its path, so the apps' TypeScript leaves it alone).
type Statement = { def: { name: string; file: string }; sentences: { format: string; args: unknown[] }[] };
type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems: string[]): Statement[];
  lookup(map: ErrorMap, message: string): Found | null;
  placeholders(format: string): number;
  sqlFormat(format: string, values: unknown[]): string;
};
const raisesUrl = new URL('../../../i18n/tools/raises.mjs', import.meta.url).href;
const raises = (await import(raisesUrl)) as Raises;

// Every sentence people can meet, as the database raises it: placeholders filled with a number, then with a name.
function sentences(): { fn: string; message: string; exact: boolean }[] {
  const scanned = raises.scan(raises.readMigrations(ROOT));
  const out: { fn: string; message: string; exact: boolean }[] = [];
  for (const s of raises.inventory(scanned.items, scanned.problems)) {
    for (const { format } of s.sentences) {
      const count = raises.placeholders(format);
      if (count === 0) out.push({ fn: s.def.name, message: raises.sqlFormat(format, []), exact: true });
      else {
        out.push({ fn: s.def.name, message: raises.sqlFormat(format, Array(count).fill('3')), exact: false });
        out.push({ fn: s.def.name, message: raises.sqlFormat(format, Array(count).fill('Sam')), exact: false });
      }
    }
  }
  return out;
}
const ALL = sentences();

// A database refusal as supabase-js hands it over.
const refusal = (message: string, code = 'P0001', more: Record<string, unknown> = {}) => ({
  code,
  message,
  details: null,
  hint: null,
  ...more,
});

const find = (error: unknown, english = true) => findWords(error, map, { english, known: (k) => KEYS.includes(k) });

test('the migrations raise sentences, and the map knows every one without a value', () => {
  assert.ok(ALL.length > 150, `only ${ALL.length} sentences`);
  const unknown = ALL.filter((s) => s.exact && !lookup(map, s.message)).map((s) => `${s.fn}: ${s.message}`);
  assert.deepEqual(unknown, []);
});

test('lookup() answers as raises.mjs lookup() does, for every sentence, straight or curly', () => {
  for (const { message } of ALL) {
    for (const m of [message, curly(message), ` ${message} `]) {
      assert.deepEqual(lookup(map, m), raises.lookup(map, m), m);
    }
  }
  assert.equal(lookup(map, 'Nothing the database says.'), null);
  assert.equal(lookup(map, 42), null);
});

test('a name that is missing or a stand-in gives the no-name key, and no key when the pattern has none', () => {
  // The real map's name patterns each have a no-name key; this one has a pattern without (tests/call-keys.test.ts).
  const synthetic: ErrorMap = {
    version: 1,
    generic: 'errors.server.generic',
    standIns: ['Client', 'Your trainer'],
    exact: {},
    args: {},
    patterns: [
      {
        format: '%s is on another call.',
        re: '^(?<name>.*) is on another call\\.?$',
        key: 'errors.server.onAnotherCall',
        name: 'name',
        noName: 'errors.server.onAnotherCallNoName',
      },
      { format: 'Wait %s minutes', re: '^Wait (?<n>[0-9]+) minutes$', key: 'errors.server.waitMinutes', numbers: ['n'] },
      { format: '%s left the chat', re: '^(?<who>.*) left the chat$', key: 'errors.server.leftChat', name: 'who' },
    ],
  };
  const samples = [
    'Sam is on another call.',
    'Your trainer is on another call.',
    'client is on another call',
    ' is on another call.',
    '<NULL> is on another call.',
    'Wait 5 minutes',
    'Sam left the chat',
    'Client left the chat',
    'Nothing like it',
  ];
  for (const sample of samples) {
    // raises.mjs answers a no-name sentence of a pattern without a no-name key with no key ({ key: undefined }).
    const reference = raises.lookup(synthetic, sample);
    assert.deepEqual(lookup(synthetic, sample), reference?.key ? reference : null, sample);
  }
  assert.equal(lookup(synthetic, 'Client left the chat'), null);
  assert.deepEqual(lookup(synthetic, 'Sam left the chat'), { key: 'errors.server.leftChat', args: { who: 'Sam' } });
  assert.deepEqual(lookup(synthetic, 'Your trainer is on another call.'), {
    key: 'errors.server.onAnotherCallNoName',
    args: {},
  });
  assert.deepEqual(lookup(synthetic, 'Wait 5 minutes'), { key: 'errors.server.waitMinutes', args: { n: 5 } });
});

test('every sentence the map knows shows its key’s English, as the database wrote it', () => {
  for (const { message, exact } of ALL) {
    const found = lookup(map, message);
    if (!found) continue;
    assert.ok(KEYS.includes(found.key), `${found.key} is not in the build`);
    const shown = plainError(refusal(message));
    assert.equal(shown, t(found.key as Key, found.args as never), message);
    // A sentence without values reads as it was raised (the developer ones read as the generic sentence), its fixed
    // numbers grouped the format locale's way ("2,000").
    if (exact && found.key !== map.generic) {
      const english = inEnglish(() => t.plain(found.key as Key, found.args as never));
      assert.equal(ungrouped(straight(english)), ungrouped(straight(message)));
    }
  }
});

test('a count of one reads in the singular', () => {
  assert.equal(
    plainError(refusal('You have 1 sessions booked already. Book more after the next one.')),
    'You have 1 session booked already. Book more after the next one.',
  );
  assert.equal(
    plainError(refusal('You have 4 sessions booked already. Book more after the next one.')),
    'You have 4 sessions booked already. Book more after the next one.',
  );
});

test('the order of 7.9: a vt: hint first, with its values', () => {
  const hinted = refusal('Something in English.', '22023', { hint: 'vt:errors.server.language.invalid', details: '{}' });
  assert.deepEqual(find(hinted), { key: 'errors.server.language.invalid', args: {} });
  const counted = refusal('You have 2 sessions booked already. Book more after the next one.', 'P0001', {
    hint: 'vt:errors.server.sessionsBookedAlreadyBook',
    details: '{"count": 2}',
  });
  assert.deepEqual(find(counted), { key: 'errors.server.sessionsBookedAlreadyBook', args: { count: 2 } });
  // A key this build doesn't have: the sentence is looked up as before.
  const newer = refusal("This client can't be invited.", '22023', { hint: 'vt:errors.server.fromTheFuture', details: '{}' });
  assert.deepEqual(find(newer), { key: 'errors.server.clientCantInvited', args: {} });
});

test('the request gate’s marker, from the database or the Edge Function', () => {
  assert.deepEqual(find(refusal('This account is suspended.', 'P0001', { details: 'voltrix_suspended' })), {
    key: APP_KEYS.suspended,
    args: {},
  });
  assert.deepEqual(find(refusal('You were signed out. Sign in again.', 'P0001', { details: 'voltrix_signed_out' })), {
    key: APP_KEYS.signedOut,
    args: {},
  });
  assert.deepEqual(find({ code: 'voltrix_maintenance', message: 'Voltrix is being updated. Try again soon.' }), {
    key: APP_KEYS.maintenance,
    args: {},
  });
  assert.deepEqual(find({ code: 'voltrix_update', message: 'Update Voltrix to carry on.' }), { key: APP_KEYS.update, args: {} });
});

test('sign-in’s English, by message or code', () => {
  assert.equal(errorKey({ __isAuthError: true, message: 'Invalid login credentials' }), 'errors.app.auth.wrongPassword');
  assert.deepEqual(find({ __isAuthError: true, code: 'weak_password', message: 'Password should be at least 8 characters.' }), {
    key: APP_KEYS.passwordShort,
    args: { min: 8 },
  });
  assert.equal(errorKey({ __isAuthError: true, code: 'email_exists', message: '' }), 'errors.app.auth.exists');
  assert.equal(errorKey({ __isAuthError: true, code: 'otp_expired', message: 'Token has expired or is invalid' }), 'errors.app.auth.linkExpired');
  assert.equal(errorKey({ message: 'JWT expired', code: 'PGRST301' }), APP_KEYS.signedOut);
});

test('the app’s own timeouts by code; the connection by its words', () => {
  assert.equal(errorKey({ code: 'timeout', message: 'Took too long' }), APP_KEYS.timeout);
  assert.equal(errorKey(new TypeError('Failed to fetch')), APP_KEYS.offline);
  assert.equal(errorKey({ message: 'Network request failed' }), APP_KEYS.offline);
});

test('then the map, then the code', () => {
  assert.deepEqual(find(refusal("This client can't be invited.", '22023')), { key: 'errors.server.clientCantInvited', args: {} });
  assert.deepEqual(find(refusal('new row violates row-level security policy for table "clients"', '42501')), {
    key: CODES['42501'],
    args: {},
  });
  assert.deepEqual(find(refusal('duplicate key value violates unique constraint "x"', '23505')), { key: CODES['23505'], args: {} });
  // A sentence the map doesn't know: as it came in English, curled; the code's sentence, or nothing, elsewhere.
  assert.deepEqual(find(refusal("A sentence from a newer database, isn't it.")), { text: 'A sentence from a newer database, isn’t it.' });
  assert.equal(find(refusal('A sentence from a newer database.'), false), null);
  assert.deepEqual(find(refusal('A refusal from a newer database.', '42501'), false), { key: CODES['42501'], args: {} });
});

test('the app’s own words pass; developer words never show', () => {
  assert.deepEqual(find(new Error('Pick a day first.')), { text: 'Pick a day first.' });
  assert.equal(find(new Error("Cannot read properties of undefined (reading 'id')")), null);
  assert.equal(find({ message: '<!DOCTYPE html><html>Bad gateway</html>' }), null);
  assert.equal(find(null), null);
  assert.equal(plainError(null), TRY_AGAIN);
  assert.equal(plainError(new Error('TypeError: x is undefined'), SUSPENDED), SUSPENDED);
});

test('the English constants are the catalogue’s English', () => {
  assert.equal(words(TRY_AGAIN), TRY_AGAIN);
  assert.equal(words(SUSPENDED), SUSPENDED);
  assert.equal(words('Not one of them.'), 'Not one of them.');
  assert.ok(isWords(TRY_AGAIN, TRY_AGAIN));
});

test('in another language: the key’s words, and never English the map does not know', () => {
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
    assert.equal(KEYS.length, rtl.messages.length);
    assert.equal(plainError(refusal("This client can't be invited.", '22023')), `${RLM}This client can’t be invited.`);
    // Unknown English: the caller's fallback, in the language.
    assert.equal(plainError(refusal('A sentence from a newer database.')), `${RLM}${TRY_AGAIN}`);
    assert.equal(plainError(refusal('A sentence from a newer database.'), SUSPENDED), `${RLM}${SUSPENDED}`);
    assert.equal(words(TRY_AGAIN), `${RLM}${TRY_AGAIN}`);
    assert.ok(isWords(`${RLM}${TRY_AGAIN}`, TRY_AGAIN));
    // The owner centre's English (decision 19) whatever the language.
    assert.equal(inEnglish(() => plainError(null)), TRY_AGAIN);
    assert.equal(errorKey(refusal("This client can't be invited.", '22023')), 'errors.server.clientCantInvited');
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});
