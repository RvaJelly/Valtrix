/// <reference types="node" />
// A store build's words for the database's sentences about paying for Voltrix Coach (PLAN X1, design-worldwide 7.9;
// lib/error-lookup.ts STORE_KEYS, lib/errors.ts setStoreWords): each sentence, read from the migrations through the
// error map, finds its server key, and a store build shows the app's store words for that key instead, whether the
// database sends the sentence or (Release C) its key in a `vt:` hint. Voltrix Coach only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { t, type Key } from '@/i18n/runtime';
import { STORE_KEYS, type ErrorMap } from '@/lib/error-lookup';
import { COACH_NOT_ACTIVE, errorKey, NO_MORE_FREE_DAYS, plainError, setStoreWords, words } from '@/lib/errors';

const map = errorMap as unknown as ErrorMap;
const KEYS = en.keys as readonly string[];
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems: string[]): { sentences: { format: string }[] }[];
};
const raises = (await import(new URL('../../../i18n/tools/raises.mjs', import.meta.url).href)) as Raises;

// The sentences the migrations raise, as written.
const scanned = raises.scan(raises.readMigrations(ROOT));
const RAISED = new Set(raises.inventory(scanned.items, scanned.problems).flatMap((s) => s.sentences.map((x) => x.format)));

// The database's sentence for a server key, from the map.
const sentenceOf = (key: string) => Object.entries(map.exact).find(([, k]) => k === key)?.[0];

test('each store key is a sentence the migrations raise', () => {
  for (const key of Object.keys(STORE_KEYS)) {
    const sentence = sentenceOf(key);
    assert.ok(sentence, `no sentence in the map for ${key}`);
    assert.ok(RAISED.has(sentence), `the migrations raise no "${sentence}"`);
    assert.ok(KEYS.includes(STORE_KEYS[key]), `${STORE_KEYS[key]} is not in the build`);
  }
});

test('a store build shows its own words for them, sent as a sentence or as a key', () => {
  for (const [key, store] of Object.entries(STORE_KEYS)) {
    const sentence = sentenceOf(key) as string;
    const said = { code: '42501', message: sentence, details: null, hint: null };
    const hinted = { code: '42501', message: sentence, details: '{}', hint: `vt:${key}` };
    setStoreWords(false);
    try {
      assert.equal(errorKey(said), key);
      assert.equal(plainError(said), t(key as Key));
      setStoreWords(true);
      assert.equal(errorKey(said), store);
      assert.equal(errorKey(hinted), store);
      assert.equal(plainError(said), t(store as Key));
    } finally {
      setStoreWords(false);
    }
  }
});

test('the store words in English are the constants other files pass', () => {
  assert.equal(words(NO_MORE_FREE_DAYS), NO_MORE_FREE_DAYS);
  assert.equal(words(COACH_NOT_ACTIVE), COACH_NOT_ACTIVE);
  assert.equal(t('errors.app.store.noMoreFreeDays'), NO_MORE_FREE_DAYS);
  assert.equal(t('errors.app.store.coachNotActive'), COACH_NOT_ACTIVE);
});
