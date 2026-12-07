import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

// Where links in sign-up and password emails send the person. On the web that's the app itself. On a
// phone it's the app too, through its own address (voltrix:// or voltrixcoach://), so tapping the link
// in the email on the phone opens the app signed in. Supabase only sends people there once that address
// is listed under Authentication > URL Configuration > Redirect URLs; until then it uses its Site URL.
export function emailRedirect(): string | undefined {
  if (Platform.OS === 'web') return typeof window !== 'undefined' ? window.location.origin : undefined;
  return Linking.createURL('');
}

// What a link from a sign-up or password email carries when it opens the app: the new session,
// or a token to check (when the email template links straight to the app), or why it didn't work (an
// expired link). Null for any other link. `type` is 'signup', 'recovery', 'magiclink', 'email_change'...
export type AuthLink =
  | { kind: 'session'; accessToken: string; refreshToken: string; type: string | null }
  | { kind: 'token'; tokenHash: string; type: string }
  | { kind: 'error'; code: string | null; description: string | null };

// A trainer's invite link: getvoltrix.app/i/K7QM2XJ9 (or the web app's own /i/K7QM2XJ9) or voltrix://i/K7QM2XJ9,
// where "i" takes the place of a site's name.
const INVITE_LINK = /^[a-z][a-z0-9+.-]*:\/\/(?:i|[^/?#]*\/i)(?:[/?#]|$)/i;

export function authLink(url: string): AuthLink | null {
  // A trainer's invite link never signs anyone in, whatever it carries: anyone can write one, and the links in our
  // emails never point there.
  if (INVITE_LINK.test(url)) return null;
  const params: Record<string, string> = {};
  const hash = url.indexOf('#');
  const query = url.indexOf('?');
  const parts = [hash >= 0 ? url.slice(hash + 1) : ''];
  if (query >= 0 && (hash < 0 || query < hash)) parts.push(url.slice(query + 1, hash >= 0 ? hash : undefined));
  for (const part of parts) {
    for (const pair of part.split('&')) {
      const at = pair.indexOf('=');
      if (at <= 0) continue;
      try {
        params[decodeURIComponent(pair.slice(0, at))] = decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
      } catch {
        // A malformed part is skipped.
      }
    }
  }
  if (params.access_token && params.refresh_token) {
    return {
      kind: 'session',
      accessToken: params.access_token,
      refreshToken: params.refresh_token,
      type: params.type ?? null,
    };
  }
  if (params.token_hash && params.type) return { kind: 'token', tokenHash: params.token_hash, type: params.type };
  if (params.error || params.error_code) {
    return {
      kind: 'error',
      code: params.error_code ?? params.error ?? null,
      description: params.error_description ?? null,
    };
  }
  return null;
}

// On the web, a link from a sign-up or password email comes back to the app with what it carries in the
// address. It is taken out of the address as the app starts, before Expo Router or Supabase read it (entry.ts
// loads this file first), and held for useAuthLinks, which then handles it as on a phone. So the tokens it
// carries don't stay in the address or the browser's history, and a reload doesn't open the link again. Only what the
// link carries goes (the hash, where Supabase puts a session or an error, and the link's own query parameters): the
// rest of the query stays, such as a test build's ?locale=, which the language reads after this (design-worldwide 11).
let heldLink: string | null = null;

const LINK_PARAMS = new Set([
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
  'token_hash',
  'type',
  'error',
  'error_code',
  'error_description',
]);

if (Platform.OS === 'web' && typeof window !== 'undefined' && authLink(window.location.href)) {
  heldLink = window.location.href;
  const query = new URLSearchParams(window.location.search);
  for (const name of [...query.keys()]) if (LINK_PARAMS.has(name)) query.delete(name);
  const rest = query.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
}

export function takeHeldLink(): string | null {
  const link = heldLink;
  heldLink = null;
  return link;
}
