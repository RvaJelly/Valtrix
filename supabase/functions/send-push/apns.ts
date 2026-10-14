// Phone notifications to iPhones, straight to Apple's push service (APNs), for send.ts (design-reach §2.13).
//
// Signing in to Apple: three Edge Function secrets Ryan adds in the Supabase dashboard. APNS_KEY_P8 is the .p8 key
// he makes in Apple Developer (Keys, with "Apple Push Notifications service"), APNS_KEY_ID its 10-character Key ID
// and APNS_TEAM_ID the 10-character Team ID. With them, a short token (a JWT signed ES256 with Web Crypto) goes
// with every notification. Apple refuses a token that is more than an hour old, and one replaced more often than
// every 20 minutes, so the token is kept while this copy of the function is warm and replaced once it is 50 minutes
// old. Its time is rounded down to 20 minutes, so copies of the function that start close together sign the same
// moment rather than a new one each.
//
// The key is only ever read from that secret: never logged, stored or sent anywhere. Apple only sees signatures.
// Without APNS_KEY_P8, iPhone notifications aren't sent (each ends as not_set_up) and Android is unchanged.
//
// The request: POST https://api.push.apple.com/3/device/<token> (HTTP/2, which Deno's fetch uses with Apple), for
// the app's bundle ID, with the same words Android gets. The app's own data goes in "body", where expo-notifications
// looks for it on iPhone. Everything at most 4 KB.
//
// No Deno globals here, so the same file runs under Node for tests (apns.test.ts).
import type { Outcome, Ready } from './send.ts';

export type AppleEnv = { p8?: string | null; keyId?: string | null; teamId?: string | null };
export type AppleKey = { keyId: string; teamId: string; der: Uint8Array<ArrayBuffer> };
// One run of the function: the fresh token made after Apple refused one (made once, shared by every notification
// in the run), and whether Apple refused that one too, so the rest of the run doesn't ask again.
export type AppleRun = { fresh: Promise<string> | null; refused: boolean };

export const APPLE_ORIGIN = 'https://api.push.apple.com';
// The bundle ID of each app (app.json, ios.bundleIdentifier), which Apple calls the topic.
export const APPLE_TOPICS: Record<string, string> = { client: 'com.voltrix.client', coach: 'com.voltrix.coach' };
// Token timing, in seconds: the time in a token is rounded down to ROUND, and a token is used until it is MAX_AGE old.
export const APPLE_TOKEN = { round: 20 * 60, maxAge: 50 * 60 };
export const MAX_PAYLOAD = 4096;
// A call rings with this sound: a copy of the ring that is under the 30 seconds an iPhone allows (config/push.js).
export const RING = 'ring_ios.wav';
// An Apple device token is hex: 32 bytes today, and Apple says it may grow.
const TOKEN_SHAPE = /^[0-9a-fA-F]{64,200}$/;
const ID_SHAPE = /^[A-Z0-9]{10}$/;

// The token in use, kept while this copy of the function is warm. It is kept from the moment it starts being signed,
// so notifications sent side by side share one token instead of each signing its own.
export const appleTokenCache: {
  value: Promise<string> | null;
  iat: number;
  keyId: string | null;
  teamId: string | null;
} = {
  value: null,
  iat: 0,
  keyId: null,
  teamId: null,
};

const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text).length;
const b64url = (data: Uint8Array) => {
  let s = '';
  for (const b of data) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// The key from the three secrets. null: APNS_KEY_P8 isn't set (not set up yet). 'bad': it is set, but the key or
// the two IDs can't be what Apple gave.
export function readAppleKey(env: AppleEnv): AppleKey | 'bad' | null {
  const p8 = env.p8?.trim();
  if (!p8) return null;
  const keyId = (env.keyId ?? '').trim().toUpperCase();
  const teamId = (env.teamId ?? '').trim().toUpperCase();
  if (!ID_SHAPE.test(keyId) || !ID_SHAPE.test(teamId)) return 'bad';
  // As downloaded, or pasted on one line with \n where the line breaks were.
  const body = p8
    .replace(/\\n/g, '\n')
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return 'bad';
  try {
    return { keyId, teamId, der: Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) };
  } catch {
    return 'bad';
  }
}

