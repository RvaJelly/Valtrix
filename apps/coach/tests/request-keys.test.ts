/// <reference types="node" />
// The request sheets' words by key (design-worldwide 7.9; PLAN C2, extraction step 4): a refusal from answer_booking
// or answer_request that settles a request (the client withdrew it, its time passed, it was answered already or is
// gone, the client is archived) is told apart by its key (SETTLED_KEYS and isSettled in lib/requests.ts), found the way
// i18n/tools/raises.mjs finds it, never by the English sentence; a time filled since is the 'busy' hint (isBusy). The
// refusals are read from the migrations with raises.mjs itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';

// lib/requests.ts reaches the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { SETTLED_KEYS, isBusy, isSettled } = await import('@/lib/requests');

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const KEYS = new Set(en.keys as readonly string[]);
const MAP = errorMap as { exact: Readonly<Record<string, string>> };

// What this test reads of i18n/tools/raises.mjs.
type Statement = {
  def: { name: string; file: string };
  raise: { line: number };
  sentences: { format: string; args: unknown[] }[];
};
type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems?: string[]): Statement[];
  placeholders(format: string): number;
  sqlFormat(format: string, values?: unknown[]): string;
  lookup(map: unknown, message: string): { key: string; args: Record<string, unknown> } | null;
};
const raises = (await import(pathToFileURL(`${ROOT}i18n/tools/raises.mjs`).href)) as Raises;

// A database function's refusals as the database sends them.
function sentencesOf(fn: string): string[] {
  const { items, problems } = raises.scan(raises.readMigrations(ROOT));
  assert.deepEqual(problems, []);
  const out: string[] = [];
  for (const s of raises.inventory(items, problems)) {
    if (s.def.name !== fn) continue;
    for (const sentence of s.sentences) {
      // One that takes a value is sent with its values as the database prints them.
      const values = Array.from({ length: raises.placeholders(sentence.format) }, () => 'Sam');
      out.push(raises.sqlFormat(sentence.format, values));
    }
  }
  return out;
}

const curly = (s: string) => s.replace(/'/g, '’');
// As supabase-js throws a refusal: a PostgrestError with message, code, details and hint.
const thrown = (message: string, hint: string | null = null) => ({ message, code: 'P0001', details: null, hint });

test('every key the sheets compare is in the catalogue, and is a sentence the database raises', () => {
  assert.equal(SETTLED_KEYS.length, 5);
  const raised = new Set(Object.values(MAP.exact));
  for (const key of SETTLED_KEYS) {
    assert.ok(KEYS.has(key), `${key} is in the catalogue`);
    assert.ok(raised.has(key), `${key} is a sentence of the error map`);
  }
});

test("answer_booking's refusals: the settling ones are found by key, straight or curly, the others are not", () => {
  const sentences = sentencesOf('public.answer_booking');
  assert.ok(sentences.length >= 6, 'answer_booking refuses at least six ways');
  const settled = new Set<string>();
  for (const sentence of sentences) {
    const key = raises.lookup(errorMap, sentence)?.key ?? null;
    assert.ok(key, `the error map knows "${sentence}"`);
    const settles = SETTLED_KEYS.includes(key);
    for (const message of [sentence, curly(sentence), ` ${sentence} `]) {
      assert.equal(isSettled(thrown(message)), settles, message);
    }
    // A `vt:` hint names the key (functions created from Release C on): the words beside it don't matter.
    assert.equal(isSettled(thrown('', `vt:${key}`)), settles, key);
    if (settles) settled.add(key);
  }
  assert.deepEqual([...settled].sort(), [...SETTLED_KEYS].sort(), 'answer_booking raises each settling refusal');
  // The time filled since is the busy hint, not a settled request: the sheet offers "Book anyway".
  const busy = sentences.find((s) => raises.lookup(errorMap, s)?.key === 'errors.server.somethingElseTime');
  assert.ok(busy, 'answer_booking refuses a time filled since');
  assert.equal(isSettled(thrown(busy, 'busy')), false);
  assert.equal(isBusy(thrown(busy, 'busy')), true);
  assert.equal(isBusy(thrown(busy)), false);
});

test("answer_request's refusals: the ones that settle a request to train share the keys", () => {
  const keys = sentencesOf('public.answer_request').map((s) => raises.lookup(errorMap, s)?.key ?? null);
  assert.ok(keys.length >= 2, 'answer_request refuses at least two ways');
  for (const key of keys) assert.ok(key, 'the error map knows every refusal');
  assert.ok(keys.includes('errors.server.requestNoLongerAvailable'));
  assert.ok(keys.includes('errors.server.answeredRequestAlready'));
});

test('anything else settles nothing: no connection, a sentence the map does not know, nothing at all', () => {
  assert.equal(isSettled(new TypeError('Failed to fetch')), false);
  assert.equal(isSettled(thrown('Something the map does not know.')), false);
  assert.equal(isSettled(null), false);
  assert.equal(isSettled(undefined), false);
});
