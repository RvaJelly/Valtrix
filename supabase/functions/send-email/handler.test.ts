// Tests for handler.ts with a fake database (service_status and the person's profile) and a fake Resend,
// injected as fetch. Nothing leaves the machine. Needs the functions' language packs first; written with
// node:test and node:assert, which Deno also has, so either runs it:
//   node i18n/tools/build.mjs --functions
//   node --test --experimental-strip-types --no-warnings supabase/functions/send-email/handler.test.ts
//   deno test supabase/functions/send-email/handler.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test as nodeTest } from 'node:test';

import { goldenCases, GOLDEN_URL, kept } from './golden-english.mjs';
import {
  emailsFor,
  handle,
  PROFILE_WAIT_MS,
  publicKey,
  RESEND,
  TOLERANCE_SECONDS,
  type EmailMode,
  type Env,
  type Loaders,
} from './handler.ts';
import { compileText } from '../_shared/i18n/core/message.ts';
import { packs, type Pack } from '../_shared/i18n/packs.ts';

// Made-up values only.
const SECRET_BYTES = 'made-up-hook-secret-0123456789ab';
const SECRET = `v1,whsec_${btoa(SECRET_BYTES)}`;
const RESEND_KEY = 're_made_up_key_should_never_show';
const FROM = 'Voltrix <no-reply@auth.example.test>';
const URL_ = 'https://project.supabase.example';
const NOW = 1_800_000_000_000;
const ME = 'tess@example.test';
const NEW = 'tess.new@example.test';
const CODE = '12345678';
const CODE_NEW = '87654321';
const HASH = 'hash-made-up-aaaaaaaaaaaaaaaa';
const HASH_NEW = 'hash-made-up-bbbbbbbbbbbbbbbb';
const REDIRECT = 'voltrixcoach://';

const env: Env = { url: URL_, anonKey: 'anon-key', hookSecret: SECRET, resendKey: RESEND_KEY, from: FROM };

type Call = { url: string; init: RequestInit };
type Sent = { from: string; to: string[]; subject: string; html: string; text: string; key: string; idem: string };

// A fake world: service_status answers `status` (an object, a status code, 'down', or 'hang': never, until the
// caller gives up), Resend answers `resend`, the profiles table answers `profile` (rows, a status code, 'down',
// 'hang', or 'deaf': never, whatever the caller does).
function world(status: unknown = { email_mode: 'both' }, resend: number | 'down' = 200, profile: unknown = 404) {
  const calls: Call[] = [];
  const sent: Sent[] = [];
  const logs: string[] = [];
  const hang = (init: RequestInit) =>
    new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  const fetchFn = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === `${URL_}/rest/v1/rpc/service_status`) {
      if (status === 'down') throw new TypeError('network down');
      if (status === 'hang') return hang(init);
      if (typeof status === 'number') return new Response('{}', { status });
      return new Response(JSON.stringify(status), { status: 200 });
    }
    if (url.startsWith(`${URL_}/rest/v1/profiles?`)) {
      if (profile === 'down') throw new TypeError('network down');
      if (profile === 'hang') return hang(init);
      if (profile === 'deaf') return new Promise<Response>(() => {});
      if (typeof profile === 'number') return new Response('{}', { status: profile });
      return new Response(JSON.stringify(profile), { status: 200 });
    }
    if (url === RESEND) {
      if (resend === 'down') throw new TypeError('network down');
      const headers = new Headers(init.headers);
      const body = JSON.parse(String(init.body));
      sent.push({
        ...body,
        key: headers.get('authorization') ?? '',
        idem: headers.get('idempotency-key') ?? '',
      });
      return new Response(JSON.stringify(resend === 200 ? { id: 'made-up' } : { message: 'no' }), { status: resend });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
  return { calls, sent, logs, deps: { fetch: fetchFn, now: () => NOW, log: (line: string) => logs.push(line) } };
}

async function sign(body: string, id = 'msg_made_up_1', ts = Math.floor(NOW / 1000), secret = SECRET_BYTES) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  let raw = '';
  for (const byte of mac) raw += String.fromCharCode(byte);
  return { 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': `v1,${btoa(raw)}` };
}

async function hook(payload: unknown, extra: { headers?: Record<string, string>; body?: string } = {}) {
  const body = extra.body ?? JSON.stringify(payload);
  const headers = { 'content-type': 'application/json', ...(await sign(body)), ...extra.headers };
  return new Request('https://fn.example/send-email', { method: 'POST', headers, body });
}

const signup = (overrides: Record<string, unknown> = {}) => ({
  user: { id: 'made-up-user', email: ME, user_metadata: { full_name: 'Tess Trainer' } },
  email_data: {
    token: CODE,
    token_hash: HASH,
    redirect_to: REDIRECT,
    email_action_type: 'signup',
    site_url: 'https://site.example',
    token_new: '',
    token_hash_new: '',
    ...overrides,
  },
});

const linkFor = (hash: string, type: string) =>
  `${URL_}/auth/v1/verify?token=${hash}&type=${type}&redirect_to=${encodeURIComponent(REDIRECT)}`;

