/// <reference types="node" />
// The call screen's words by key (design-worldwide 7.9, 6.4; server-texts.md section 1.2): starting a call that
// start_call refuses because it is to oneself is told apart by the refusal's key (errors.server.cantCallYourself),
// found the way i18n/tools/raises.mjs finds it, not by the English sentence; every other failure gives the general
// words. start_call's refusals are read from the migrations with raises.mjs itself. And the labels under the call
// screen's round buttons are the call.control keys, each with a max. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { t } from '@/i18n/runtime';
import { refusalKey, startFailedKey, type RefusalMap } from '@/lib/stand-ins';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(new URL(path, pathToFileURL(ROOT)), 'utf8');
const KEYS = new Set(en.keys as readonly string[]);
const say = t.plain as unknown as (key: string, args?: Record<string, unknown>) => string;
const MAP = errorMap as RefusalMap;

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

// start_call's refusals as the database sends them.
function startCallSentences(): string[] {
  const { items, problems } = raises.scan(raises.readMigrations(ROOT));
  assert.deepEqual(problems, []);
  const out: string[] = [];
  for (const s of raises.inventory(items, problems)) {
    if (s.def.name !== 'public.start_call') continue;
    for (const sentence of s.sentences) {
      // None takes a value today; one that does is sent with its values as the database prints them.
      const values = Array.from({ length: raises.placeholders(sentence.format) }, () => 'Sam');
      out.push(raises.sqlFormat(sentence.format, values));
    }
  }
  return out;
}

