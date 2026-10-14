// Tests for apns.ts and the iPhone branch of send.ts, with a fake Apple push service and a fake database (PostgREST)
// injected as fetch, and an Apple key made for this run (never saved). Nothing leaves the machine. Written with
// node:test and node:assert, which Deno also has, so either runs it:
//   node --test --experimental-strip-types --no-warnings supabase/functions/send-push/apns.test.ts
//   deno test supabase/functions/send-push/apns.test.ts
import assert from 'node:assert/strict';
import { test as nodeTest } from 'node:test';

import {
  APPLE_ORIGIN,
  APPLE_TOKEN,
  appleHeaders,
  applePayload,
  appleToken,
  appleTokenCache,
  category,
  judgeApple,
  MAX_PAYLOAD,
  readAppleKey,
  RING,
  sendToApple,
  type AppleKey,
  type AppleRun,
} from './apns.ts';
import { handle, limits, tokenCache, type Ready } from './send.ts';

const KEY_ID = 'ABC123DEFG';
const TEAM_ID = 'TEAM456HIJ';
const CRON = 'c'.repeat(64);
const REST = 'https://project.supabase.example/rest/v1';
const SERVICE_KEY = 'service-role-key-made-up';
const GOOGLE_ACCESS = 'ya29.made-up-google-access-token';

// ---------- An Apple key, made for this run ----------

