// Short-lived passes for the calls relay. Voltrix Coach and Voltrix ask for one just before a call
// connects (lib/calls.ts, iceServersFor) and give the result to WebRTC next to the STUN servers. When two
// phones can't reach each other directly (many mobile networks put phones behind the carrier's own
// NAT), the call goes through Cloudflare's relay (TURN) instead of never connecting. Cloudflare only
// passes the encrypted audio and video on; it can't open it.
//
// Cloudflare Realtime TURN, as documented (read 12 Oct 2026):
//   https://developers.cloudflare.com/realtime/turn/ and .../realtime/turn/generate-credentials/
//   - The TURN key (its id and API token) stays on the server; with it the server asks for short-lived
//     credentials and passes them on to the app:
//       POST https://rtc.live.cloudflare.com/v1/turn/keys/$TURN_KEY_ID/credentials/generate-ice-servers
//       Authorization: Bearer $TURN_KEY_API_TOKEN, body {"ttl": 86400}
//     It answers 201 with {"iceServers": [{urls: [stun...]}, {urls: [turn..., turns...], username, credential}]}.
//   - "the value should be set to the longest video call you'd expect to happen in the app": TTL_SECONDS
//     below is 4 hours, the longest a call can be "on" before start_call treats it as left open.
//   - "The alternate port 53 is known to be blocked by web browsers, and the TURN URL will time out if used
//     in browsers": every URL on port 53 is left out (the phones run calls in a WebView, a browser too).
//   - Price: US$0.05 per GB relayed, and only for calls that need the relay.
//
// Who may ask: Supabase checks the login before this code runs (verify_jwt = true in supabase/config.toml),
// and the login must be a person's (the public app key alone is refused). The person must be one of the two
// people on a call that is ringing or going: the calls table, read with their own login, only shows them
// their own calls (calls_select_own). That read is also what proves the login: the database checks its
// signature, so a made-up login gets nothing even if the login check above were ever turned off (Supabase
// asks for that after a move to its new JWT signing keys). The app's own X-Client-Info goes with it, so the
// database's request gate (check_request) treats it like the app's other requests. A person gets at most
// RATE_LIMIT passes in RATE_WINDOW_MS here.
//
// When the relay isn't set up (the two secrets aren't there), it answers {iceServers: []} with 200 at once,
// and calls connect exactly as before, directly. The key, the token and the passes are never logged.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).

// url: SUPABASE_URL; anonKey: the public key (publicKey below); turnKeyId and turnToken: the TURN key's id and
// API token from Cloudflare (Supabase secrets TURN_KEY_ID and TURN_KEY_API_TOKEN), missing until set up.
export type Env = { url: string; anonKey: string; turnKeyId?: string | null; turnToken?: string | null };
type Fetch = typeof fetch;
type IceServer = { urls: string[]; username?: string; credential?: string };

// The public key the function reads the database with: the project's publishable key (what the apps use),
// else the older anon key. SUPABASE_PUBLISHABLE_KEYS is a JSON object of named keys.
export function publicKey(publishable: string | null | undefined, anon: string | null | undefined): string {
  try {
    const keys = JSON.parse(publishable ?? '') as unknown;
    if (keys && typeof keys === 'object') {
      const named = keys as Record<string, unknown>;
      const value =
        typeof named.default === 'string' ? named.default : Object.values(named).find((v) => typeof v === 'string');
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  } catch {
    // Not there, or not JSON: the anon key.
  }
  return (anon ?? '').trim();
}

export const CLOUDFLARE = 'https://rtc.live.cloudflare.com/v1/turn/keys';
export const TTL_SECONDS = 4 * 60 * 60;
// How long Cloudflare may take: the apps wait 2.5 seconds for the whole answer before calling without it.
const CLOUDFLARE_WAIT_MS = 2000;
export const RATE_LIMIT = 20;
export const RATE_WINDOW_MS = 10 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The web apps call this from the browser, which asks first (a preflight) because of the login header.
// The allowed headers are every one supabase-js can send (its own corsHeaders list), so a newer supabase-js
// can't silently lose the relay on the web; the browser keeps the answer for a while (Max-Age), so later
// calls skip that extra round trip.
export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage, x-region',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '7200',
};

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

const none = (status: number, error?: string) => reply(status, error ? { iceServers: [], error } : { iceServers: [] });

// The person's id from their login. Supabase has already checked the signature; this only reads it.
function personOf(auth: string | null): string | null {
  const token = auth?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const part = token?.split('.')[1];
  if (!part) return null;
  try {
    const json = JSON.parse(
      atob(
        part
          .replace(/-/g, '+')
          .replace(/_/g, '/')
          .padEnd(Math.ceil(part.length / 4) * 4, '='),
      ),
    );
    return typeof json.sub === 'string' && UUID.test(json.sub) && json.role === 'authenticated' ? json.sub : null;
  } catch {
    return null;
  }
}

