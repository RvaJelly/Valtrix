// The rules for opening the app on weak or no signal (package S). Pure, so they can be checked without a phone
// (e2e unit.mjs); lib/auth.tsx and lib/supabase.ts use them.
import type { Session } from '@supabase/supabase-js';

// How long the start-up screen waits for the login and the profile before the app opens with what the phone has
// saved: the login, and this person's copy of their profile. The fonts, the Terms and the account check wait the
// same 3 seconds at most (app/_layout.tsx, lib/terms.tsx, lib/account-status.tsx).
export const START_WAIT_MS = 3000;

// How long a request to the database, an Edge Function or sign-in may take before it is cancelled as if the
// connection had dropped (lib/supabase.ts).
export const REQUEST_LIMIT_MS = 15000;

// The login supabase-js keeps on the phone, read straight from its own storage entry: the whole session as JSON
// (access_token, refresh_token, expires_at, user), under the key lib/supabase.ts names. This reads a format that
// belongs to supabase-js (2.117.3: GoTrueClient _saveSession and _isValidSession), so it must be checked again on
// every supabase-js update, including that no `userStorage` keeps the user apart. Anything that doesn't look like
// that format counts as no saved login, which is what the app did before package S.
export function parseSavedLogin(raw: string | null | undefined): Session | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const entry = value as Record<string, unknown>;
  const user = entry.user as Record<string, unknown> | null | undefined;
  if (
    typeof entry.access_token !== 'string' ||
    typeof entry.refresh_token !== 'string' ||
    typeof entry.expires_at !== 'number' ||
    !user ||
    typeof user !== 'object' ||
    typeof user.id !== 'string' ||
    !user.id
  ) {
    return null;
  }
  return value as Session;
}

// True when supabase-js couldn't reach the server to renew the login (no signal, a request that was cancelled
// or timed out, or a gateway answering 502, 503 or 504), as opposed to the server answering that the login is
// gone. Only the server's answer signs anyone out.
export function couldNotReach(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { name?: unknown }).name === 'AuthRetryableFetchError';
}

// Each person's copy of their own profile, kept on the phone so the app can open without waiting for it. Only
// one person's copy is kept at a time, and signing out removes it (lib/auth.tsx).
// i18n-ignore: a storage key prefix, not language
export const PROFILE_COPY_PREFIX = 'voltrix.profile.';

export function profileCopyKey(userId: string): string {
  return `${PROFILE_COPY_PREFIX}${userId}`;
}

// The copy as stored: the profile and the columns it was read with, so a copy made by an older version of the
// app (with fewer columns) is never used in place of the real thing.
export function profileCopy(profile: { id: string }, columns: string): string {
  return JSON.stringify({ columns, profile });
}

// The copy for this person read with these columns, or null (none, someone else's, another version's, damaged).
export function readProfileCopy<P extends { id: string }>(
  raw: string | null | undefined,
  userId: string,
  columns: string,
): P | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { columns?: unknown; profile?: { id?: unknown } | null };
    if (!value || value.columns !== columns || !value.profile || typeof value.profile !== 'object') return null;
    return value.profile.id === userId ? (value.profile as P) : null;
  } catch {
    return null;
  }
}

// The requests that get the time limit: the database, Edge Functions and sign-in, and the storage calls that
// aren't uploads (an upload's body is the file; every other storage call sends JSON or nothing). An upload on a
// slow connection can rightly take minutes.
export function timeLimited(url: string, body: unknown): boolean {
  if (url.includes('/rest/v1/') || url.includes('/functions/v1/') || url.includes('/auth/v1/')) return true;
  return url.includes('/storage/v1/') && (body === undefined || body === null || typeof body === 'string');
}

// A request supabase-js is about to send without a login (no Authorization, or the publishable key in its place).
// That happens when it couldn't renew a login that has run out, while the login is still on the phone: sent like
// that, the database would answer as if nobody were signed in (no clients, no sessions, no messages), so
// lib/supabase.ts stops it as a dropped connection instead. Sign-in calls always go with the publishable key.
export function sentWithoutLogin(url: string, authorization: string | null, publishableKey: string): boolean {
  if (!url.includes('/rest/v1/') && !url.includes('/functions/v1/') && !url.includes('/storage/v1/')) return false;
  return !authorization || authorization === `Bearer ${publishableKey}`;
}