const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
};
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
const b64 = (data: Uint8Array) => btoa(String.fromCharCode(...data));
// As Apple's AuthKey_<id>.p8 file looks.
const P8 = `-----BEGIN PRIVATE KEY-----\n${b64(pkcs8).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
const KEY = readAppleKey({ p8: P8, keyId: KEY_ID, teamId: TEAM_ID }) as AppleKey;
// Another key, for a token Apple doesn't know.
const other = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])) as {
  privateKey: CryptoKey;
};
const OTHER_P8 = b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', other.privateKey)));

const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const decode = (s: string) => JSON.parse(new TextDecoder().decode(fromB64url(s)));

async function readToken(token: string) {
  const [h, c, s] = token.split('.');
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    pair.publicKey,
    fromB64url(s),
    new TextEncoder().encode(`${h}.${c}`),
  );
  return { header: decode(h), claims: decode(c), valid };
}

// ---------- Notifications as push_claim gives them ----------

const T0 = Date.UTC(2026, 9, 13, 9, 7, 30);
const hex = (n: number) => n.toString(16).padStart(2, '0').repeat(32);
// The fake Apple answers by device token.
const DEVICE = {
  ok: hex(0xa0),
  okCoach: hex(0xa1),
  unregistered: hex(0xb1),
  badToken: hex(0xb2),
  wrongTopic: hex(0xb3),
  tooMany: hex(0xb4),
  down: hex(0xb5),
  shutdown: hex(0xb6),
  net: hex(0xb7),
  hang: hex(0xb8),
  tooBig: hex(0xb9),
};

let nextId = 1;
function ready(token: string, over: Partial<Ready> = {}, own: Record<string, unknown> = {}): Ready {
  return {
    id: nextId++,
    platform: 'ios',
    token,
    priority: 'high',
    ttl: 86_400,
    collapse: null,
    data: {
      title: 'Thabo Nkosi',
      message: 'See you at 07:00',
      channelId: 'messages_v1',
      tag: 'chat:c0000000-0000-4000-8000-000000000001',
      body: JSON.stringify({ push: 1, app: 'client', kind: 'message', url: '/chat/c1', chatId: 'c1', ...own }),
    },
    ...over,
  };
}

// ---------- The fake Apple and the fake database ----------

type Seen = { url: string; headers: Record<string, string>; body: string };
type World = {
  // Apple refuses tokens signed before this time (seconds), as if they had run out.
  expiredBefore?: number;
  // Apple refuses every token: the key was revoked, or the Key ID or Team ID is wrong.
  revoked?: boolean;
  claim?: Ready[][];
  google?: 'ok' | 'refused';
};

function fakeFetch(world: World, seen: Seen[], done: unknown[][]): typeof fetch {
  const batches = [...(world.claim ?? [])];
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const body = (init?.body as string) ?? '';
    seen.push({ url, headers, body });
    if (url === `${REST}/rpc/check_cron_key`) return Response.json(JSON.parse(body).p_key === CRON);
    if (url === `${REST}/rpc/push_claim`) return Response.json(batches.shift() ?? []);
    if (url === `${REST}/rpc/push_done`) {
      const results = JSON.parse(body).p_results as unknown[];
      done.push(results);
      return Response.json(results.length);
    }
    if (url === 'https://oauth2.googleapis.com/token') {
      if (world.google === 'refused') return Response.json({ error: 'invalid_grant' }, { status: 400 });
      return Response.json({ access_token: GOOGLE_ACCESS, expires_in: 3599 });
    }
    if (url.startsWith('https://fcm.googleapis.com/')) return Response.json({ name: 'projects/x/messages/1' });
    if (!url.startsWith(`${APPLE_ORIGIN}/3/device/`)) throw new Error('unexpected request ' + url);

    // Apple: the token first, as APNs checks it.
    const auth = headers.authorization ?? '';
    const jwt = auth.startsWith('bearer ') ? await readToken(auth.slice(7)) : null;
    const reason = (status: number, r: string) => Response.json({ reason: r }, { status });
    if (!jwt) return reason(403, 'MissingProviderToken');
    if (world.revoked || !jwt.valid || jwt.header.kid !== KEY_ID || jwt.claims.iss !== TEAM_ID)
      return reason(403, 'InvalidProviderToken');
    if (world.expiredBefore !== undefined && jwt.claims.iat < world.expiredBefore)
      return reason(403, 'ExpiredProviderToken');
    const device = url.slice(`${APPLE_ORIGIN}/3/device/`.length);
    if (!/^[0-9a-f]{64}$/.test(device)) return reason(400, 'BadDeviceToken');
    if (new TextEncoder().encode(body).length > MAX_PAYLOAD) return reason(413, 'PayloadTooLarge');
    switch (device) {
      case DEVICE.unregistered:
        return Response.json({ reason: 'Unregistered', timestamp: T0 }, { status: 410 });
      case DEVICE.badToken:
        return reason(400, 'BadDeviceToken');
      case DEVICE.wrongTopic:
        return reason(400, 'DeviceTokenNotForTopic');
      case DEVICE.tooMany:
        return new Response(JSON.stringify({ reason: 'TooManyRequests' }), {
          status: 429,
          headers: { 'Retry-After': '90' },
        });
      case DEVICE.down:
        return reason(500, 'InternalServerError');
      case DEVICE.shutdown:
        return reason(503, 'Shutdown');
      case DEVICE.net:
        throw new TypeError('fetch failed');
      case DEVICE.hang:
        return new Promise<Response>((_, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError'))),
        );
      case DEVICE.tooBig:
        return reason(413, 'PayloadTooLarge');
    }
    return new Response(null, { status: 200, headers: { 'apns-id': crypto.randomUUID() } });
  }) as typeof fetch;
}

const apple = { apnsKey: P8, apnsKeyId: KEY_ID, apnsTeamId: TEAM_ID };
const google = { serviceAccount: await serviceAccount() };
async function serviceAccount() {
  const rsa = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign'],
  )) as { privateKey: CryptoKey };
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', rsa.privateKey));
  return JSON.stringify({
    type: 'service_account',
    project_id: 'voltrix-test',
    private_key_id: 'kid-1',
    private_key: `-----BEGIN PRIVATE KEY-----\n${b64(der)}\n-----END PRIVATE KEY-----\n`,
    client_email: 'push@voltrix-test.iam.gserviceaccount.com',
  });
}

// Runs the whole function once and keeps what it asked for, what it recorded and what it logged.
async function wake(world: World, secrets: Record<string, string | null>, now = () => T0) {
  const seen: Seen[] = [];
  const done: unknown[][] = [];
  const logged: string[] = [];
  const log = console.log;
  const error = console.error;
  console.log = console.error = (...args: unknown[]) => logged.push(args.map(String).join(' '));
  try {
    const req = new Request('https://project.supabase.example/functions/v1/send-push', {
      method: 'POST',
      headers: { 'x-cron-key': CRON },
    });
    const res = await handle(req, { rest: REST, key: SERVICE_KEY, ...secrets }, fakeFetch(world, seen, done), now);
    return { status: res.status, body: await res.json(), seen, done: done.flat() as Record<string, unknown>[], logged };
  } finally {
    console.log = log;
    console.error = error;
  }
}

const toApple = (seen: Seen[]) => seen.filter((s) => s.url.startsWith(APPLE_ORIGIN));
const toGoogle = (seen: Seen[]) => seen.filter((s) => s.url.includes('googleapis.com'));

// Every test starts with no token kept from the one before (Deno's node:test has no beforeEach).
const test = (name: string, fn: () => void | Promise<void>) =>
  nodeTest(name, async () => {
    appleTokenCache.value = null;
    tokenCache.value = null;
    limits.timeoutMs = 10_000;
    await fn();
  });

// ---------- The key ----------

test('the key: not set up without APNS_KEY_P8; set but unusable is "bad"', () => {
  assert.equal(readAppleKey({}), null);
  assert.equal(readAppleKey({ p8: '  ', keyId: KEY_ID, teamId: TEAM_ID }), null);
  assert.equal(readAppleKey({ p8: P8 }), 'bad');
  assert.equal(readAppleKey({ p8: P8, keyId: 'ABC', teamId: TEAM_ID }), 'bad');
  assert.equal(readAppleKey({ p8: P8, keyId: KEY_ID, teamId: 'team 456 h' }), 'bad');
  assert.equal(readAppleKey({ p8: 'not a key at all!', keyId: KEY_ID, teamId: TEAM_ID }), 'bad');
  // As downloaded, pasted on one line with \n, or with lower-case IDs and spaces around them.
  const oneLine = P8.replace(/\n/g, '\\n');
  for (const k of [
    readAppleKey({ p8: oneLine, keyId: KEY_ID, teamId: TEAM_ID }),
    readAppleKey({ p8: P8, keyId: ` ${KEY_ID.toLowerCase()} `, teamId: `${TEAM_ID.toLowerCase()}\n` }),
  ]) {
    assert.ok(k && k !== 'bad');
    assert.deepEqual([k.keyId, k.teamId], [KEY_ID, TEAM_ID]);
    assert.deepEqual(k.der, KEY.der);
  }
});

test('the token: ES256 with the Key ID, the Team ID and a time rounded down to 20 minutes, and Apple can check it', async () => {
  const token = await appleToken(KEY, () => T0);
  const { header, claims, valid } = await readToken(token);
  assert.deepEqual(header, { alg: 'ES256', kid: KEY_ID });
  assert.deepEqual(Object.keys(claims).sort(), ['iat', 'iss']);
  assert.equal(claims.iss, TEAM_ID);
  assert.equal(claims.iat, Math.floor(T0 / 1000 / 1200) * 1200);
  assert.ok(valid, 'the signature checks out with the public key');
  assert.ok(!token.includes(b64(pkcs8).slice(10, 40)), 'the key itself is not in the token');
});

test('the token is reused, and replaced only once it is between 20 and 60 minutes old', async () => {
  // A warm copy of the function, woken every minute for four hours, starting at different points of the hour.
  for (const startMinute of [0, 7, 19, 20, 33, 59]) {
    appleTokenCache.value = null;
    const start = Date.UTC(2026, 9, 13, 9, startMinute, 5);
    let current = '';
    let madeAt = 0;
    const changes: number[] = [];
    for (let minute = 0; minute <= 240; minute++) {
      const nowMs = start + minute * 60_000;
      const token = await appleToken(KEY, () => nowMs);
      const { claims } = await readToken(token);
      const age = nowMs / 1000 - claims.iat;
      assert.ok(age >= 0 && age < 60 * 60, `start ${startMinute}, minute ${minute}: a token ${age} s old was used`);
      if (token !== current) {
        if (current) {
          const oldAge = nowMs / 1000 - (await readToken(current)).claims.iat;
          assert.ok(oldAge >= 20 * 60 && oldAge < 60 * 60, `replaced at ${oldAge} s old`);
          assert.ok(
            nowMs - madeAt >= 20 * 60_000,
            `start ${startMinute}: a new token after ${(nowMs - madeAt) / 60_000} min`,
          );
          changes.push(minute);
        }
        current = token;
        madeAt = nowMs;
      }
    }
    assert.ok(
      changes.length >= 4 && changes.length <= 8,
      `start ${startMinute}: ${changes.length} new tokens in 4 hours`,
    );
  }
  assert.equal(APPLE_TOKEN.maxAge, 50 * 60);
});

test('two copies of the function that start close together sign the same moment', async () => {
  const a = await readToken(await appleToken(KEY, () => Date.UTC(2026, 9, 13, 9, 21, 0)));
  appleTokenCache.value = null;
  const b = await readToken(await appleToken(KEY, () => Date.UTC(2026, 9, 13, 9, 39, 59)));
  assert.equal(a.claims.iat, b.claims.iat);
});

test('a token for another key or team is never reused; a refused one is replaced at once', async () => {
  const first = await appleToken(KEY, () => T0);
  const otherTeam = { ...KEY, teamId: 'OTHER00001' };
  assert.notEqual(await appleToken(otherTeam, () => T0), first);
  const again = await appleToken(KEY, () => T0 + 1000);
  const fresh = await appleToken(KEY, () => T0 + 2000, true);
  assert.notEqual(fresh, again);
  assert.equal((await readToken(fresh)).claims.iat, Math.floor((T0 + 2000) / 1000));
});

// ---------- The request ----------

test('the request: Apple’s headers, for the right app, priority and expiry from the notification', async () => {
  const item = ready(DEVICE.ok, { ttl: 45, priority: 'high', data: { ...ready(DEVICE.ok).data, tag: 'call:k1' } });
  const h = appleHeaders(item, 'com.voltrix.client', 'TOKEN', T0);
  assert.deepEqual(h, {
    authorization: 'bearer TOKEN',
    'apns-topic': 'com.voltrix.client',
    'apns-push-type': 'alert',
    'apns-priority': '10',
    'apns-expiration': String(Math.floor(T0 / 1000) + 45),
    'apns-collapse-id': 'call:k1',
    'content-type': 'application/json',
  });
  const normal = appleHeaders(ready(DEVICE.ok, { priority: 'normal', ttl: 99_999_999 }), 't', 'T', T0);
  assert.equal(normal['apns-priority'], '5');
  assert.equal(normal['apns-expiration'], String(Math.floor(T0 / 1000) + 2_419_200));
  // Apple allows a collapse ID of at most 64 bytes: a longer tag is left out rather than cut.
  const long = ready(DEVICE.ok, { data: { ...ready(DEVICE.ok).data, tag: 'x'.repeat(65) } });
  assert.equal(appleHeaders(long, 't', 'T', T0)['apns-collapse-id'], undefined);
});

test('the payload: the same words as Android, the app’s data in "body", and the right sound', () => {
  const message = applePayload(ready(DEVICE.ok, {}, {}));
  assert.ok('json' in message);
  assert.equal(message.topic, 'com.voltrix.client');
  assert.deepEqual(JSON.parse(message.json), {
    aps: { alert: { title: 'Thabo Nkosi', body: 'See you at 07:00' }, 'thread-id': 'messages', sound: 'default' },
    body: { push: 1, app: 'client', kind: 'message', url: '/chat/c1', chatId: 'c1' },
  });
  const data = ready(DEVICE.ok).data;
  const ring = ready(DEVICE.okCoach, {}, { app: 'coach', kind: 'call' });
  ring.data = { ...ring.data, channelId: 'calls_v1', subtitle: '2 new messages' };
  const call = applePayload(ring);
  assert.ok('json' in call);
  assert.equal(call.topic, 'com.voltrix.coach');
  const aps = JSON.parse(call.json).aps;
  assert.equal(aps.sound, RING);
  assert.equal(aps['thread-id'], 'calls');
  assert.equal(aps.alert.subtitle, '2 new messages');
  // Quiet hours, or the next message in a burst: in the list, without a sound or lighting the screen.
  const booked = ready(DEVICE.ok, {}, { kind: 'booked' });
  booked.data = { ...booked.data, channelId: 'quiet_v1' };
  const quiet = applePayload(booked);
  assert.ok('json' in quiet);
  assert.equal(JSON.parse(quiet.json).aps.sound, undefined);
  assert.equal(JSON.parse(quiet.json).aps['interruption-level'], 'passive');
  assert.equal(JSON.parse(quiet.json).aps['thread-id'], 'bookings');
  assert.deepEqual(applePayload(ready(DEVICE.ok, {}, { app: 'other' })), { problem: 'no_app' });
  assert.deepEqual(applePayload(ready(DEVICE.ok, { data: { ...data, body: 'not json' } })), { problem: 'no_app' });
  for (const [kind, group] of [
    ['missed_call', 'calls'],
    ['pack', 'bookings'],
    ['check_in_reply', 'updates'],
    ['something_new', 'updates'],
  ])
    assert.equal(category(kind), group);
});

test('the payload is never over 4 KB: a long message is shortened, never cut inside a character', () => {
  const data = ready(DEVICE.ok).data;
  for (const text of ['a'.repeat(5000), '🏋️'.repeat(2000), 'é'.repeat(4000)]) {
    const p = applePayload(ready(DEVICE.ok, { data: { ...data, message: text } }));
    assert.ok('json' in p);
    const size = new TextEncoder().encode(p.json).length;
    assert.ok(size <= MAX_PAYLOAD && size > MAX_PAYLOAD - 64, `${size} bytes`);
    const body = JSON.parse(p.json).aps.alert.body as string;
    assert.ok(body.endsWith('…') && text.startsWith(body.slice(0, -1)));
    assert.ok(!body.includes('�'));
  }
  // Short enough already: untouched.
  const p = applePayload(ready(DEVICE.ok, { data: { ...data, message: 'b'.repeat(3000) } }));
  assert.ok('json' in p && JSON.parse(p.json).aps.alert.body === 'b'.repeat(3000));
});

// ---------- Apple's answers ----------

async function sendOne(
  item: Ready,
  world: World = {},
  run: AppleRun = { fresh: null, refused: false },
  now = () => T0,
) {
  const seen: Seen[] = [];
  const outcome = await sendToApple(item, KEY, run, fakeFetch(world, seen, []), now, 300);
  return { outcome, seen };
}

test('Apple’s answers: sent, gone, try again, or failed', async () => {
  const cases: [string, Record<string, unknown>][] = [
    [DEVICE.ok, { result: 'sent' }],
    [DEVICE.unregistered, { result: 'gone', code: 'Unregistered' }],
    [DEVICE.badToken, { result: 'gone', code: 'BadDeviceToken' }],
    [DEVICE.wrongTopic, { result: 'failed', code: 'DeviceTokenNotForTopic' }],
    [DEVICE.tooBig, { result: 'failed', code: 'PayloadTooLarge' }],
    [DEVICE.tooMany, { result: 'retry', code: 'TooManyRequests', retry_after: 90 }],
    [DEVICE.down, { result: 'retry', code: 'InternalServerError', retry_after: undefined }],
    [DEVICE.shutdown, { result: 'retry', code: 'Shutdown', retry_after: undefined }],
    [DEVICE.net, { result: 'retry', code: 'network' }],
  ];
  for (const [device, expected] of cases) {
    const item = ready(device);
    const { outcome, seen } = await sendOne(item);
    assert.deepEqual(outcome, { id: item.id, ...expected }, device.slice(0, 2));
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, `${APPLE_ORIGIN}/3/device/${device}`);
  }
  // An answer with no reason, or one that isn't JSON.
  assert.deepEqual(await judgeApple(new Response('oops', { status: 404 }), 7), {
    id: 7,
    result: 'failed',
    code: 'HTTP_404',
  });
});

test('a request that hangs counts as "try again"', async () => {
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const item = ready(DEVICE.hang);
    const started = Date.now();
    const { outcome } = await sendOne(item);
    assert.deepEqual(outcome, { id: item.id, result: 'retry', code: 'network' });
    assert.ok(Date.now() - started < 5000);
  } finally {
    clearInterval(keepAlive);
  }
});

test('a token that is not an Apple one is forgotten without asking Apple, and never put in the address', async () => {
  for (const token of ['APA91b-firebase-token-000000000000000', `${DEVICE.ok}/../../other`, 'g'.repeat(64)]) {
    const item = ready(token);
    const { outcome, seen } = await sendOne(item);
    assert.deepEqual(outcome, { id: item.id, result: 'gone', code: 'BadDeviceToken' });
    assert.equal(seen.length, 0);
  }
  const noApp = ready(DEVICE.ok, {}, { app: undefined });
  assert.deepEqual((await sendOne(noApp)).outcome, { id: noApp.id, result: 'failed', code: 'no_app' });
});

test('a token Apple says has run out: one new token for the whole run, and the notification goes', async () => {
  // A token kept from earlier that Apple now refuses as expired.
  await appleToken(KEY, () => T0 - 30 * 60_000);
  const run: AppleRun = { fresh: null, refused: false };
  const world = { expiredBefore: Math.floor(T0 / 1000) };
  const items = [ready(DEVICE.ok), ready(DEVICE.ok), ready(DEVICE.okCoach, {}, { app: 'coach' })];
  const seen: Seen[] = [];
  const outcomes = await Promise.all(
    items.map((item) => sendToApple(item, KEY, run, fakeFetch(world, seen, []), () => T0, 300)),
  );
  assert.deepEqual(
    outcomes.map((o) => o.result),
    ['sent', 'sent', 'sent'],
  );
  const tokens = new Set(seen.map((s) => s.headers.authorization));
  assert.equal(tokens.size, 2, 'the old token, then one new one');
  assert.equal(seen.length, 6, 'each sent twice: refused, then with the new token');
  assert.equal(run.refused, false);
});

test('Apple refuses the key itself: "apple_push_key", and the rest of the run doesn’t ask again', async () => {
  const run: AppleRun = { fresh: null, refused: false };
  const first = await sendOne(ready(DEVICE.ok), { revoked: true }, run);
  assert.deepEqual(first.outcome.code, 'apple_push_key');
  assert.equal(first.outcome.result, 'failed');
  assert.equal(first.seen.length, 2, 'once, then once more with a new token');
  const rest = await sendOne(ready(DEVICE.ok), { revoked: true }, run);
  assert.equal(rest.outcome.code, 'apple_push_key');
  assert.equal(rest.seen.length, 0);
  // A key that isn't the one Apple has (a different .p8 under the same IDs).
  appleTokenCache.value = null;
  const wrong = readAppleKey({ p8: OTHER_P8, keyId: KEY_ID, teamId: TEAM_ID }) as AppleKey;
  const seen: Seen[] = [];
  const out = await sendToApple(
    ready(DEVICE.ok),
    wrong,
    { fresh: null, refused: false },
    fakeFetch({}, seen, []),
    () => T0,
    300,
  );
  assert.equal(out.code, 'apple_push_key');
  assert.equal(seen.length, 2);
  // Set, but not a key at all: nothing goes to Apple.
  assert.equal(
    (await sendToApple(ready(DEVICE.ok), 'bad', run, fakeFetch({}, [], []), () => T0, 300)).code,
    'apple_push_key',
  );
  const notEc = readAppleKey({ p8: b64(new Uint8Array(64)), keyId: KEY_ID, teamId: TEAM_ID }) as AppleKey;
  appleTokenCache.value = null;
  const none: Seen[] = [];
  const bad = await sendToApple(
    ready(DEVICE.ok),
    notEc,
    { fresh: null, refused: false },
    fakeFetch({}, none, []),
    () => T0,
    300,
  );
  assert.equal(bad.code, 'apple_push_key');
  assert.equal(none.length, 0);
});

test('a refused token that is already the run’s new one: the key is wrong, and it isn’t sent again', async () => {
  // Another notification in this run had its token refused first, so the new token is already the one in use.
  const run: AppleRun = { fresh: appleToken(KEY, () => T0, true), refused: false };
  const { outcome, seen } = await sendOne(ready(DEVICE.ok), { revoked: true }, run);
  assert.equal(outcome.code, 'apple_push_key');
  assert.equal(seen.length, 1, 'asked once, never twice with the same token');
  assert.equal(run.refused, true);
});

test('notifications sent side by side share one token; a key that can’t sign isn’t kept', async () => {
  const tokens = await Promise.all([1, 2, 3].map(() => appleToken(KEY, () => T0)));
  assert.equal(new Set(tokens).size, 1);
  // The whole function, cold, with eight iPhones in one run: one token for all of them.
  appleTokenCache.value = null;
  const r = await wake({ claim: [Array.from({ length: 8 }, () => ready(DEVICE.ok))] }, { ...apple });
  assert.equal(toApple(r.seen).length, 8);
  assert.equal(new Set(toApple(r.seen).map((s) => s.headers.authorization)).size, 1);
  const notEc = readAppleKey({ p8: b64(new Uint8Array(64)), keyId: KEY_ID, teamId: TEAM_ID }) as AppleKey;
  appleTokenCache.value = null;
  await assert.rejects(appleToken(notEc, () => T0));
  assert.equal(appleTokenCache.value, null);
});

// ---------- The whole function ----------

const mixed = () => [
  [
    ready(DEVICE.ok),
    { ...ready('x'), platform: 'android' as const, token: 'tok-android-00000000000000000001' },
    ready(DEVICE.unregistered),
  ],
];
const results = (done: Record<string, unknown>[]) => done.map((d) => `${d.result}${d.code ? ':' + d.code : ''}`);

test('without the Apple secrets: Android exactly as before, iPhones end as not_set_up, Apple is never asked', async () => {
  const r = await wake({ claim: mixed() }, { ...google });
  assert.equal(r.status, 200);
  assert.deepEqual(results(r.done), ['failed:not_set_up', 'sent', 'failed:not_set_up']);
  assert.equal(toApple(r.seen).length, 0);
  assert.equal(r.seen.filter((s) => s.url.startsWith('https://fcm.googleapis.com/')).length, 1);
  // Firebase not set up either: nothing is taken, as before.
  const none = await wake({ claim: mixed() }, {});
  assert.equal(none.status, 503);
  assert.equal(none.body.error, 'not_set_up');
  assert.ok(!none.seen.some((s) => s.url.endsWith('/push_claim')));
  // Google refuses its key and there is no Apple key: 503, nothing taken, as before.
  tokenCache.value = null;
  const refused = await wake({ claim: mixed(), google: 'refused' }, { ...google });
  assert.equal(refused.status, 503);
  assert.deepEqual(refused.body, { error: 'google_sign_in', code: 'invalid_grant' });
  assert.ok(!refused.seen.some((s) => s.url.endsWith('/push_claim')));
});

test('with both: each phone goes to its own service', async () => {
  const r = await wake({ claim: mixed() }, { ...google, ...apple });
  assert.equal(r.status, 200);
  assert.deepEqual(results(r.done), ['sent', 'sent', 'gone:Unregistered']);
  assert.deepEqual(
    { sent: r.body.sent, gone: r.body.gone, retry: r.body.retry, failed: r.body.failed },
    { sent: 2, gone: 1, retry: 0, failed: 0 },
  );
  assert.equal(toApple(r.seen).length, 2);
  assert.ok(toApple(r.seen).every((s) => !s.body.includes('tok-android')));
  assert.ok(!r.seen.some((s) => s.url.startsWith('https://fcm.') && s.body.includes(DEVICE.ok)));
});

test('Apple only: iPhones are sent, Android waits to be tried again, Google is never asked', async () => {
  const r = await wake({ claim: mixed() }, { ...apple });
  assert.equal(r.status, 200);
  assert.deepEqual(results(r.done), ['sent', 'retry:not_set_up', 'gone:Unregistered']);
  assert.equal(toGoogle(r.seen).length, 0);
  // Google refuses its key: Android waits, iPhones still go.
  const refused = await wake({ claim: mixed(), google: 'refused' }, { ...google, ...apple });
  assert.equal(refused.status, 200);
  assert.deepEqual(results(refused.done), ['sent', 'retry:invalid_grant', 'gone:Unregistered']);
});

test('Apple secrets set but wrong: iPhones fail as apple_push_key, Android is untouched', async () => {
  const r = await wake({ claim: mixed() }, { ...google, apnsKey: P8, apnsKeyId: 'nope', apnsTeamId: TEAM_ID });
  assert.equal(r.status, 200);
  assert.deepEqual(results(r.done), ['failed:apple_push_key', 'sent', 'failed:apple_push_key']);
  assert.equal(toApple(r.seen).length, 0);
});

test('nothing private is logged: no device token, key, Apple or Google token, words or IDs', async () => {
  const r = await wake({ claim: mixed(), expiredBefore: Math.floor(T0 / 1000) + 1 }, { ...google, ...apple });
  const tokens = toApple(r.seen).map((s) => s.headers.authorization.slice(7));
  const all = r.logged.join('\n');
  assert.ok(r.logged.length > 0);
  for (const secret of [
    DEVICE.ok,
    DEVICE.unregistered,
    'tok-android',
    b64(pkcs8).slice(20, 60),
    KEY_ID,
    TEAM_ID,
    GOOGLE_ACCESS,
    SERVICE_KEY,
    CRON,
    'Thabo',
    'See you at',
    ...tokens,
  ])
    assert.ok(!all.includes(secret), `logged ${secret.slice(0, 12)}`);
});