const test = (name: string, fn: () => Promise<void> | void) => nodeTest(name, fn);

// ---------------------------------------------------------------------------------------------------------

test('not set up: 503, nothing read or sent, for each missing secret', async () => {
  for (const missing of ['hookSecret', 'resendKey', 'from'] as const) {
    const w = world();
    const res = await handle(await hook(signup()), { ...env, [missing]: missing === 'from' ? '  ' : null }, w.deps);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: { http_code: 503, message: 'Email sending isn’t set up yet.' } });
    assert.equal(w.calls.length, 0);
  }
});

test('only POST', async () => {
  const w = world();
  const res = await handle(new Request('https://fn.example/send-email'), env, w.deps);
  assert.equal(res.status, 405);
  assert.equal(w.calls.length, 0);
});

test('the signature: refused when missing, wrong, for another body, too old or too new', async () => {
  const body = JSON.stringify(signup());
  const cases: Record<string, Record<string, string>> = {
    'no headers': { 'webhook-id': '', 'webhook-timestamp': '', 'webhook-signature': '' },
    'another secret': await sign(body, 'msg_made_up_1', Math.floor(NOW / 1000), 'another-made-up-secret-012345'),
    'another body': await sign(body + ' '),
    'another id': { ...(await sign(body)), 'webhook-id': 'msg_made_up_2' },
    'too old': await sign(body, 'msg_made_up_1', Math.floor(NOW / 1000) - TOLERANCE_SECONDS - 1),
    'too new': await sign(body, 'msg_made_up_1', Math.floor(NOW / 1000) + TOLERANCE_SECONDS + 1),
    'not v1': {
      ...(await sign(body)),
      'webhook-signature': (await sign(body))['webhook-signature'].replace('v1,', 'v2,'),
    },
    garbage: { ...(await sign(body)), 'webhook-signature': 'v1,@@@ v1, ,' },
    'timestamp not a number': { ...(await sign(body)), 'webhook-timestamp': '1e9' },
  };
  for (const [name, headers] of Object.entries(cases)) {
    const w = world();
    const req = new Request('https://fn.example/send-email', { method: 'POST', headers, body });
    const res = await handle(req, env, w.deps);
    assert.equal(res.status, 401, name);
    assert.equal(w.calls.length, 0, name);
  }
});

test('the signature: accepted with either secret form, and among several signatures', async () => {
  const body = JSON.stringify(signup());
  const good = await sign(body);
  for (const hookSecret of [SECRET, `whsec_${btoa(SECRET_BYTES)}`, ` ${SECRET} `]) {
    const w = world();
    const req = new Request('https://fn.example/send-email', {
      method: 'POST',
      headers: { ...good, 'webhook-signature': `v1,AAAA ${good['webhook-signature']}` },
      body,
    });
    const res = await handle(req, { ...env, hookSecret }, w.deps);
    assert.equal(res.status, 200);
    assert.equal(w.sent.length, 1);
  }
  // A secret that is too short or not base64 never matches.
  for (const hookSecret of ['v1,whsec_c2hvcnQ=', 'v1,whsec_%%%']) {
    const w = world();
    const res = await handle(await hook(signup()), { ...env, hookSecret }, w.deps);
    assert.equal(res.status, 401);
  }
});

test('a body too large, or not JSON, sends nothing', async () => {
  let w = world();
  let res = await handle(await hook(null, { body: 'x'.repeat(70 * 1024) }), env, w.deps);
  assert.equal(res.status, 413);
  w = world();
  res = await handle(await hook(null, { body: '{not json' }), env, w.deps);
  assert.equal(res.status, 400);
  assert.equal(w.sent.length, 0);
});

// ---------------------------------------------------------------------------------------------------------

test('sign-up, mode link: the link only, as today', async () => {
  const w = world({ email_mode: 'link' });
  const res = await handle(await hook(signup()), env, w.deps);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '');
  assert.equal(w.sent.length, 1);
  const [mail] = w.sent;
  assert.deepEqual(mail.to, [ME]);
  assert.equal(mail.from, FROM);
  assert.equal(mail.key, `Bearer ${RESEND_KEY}`);
  assert.equal(mail.idem, 'msg_made_up_1-0');
  assert.equal(mail.subject, 'Confirm your email for Voltrix');
  assert.ok(mail.html.includes(`href="${linkFor(HASH, 'signup').replace(/&/g, '&amp;')}"`));
  assert.ok(mail.text.includes(`Confirm your email: ${linkFor(HASH, 'signup')}`));
  assert.ok(!mail.html.includes(CODE) && !mail.text.includes(CODE), 'no code in link mode');
  assert.ok(mail.text.includes('If you didn’t sign up for Voltrix, you can ignore this email.'));
});

