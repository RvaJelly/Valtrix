// Tests for handler.ts with a fake database (service_status) and a fake Resend, injected as fetch. Nothing
// leaves the machine. Written with node:test and node:assert, which Deno also has, so either runs it:
//   node --test --experimental-strip-types --no-warnings supabase/functions/send-email/handler.test.ts
//   deno test supabase/functions/send-email/handler.test.ts
import assert from 'node:assert/strict';
import { test as nodeTest } from 'node:test';

import { emailsFor, handle, publicKey, RESEND, TOLERANCE_SECONDS, type EmailMode, type Env } from './handler.ts';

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

// A fake world: service_status answers `status` (an object, a status code, or 'down'), Resend answers `resend`.
function world(status: unknown = { email_mode: 'both' }, resend: number | 'down' = 200) {
  const calls: Call[] = [];
  const sent: Sent[] = [];
  const logs: string[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === `${URL_}/rest/v1/rpc/service_status`) {
      if (status === 'down') throw new TypeError('network down');
      if (typeof status === 'number') return new Response('{}', { status });
      return new Response(JSON.stringify(status), { status: 200 });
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
