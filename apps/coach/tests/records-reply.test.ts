/// <reference types="node" />
// lib/progress.ts replyErrorMessage (PLAN C3): what the trainer reads when a reply to a weekly check-in didn't save.
// Every sentence reply_to_check_in raises, as the migrations raise it (read by i18n/tools/raises.mjs, which also wrote
// the error map), shows the words of its key in the error map (i18n/data/error-map.json) through plainError, in English
// as the database wrote it, fixed numbers grouped the format locale's way; anything else, the package's own sentence.
// In another language a sentence of the function is never shown in English.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { activate, inEnglish, t, type Key } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { lookup, type ErrorMap } from '@/lib/error-lookup';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { replyErrorMessage } = await import('@/lib/progress');

const map = errorMap as unknown as ErrorMap;
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const straight = (s: string) => s.replace(/’/g, "'");
const ungrouped = (s: string) => s.replace(/(\d)[,   ](?=\d{3}\b)/g, '$1');

function english() {
  activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });
}
english();
afterEach(english);

// What this test uses of i18n/tools/raises.mjs (loaded by its path, so the apps' TypeScript leaves it alone).
type Raise = { errcode: string | null };
type Statement = { def: { name: string }; raise: Raise; sentences: { format: string }[] };
type Raises = {
  readMigrations(root: string): { name: string; text: string }[];
  scan(migrations: { name: string; text: string }[]): { items: unknown[]; problems: string[] };
  inventory(items: unknown[], problems: string[]): Statement[];
  placeholders(format: string): number;
  sqlFormat(format: string, values: unknown[]): string;
};
const raises = (await import(new URL('../../../i18n/tools/raises.mjs', import.meta.url).href)) as Raises;

// reply_to_check_in's sentences, as its latest definition raises them, with their codes.
function replySentences(): { code: string; message: string }[] {
  const scanned = raises.scan(raises.readMigrations(ROOT));
  const out: { code: string; message: string }[] = [];
  for (const s of raises.inventory(scanned.items, scanned.problems)) {
    if (s.def.name !== 'public.reply_to_check_in') continue;
    for (const { format } of s.sentences) {
      const values = Array(raises.placeholders(format)).fill('3');
      out.push({ code: s.raise.errcode ?? 'P0001', message: raises.sqlFormat(format, values) });
    }
  }
  return out;
}
const SENTENCES = replySentences();
const refusal = (code: string, message: string) => ({ code, message, details: null, hint: null });
const FALLBACK = (): string => t('coach.records.progress.replyFailed');

test('reply_to_check_in raises sentences, and the error map knows each one', () => {
  assert.ok(SENTENCES.length >= 3, `only ${SENTENCES.length} sentences`);
  for (const { message } of SENTENCES) assert.ok(lookup(map, message), message);
});

test('a refusal the trainer can act on shows its key’s words, as the database wrote them', () => {
  const spoken = SENTENCES.filter((s) => s.code === '22023' || s.code === '42501');
  assert.ok(spoken.length >= 2, 'the refusals of 22023 and 42501');
  for (const { code, message } of spoken) {
    const found = lookup(map, message)!;
    const shown = replyErrorMessage(refusal(code, message));
    assert.equal(shown, t(found.key as Key, found.args as never), message);
    if (found.key !== map.generic) {
      // The words read as the database raised them, a fixed number ("2000") grouped the format locale's way.
      assert.equal(ungrouped(straight(inEnglish(() => t.plain(found.key as Key, found.args as never)))), message);
    }
  }
});

test('the length refusal names its number grouped, and "Not signed in" reads as the generic sentence', () => {
  assert.equal(
    replyErrorMessage(refusal('22023', 'Write a reply of up to 2000 characters.')),
    'Write a reply of up to 2 000 characters.',
  );
  assert.equal(replyErrorMessage(refusal('42501', 'Not signed in')), t(map.generic as Key));
});

test('anything else, and a technical refusal, shows the package’s sentence', () => {
  const others = [
    null,
    undefined,
    new Error('Failed to fetch'),
    { message: 'TypeError: Network request failed' },
    refusal('42501', 'permission denied for function reply_to_check_in'),
    refusal('42501', 'new row violates row-level security policy for table "check_in_replies"'),
    refusal('22023', ''),
    refusal('P0001', 'This check-in is no longer available.'),
    refusal('PGRST202', 'Could not find the function public.reply_to_check_in'),
  ];
  for (const error of others)
    assert.equal(replyErrorMessage(error), FALLBACK(), String((error as { message?: string })?.message));
  assert.equal(FALLBACK(), 'That didn’t save. Check your connection and try again.');
});

test('in another language, no sentence of reply_to_check_in shows in English', () => {
  const marked = {
    ...en,
    locale: 'de',
    messages: en.messages.map((m) => (typeof m === 'string' ? `[xx] ${m}` : m)),
  } as unknown as typeof en;
  activate('de', marked, { formats: { ...KEPT }, device: NO_DEVICE });
  for (const { code, message } of SENTENCES) {
    const shown = replyErrorMessage(refusal(code, message));
    assert.notEqual(straight(shown), straight(message), message);
  }
});