test('sign-up, mode both: the code first, then the link for older versions', async () => {
  const w = world({ email_mode: 'both' });
  const res = await handle(await hook(signup()), env, w.deps);
  assert.equal(res.status, 200);
  const [mail] = w.sent;
  assert.equal(mail.subject, `Your Voltrix code: ${CODE}`);
  assert.ok(mail.text.indexOf(CODE) < mail.text.indexOf('older version'));
  assert.ok(mail.text.includes('Enter this code in the Voltrix app to finish signing up:'));
  assert.ok(mail.text.includes('It works for 10 minutes.'));
  assert.ok(
    mail.text.includes(
      `Using an older version of the app? Confirm your email here instead: ${linkFor(HASH, 'signup')}`,
    ),
  );
  assert.ok(mail.html.includes('<p dir="ltr"'));
});

test('sign-up, mode code: the code only', async () => {
  const w = world({ email_mode: 'code' });
  await handle(await hook(signup()), env, w.deps);
  const [mail] = w.sent;
  assert.equal(mail.subject, `Your Voltrix code: ${CODE}`);
  assert.ok(mail.text.includes(CODE));
  assert.ok(!mail.html.includes('/auth/v1/verify') && !mail.text.includes('/auth/v1/verify'), 'no link');
  assert.ok(!mail.text.includes('older version'));
});

test('the mode: a database without the switch means link; one that cannot be reached means both', async () => {
  const cases: [unknown, EmailMode][] = [
    [{ maintenance: false }, 'link'],
    [{ email_mode: 'sms' }, 'link'],
    [{ email_mode: 'code' }, 'code'],
    [500, 'both'],
    ['down', 'both'],
    [null, 'both'],
  ];
  for (const [status, mode] of cases) {
    const w = world(status);
    await handle(await hook(signup()), env, w.deps);
    const [mail] = w.sent;
    const shows = mail.subject.startsWith('Your Voltrix code')
      ? mail.text.includes('/auth/v1/verify')
        ? 'both'
        : 'code'
      : 'link';
    assert.equal(shows, mode, JSON.stringify(status));
    // Read with the public key only, as the apps do.
    const call = w.calls.find((c) => c.url.endsWith('/rpc/service_status'))!;
    assert.equal(new Headers(call.init.headers).get('apikey'), 'anon-key');
    assert.equal(new Headers(call.init.headers).get('authorization'), null);
  }
});

test('a new password, in each mode', async () => {
  const recovery = signup({ email_action_type: 'recovery' });
  const seen: Record<string, Sent> = {};
  for (const mode of ['link', 'both', 'code'] as const) {
    const w = world({ email_mode: mode });
    assert.equal((await handle(await hook(recovery), env, w.deps)).status, 200);
    seen[mode] = w.sent[0];
  }
  assert.equal(seen.link.subject, 'Choose a new Voltrix password');
  assert.ok(seen.link.text.includes(linkFor(HASH, 'recovery')));
  assert.ok(!seen.link.text.includes(CODE));
  assert.equal(seen.both.subject, `Your Voltrix code: ${CODE}`);
  assert.ok(seen.both.text.includes('to choose a new password:'));
  assert.ok(seen.both.text.includes(`Choose a new password here instead: ${linkFor(HASH, 'recovery')}`));
  assert.ok(!seen.code.text.includes('/auth/v1/verify'));
  for (const mail of Object.values(seen)) {
    assert.ok(
      mail.text.includes('If you didn’t ask for it, your password hasn’t changed and you can ignore this email.'),
    );
  }
});

test('a new email with Secure Email Change: one email to each address, with Supabase’s reversed names', async () => {
  const payload = {
    user: { email: ME, new_email: NEW },
    email_data: {
      email_action_type: 'email_change',
      token: CODE, // goes with the current address
      token_hash: HASH, // goes with the new address
      token_new: CODE_NEW, // goes with the new address
      token_hash_new: HASH_NEW, // goes with the current address
      redirect_to: REDIRECT,
    },
  };
  for (const mode of ['link', 'both', 'code'] as const) {
    const w = world({ email_mode: mode });
    assert.equal((await handle(await hook(payload), env, w.deps)).status, 200);
    assert.equal(w.sent.length, 2);
    const toNew = w.sent.find((m) => m.to[0] === NEW)!;
    const toMe = w.sent.find((m) => m.to[0] === ME)!;
    assert.deepEqual(w.sent.map((m) => m.idem).sort(), ['msg_made_up_1-0', 'msg_made_up_1-1']);
    if (mode === 'link') {
      assert.ok(toNew.text.includes(linkFor(HASH, 'email_change')));
      assert.ok(toMe.text.includes(linkFor(HASH_NEW, 'email_change')));
      assert.ok(!toNew.text.includes(CODE_NEW) && !toMe.text.includes(CODE));
    } else {
      assert.equal(toNew.subject, `Your Voltrix code: ${CODE_NEW}`);
      assert.equal(toMe.subject, `Your Voltrix code: ${CODE}`);
      assert.ok(toNew.text.includes(`to confirm ${NEW} as your new email address:`));
      assert.ok(toMe.text.includes(`to confirm you’re changing your email to ${NEW}:`));
      assert.ok(toMe.text.includes('If you didn’t ask for this, sign in to Voltrix and change your password.'));
      assert.ok(toNew.text.includes('If you didn’t ask for this, you can ignore this email.'));
      assert.equal(toNew.text.includes(linkFor(HASH, 'email_change')), mode === 'both');
      assert.equal(toMe.text.includes(linkFor(HASH_NEW, 'email_change')), mode === 'both');
    }
    // Neither address gets the other one's code.
    assert.ok(!toNew.text.includes(CODE));
    assert.ok(!toMe.text.includes(CODE_NEW));
  }
});

