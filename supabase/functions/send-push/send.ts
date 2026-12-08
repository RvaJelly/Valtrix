// Sends waiting phone notifications: Android ones to Firebase Cloud Messaging (HTTP v1), iPhone ones
// straight to Apple (apns.ts). The database wakes this function (pg_net, once per change, and a job
// every minute) with the private cron key; it takes what is due with push_claim() (service role
// only, and it checks the key too), sends each one and records what happened with push_done(). The
// words were made by the database at claim time, from what is true now; this file only delivers them.
//
// Anyone on the internet can reach this URL (it is deployed without Supabase's login check). A
// request without the 64-hex cron key is refused before anything else happens; with the key, the
// worst a caller can do is make it send what is already due a few seconds early.
//
// Signing in to Google: the FCM_SERVICE_ACCOUNT secret (the service account key Ryan downloads
// from Firebase, as one line of JSON) signs a short-lived token request (RS256, Web Crypto). The
// key is only ever read from that secret: never logged, stored or sent anywhere but Google's
// token endpoint as a signature. Without it no Android notification is sent, and without Apple's key
// (APNS_KEY_P8) no iPhone one; without either the function sends nothing and says so.
//
// Logs: counts and Firebase's and Apple's error codes only. Never a device token, a key, Google's
// access token, Apple's token, a title or a message.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).
import { readAppleKey, sendToApple, type AppleRun } from './apns.ts';
import { localize } from './localize.ts';

// rest: the PostgREST base URL (SUPABASE_URL + '/rest/v1'); key: the service role key;
// serviceAccount: the FCM_SERVICE_ACCOUNT secret (unset until Ryan adds it); apnsKey, apnsKeyId,
// apnsTeamId: the APNS_KEY_P8, APNS_KEY_ID and APNS_TEAM_ID secrets (unset until Ryan adds them).
export type Env = {
  rest: string;
  key: string;
  serviceAccount?: string | null;
  apnsKey?: string | null;
  apnsKeyId?: string | null;
  apnsTeamId?: string | null;
};

export type Ready = {
  id: number;
  platform: 'android' | 'ios';
  token: string;
  priority: 'high' | 'normal';
  ttl: number;
  collapse: string | null;
  data: Record<string, string>;
};
export type Outcome = { id: number; result: 'sent' | 'gone' | 'retry' | 'failed'; code?: string; retry_after?: number };
type Account = { projectId: string; email: string; keyId: string; privateKey: string };

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
// Up to 50 a round, 8 at a time, for up to 20 seconds; anything left is sent on the next wake.
// Rounds go on until nothing is due, so a notification that waited for the one before it about
// the same thing (a missed call behind its ring) goes in the same wake.
export const BATCH = 50;
const PARALLEL = 8;
const BUDGET_MS = 20_000;
const MAX_ROUNDS = 10;
// Google or Firebase taking longer than this counts as "try again later" (changed only by tests).
export const limits = { timeoutMs: 10_000 };
const KEY_SHAPE = /^[0-9a-f]{64}$/;

// Google's access token, kept while this copy of the function is warm, until 5 minutes before it ends.
export const tokenCache: { value: string | null; until: number; email: string | null } = {
  value: null,
  until: 0,
  email: null,
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const b64url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlText = (text: string) => b64url(new TextEncoder().encode(text));

// The service account key, or null when the secret is missing or isn't one.
export function readAccount(raw: string | null | undefined): Account | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    const ok = (v: unknown) => typeof v === 'string' && v.length > 0;
    if (j.type !== 'service_account' || !ok(j.project_id) || !ok(j.client_email) || !ok(j.private_key)) return null;
    return {
      projectId: j.project_id as string,
      email: j.client_email as string,
      keyId: typeof j.private_key_id === 'string' ? j.private_key_id : '',
      privateKey: j.private_key as string,
    };
  } catch {
    return null;
  }
}