async function signToken(key: AppleKey, iat: number): Promise<string> {
  const signer = await crypto.subtle.importKey('pkcs8', key.der, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ]);
  const header = b64url(encoder.encode(JSON.stringify({ alg: 'ES256', kid: key.keyId })));
  const claims = b64url(encoder.encode(JSON.stringify({ iss: key.teamId, iat })));
  // Web Crypto gives the signature as r and s side by side, which is the form a JWT uses.
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signer,
    encoder.encode(`${header}.${claims}`),
  );
  return `${header}.${claims}.${b64url(new Uint8Array(signature))}`;
}

// The token for Apple: the kept one while it is younger than MAX_AGE, otherwise a new one. fresh: Apple refused the
// kept one, so a new one is signed for this very second. A key that can't sign isn't kept, so the next run tries it
// again.
export function appleToken(key: AppleKey, now: () => number, fresh = false): Promise<string> {
  const nowSec = Math.floor(now() / 1000);
  const c = appleTokenCache;
  if (
    !fresh &&
    c.value &&
    c.keyId === key.keyId &&
    c.teamId === key.teamId &&
    nowSec >= c.iat &&
    nowSec - c.iat < APPLE_TOKEN.maxAge
  )
    return c.value;
  const iat = fresh ? nowSec : nowSec - (nowSec % APPLE_TOKEN.round);
  const value = signToken(key, iat);
  Object.assign(c, { value, iat, keyId: key.keyId, teamId: key.teamId });
  value.catch(() => {
    if (c.value === value) c.value = null;
  });
  return value;
}

// The same groups the database sorts notifications into (push_category), so an iPhone stacks them the same way.
export function category(kind: string): string {
  if (kind === 'message') return 'messages';
  if (kind === 'call' || kind === 'missed_call' || kind === 'call_elsewhere') return 'calls';
  if (['booked', 'requested', 'cancelled', 'training_request', 'booking_answered', 'session', 'pack'].includes(kind))
    return 'bookings';
  return 'updates';
}

// What Apple gets: the words the database made, and the app's own data. A quiet one (quiet hours, or the second of
// a burst of messages) makes no sound and doesn't light the screen; a call rings. At most 4 KB: a message that
// would make it longer is shortened. A problem instead when it can't be sent: no app to send it to, or too long
// even so.
export function applePayload(item: Ready): { topic: string; json: string } | { problem: string } {
  const data = item.data ?? {};
  let own: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(data.body ?? '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) own = parsed as Record<string, unknown>;
  } catch {}
  const topic = APPLE_TOPICS[String(own.app ?? '')];
  if (!topic) return { problem: 'no_app' };
  const alert: Record<string, string> = { title: data.title ?? '' };
  if (data.subtitle) alert.subtitle = data.subtitle;
  alert.body = data.message ?? '';
  const aps: Record<string, unknown> = { alert, 'thread-id': category(String(own.kind ?? '')) };
  if (data.channelId === 'quiet_v1') aps['interruption-level'] = 'passive';
  else aps.sound = data.channelId === 'calls_v1' ? RING : 'default';
  const payload = { aps, body: own };
  let json = JSON.stringify(payload);
  const chars = Array.from(alert.body);
  let keep = chars.length;
  while (bytes(json) > MAX_PAYLOAD && keep > 0) {
    keep = Math.max(0, keep - Math.max(1, Math.ceil((bytes(json) - MAX_PAYLOAD) / 4)));
    alert.body = chars.slice(0, keep).join('') + '…';
    json = JSON.stringify(payload);
  }
  if (bytes(json) > MAX_PAYLOAD) return { problem: 'PayloadTooLarge' };
  return { topic, json };
}

