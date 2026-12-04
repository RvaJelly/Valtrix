// Plain words for what went wrong, in the person's language. Supabase (the database, sign-in and file storage) reports
// problems in developer language; plainError turns the ones people meet into one calm sentence and anything else
// technical into `fallback`, in the order of design-worldwide 7.9 (lib/error-lookup.ts): the database's key, the
// request gate and sign-in, the error map, the code. Messages the app wrote itself pass through as they are.
import errorMap from '@/i18n/generated/data/error-map.json';
import { en } from '@/i18n/generated/en';
import { locale, t, type Key } from '@/i18n/runtime';
import { findWords, type ErrorMap, type Words } from '@/lib/error-lookup';

// The English of these stays as it is (other files pass and compare it): plainError and words() translate it.
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const TRY_AGAIN = 'Something went wrong. Check your connection and try again.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const SUSPENDED = 'This account is suspended.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const CANT_MAKE_ACCOUNT = 'Voltrix can’t make an account with these details.';

// A store build (lib/store-build.ts, which turns this on) names no plan, trial or subscription, so the database's
// sentences about paying for Voltrix Coach read as plain words instead: when it won't start more free days (the owner
// ended them, or a plan once ran out), and when the trainer can't add things because their free days have ended.
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const NO_MORE_FREE_DAYS = 'Voltrix can’t start more free days for this account.';
// i18n-ignore: English kept for the files that pass and compare it (rule 6); words() and plainError translate it
export const COACH_NOT_ACTIVE = 'Voltrix Coach isn’t active on your account right now.';

let storeWords = false;
export function setStoreWords(on: boolean) {
  storeWords = on;
}

// The exported sentences above, by key.
const ENGLISH: Readonly<Record<string, Key>> = {
  [TRY_AGAIN]: 'errors.app.tryAgain',
  [SUSPENDED]: 'errors.app.suspended',
  [CANT_MAKE_ACCOUNT]: 'errors.app.cantMakeAccount',
  [NO_MORE_FREE_DAYS]: 'errors.app.store.noMoreFreeDays',
  [COACH_NOT_ACTIVE]: 'errors.app.store.coachNotActive',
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

function find(error: unknown): Words {
  return findWords(error, errorMap as ErrorMap, { english: locale() === 'en', known: has, store: storeWords });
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
