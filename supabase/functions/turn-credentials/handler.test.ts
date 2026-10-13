// Tests for handler.ts with a fake database (PostgREST) and a fake Cloudflare, injected as fetch. Nothing
// leaves the machine. Written with node:test and node:assert, which Deno also has, so either runs it:
//   node --test --experimental-strip-types --no-warnings supabase/functions/turn-credentials/handler.test.ts
//   deno test supabase/functions/turn-credentials/handler.test.ts
import assert from 'node:assert/strict';
import { test as nodeTest } from 'node:test';

import {
  CLOUDFLARE,
  cleanServers,
  handle,
  publicKey,
  RATE_LIMIT,
  resetRateLimit,
  TTL_SECONDS,
  type Env,
} from './handler.ts';

const ME = '0c000000-0000-4000-8000-000000000001';
const CALL = '0e000000-0000-4000-8000-000000000001';
const OTHER_CALL = '0e000000-0000-4000-8000-000000000002';
const KEY_ID = 'key-id-made-up-0123456789abcdef';
const TOKEN = 'api-token-made-up-should-never-show';
const USERNAME = 'user-made-up-aaaa';
const CREDENTIAL = 'credential-made-up-bbbb';

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (claims: object) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.sig`;
const PERSON = `Bearer ${jwt({ sub: ME, role: 'authenticated', aud: 'authenticated' })}`;
const ANON = `Bearer ${jwt({ role: 'anon', iss: 'supabase' })}`;

const env: Env = { url: 'https://project.supabase.example', anonKey: 'anon-key', turnKeyId: KEY_ID, turnToken: TOKEN };
const off: Env = { url: env.url, anonKey: env.anonKey, turnKeyId: null, turnToken: '' };

const CLOUDFLARE_ANSWER = {
  iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
    {
      urls: [
        'turn:turn.cloudflare.com:3478?transport=udp',
        'turn:turn.cloudflare.com:53?transport=udp',
        'turn:turn.cloudflare.com:3478?transport=tcp',
        'turn:turn.cloudflare.com:80?transport=tcp',
        'turns:turn.cloudflare.com:5349?transport=tcp',
        'turns:turn.cloudflare.com:443?transport=tcp',
      ],
      username: USERNAME,
      credential: CREDENTIAL,
    },
  ],
};

type Seen = { url: string; method: string; headers: Record<string, string>; body: string | null };
type World = {
  // The calls the database shows this person (the table's row-level security already applied).
  calls: { id: string; status: string }[];
  database?: 'down' | 'error' | number;
  cloudflare?: 'down' | number | 'junk' | 'no-relay';
};

function fakeFetch(world: World, seen: Seen[]): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    seen.push({ url, method: init?.method ?? 'GET', headers, body: (init?.body as string) ?? null });
    if (url.startsWith(`${env.url}/rest/v1/calls?`)) {
      if (world.database === 'down') throw new TypeError('fetch failed');
      if (world.database === 'error')
        return new Response('{"code":"PGRST301","message":"JWT expired"}', { status: 401 });
      if (typeof world.database === 'number') return new Response('{"message":"no"}', { status: world.database });
      const id = new URL(url).searchParams.get('id')?.replace(/^eq\./, '');
      return Response.json(world.calls.filter((k) => k.id === id));
    }
    if (url.startsWith(CLOUDFLARE)) {
      if (world.cloudflare === 'down') throw new TypeError('fetch failed');
      if (typeof world.cloudflare === 'number') {
        return new Response(JSON.stringify({ error: `bad token ${TOKEN}` }), { status: world.cloudflare });
      }
      if (world.cloudflare === 'junk') return new Response('<html>oops</html>', { status: 201 });
      if (world.cloudflare === 'no-relay')
        return Response.json({ iceServers: [CLOUDFLARE_ANSWER.iceServers[0]] }, { status: 201 });
      return Response.json(CLOUDFLARE_ANSWER, { status: 201 });
    }
    throw new Error('unexpected request ' + url);
  }) as typeof fetch;
}

function ask(auth: string | null, body: unknown = { call: CALL }, method = 'POST', extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...extra };
  if (auth) headers.Authorization = auth;
  return new Request('https://project.supabase.example/functions/v1/turn-credentials', {
    method,
    headers,
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

// Runs one request and keeps what was logged, to check no secret is ever written out.
async function run(req: Request, world: World, e: Env = env, now?: number) {
  const seen: Seen[] = [];
  const logged: string[] = [];
  const warn = console.warn;
  const log = console.log;
  const error = console.error;
  console.warn = console.log = console.error = (...args: unknown[]) => logged.push(args.map(String).join(' '));
  try {
    const res = await handle(req, e, fakeFetch(world, seen), now);
    const text = await res.text();
    const json = res.headers.get('Content-Type')?.includes('json');
    return { res, body: json && text ? JSON.parse(text) : text, seen, logged };
  } finally {
    console.warn = warn;
    console.log = log;
    console.error = error;
  }
}

const ringing = { calls: [{ id: CALL, status: 'ringing' }] };

function noSecretsIn(r: { body: unknown; logged: string[] }) {
  const all = r.logged.join('\n');
  for (const secret of [TOKEN, KEY_ID, USERNAME, CREDENTIAL]) assert.ok(!all.includes(secret), `logged ${secret}`);
}

// Every test starts with no passes given (Deno's node:test has no beforeEach).
const test = (name: string, fn: () => void | Promise<void>) =>
  nodeTest(name, async () => {
    resetRateLimit();
    await fn();
  });

test('the browser check before the request gets the CORS headers', async () => {
  const r = await run(ask(null, null, 'OPTIONS'), ringing);
  assert.equal(r.res.status, 200);
  assert.equal(r.res.headers.get('Access-Control-Allow-Origin'), '*');
  assert.match(r.res.headers.get('Access-Control-Allow-Headers') ?? '', /authorization/);
  assert.equal(r.seen.length, 0);
});

test('the preflight allows every header supabase-js can send, and the browser may keep it', async () => {
  const r = await run(ask(null, null, 'OPTIONS'), ringing);
  const allowed = (r.res.headers.get('Access-Control-Allow-Headers') ?? '').split(/,\s*/);
  // supabase-js's own list (its corsHeaders), so a newer supabase-js doesn't lose the relay on the web.
  for (const h of ['authorization', 'x-client-info', 'apikey', 'content-type', 'x-retry-count', 'traceparent']) {
    assert.ok(allowed.includes(h), h);
  }
  assert.match(r.res.headers.get('Access-Control-Allow-Methods') ?? '', /POST/);
  assert.ok(Number(r.res.headers.get('Access-Control-Max-Age')) >= 600);
});

test('only POST', async () => {
  const r = await run(ask(PERSON, null, 'GET'), ringing);
  assert.equal(r.res.status, 405);
  assert.deepEqual(r.body.iceServers, []);
});

test('not signed in: no login, the public app key alone, or a broken token', async () => {
  for (const auth of [null, ANON, 'Bearer not-a-token', `Bearer ${jwt({ sub: 'nobody', role: 'authenticated' })}`]) {
    const r = await run(ask(auth), ringing);
    assert.equal(r.res.status, 401, String(auth));
    assert.deepEqual(r.body, { iceServers: [], error: 'not_signed_in' });
    assert.equal(r.seen.length, 0, 'neither the database nor Cloudflare is asked');
  }
});

test('a request without a call id is refused', async () => {
  for (const body of [{}, { call: 'abc' }, { call: 12 }, 'not json']) {
    const r = await run(ask(PERSON, body), ringing);
    assert.equal(r.res.status, 400, JSON.stringify(body));
    assert.equal(r.seen.length, 0);
  }
});

test('secrets missing: 200 with no servers, at once, so calls connect directly as before', async () => {
  for (const e of [off, { ...env, turnKeyId: undefined }, { ...env, turnToken: '  ' }]) {
    const r = await run(ask(PERSON), ringing, e);
    assert.equal(r.res.status, 200);
    assert.deepEqual(r.body, { iceServers: [] });
    assert.equal(r.res.headers.get('Cache-Control'), 'no-store');
    assert.equal(r.seen.length, 0, 'neither the database nor Cloudflare is asked');
  }
});

test('not part of the call: refused, and Cloudflare is never asked', async () => {
  // The database shows a person only their own calls, so someone else's call isn't there.
  const r = await run(ask(PERSON, { call: OTHER_CALL }), ringing);
  assert.equal(r.res.status, 403);
  assert.deepEqual(r.body, { iceServers: [], error: 'not_on_call' });
  assert.equal(r.seen.length, 1);
  assert.ok(r.seen[0].url.startsWith(`${env.url}/rest/v1/calls?`));
  assert.equal(r.seen[0].headers.authorization, PERSON, 'asked with the person’s own login');
  assert.equal(r.seen[0].headers.apikey, 'anon-key', 'and the public key, never the service key');
  assert.match(r.seen[0].url, new RegExp(`id=eq.${OTHER_CALL}`));
});

test('the app’s X-Client-Info goes with the database read (the request gate reads it)', async () => {
  const info = 'voltrix-client/android/24 supabase-js-react-native';
  let r = await run(ask(PERSON, { call: CALL }, 'POST', { 'X-Client-Info': info }), ringing);
  assert.equal(r.res.status, 200);
  assert.equal(r.seen[0].headers['x-client-info'], info);
  r = await run(ask(PERSON), ringing);
  assert.equal(r.seen[0].headers['x-client-info'], undefined);
});

test('a call that is over gets no pass', async () => {
  for (const status of ['ended', 'declined', 'missed', 'cancelled', 'busy']) {
    const r = await run(ask(PERSON), { calls: [{ id: CALL, status }] });
    assert.equal(r.res.status, 409, status);
    assert.equal(r.seen.length, 1, 'Cloudflare is never asked');
  }
});

test('the database refuses or is down: no pass', async () => {
  let r = await run(ask(PERSON), { ...ringing, database: 'error' });
  assert.equal(r.res.status, 403);
  assert.equal(r.logged.length, 0, 'a refusal (signed out, suspended, an old build) is not worth a log line');
  r = await run(ask(PERSON), { ...ringing, database: 500 });
  assert.equal(r.res.status, 403);
  assert.deepEqual(r.logged, ['turn-credentials: the database answered 500']);
  noSecretsIn(r);
  r = await run(ask(PERSON), { ...ringing, database: 'down' });
  assert.equal(r.res.status, 503);
  assert.deepEqual(r.body.iceServers, []);
});

test('Cloudflare error: 502 with no servers, and nothing secret in the log', async () => {
  for (const cloudflare of [401, 403, 500, 'down', 'junk', 'no-relay'] as const) {
    const r = await run(ask(PERSON), { ...ringing, cloudflare });
    assert.equal(r.res.status, 502, String(cloudflare));
    assert.deepEqual(r.body, { iceServers: [], error: 'relay' });
    assert.ok(r.logged.length >= 1, 'the failure is logged');
    noSecretsIn(r);
  }
});

test('success: relay servers for a person on a ringing or going call', async () => {
  for (const status of ['ringing', 'accepted']) {
    resetRateLimit();
    const r = await run(ask(PERSON), { calls: [{ id: CALL, status }] });
    assert.equal(r.res.status, 200, status);
    assert.equal(r.res.headers.get('Cache-Control'), 'no-store');
    assert.equal(r.res.headers.get('Access-Control-Allow-Origin'), '*');
    assert.equal(r.body.ttl, TTL_SECONDS);
    assert.deepEqual(r.body.iceServers, [
      { urls: ['stun:stun.cloudflare.com:3478'] },
      {
        urls: [
          'turn:turn.cloudflare.com:3478?transport=udp',
          'turn:turn.cloudflare.com:3478?transport=tcp',
          'turn:turn.cloudflare.com:80?transport=tcp',
          'turns:turn.cloudflare.com:5349?transport=tcp',
          'turns:turn.cloudflare.com:443?transport=tcp',
        ],
        username: USERNAME,
        credential: CREDENTIAL,
      },
    ]);
    const cf = r.seen[1];
    assert.equal(cf.url, `${CLOUDFLARE}/${KEY_ID}/credentials/generate-ice-servers`);
    assert.equal(cf.method, 'POST');
    assert.equal(cf.headers.authorization, `Bearer ${TOKEN}`);
    assert.equal(cf.headers['content-type'], 'application/json');
    assert.deepEqual(JSON.parse(cf.body ?? ''), { ttl: 4 * 60 * 60 });
    assert.equal(r.logged.length, 0, 'nothing logged when it works');
  }
});

test('a key id is put in the address as text, never as part of the path', async () => {
  const r = await run(ask(PERSON), ringing, { ...env, turnKeyId: '../../evil?x=1' });
  assert.equal(r.seen[1].url, `${CLOUDFLARE}/..%2F..%2Fevil%3Fx%3D1/credentials/generate-ice-servers`);
});

test(`at most ${RATE_LIMIT} passes per person in 10 minutes`, async () => {
  const start = Date.UTC(2026, 9, 12, 9);
  for (let i = 0; i < RATE_LIMIT; i++) {
    const r = await run(ask(PERSON), ringing, env, start + i * 1000);
    assert.equal(r.res.status, 200, `pass ${i + 1}`);
    // Refusals (someone else's call) don't count towards the limit.
    assert.equal((await run(ask(PERSON, { call: OTHER_CALL }), ringing, env, start + i * 1000)).res.status, 403);
  }
  let r = await run(ask(PERSON), ringing, env, start + RATE_LIMIT * 1000);
  assert.equal(r.res.status, 429);
  assert.deepEqual(r.body, { iceServers: [], error: 'too_many' });
  assert.equal(r.seen.length, 1, 'Cloudflare is not asked');
  // Ten minutes after the first one, the window has moved on.
  r = await run(ask(PERSON), ringing, env, start + 10 * 60_000 + 1000);
  assert.equal(r.res.status, 200);
});

test('cleanServers keeps only what WebRTC can use', () => {
  assert.deepEqual(cleanServers(null), []);
  assert.deepEqual(cleanServers({ iceServers: 'x' }), []);
  // STUN only (no relay) is not an answer worth giving.
  assert.deepEqual(cleanServers({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }), []);
  // A relay without its username and credential can't be used.
  assert.deepEqual(cleanServers({ iceServers: [{ urls: ['turn:turn.cloudflare.com:3478'] }] }), []);
  assert.deepEqual(
    cleanServers({
      iceServers: [
        { urls: 'turn:turn.cloudflare.com:3478?transport=udp', username: 'u', credential: 'c' },
        {
          urls: ['https://example.com', 'turn:turn.cloudflare.com:53', 'javascript:alert(1)'],
          username: 'u',
          credential: 'c',
        },
      ],
    }),
    [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' }],
  );
});

test('the public key: the publishable key when there is one, else the anon key', () => {
  assert.equal(publicKey('{"default":"sb_publishable_abc"}', 'anon-jwt'), 'sb_publishable_abc');
  assert.equal(publicKey('{"web":"sb_publishable_web"}', 'anon-jwt'), 'sb_publishable_web');
  for (const missing of [undefined, null, '', 'not json', '{}', '{"default":""}', '[]']) {
    assert.equal(publicKey(missing, ' anon-jwt '), 'anon-jwt', String(missing));
  }
  assert.equal(publicKey(undefined, undefined), '');
});