async function signJwt(account: Account, nowSec: number): Promise<string> {
  const pem = account.privateKey.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const header = b64urlText(
    JSON.stringify({ alg: 'RS256', typ: 'JWT', ...(account.keyId ? { kid: account.keyId } : {}) }),
  );
  const claims = b64urlText(
    JSON.stringify({ iss: account.email, scope: SCOPE, aud: GOOGLE_TOKEN_URL, iat: nowSec, exp: nowSec + 3600 }),
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${claims}`));
  return `${header}.${claims}.${b64url(new Uint8Array(signature))}`;
}

export class AuthError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

// Google's access token for Firebase, from the cache or signed for now.
export async function accessToken(account: Account, fetchFn: typeof fetch, now: () => number, fresh = false) {
  if (!fresh && tokenCache.value && tokenCache.email === account.email && now() < tokenCache.until)
    return tokenCache.value;
  let assertion: string;
  try {
    assertion = await signJwt(account, Math.floor(now() / 1000));
  } catch {
    throw new AuthError('bad_key');
  }
  let res: Response;
  try {
    res = await fetchFn(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
      signal: AbortSignal.timeout(limits.timeoutMs),
    });
  } catch {
    throw new AuthError('network');
  }
  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      const j = (await res.json()) as { error?: unknown };
      if (typeof j.error === 'string') code = j.error.slice(0, 40);
    } catch {}
    throw new AuthError(code);
  }
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new AuthError('no_token');
  tokenCache.value = j.access_token;
  tokenCache.email = account.email;
  tokenCache.until = now() + Math.max(60, (j.expires_in ?? 3600) - 300) * 1000;
  return j.access_token;
}

// Every value a string (Firebase's data must be), at most 4 KB in all.
export function message(item: Ready) {
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(item.data ?? {})) if (v !== null && v !== undefined) data[k] = String(v);
  return {
    message: {
      token: item.token,
      data,
      android: {
        priority: item.priority === 'high' ? 'HIGH' : 'NORMAL',
        ttl: `${Math.max(1, Math.min(2_419_200, Math.round(item.ttl || 86_400)))}s`,
        ...(item.collapse ? { collapse_key: item.collapse } : {}),
      },
    },
  };
}

function retryAfter(res: Response): number | undefined {
  const h = res.headers.get('retry-after');
  if (!h) return undefined;
  const n = Number(h);
  if (Number.isFinite(n)) return Math.max(0, Math.round(n));
  const at = Date.parse(h);
  return Number.isFinite(at) ? Math.max(0, Math.round((at - Date.now()) / 1000)) : undefined;
}

// What Firebase's answer means for this notification.
export async function judge(res: Response, id: number): Promise<Outcome> {
  if (res.ok) return { id, result: 'sent' };
  let status = '';
  let errorCode = '';
  let text = '';
  try {
    const j = (await res.json()) as {
      error?: { status?: string; message?: string; details?: { '@type'?: string; errorCode?: string }[] };
    };
    status = j.error?.status ?? '';
    text = j.error?.message ?? '';
    errorCode = j.error?.details?.find((d) => d?.errorCode)?.errorCode ?? '';
  } catch {}
  const code = (errorCode || status || `HTTP_${res.status}`).slice(0, 40);
  // The phone is gone: uninstalled, signed out of Google, or a token from another Firebase project.
  if (code === 'UNREGISTERED' || code === 'SENDER_ID_MISMATCH' || res.status === 404)
    return { id, result: 'gone', code };
  if (res.status === 400) {
    // A token that isn't one is a phone to forget; anything else wrong with the message won't
    // get better by sending it again.
    return /registration token/i.test(text)
      ? { id, result: 'gone', code: 'BAD_TOKEN' }
      : { id, result: 'failed', code };
  }
  if (res.status === 401) return { id, result: 'retry', code: 'UNAUTHENTICATED' };
  if (res.status === 429 || res.status >= 500) return { id, result: 'retry', code, retry_after: retryAfter(res) };
  // 403 PERMISSION_DENIED and the like: the Firebase project isn't set up yet; tried again later.
  return { id, result: 'retry', code };
}

async function rpc<T>(env: Env, fetchFn: typeof fetch, name: string, args: Record<string, unknown>): Promise<T> {
  // A new-style secret key (sb_secret_...) goes in apikey only; the older service role JWT in both.
  const headers: Record<string, string> = { apikey: env.key, 'Content-Type': 'application/json' };
  if (!env.key.startsWith('sb_')) headers.Authorization = `Bearer ${env.key}`;
  const res = await fetchFn(`${env.rest}/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args) });
  if (!res.ok) {
    let code = '';
    try {
      const j = (await res.json()) as { code?: unknown };
      code = typeof j.code === 'string' ? j.code.slice(0, 10) : '';
    } catch {}
    throw new Error(`${name} ${res.status} ${code}`.trim());
  }
  return (await res.json()) as T;
}

