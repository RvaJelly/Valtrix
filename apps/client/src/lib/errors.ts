// Plain words for what went wrong, in the person's language. Supabase (the database, sign-in and file storage) reports
// problems in developer language; plainError turns the ones people meet into one calm sentence and anything else
// technical into `fallback`, in the order of design-worldwide 7.9 (lib/error-lookup.ts): the database's key, the
// request gate and sign-in, the error map, the code. Messages the app wrote itself pass through as they are.
import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { locale, t, type Key } from '@/i18n/runtime';
import { CODES, findWords, type ErrorMap, type Words } from '@/lib/error-lookup';

// The English of these stays as it is (other files pass and compare it): plainError, saveError and words() translate
// it.
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const TRY_AGAIN = 'Something went wrong. Check your connection and try again.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const SUSPENDED = 'This account is suspended.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const CANT_MAKE_ACCOUNT = 'Voltrix can’t make an account with these details.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const SAVE_FAILED = 'That didn’t save. Check your connection and try again.';

// The exported sentences above, by key.
const ENGLISH: Readonly<Record<string, Key>> = {
  [TRY_AGAIN]: 'errors.app.tryAgain',
  [SUSPENDED]: 'errors.app.suspended',
  [CANT_MAKE_ACCOUNT]: 'errors.app.cantMakeAccount',
  [SAVE_FAILED]: 'errors.app.saveFailed',
};

// One of the exported English sentences in the person's language; any other text as it is (already theirs).
export function words(sentence: string): string {
  const key = ENGLISH[sentence];
  return key ? t(key) : sentence;
}

// Whether `text` (from plainError) is one of the exported sentences, in whatever language it was put.
export function isWords(text: string, sentence: string): boolean {
  return text === sentence || text === words(sentence);
}

let known: Set<string> | null = null;
const has = (key: string) => (known ??= new Set(en.keys)).has(key);
const english = () => locale() === 'en';

function find(error: unknown): Words {
  return findWords(error, errorMap as ErrorMap, { english: english(), known: has });
}

// The catalogue key plainError's words come from, or null (the app's own words, English as it came, or the fallback):
// for code that decides by what went wrong, which compares keys, never words.
export function errorKey(error: unknown): string | null {
  const found = find(error);
  return found && 'key' in found ? found.key : null;
}

export function plainError(error: unknown, fallback = TRY_AGAIN): string {
  const found = find(error);
  if (!found) return words(fallback);
  if ('text' in found) return found.text;
  return t(found.key as Key, found.args as never);
}

// What to tell the person when a save fails. The database's own messages for a refused workout or habit (codes 22023
// and 42501) are written for people, so they show in the person's words (its key, from a `vt:` hint or the error map,
// design-worldwide 7.9), except its row-level security wording; a sentence the map doesn't know shows as it came in
// English, and as `fallback` in any other language. Anything else is most likely the connection.
export function saveError(error: unknown, fallback = SAVE_FAILED): string {
  const e = error as { code?: string; message?: string } | null;
  const message = typeof e?.message === 'string' ? e.message : '';
  if (
    (e?.code === '22023' || e?.code === '42501') &&
    message &&
    !/row-level security|permission denied/i.test(message)
  ) {
    const found = find(error);
    if (found && 'text' in found) return found.text;
    // Not the code's own sentence ("You can't do that."): the save's fallback says more.
    if (found && found.key !== CODES[e.code]) return t(found.key as Key, found.args as never);
  }
  // A value out of range (a check constraint).
  if (e?.code === '23514') return t('errors.app.checkNumbers');
  return words(fallback);
}