test('a new email without Secure Email Change: one email, to the new address', async () => {
  const payload = {
    user: { email: ME, new_email: NEW },
    email_data: { email_action_type: 'email_change', token: CODE, token_hash: HASH, token_new: '', token_hash_new: '' },
  };
  const w = world({ email_mode: 'code' });
  assert.equal((await handle(await hook(payload), env, w.deps)).status, 200);
  assert.equal(w.sent.length, 1);
  assert.deepEqual(w.sent[0].to, [NEW]);
  assert.equal(w.sent[0].subject, `Your Voltrix code: ${CODE}`);
});

test('a new email with no new address sends nothing', async () => {
  const w = world();
  const payload = {
    user: { email: ME },
    email_data: { email_action_type: 'email_change', token: CODE, token_hash: HASH },
  };
  const res = await handle(await hook(payload), env, w.deps);
  assert.equal(res.status, 400);
  assert.equal(w.sent.length, 0);
});

test('confirming it’s you: always the code, even in mode link', async () => {
  const w = world({ email_mode: 'link' });
  const payload = { user: { email: ME }, email_data: { email_action_type: 'reauthentication', token: CODE } };
  assert.equal((await handle(await hook(payload), env, w.deps)).status, 200);
  assert.equal(w.sent[0].subject, `Your Voltrix code: ${CODE}`);
  assert.ok(w.sent[0].text.includes('to confirm it’s you:'));
});

test('an invite: always the link', async () => {
  const w = world({ email_mode: 'code' });
  const payload = signup({ email_action_type: 'invite' });
  assert.equal((await handle(await hook(payload), env, w.deps)).status, 200);
  assert.equal(w.sent[0].subject, 'You’re invited to Voltrix');
  assert.ok(w.sent[0].text.includes(linkFor(HASH, 'invite')));
});

test('the security notices (kept off) send nothing and still answer 200', async () => {
  for (const kind of ['password_changed_notification', 'email_changed_notification', 'something_new']) {
    const w = world();
    const payload = { user: { email: ME }, email_data: { email_action_type: kind } };
    const res = await handle(await hook(payload), env, w.deps);
    assert.equal(res.status, 200, kind);
    assert.equal(w.sent.length, 0, kind);
  }
  // An unknown kind that carries a code gets a plain code email.
  const w = world();
  await handle(
    await hook({ user: { email: ME }, email_data: { email_action_type: 'new_kind', token: CODE } }),
    env,
    w.deps,
  );
  assert.equal(w.sent[0].subject, `Your Voltrix code: ${CODE}`);
});

test('no code where one is needed: the link instead; neither: nothing sent', async () => {
  let w = world({ email_mode: 'code' });
  await handle(await hook(signup({ token: '' })), env, w.deps);
  assert.equal(w.sent[0].subject, 'Confirm your email for Voltrix');
  w = world({ email_mode: 'link' });
  await handle(await hook(signup({ token_hash: '' })), env, w.deps);
  assert.equal(w.sent[0].subject, `Your Voltrix code: ${CODE}`);
  w = world({ email_mode: 'both' });
  const res = await handle(await hook(signup({ token: '', token_hash: '' })), env, w.deps);
  assert.equal(res.status, 400);
  assert.equal(w.sent.length, 0);
});

test('Resend busy or failing: the hook says so, in plain words', async () => {
  let w = world({ email_mode: 'both' }, 429);
  let res = await handle(await hook(signup()), env, w.deps);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), {
    error: { http_code: 429, message: 'Too many emails right now. Try again in a minute.' },
  });
  for (const resend of [500, 422, 'down'] as const) {
    w = world({ email_mode: 'both' }, resend);
    res = await handle(await hook(signup()), env, w.deps);
    assert.equal(res.status, 500, String(resend));
    assert.equal((await res.json()).error.message, 'We couldn’t send the email. Try again in a minute.');
  }
});

test('nothing personal or secret in the logs', async () => {
  const lines: string[] = [];
  const payloads = [
    signup(),
    {
      user: { email: ME, new_email: NEW },
      email_data: {
        email_action_type: 'email_change',
        token: CODE,
        token_hash: HASH,
        token_new: CODE_NEW,
        token_hash_new: HASH_NEW,
      },
    },
    { user: { email: ME }, email_data: { email_action_type: 'email_change', token: CODE, token_hash: HASH } },
  ];
  for (const resend of [200, 500] as const) {
    for (const payload of payloads) {
      const w = world({ email_mode: 'both' }, resend);
      await handle(await hook(payload), env, w.deps);
      lines.push(...w.logs);
    }
  }
  const w = world();
  await handle(await hook(signup(), { headers: { 'webhook-signature': 'v1,AAAA' } }), env, w.deps);
  await handle(await hook(signup()), { ...env, resendKey: null }, w.deps);
  lines.push(...w.logs);
  assert.ok(lines.length >= 8);
  const all = lines.join('\n');
  for (const secret of [ME, NEW, CODE, CODE_NEW, HASH, HASH_NEW, RESEND_KEY, SECRET_BYTES, 'Tess', 'tess', REDIRECT]) {
    assert.ok(!all.includes(secret), `the logs show ${secret}`);
  }
});