// Passes given out per person, in this copy of the function (each copy keeps its own count).
const given = new Map<string, number[]>();

export function resetRateLimit() {
  given.clear();
}

function overLimit(person: string, now: number) {
  const recent = (given.get(person) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    given.set(person, recent);
    return true;
  }
  recent.push(now);
  given.set(person, recent);
  if (given.size > 5000) {
    for (const [key, times] of given) if (!times.some((t) => now - t < RATE_WINDOW_MS)) given.delete(key);
  }
  return false;
}

// Is the person on this call, and is it still ringing or going? Read with their own login.
async function onCall(
  env: Env,
  fetchFn: Fetch,
  auth: string,
  clientInfo: string | null,
  call: string,
): Promise<'yes' | 'no' | 'over'> {
  const headers: Record<string, string> = { apikey: env.anonKey, Authorization: auth, Accept: 'application/json' };
  if (clientInfo) headers['X-Client-Info'] = clientInfo.slice(0, 200);
  const res = await fetchFn(`${env.url}/rest/v1/calls?select=id,status&id=eq.${call}`, { headers });
  if (!res.ok) {
    // A refusal by the request gate (suspended, signed out, an old build) is expected; anything else (a
    // wrong key, the database down) would quietly turn the relay off for everyone, so it is logged.
    if (res.status !== 401 && res.status !== 403) console.warn(`turn-credentials: the database answered ${res.status}`);
    return 'no';
  }
  const rows = (await res.json().catch(() => null)) as { id: string; status: string }[] | null;
  const row = Array.isArray(rows) ? rows.find((r) => r.id === call) : null;
  if (!row) return 'no';
  return row.status === 'ringing' || row.status === 'accepted' ? 'yes' : 'over';
}

// Cloudflare's servers as WebRTC takes them: only stun:, turn: and turns: addresses, none on port 53.
export function cleanServers(value: unknown): IceServer[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { iceServers?: unknown }).iceServers)) return [];
  const out: IceServer[] = [];
  for (const entry of (value as { iceServers: unknown[] }).iceServers) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { urls?: unknown; username?: unknown; credential?: unknown };
    const list = (Array.isArray(e.urls) ? e.urls : [e.urls]).filter((u): u is string => typeof u === 'string');
    const urls = list.filter((u) => /^(stun|turns?):[^\s]+$/i.test(u) && !/:53(\?|$)/.test(u));
    if (!urls.length) continue;
    const relay = urls.some((u) => /^turns?:/i.test(u));
    if (relay && (typeof e.username !== 'string' || typeof e.credential !== 'string')) continue;
    out.push(relay ? { urls, username: e.username as string, credential: e.credential as string } : { urls });
  }
  return out.some((s) => s.username) ? out : [];
}

export async function handle(req: Request, env: Env, fetchFn: Fetch = fetch, now = Date.now()): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return none(405, 'method');

  const auth = req.headers.get('Authorization');
  const person = personOf(auth);
  if (!auth || !person) return none(401, 'not_signed_in');

  let call: unknown = null;
  try {
    call = ((await req.json()) as { call?: unknown } | null)?.call;
  } catch {
    call = null;
  }
  if (typeof call !== 'string' || !UUID.test(call)) return none(400, 'call');

  // The relay isn't set up: calls connect directly, as before.
  const keyId = env.turnKeyId?.trim();
  const token = env.turnToken?.trim();
  if (!keyId || !token) return none(200);

  let state: 'yes' | 'no' | 'over';
  try {
    state = await onCall(env, fetchFn, auth, req.headers.get('X-Client-Info'), call);
  } catch {
    return none(503, 'database');
  }
  if (state === 'no') return none(403, 'not_on_call');
  if (state === 'over') return none(409, 'call_over');
  if (overLimit(person, now)) return none(429, 'too_many');

  let res: Response;
  try {
    res = await fetchFn(`${CLOUDFLARE}/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL_SECONDS }),
      signal: AbortSignal.timeout(CLOUDFLARE_WAIT_MS),
    });
  } catch {
    console.warn('turn-credentials: Cloudflare did not answer');
    return none(502, 'relay');
  }
  if (!res.ok) {
    // Only the status: the body could repeat what was sent.
    console.warn(`turn-credentials: Cloudflare answered ${res.status}`);
    return none(502, 'relay');
  }
  const servers = cleanServers(await res.json().catch(() => null));
  if (!servers.length) {
    console.warn('turn-credentials: Cloudflare answered without relay servers');
    return none(502, 'relay');
  }
  return reply(200, { iceServers: servers, ttl: TTL_SECONDS });
}