export function appleHeaders(item: Ready, topic: string, token: string, nowMs: number): Record<string, string> {
  const ttl = Math.max(1, Math.min(2_419_200, Math.round(item.ttl || 86_400)));
  const headers: Record<string, string> = {
    authorization: `bearer ${token}`,
    'apns-topic': topic,
    'apns-push-type': 'alert',
    'apns-priority': item.priority === 'high' ? '10' : '5',
    'apns-expiration': String(Math.floor(nowMs / 1000) + ttl),
    'content-type': 'application/json',
  };
  // The tag makes a newer one replace the one before (a missed call replaces its ring), as on Android.
  const tag = item.data?.tag;
  if (tag && bytes(tag) <= 64) headers['apns-collapse-id'] = tag;
  return headers;
}

// Seconds to wait, when Apple says (it rarely does).
function retryAfter(res: Response): number | undefined {
  const h = res.headers.get('retry-after');
  const n = Number(h);
  return h && Number.isFinite(n) ? Math.max(0, Math.round(n)) : undefined;
}

// What Apple's answer means for this notification. A refused token is marked with key: true (see sendToApple).
export async function judgeApple(res: Response, id: number): Promise<Outcome & { key?: boolean }> {
  if (res.status === 200) return { id, result: 'sent' };
  let reason = '';
  try {
    const j = (await res.json()) as { reason?: unknown };
    if (typeof j.reason === 'string') reason = j.reason;
  } catch {}
  const code = (reason || `HTTP_${res.status}`).slice(0, 40);
  // The app was removed, or the token was never a real one for this app's Apple service.
  if (res.status === 410 || (res.status === 400 && reason === 'BadDeviceToken')) return { id, result: 'gone', code };
  if (res.status === 403 && (reason === 'ExpiredProviderToken' || reason === 'InvalidProviderToken'))
    return { id, result: 'failed', code: 'apple_push_key', key: true };
  if (res.status === 429 || res.status >= 500) return { id, result: 'retry', code, retry_after: retryAfter(res) };
  // Anything else wrong with the request won't get better by sending it again.
  return { id, result: 'failed', code };
}

// Sends one notification to an iPhone. When Apple refuses the token, one new token is made for the run and this
// one is sent again with it; if Apple refuses that too, the key itself is wrong ("apple_push_key"), and the rest of
// the run fails the same way without asking Apple.
export async function sendToApple(
  item: Ready,
  key: AppleKey | 'bad',
  run: AppleRun,
  fetchFn: typeof fetch,
  now: () => number,
  timeoutMs: number,
): Promise<Outcome> {
  if (key === 'bad' || run.refused) return { id: item.id, result: 'failed', code: 'apple_push_key' };
  // Not an Apple token at all: never put in a web address.
  if (!TOKEN_SHAPE.test(item.token)) return { id: item.id, result: 'gone', code: 'BadDeviceToken' };
  const request = applePayload(item);
  if ('problem' in request) return { id: item.id, result: 'failed', code: request.problem };
  let token: string;
  try {
    token = await appleToken(key, now);
  } catch {
    run.refused = true;
    return { id: item.id, result: 'failed', code: 'apple_push_key' };
  }
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetchFn(`${APPLE_ORIGIN}/3/device/${item.token}`, {
        method: 'POST',
        headers: appleHeaders(item, request.topic, token, now()),
        body: request.json,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return { id: item.id, result: 'retry', code: 'network' };
    }
    const outcome = await judgeApple(res, item.id);
    if (!outcome.key) return outcome;
    if (attempt > 0 || run.refused) {
      run.refused = true;
      return { id: item.id, result: 'failed', code: 'apple_push_key' };
    }
    run.fresh ??= appleToken(key, now, true);
    let next: string;
    try {
      next = await run.fresh;
    } catch {
      run.refused = true;
      return { id: item.id, result: 'failed', code: 'apple_push_key' };
    }
    // The refused token was already the new one, or another notification had the new one refused meanwhile.
    if (run.refused || next === token) {
      run.refused = true;
      return { id: item.id, result: 'failed', code: 'apple_push_key' };
    }
    token = next;
  }
}