async function inParallel<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export async function handle(
  req: Request,
  env: Env,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<Response> {
  if (req.method !== 'POST') return reply(405, { error: 'Use POST' });
  const cronKey = req.headers.get('x-cron-key') ?? '';
  // Not even shaped like the key: refused without touching the database.
  if (!KEY_SHAPE.test(cronKey)) return reply(401, { error: 'Not allowed' });
  try {
    const allowed = await rpc<boolean>(env, fetchFn, 'check_cron_key', { p_key: cronKey });
    if (!allowed) return reply(401, { error: 'Not allowed' });
  } catch (error) {
    console.error('send-push: key check failed', error instanceof Error ? error.message : 'error');
    return reply(500, { error: 'key_check' });
  }

  // Not set up yet: nothing is taken, so what waits is sent once the secret is added (if it is
  // still true then) or dropped by the minute job when it expires. With Apple's key but not
  // Firebase's (or the other way round), what is due is taken and the side that can't be sent
  // waits to be tried again (Android) or ends as not_set_up (iPhone).
  const account = readAccount(env.serviceAccount);
  const apple = readAppleKey({ p8: env.apnsKey, keyId: env.apnsKeyId, teamId: env.apnsTeamId });
  if (!account) console.error('send-push: FCM_SERVICE_ACCOUNT is not set, or is not a service account key');
  if (!account && !apple) return reply(503, { error: 'not_set_up' });
  let bearer: string | null = null;
  let googleProblem = 'not_set_up';
  if (account) {
    try {
      bearer = await accessToken(account, fetchFn, now);
    } catch (error) {
      googleProblem = error instanceof AuthError ? error.code : 'error';
      console.error('send-push: Google sign-in failed', googleProblem);
      if (!apple) return reply(503, { error: 'google_sign_in', code: googleProblem });
    }
  }

  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account?.projectId ?? '')}/messages:send`;
  const totals = { sent: 0, gone: 0, retry: 0, failed: 0, codes: {} as Record<string, number> };
  const started = now();
  let refreshed = false;
  const appleRun: AppleRun = { fresh: null, refused: false };

  const sendOne = async (item: Ready): Promise<Outcome> => {
    // The words in the person's language, and nothing of push_render()'s i18n object sent on (localize.ts).
    item = await localize(item);
    // iPhones go straight to Apple (apns.ts); Android goes through Firebase.
    if (item.platform === 'ios')
      return apple
        ? sendToApple(item, apple, appleRun, fetchFn, now, limits.timeoutMs)
        : { id: item.id, result: 'failed', code: 'not_set_up' };
    if (item.platform !== 'android') return { id: item.id, result: 'failed', code: 'unsupported' };
    if (!account || !bearer) return { id: item.id, result: 'retry', code: googleProblem };
    const body = JSON.stringify(message(item));
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
          body,
          signal: AbortSignal.timeout(limits.timeoutMs),
        });
      } catch {
        return { id: item.id, result: 'retry', code: 'network' };
      }
      const outcome = await judge(res, item.id);
      // Google's token ran out early: sign in again once, then try this one again.
      if (outcome.code === 'UNAUTHENTICATED' && attempt === 0) {
        try {
          if (!refreshed) {
            refreshed = true;
            bearer = await accessToken(account, fetchFn, now, true);
          }
          continue;
        } catch {
          return outcome;
        }
      }
      return outcome;
    }
    return { id: item.id, result: 'retry', code: 'UNAUTHENTICATED' };
  };

  try {
    for (let round = 0; round < MAX_ROUNDS && now() - started < BUDGET_MS; round++) {
      const batch = await rpc<Ready[]>(env, fetchFn, 'push_claim', { p_key: cronKey, p_limit: BATCH });
      if (!Array.isArray(batch) || batch.length === 0) break;
      const outcomes = await inParallel(batch, PARALLEL, sendOne);
      await rpc<number>(env, fetchFn, 'push_done', { p_key: cronKey, p_results: outcomes });
      for (const o of outcomes) {
        totals[o.result]++;
        if (o.code) totals.codes[o.code] = (totals.codes[o.code] ?? 0) + 1;
      }
    }
  } catch (error) {
    // What was taken but not recorded is tried again by the minute job after 2 minutes.
    console.error('send-push: stopped', error instanceof Error ? error.message : 'error', JSON.stringify(totals));
    return reply(500, { error: 'stopped', ...totals });
  }
  console.log('send-push', JSON.stringify(totals));
  return reply(200, totals);
}
