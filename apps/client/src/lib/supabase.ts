import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { clientInfo } from '@/lib/device';
import { gateMarker, notifyGate } from '@/lib/gate-events';

// The publishable key is safe to ship in the app: every table is protected by
// row level security, so it only grants what a signed-in user is allowed.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

// Passes every request through unchanged. When the database's gate refuses one (401, 403 or 503 with a
// voltrix_ marker in `details`, or the Edge Function's `code`), the account-status provider is told, so the
// app shows why instead of an error. The reply itself still reaches the caller.
const gateFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status === 401 || res.status === 403 || res.status === 503) {
    const url = typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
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
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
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

// A second client that keeps nothing: it checks which account a sign-in link is for without
// changing who is signed in (lib/auth-links.ts).
let checker: SupabaseClient | null = null;
export function linkChecker(): SupabaseClient {
  checker ??= createClient(supabaseUrl, supabaseKey, {
    auth: {
      storageKey: 'voltrix-link-check',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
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
