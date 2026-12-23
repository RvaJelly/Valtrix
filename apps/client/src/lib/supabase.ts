import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { clientInfo } from '@/lib/device';
import { gateMarker, notifyGate } from '@/lib/gate-events';
import { parseSavedLogin, REQUEST_LIMIT_MS, sentWithoutLogin, timeLimited } from '@/lib/start-rules';

// The publishable key is safe to ship in the app: every table is protected by
// row level security, so it only grants what a signed-in user is allowed.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

// Where supabase-js keeps the login on the phone: its own default name ("sb-<project>-auth-token"), written out so
// it can't change under the app and so savedLogin() below reads the same entry. Check it, and parseSavedLogin in
// lib/start-rules.ts, on every supabase-js update.
const LOGIN_KEY = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
const storage = Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage;

// Once an answer has started to arrive, the rest of it has this long, so a slow but steady download finishes while
// a stalled one doesn't hang forever.
const BODY_LIMIT_MS = 45000;

function requestUrl(input: string | URL | Request): string {
  return typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
}

// Fails like a dropped connection, but named AbortError: postgrest-js sends a read that fails any other way three
// more times (1, 2 and 4 seconds apart), and these would only fail again. lib/errors.ts reads the message as "Check
// your connection".
function connectionError(message: string): Error {
  // i18n-ignore: the error's name, which postgrest-js and lib/errors.ts read, never shown
  return Object.assign(new Error(message), { name: 'AbortError' });
}

// A request to the database, an Edge Function or sign-in (and a storage call that isn't an upload) is cancelled
// when its answer hasn't started after REQUEST_LIMIT_MS, as if the caller had cancelled it. Not with
// AbortSignal.timeout(): that fails as TimeoutError, which postgrest-js retries, turning 15 seconds into about a
// minute. On a phone, expo/fetch reports a cancelled request as a plain error, so the error is made here.
const limitedFetch: typeof fetch = async (input, init) => {
  if (!timeLimited(requestUrl(input), init?.body)) return fetch(input, init);
  const controller = new AbortController();
  // i18n-ignore: never shown, lib/errors.ts gives a dropped connection its own words
  const timedOut = connectionError('Network request timed out');
  let late = false;
  const outer = init?.signal;
  const cancel = () => controller.abort(outer?.reason);
  if (outer?.aborted) cancel();
  outer?.addEventListener('abort', cancel);
  let timer = setTimeout(() => {
    late = true;
    controller.abort(timedOut);
  }, REQUEST_LIMIT_MS);
  try {
    const res = await fetch(input, { ...init, signal: controller.signal });
    clearTimeout(timer);
    // Cancelling after the whole answer has arrived does nothing.
    timer = setTimeout(() => controller.abort(timedOut), BODY_LIMIT_MS);
    return res;
  } catch (error) {
    clearTimeout(timer);
    outer?.removeEventListener('abort', cancel);
    throw late ? timedOut : error;
  }
};

// Passes every request through, with the time limit above. When the database's gate refuses one (401, 403 or 503
// with a voltrix_ marker in `details`, or the Edge Function's `code`), the account-status provider is told, so the
// app shows why instead of an error. The reply itself still reaches the caller.
//
// A request supabase-js would send without the login while the login is still on the phone (it couldn't renew a
// login that has run out) is stopped as a dropped connection, so screens say "Check your connection" instead of
// showing an empty account (lib/start-rules.ts sentWithoutLogin).
const gateFetch: typeof fetch = async (input, init) => {
  const url = requestUrl(input);
  // i18n-ignore: the name of the header the request carries its login in, not words
  if (sentWithoutLogin(url, new Headers(init?.headers).get('Authorization'), supabaseKey) && (await savedLogin())) {
    // i18n-ignore: never shown, lib/errors.ts gives a dropped connection its own words
    throw connectionError('Network request failed');
  }
  const res = await limitedFetch(input, init);
  if (res.status === 401 || res.status === 403 || res.status === 503) {
    if (url.includes('/rest/v1/') || url.includes('/functions/v1/')) {
      res
        .clone()
        .json()
        .then((body) => {
          const marker = gateMarker(body);
          if (marker) notifyGate(marker);
        })
        .catch(() => {});
    }
  }
  return res;
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage,
    storageKey: LOGIN_KEY,
    autoRefreshToken: true,
    persistSession: true,
    // Links in sign-up and password emails are read by lib/auth-links.ts on the
    // web too (see takeHeldLink), so a link never changes who is signed in here
    // without asking.
    detectSessionInUrl: false,
  },
  global: {
    // "voltrix-client/android/24 supabase-js-react-native": the database's gate reads the app and its build
    // from it. supabase-js already sends X-Client-Info, so the gateway allows it on the web too.
    headers: { 'X-Client-Info': `${clientInfo('client')} supabase-js-react-native` },
    fetch: gateFetch,
  },
});

// The login supabase-js keeps on the phone, also while it can't renew one that has run out (then getSession()
// answers "no session" although the login is still there). null when there is none or it can't be read.
export async function savedLogin(): Promise<Session | null> {
  if (!storage) return null;
  try {
    return parseSavedLogin(await storage.getItem(LOGIN_KEY));
  } catch {
    return null;
  }
}

// Removes the saved login from the phone, for a sign-out supabase-js couldn't finish: asked to sign out while it
// can't renew a login that has run out, it keeps it. Writes supabase-js's own entries (see LOGIN_KEY).
export async function forgetSavedLogin(): Promise<void> {
  if (!storage) return;
  await storage.multiRemove([LOGIN_KEY, `${LOGIN_KEY}-user`]).catch(() => {});
}

// A second client that keeps nothing: it checks which account a sign-in link is for without
// changing who is signed in (lib/auth-links.ts). Its sign-in calls have the same time limit.
let checker: SupabaseClient | null = null;
export function linkChecker(): SupabaseClient {
  checker ??= createClient(supabaseUrl, supabaseKey, {
    auth: {
      storageKey: 'voltrix-link-check',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: limitedFetch },
  });
  return checker;
}

// Only refresh the session while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
