/// <reference types="node" />
// The person sheet and the invite sheet tell the database's refusals apart by key (design-worldwide 7.9; PLAN C1),
// never by their English words, which may be in another language: answer_request's refusals that mean the request
// isn't waiting any more turn the person sheet's buttons off, and invite_code's refusal for a client who is connected
// already closes the invite sheet. The refusals are read from the migrations with i18n/tools/raises.mjs and found
// through the error map, as the apps find them, sent as the sentence or (Release C) with a `vt:` hint. And initials
// take whole graphemes (design-worldwide 4.11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';

// lib/clients.ts reads the database through lib/supabase.ts, which needs an address to load (never reached here).
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY = 'test';
const { connectedRefusal, initials, SETTLED_REFUSALS, settledRefusal } = await import('@/lib/clients');

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const KEYS = new Set(en.keys as readonly string[]);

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
const scanned = raises.scan(raises.readMigrations(ROOT));
const statements = raises.inventory(scanned.items, scanned.problems);

// A function's refusals as the database sends them.
function refusalsOf(fn: string): string[] {
  const out: string[] = [];
  for (const s of statements) {
    if (s.def.name !== fn) continue;
    for (const sentence of s.sentences) {
      const values = Array.from({ length: raises.placeholders(sentence.format) }, () => '12');
      out.push(raises.sqlFormat(sentence.format, values));
    }
  }
  return [...new Set(out)];
}

// As supabase-js throws it: a PostgrestError, with the sentence, or with the key in a hint as from Release C.
const said = (message: string) => ({ message, code: '22023', details: null, hint: null });
const hinted = (message: string, key: string) => ({ message, code: '22023', details: '{}', hint: `vt:${key}` });

test('the keys the sheets compare are in the build and in the error map', () => {
  assert.deepEqual(scanned.problems, []);
  const mapped = new Set(Object.values((errorMap as unknown as { exact: Record<string, string> }).exact));
  for (const key of [...SETTLED_REFUSALS, 'errors.server.clientAlreadyConnected']) {
    assert.ok(KEYS.has(key), `${key} is not in the build`);
    assert.ok(mapped.has(key), `${key} is not in the error map`);
  }
});

test("answer_request's refusals: each that means the request is settled turns the buttons off, by its key", () => {
  const sentences = refusalsOf('public.answer_request');
  assert.ok(sentences.length >= SETTLED_REFUSALS.length);
  let settled = 0;
  for (const message of sentences) {
    const key = raises.lookup(errorMap, message)?.key ?? null;
    const expected = key !== null && SETTLED_REFUSALS.includes(key);
    if (expected) settled += 1;
    assert.equal(settledRefusal(said(message)), expected, message);
    if (key) assert.equal(settledRefusal(hinted(message, key)), expected, message);
  }
  assert.equal(settled, SETTLED_REFUSALS.length, 'every settled refusal is one answer_request raises');
});

test("invite_code's refusals: only the connected one closes the invite sheet", () => {
  const sentences = refusalsOf('public.invite_code');
  assert.ok(sentences.length >= 2);
  const connected = sentences.filter((s) => raises.lookup(errorMap, s)?.key === 'errors.server.clientAlreadyConnected');
  assert.equal(connected.length, 1);
  for (const message of sentences) {
    assert.equal(connectedRefusal(said(message)), connected.includes(message), message);
  }
  assert.equal(connectedRefusal(hinted('Ce client est déjà connecté.', 'errors.server.clientAlreadyConnected')), true);
});

test('other failures are neither', () => {
  for (const error of [null, undefined, new Error('boom'), { message: 'TypeError: Failed to fetch' }, 'This request was withdrawn.']) {
    assert.equal(settledRefusal(error), false, String(error));
    assert.equal(connectedRefusal(error), false, String(error));
  }
});

test('initials take whole graphemes, in capitals where the capital is one grapheme', () => {
  assert.equal(initials({ first_name: 'thandi', last_name: 'mokoena' }), 'TM');
  assert.equal(initials({ first_name: 'Émile', last_name: null }), 'É');
  assert.equal(initials({ first_name: 'E\u0301mile', last_name: 'zulu' }), 'E\u0301Z');
  assert.equal(initials({ first_name: '👩🏽‍🦱 Ayanda', last_name: 'Cele' }), '👩🏽‍🦱C');
  assert.equal(initials({ first_name: 'ßarah', last_name: 'Øst' }), 'ßØ');
});