test('every subject names Voltrix and stays under 78 characters; the HTML escapes what it shows', () => {
  const kinds = ['signup', 'recovery', 'magiclink', 'email', 'invite', 'reauthentication', 'email_change'];
  for (const kind of kinds) {
    for (const mode of ['link', 'both', 'code'] as const) {
      const built = emailsFor(
        {
          user: { email: ME, new_email: 'a&b<i>@example.test' },
          email_data: {
            email_action_type: kind,
            token: CODE,
            token_hash: 'x"&<y>',
            token_new: CODE_NEW,
            token_hash_new: HASH_NEW,
            redirect_to: 'https://a.example/?q="<b>"',
          },
        },
        mode,
        URL_,
      );
      if ('problem' in built) {
        // A new address that isn't one ("<" and ">" aren't allowed) is refused, not sent.
        assert.equal(kind, 'email_change');
        continue;
      }
      for (const mail of built.emails) {
        assert.ok(mail.subject.includes('Voltrix'), `${kind} ${mode}`);
        assert.ok(mail.subject.length < 78, `${kind} ${mode}`);
        assert.ok(!/<b>|<y>|x"&/.test(mail.html), `${kind} ${mode} escapes`);
        assert.ok(!mail.subject.includes('\u2014') && !mail.text.includes('\u2014'), 'no em-dashes');
      }
    }
  }
  // An address may hold & and ', which the HTML must escape.
  const odd = "o'brien&co@example.test";
  const built = emailsFor(
    {
      user: { email: ME, new_email: odd },
      email_data: {
        email_action_type: 'email_change',
        token: CODE,
        token_hash: HASH,
        token_new: CODE_NEW,
        token_hash_new: HASH_NEW,
      },
    },
    'code',
    URL_,
  );
  assert.ok(!('problem' in built));
  if (!('problem' in built)) {
    assert.equal(built.emails.length, 2);
    for (const mail of built.emails) {
      assert.ok(mail.html.includes('o&#39;brien&amp;co@example.test'));
      assert.ok(!mail.html.includes(odd));
      assert.ok(mail.text.includes(odd));
    }
  }
});

test('publicKey: the publishable key first, else the anon key', () => {
  assert.equal(publicKey('{"default":"sb_publishable_made_up"}', 'anon'), 'sb_publishable_made_up');
  assert.equal(publicKey('{"web":"sb_publishable_web"}', 'anon'), 'sb_publishable_web');
  assert.equal(publicKey('not json', ' anon '), 'anon');
  assert.equal(publicKey(undefined, undefined), '');
});

// ---------------------------------------------------------------------------------------------------------
// The person's language (docs/worldwide/DESIGN.md 7.3)

test('English: every kind, mode and shape of call writes exactly what the hook wrote before it knew languages', async () => {
  const golden = JSON.parse(readFileSync(new URL('./golden-english.json', import.meta.url), 'utf8')) as {
    case: string;
    mode: EmailMode;
    result: unknown;
  }[];
  const cases = new Map(goldenCases() as [string, unknown][]);
  assert.equal(golden.length, cases.size * 3);
  for (const g of golden) {
    const built = emailsFor(cases.get(g.case) as Parameters<typeof emailsFor>[0], g.mode, GOLDEN_URL);
    assert.deepEqual(kept(built), g.result, `${g.case}, ${g.mode}`);
    if ('emails' in built) for (const mail of built.emails) assert.ok(mail.html.includes('<html lang="en" dir="ltr">'));
  }
  // And through the hook itself, with no language anywhere.
  const w = world({ email_mode: 'both' });
  await handle(await hook(signup()), env, w.deps);
  const want = (golden.find((g) => g.case === 'signup' && g.mode === 'both')!.result as { emails: unknown[] }).emails[0];
  assert.deepEqual(kept({ emails: [{ ...w.sent[0], to: w.sent[0].to[0] }] }).emails[0], want);
});

// Arabic, made here from the English pack and Arabic CLDR (no translation is visible yet, so the build makes only
// English): the words of a sign-up and a change of address in made-up Arabic, every other key English, as the build
// fills a language's gaps. Right to left, with six plural forms.
const en = (await packs.en()).default;
const ar: Pack = structuredClone(en);
(ar as { locale: string }).locale = 'ar';
(ar as { dir: string }).dir = 'rtl';
(ar as { format: unknown }).format = JSON.parse(readFileSync(new URL('../../../i18n/data/cldr/ar.json', import.meta.url), 'utf8'));
const ARABIC: Record<string, string> = {
  'server.email.code.subject': 'رمز Voltrix الخاص بك: {code}',
  'server.email.code.heading': 'رمز Voltrix الخاص بك',
  'server.email.code.worksFor':
    '{minutes, plural, zero {يعمل # دقيقة} one {يعمل دقيقة واحدة} two {يعمل دقيقتين} few {يعمل # دقائق} many {يعمل # دقيقة} other {يعمل # دقيقة}}.',
  'server.email.link.worksOnce': 'يعمل الرابط مرة واحدة، لوقت قصير.',
  'server.email.link.line': '{label}: {url}',
  'server.email.signUp.codeIntro': 'أدخل هذا الرمز في تطبيق Voltrix لإكمال التسجيل:',
  'server.email.signUp.older': 'هل تستخدم إصدارًا أقدم من التطبيق؟ <link>أكّد بريدك الإلكتروني هنا</link> بدلًا من ذلك.',
  'server.email.signUp.olderText': 'هل تستخدم إصدارًا أقدم من التطبيق؟ أكّد بريدك الإلكتروني هنا بدلًا من ذلك: {url}',
  'server.email.signUp.subject': 'أكّد بريدك الإلكتروني لـ Voltrix',
  'server.email.signUp.heading': 'أكّد بريدك الإلكتروني',
  'server.email.signUp.linkIntro': 'افتح هذا الرابط لإكمال التسجيل في Voltrix.',
  'server.email.signUp.button': 'أكّد بريدك الإلكتروني',
  'server.email.signUp.ignore': 'إذا لم تسجّل في Voltrix، يمكنك تجاهل هذه الرسالة.',
  'server.email.newAddress.codeIntro': 'أدخل هذا الرمز في تطبيق Voltrix لتأكيد {email} عنوانًا جديدًا لبريدك:',
  'server.email.currentAddress.codeIntro': 'أدخل هذا الرمز في تطبيق Voltrix لتأكيد أنك تغيّر بريدك إلى {email}:',
};
const KINDS = { code: 'ltr', url: 'ltr', email: 'ltr', label: 'text' } as const;
const arMessages = [...ar.messages];
for (const [key, text] of Object.entries(ARABIC)) {
  const at = ar.keys!.indexOf(key);
  assert.ok(at >= 0, key);
  arMessages[at] = compileText(text, KINDS);
}
(ar as { messages: unknown }).messages = arMessages;
const withArabic: Loaders = { ...packs, ar: async () => ({ default: ar }) };

const LRM = '\u200e';
const ID = '0b5d6a3e-7c1f-4e2a-9d8b-3f4a5b6c7d8e';
const SERVICE = 'sb_secret_made_up_never_show';
const envLang: Env = { ...env, serviceKey: SERVICE };
const person = (payload: { user?: Record<string, unknown> }, meta: Record<string, unknown> = {}) => ({
  ...payload,
  user: { ...payload.user, id: ID, user_metadata: { full_name: 'Tess Trainer', ...meta } },
});
const inArabic = { locale: 'ar', formats: null, country: 'EG' };
const languageOf = (mail: Sent) => /<html lang="([^"]*)" dir="([^"]*)">/.exec(mail.html)?.slice(1).join(' ');

test('a right-to-left language: lang and dir, the code left to right, the address and the links marked', async () => {
  const w = world({ email_mode: 'both' }, 200, [inArabic]);
  assert.equal((await handle(await hook(person(signup())), envLang, { ...w.deps, packs: withArabic })).status, 200);
  const [mail] = w.sent;
  assert.equal(languageOf(mail), 'ar rtl');
  assert.equal(mail.subject, `رمز Voltrix الخاص بك: ${LRM}${CODE}${LRM}`);
  assert.ok(mail.html.includes(`<p dir="ltr" style="margin:0 0 16px;font-size:32px`), 'the code stays left to right');
  assert.ok(mail.html.includes(`>${CODE}</p>`));
  assert.ok(mail.text.startsWith('رمز Voltrix الخاص بك\n\nأدخل هذا الرمز في تطبيق Voltrix لإكمال التسجيل:\n\n12345678\n\n'));
  assert.ok(mail.text.includes(`أكّد بريدك الإلكتروني هنا بدلًا من ذلك: ${LRM}${linkFor(HASH, 'signup')}${LRM}`));
  assert.ok(
    mail.html.includes(
      `هل تستخدم إصدارًا أقدم من التطبيق؟ <a href="${linkFor(HASH, 'signup').replace(/&/g, '&amp;')}" style="color:#2563eb">أكّد بريدك الإلكتروني هنا</a> بدلًا من ذلك.`,
    ),
  );
  assert.ok(mail.text.endsWith('إذا لم تسجّل في Voltrix، يمكنك تجاهل هذه الرسالة.\n'));
  assert.ok(mail.html.includes('>VOLTRIX</p>'), 'the brand line stays');

  // The new address, a left-to-right argument inside a right-to-left sentence.
  const change = {
    user: { email: ME, new_email: NEW },
    email_data: { email_action_type: 'email_change', token: CODE, token_hash: HASH, token_new: CODE_NEW, token_hash_new: HASH_NEW },
  };
  const w2 = world({ email_mode: 'code' }, 200, [inArabic]);
  await handle(await hook(person(change)), envLang, { ...w2.deps, packs: withArabic });
  const toNew = w2.sent.find((m) => m.to[0] === NEW)!;
  const toMe = w2.sent.find((m) => m.to[0] === ME)!;
  assert.ok(toNew.text.includes(`لتأكيد ${LRM}${NEW}${LRM} عنوانًا جديدًا لبريدك:`));
  assert.ok(toMe.text.includes(`أنك تغيّر بريدك إلى ${LRM}${NEW}${LRM}:`));
  assert.ok(toMe.html.includes(`إلى ${LRM}${NEW}${LRM}:</p>`));
  // A key the language has no words for yet shows in English, in the same email.
  assert.ok(toMe.text.endsWith('If you didn’t ask for this, sign in to Voltrix and change your password.\n'));

  // The link only: the button and its plain-text line.
  const w3 = world({ email_mode: 'link' }, 200, [inArabic]);
  await handle(await hook(person(signup())), envLang, { ...w3.deps, packs: withArabic });
  assert.equal(w3.sent[0].subject, 'أكّد بريدك الإلكتروني لـ Voltrix');
  assert.ok(w3.sent[0].text.includes(`أكّد بريدك الإلكتروني: ${LRM}${linkFor(HASH, 'signup')}${LRM}`));
  assert.ok(w3.sent[0].text.includes('يعمل الرابط مرة واحدة، لوقت قصير.'));
});

test('a plural: the language’s own form for the minutes, in the digits of the person’s formats', async () => {
  const cases: [Record<string, unknown>, string][] = [
    // 10 is "few" in Arabic. Egypt writes Arabic-Indic digits; South Africa, the account's own region when it
    // has none (DESIGN 4.1), the digits 0 to 9.
    [inArabic, 'يعمل ١٠ دقائق.'],
    [{ ...inArabic, country: 'ZA' }, 'يعمل 10 دقائق.'],
    [{ ...inArabic, formats: { digits: 'latn' } }, 'يعمل 10 دقائق.'],
    [{ ...inArabic, formats: { digits: 'arab' }, country: 'ZA' }, 'يعمل ١٠ دقائق.'],
  ];
  for (const [row, words] of cases) {
    const w = world({ email_mode: 'code' }, 200, [row]);
    await handle(await hook(person(signup())), envLang, { ...w.deps, packs: withArabic });
    assert.ok(w.sent[0].text.includes(words), JSON.stringify(row));
  }
  // English keeps "minutes" for ten, in today's digits.
  const w = world({ email_mode: 'code' }, 200, [{ locale: 'en', formats: { region: 'US', hourCycle: 'h12' }, country: 'US' }]);
  await handle(await hook(person(signup())), envLang, w.deps);
  assert.ok(w.sent[0].text.includes('It works for 10 minutes.'));
  assert.equal(languageOf(w.sent[0]), 'en ltr');
});

test('the profile: read with the service role key for the user’s id, the new-style key in apikey only', async () => {
  const w = world({ email_mode: 'both' }, 200, [inArabic]);
  await handle(await hook(person(signup())), envLang, { ...w.deps, packs: withArabic });
  const call = w.calls.find((c) => c.url.includes('/rest/v1/profiles?'))!;
  assert.equal(call.url, `${URL_}/rest/v1/profiles?select=locale,formats,country&id=eq.${ID}`);
  const headers = new Headers(call.init.headers);
  assert.equal(headers.get('apikey'), SERVICE);
  assert.equal(headers.get('authorization'), null);
  assert.ok(call.init.signal instanceof AbortSignal);
  // The older service role key (a JWT) goes in both, as PostgREST needs.
  const w2 = world({ email_mode: 'both' }, 200, [inArabic]);
  await handle(await hook(person(signup())), { ...envLang, serviceKey: 'eyJ.made.up' }, { ...w2.deps, packs: withArabic });
  const h2 = new Headers(w2.calls.find((c) => c.url.includes('/rest/v1/profiles?'))!.init.headers);
  assert.equal(h2.get('apikey'), 'eyJ.made.up');
  assert.equal(h2.get('authorization'), 'Bearer eyJ.made.up');
  // The profile's language wins over the metadata's.
  const w3 = world({ email_mode: 'both' }, 200, [{ locale: 'en', formats: null, country: 'ZA' }]);
  await handle(await hook(person(signup(), { locale: 'ar' })), envLang, { ...w3.deps, packs: withArabic });
  assert.equal(languageOf(w3.sent[0]), 'en ltr');
  // No key, or an id that is not a user's: no read.
  const noRead: [Env, unknown][] = [
    [env, person(signup())],
    [envLang, { ...person(signup()), user: { email: ME, id: 'made-up-user' } }],
    [envLang, signup()],
  ];
  for (const [e, p] of noRead) {
    const w4 = world({ email_mode: 'both' }, 200, [inArabic]);
    await handle(await hook(p), e, { ...w4.deps, packs: withArabic });
    assert.equal(w4.calls.filter((c) => c.url.includes('/rest/v1/profiles')).length, 0);
    assert.equal(languageOf(w4.sent[0]), 'en ltr');
  }
});

test('the profile read timing out: after 1.5 seconds the metadata answers, and the mode is read meanwhile', async () => {
  assert.equal(PROFILE_WAIT_MS, 1500);
  for (const profile of ['hang', 'deaf'] as const) {
    const w = world('hang', 200, profile);
    const started = Date.now();
    const res = await handle(await hook(person(signup(), { locale: 'ar' })), envLang, { ...w.deps, packs: withArabic });
    const took = Date.now() - started;
    assert.equal(res.status, 200, profile);
    assert.ok(took >= 1400 && took < 2900, `${profile}: ${took} ms, both reads waited on together`);
    assert.equal(languageOf(w.sent[0]), 'ar rtl', profile);
    // service_status hung too: mode both, as when the database can't be reached.
    assert.ok(w.sent[0].text.includes('/auth/v1/verify'), profile);
    assert.ok(w.sent[0].subject.includes(CODE), profile);
  }
  // Timed out with no language in the metadata: English.
  const w = world({ email_mode: 'code' }, 200, 'hang');
  await handle(await hook(person(signup())), envLang, { ...w.deps, packs: withArabic });
  assert.equal(languageOf(w.sent[0]), 'en ltr');
});

test('the metadata fallback: when the profile has no language, cannot be read, or is not there', async () => {
  const profiles: unknown[] = [[{ locale: null, formats: null, country: 'EG' }], 500, 'down', [], [inArabic, inArabic], ['x'], { locale: 'en' }];
  for (const profile of profiles) {
    const w = world({ email_mode: 'code' }, 200, profile);
    await handle(await hook(person(signup(), { locale: 'ar' })), envLang, { ...w.deps, packs: withArabic });
    assert.equal(languageOf(w.sent[0]), 'ar rtl', JSON.stringify(profile));
    assert.ok(w.sent[0].text.includes('أدخل هذا الرمز'), JSON.stringify(profile));
  }
  // Without a service role key the metadata is all there is.
  const w = world({ email_mode: 'code' }, 200, [{ locale: 'en' }]);
  await handle(await hook(person(signup(), { locale: 'ar' })), env, { ...w.deps, packs: withArabic });
  assert.equal(languageOf(w.sent[0]), 'ar rtl');
});

test('English otherwise: no language, one not shown here, a malformed one, or a pack that fails', async () => {
  for (const locale of [null, 'en', 'xx', 'de', 'ar-XB', 'en-XA', 'AR', 'ar_EG', '', 7, 'zh-Hant-TW-x-long']) {
    const w = world({ email_mode: 'both' }, 200, [{ locale, formats: null, country: 'ZA' }]);
    await handle(await hook(person(signup(), { locale })), envLang, { ...w.deps, packs: withArabic });
    assert.equal(languageOf(w.sent[0]), 'en ltr', String(locale));
    assert.equal(w.sent[0].subject, `Your Voltrix code: ${CODE}`, String(locale));
    assert.ok(w.sent[0].text.includes('It works for 10 minutes.'), String(locale));
  }
  // A pack that fails to load, or lacks a key the emails use: English, and the log names neither the person nor
  // the language.
  const missing: Pack = structuredClone(ar);
  (missing as { keys: unknown }).keys = ar.keys!.filter((k) => k !== 'server.email.signUp.ignore');
  (missing as { messages: unknown }).messages = ar.messages.filter((_, i) => ar.keys![i] !== 'server.email.signUp.ignore');
  const broken: Loaders[] = [
    { ...packs, ar: async () => Promise.reject(new Error('no file')) },
    { ...packs, ar: async () => ({ default: missing }) },
  ];
  for (const loaders of broken) {
    const w = world({ email_mode: 'both' }, 200, [inArabic]);
    const res = await handle(await hook(person(signup())), envLang, { ...w.deps, packs: loaders });
    assert.equal(res.status, 200);
    assert.equal(languageOf(w.sent[0]), 'en ltr');
    const logs = w.logs.join('\n');
    assert.ok(!/\bar\b|Arabic|EG|tess|Tess/.test(logs), logs);
  }
});

test('nothing about the person or their language in the logs, in any language', async () => {
  const lines: string[] = [];
  for (const profile of [[inArabic], 'hang', 500]) {
    const w = world({ email_mode: 'both' }, 200, profile);
    await handle(await hook(person(signup(), { locale: 'ar' })), envLang, { ...w.deps, packs: withArabic });
    lines.push(...w.logs);
  }
  const all = lines.join('\n');
  assert.ok(lines.length >= 3);
  for (const secret of [ME, CODE, HASH, ID, SERVICE, 'Tess', 'tess', REDIRECT, ' ar', 'EG', 'locale', 'رمز']) {
    assert.ok(!all.includes(secret), `the logs show ${secret}`);
  }
});