const curly = (s: string) => s.replace(/'/g, '’');

test("start_call's refusals: refusalKey finds the key raises.mjs finds, straight or curly", () => {
  const sentences = startCallSentences();
  assert.ok(sentences.length >= 3, 'start_call refuses at least three ways');
  const yourself = sentences.filter((s) => raises.lookup(errorMap, s)?.key === 'errors.server.cantCallYourself');
  assert.deepEqual(yourself, ["You can't call yourself"], 'exactly one refusal is the call to oneself');
  for (const sentence of sentences) {
    const expected = raises.lookup(errorMap, sentence)?.key ?? null;
    assert.ok(expected, `the error map knows "${sentence}"`);
    for (const message of [sentence, curly(sentence), ` ${sentence} `]) {
      // As supabase-js throws it: a PostgrestError with message, code, details and hint.
      const error = { message, code: '22023', details: null, hint: null };
      assert.equal(refusalKey(error, MAP), expected, message);
      assert.equal(
        startFailedKey(error, MAP),
        expected === 'errors.server.cantCallYourself' ? 'shared.chat.call.end.yourself' : 'shared.chat.call.end.startFailed',
        message,
      );
    }
  }
  assert.ok(KEYS.has('errors.server.cantCallYourself'), 'the key the call screen compares is in the catalogue');
});

test('every exact sentence of the error map: refusalKey agrees with raises.mjs lookup', () => {
  const exact = Object.entries(MAP.exact);
  assert.ok(exact.length > 100);
  for (const [sentence, key] of exact) {
    assert.equal(raises.lookup(errorMap, sentence)?.key, key, sentence);
    assert.equal(refusalKey({ message: sentence }, MAP), key, sentence);
    assert.equal(refusalKey({ message: curly(sentence) }, MAP), key, curly(sentence));
  }
});

test('patterns: refusalKey agrees with raises.mjs lookup, the no-name rule included', () => {
  const map = {
    generic: 'errors.server.generic',
    standIns: ['Client', 'Your trainer'],
    exact: {},
    args: {},
    patterns: [
      {
        re: '^(?<name>.*) is on another call\\.?$',
        key: 'errors.server.onAnotherCall',
        name: 'name',
        noName: 'errors.server.onAnotherCallNoName',
      },
      { re: '^Wait (?<n>[0-9]+) minutes$', key: 'errors.server.waitMinutes', numbers: ['n'] },
      // A pattern with a name and no no-name key: a stand-in in it finds no key.
      { re: '^(?<who>.*) left the chat$', key: 'errors.server.leftChat', name: 'who' },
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
    assert.equal(refusalKey({ message: sample }, map), raises.lookup(map, sample)?.key ?? null, sample);
  }
  // And every real pattern compiles as the apps compile it.
  for (const p of MAP.patterns ?? []) assert.doesNotThrow(() => new RegExp(p.re), p.re);
});

test('a vt: hint is the key; anything else is the general failure', () => {
  const hinted = { message: 'Anything at all', hint: 'vt:errors.server.cantCallYourself' };
  assert.equal(refusalKey(hinted, MAP), 'errors.server.cantCallYourself');
  assert.equal(startFailedKey(hinted, MAP), 'shared.chat.call.end.yourself');
  // A hint that is not a key (the legacy busy and mfa hints) is not read as one.
  assert.equal(refusalKey({ message: 'Nothing the map knows', hint: 'busy' }, MAP), null);
  const others: unknown[] = [
    new TypeError('Failed to fetch'),
    { message: 'FetchError: network request failed', code: '' },
    { message: 'You can only call people you chat with' },
    { message: 'You cannot call yourself, sorry' },
    { message: 'you can’t call yourself' },
    { hint: 'vt:errors.server.generic' },
    'You can’t call yourself',
    null,
    undefined,
    42,
  ];
  for (const error of others) {
    assert.equal(startFailedKey(error, MAP), 'shared.chat.call.end.startFailed', String((error as Error)?.message ?? error));
  }
  // The call screen's own two sentences, in English as before.
  assert.equal(say('shared.chat.call.end.yourself'), 'You can’t call yourself.');
  assert.ok(KEYS.has('shared.chat.call.end.startFailed'));
});

test('the call screen compares the key, never the English', () => {
  const source = readFileSync(new URL('../src/app/(app)/call.tsx', import.meta.url), 'utf8');
  assert.match(source, /startFailedKey\(e, errorMap\)/);
  assert.doesNotMatch(source, /yourself\//, 'no regular expression over the refusal');
  assert.doesNotMatch(source, /\.message\b.*(includes|match|test)\(/, "no reading of an error's English");
});

// design-worldwide 6.4: the label under each round button has a max, which the catalogue check holds translations to.
type Entry = { text: string; fit?: string; max?: number };
const CATALOGUE = JSON.parse(read('i18n/en/shared/chat.json')) as Record<string, Entry>;

test('the round buttons of the call screen: call.control keys, each with a max', () => {
  const controls = Object.entries(CATALOGUE).filter(([id]) => id.startsWith('call.control.'));
  assert.equal(controls.length, 10);
  for (const [id, entry] of controls) {
    assert.equal(entry.fit, 'button', id);
    assert.equal(typeof entry.max, 'number', `${id} has a max`);
    const length = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(entry.text)].length;
    assert.ok(length <= entry.max!, `${id}: "${entry.text}" fits its max`);
    assert.ok(KEYS.has(`shared.chat.${id}`), id);
  }
  // Every label under a round button is one of them.
  const source = readFileSync(new URL('../src/app/(app)/call.tsx', import.meta.url), 'utf8');
  const buttons = [...source.matchAll(/<RoundButton\b([\s\S]*?)\/>/g)].map((m) => m[1]);
  assert.ok(buttons.length >= 8);
  const used = new Set<string>();
  for (const props of buttons) {
    const label = /label=\{([^}]*)\}/.exec(props);
    assert.ok(label, 'each round button has a label');
    const keys = [...label[1].matchAll(/t\('shared\.chat\.(call\.control\.[A-Za-z]+)'\)/g)].map((m) => m[1]);
    assert.ok(keys.length >= 1, `a call.control key: ${label[1]}`);
    assert.equal(label[1].replace(/t\('shared\.chat\.call\.control\.[A-Za-z]+'\)/g, '').replace(/[\w\s?:]/g, ''), '');
    for (const key of keys) used.add(key);
  }
  assert.deepEqual([...used].sort(), controls.map(([id]) => id).sort());
});
