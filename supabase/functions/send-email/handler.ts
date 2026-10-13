// Voltrix's own sender for Supabase's sign-in emails: the Send Email Hook. When the hook is on, Supabase
// sends no email itself. It calls this function with what the email needs (the code, the link's token and
// the kind of email), and this function writes the email in English and sends it through Resend.
//
// OFF by default, and it stays off until Ryan does all of this (supabase/EMAIL-CODES.md, "Later"):
//   1. adds the Edge Function secrets SEND_EMAIL_HOOK_SECRET (from the hook screen), RESEND_API_KEY (a
//      Resend key with sending access only) and SEND_EMAIL_FROM (for example
//      "Voltrix <no-reply@auth.getvoltrix.app>");
//   2. deploys this function;
//   3. turns on Authentication, Hooks, Send Email, pointing at it.
// Until then Supabase's own templates write the emails. Without the three secrets this function sends
// nothing and answers 503 (an enabled hook that fails stops every sign-in email, so the hook is turned on
// last).
//
// What the email carries follows the owner's switch (Owner centre, Controls, Email mode), read from
// service_status() with the public key, the same answer the apps get:
//   'link'  the link only, as today;
//   'both'  the 8-digit code first, then the link for older versions of the apps;
//   'code'  the code only.
// A database without the switch means 'link', as in the apps. When the database can't be reached, 'both':
// it works for every version of the apps.
//
// The Send Email Hook, as documented (read 13 Oct 2026, https://supabase.com/docs/guides/auth/auth-hooks/
// send-email-hook):
//   - Supabase signs each call the Standard Webhooks way: headers webhook-id, webhook-timestamp and
//     webhook-signature ("v1,<base64>"), an HMAC-SHA256 of "<id>.<timestamp>.<body>" with the secret
//     ("v1,whsec_<base64>" on the hook screen). It is checked here with WebCrypto, so nothing is imported.
//   - Success is an empty answer with 200. A failure is {"error": {"http_code", "message"}}.
//   - Secure Email Change sends two emails, with reversed field names: token_hash_new goes with the current
//     address (user.email) and token; token_hash goes with the new address (user.new_email) and token_new.
//     With it off there is one pair (token, token_hash) and one email, to the new address.
//
// Nothing personal is logged: not an address, a code, a link or a name. Only the kind of email, the mode,
// how many emails went out and why one didn't.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).

// url: SUPABASE_URL. anonKey: the public key (publicKey below), for service_status(). hookSecret, resendKey,
// from: the three secrets above, missing until set up.
export type Env = {
  url: string;
  anonKey: string;
  hookSecret?: string | null;
  resendKey?: string | null;
  from?: string | null;
};
export type Deps = { fetch: typeof fetch; now: () => number; log: (line: string) => void };
export type EmailMode = 'link' | 'both' | 'code';
export type Email = { to: string; subject: string; html: string; text: string };

export const RESEND = 'https://api.resend.com/emails';
// How old a signed call may be (Standard Webhooks' usual five minutes), either way.
export const TOLERANCE_SECONDS = 5 * 60;
const MAX_BODY_BYTES = 64 * 1024;
// Supabase waits only a few seconds for the hook, so each step has its own short limit.
const STATUS_WAIT_MS = 1500;
const SEND_WAIT_MS = 3500;
const LOOKS_LIKE_EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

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

// ---------------------------------------------------------------------------------------------------------
// The request

export async function handle(req: Request, env: Env, deps: Partial<Deps> = {}): Promise<Response> {
  const d: Deps = { fetch: deps.fetch ?? fetch, now: deps.now ?? Date.now, log: deps.log ?? console.log };
  if (req.method !== 'POST') return failure(405, 'Not allowed.');
  const secret = (env.hookSecret ?? '').trim();
  const resendKey = (env.resendKey ?? '').trim();
  const from = (env.from ?? '').trim();
  if (!secret || !resendKey || !from) {
    d.log('send-email: not set up (SEND_EMAIL_HOOK_SECRET, RESEND_API_KEY and SEND_EMAIL_FROM are needed)');
    return failure(503, 'Email sending isn’t set up yet.');
  }

  let body: string;
  try {
    body = await req.text();
  } catch {
    return failure(400, 'Bad request.');
  }
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return failure(413, 'Bad request.');
  if (!(await verifySignature(secret, req.headers, body, Math.floor(d.now() / 1000)))) {
    d.log('send-email: refused a call without a valid signature');
    return failure(401, 'Not allowed.');
  }

  let payload: HookPayload;
  try {
    payload = JSON.parse(body) as HookPayload;
  } catch {
    return failure(400, 'Bad request.');
  }
  const kind = typeof payload?.email_data?.email_action_type === 'string' ? payload.email_data.email_action_type : '';
  const mode = await emailMode(env, d.fetch);
  const built = emailsFor(payload, mode, env.url);
  if ('problem' in built) {
    d.log(`send-email: ${kind || 'unknown'}: ${built.problem}`);
    return failure(400, 'We couldn’t send the email.');
  }
  if (built.emails.length === 0) {
    // A kind of email Voltrix doesn't send (EMAIL-CODES.md keeps the security notices off).
    d.log(`send-email: ${kind || 'unknown'}: nothing to send`);
    return new Response(null, { status: 200 });
  }

  const id = req.headers.get('webhook-id') ?? '';
  const results = await Promise.all(
    built.emails.map((email, i) => send(email, from, resendKey, `${id}-${i}`, d.fetch)),
  );
  const failed = results.filter((r) => r !== 'sent');
  d.log(`send-email: ${kind}: mode ${mode}: sent ${results.length - failed.length} of ${results.length}`);
  if (failed.length === 0) return new Response(null, { status: 200 });
  if (failed.includes('busy')) return failure(429, 'Too many emails right now. Try again in a minute.');
  return failure(500, 'We couldn’t send the email. Try again in a minute.');
}

function failure(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ---------------------------------------------------------------------------------------------------------
// Standard Webhooks signature

export async function verifySignature(
  secret: string,
  headers: Headers,
  body: string,
  nowSeconds: number,
): Promise<boolean> {
  try {
    const id = headers.get('webhook-id');
    const timestamp = headers.get('webhook-timestamp');
    const signatures = headers.get('webhook-signature');
    if (!id || !timestamp || !signatures || !/^\d{1,12}$/.test(timestamp)) return false;
    if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;
    const key = secretBytes(secret);
    if (!key) return false;
    const hmac = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const expected = new Uint8Array(
      await crypto.subtle.sign('HMAC', hmac, new TextEncoder().encode(`${id}.${timestamp}.${body}`)),
    );
    for (const part of signatures.split(' ')) {
      const comma = part.indexOf(',');
      if (comma < 0 || part.slice(0, comma) !== 'v1') continue;
      const given = fromBase64(part.slice(comma + 1));
      if (given && sameBytes(given, expected)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

// The hook screen shows the secret as "v1,whsec_<base64>"; Standard Webhooks libraries take "whsec_<base64>".
function secretBytes(secret: string): Uint8Array<ArrayBuffer> | null {
  const bytes = fromBase64(secret.replace(/^v1,/, '').replace(/^whsec_/, ''));
  return bytes && bytes.length >= 16 ? bytes : null;
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const raw = atob(value.trim());
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes.length ? bytes : null;
  } catch {
    return null;
  }
}

// Compares every byte, so the time taken doesn't tell how much of a signature matched.
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ---------------------------------------------------------------------------------------------------------
// The owner's switch

export async function emailMode(env: Pick<Env, 'url' | 'anonKey'>, fetchFn: typeof fetch): Promise<EmailMode> {
  try {
    const res = await fetchFn(`${env.url}/rest/v1/rpc/service_status`, {
      method: 'POST',
      headers: { apikey: env.anonKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(STATUS_WAIT_MS),
    });
    if (!res.ok) return 'both';
    const data = (await res.json()) as { email_mode?: unknown } | null;
    if (!data || typeof data !== 'object') return 'both';
    const mode = data.email_mode;
    if (mode === undefined) return 'link';
    return mode === 'link' || mode === 'both' || mode === 'code' ? mode : 'link';
  } catch {
    return 'both';
  }
}

// ---------------------------------------------------------------------------------------------------------
// The emails

type HookPayload = {
  user?: { email?: unknown; new_email?: unknown };
  email_data?: {
    token?: unknown;
    token_hash?: unknown;
    token_new?: unknown;
    token_hash_new?: unknown;
    redirect_to?: unknown;
    email_action_type?: unknown;
    site_url?: unknown;
  };
};

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'code'; code: string }
  | { kind: 'button'; label: string; href: string }
  | { kind: 'older'; label: string; href: string }
  | { kind: 'note'; text: string };

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const subjectFor = (code: string) => `Your Voltrix code: ${code}`;
const WORKS_FOR = 'It works for 10 minutes.';
const LINK_ONCE = 'The link works once, for a short time.';

// The emails for one call, or why there can't be any. Exported for the tests.
export function emailsFor(
  payload: HookPayload,
  mode: EmailMode,
  url: string,
): { emails: Email[] } | { problem: string } {
  const data = payload?.email_data ?? {};
  const kind = str(data.email_action_type);
  const email = str(payload?.user?.email);
  const newEmail = str(payload?.user?.new_email);
  const token = str(data.token);
  const tokenHash = str(data.token_hash);
  const redirectTo = str(data.redirect_to);
  const link = (hash: string, type: string) => verifyLink(url, hash, type, redirectTo);

  if (kind === 'signup' || kind === 'recovery' || kind === 'magiclink' || kind === 'email') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    const words = WORDS[kind === 'email' ? 'magiclink' : kind];
    const message = withMode(mode, token, link(tokenHash, kind === 'email' ? 'magiclink' : kind), words);
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no code or link' };
  }

  if (kind === 'email_change') {
    const tokenNew = str(data.token_new);
    const hashNew = str(data.token_hash_new);
    if (!LOOKS_LIKE_EMAIL.test(newEmail)) return { problem: 'no new address' };
    // Secure Email Change on: one email to each address, with the reversed names Supabase documents.
    if (tokenNew || hashNew) {
      if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no current address' };
      const toCurrent = withMode(mode, token, link(hashNew, 'email_change'), changeWords('current', newEmail));
      const toNew = withMode(mode, tokenNew, link(tokenHash, 'email_change'), changeWords('new', newEmail));
      if (!toCurrent || !toNew) return { problem: 'no code or link' };
      return {
        emails: [
          { to: newEmail, ...toNew },
          { to: email, ...toCurrent },
        ],
      };
    }
    const only = withMode(mode, token, link(tokenHash, 'email_change'), changeWords('new', newEmail));
    return only ? { emails: [{ to: newEmail, ...only }] } : { problem: 'no code or link' };
  }

  if (kind === 'reauthentication') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    // There is no link for this one: always the code.
    const message = withMode('code', token, null, WORDS.reauthentication);
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no code' };
  }

  if (kind === 'invite') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    // The apps have no code screen for an invite: always the link.
    const message = withMode('link', '', link(tokenHash, 'invite'), WORDS.invite);
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no link' };
  }

  // Any other kind: with a code, a plain code email; without one (the security notices), nothing.
  if (token && LOOKS_LIKE_EMAIL.test(email)) {
    const message = withMode('code', token, null, WORDS.other);
    if (message) return { emails: [{ to: email, ...message }] };
  }
  return { emails: [] };
}

// Supabase's own confirmation link: it checks the token, then sends the person on to redirect_to (the app),
// or to the Site URL when there is none.
function verifyLink(url: string, hash: string, type: string, redirectTo: string): string | null {
  if (!hash || !/^https?:\/\//.test(url)) return null;
  const params = new URLSearchParams({ token: hash, type });
  if (redirectTo) params.set('redirect_to', redirectTo);
  return `${url.replace(/\/+$/, '')}/auth/v1/verify?${params.toString()}`;
}

type Words = {
  // With a code: what the code is for ("Enter this code in the Voltrix app to ..."), and the older-version link.
  codeIntro: string;
  olderLink: string;
  // With the link only.
  linkSubject: string;
  linkHeading: string;
  linkIntro: string;
  button: string;
  // Last, in every version.
  ignore: string;
};

const WORDS: Record<'signup' | 'recovery' | 'magiclink' | 'reauthentication' | 'invite' | 'other', Words> = {
  signup: {
    codeIntro: 'Enter this code in the Voltrix app to finish signing up:',
    olderLink: 'Confirm your email here',
    linkSubject: 'Confirm your email for Voltrix',
    linkHeading: 'Confirm your email',
    linkIntro: 'Open this link to finish signing up for Voltrix.',
    button: 'Confirm your email',
    ignore: 'If you didn’t sign up for Voltrix, you can ignore this email.',
  },
  recovery: {
    codeIntro: 'Enter this code in the Voltrix app to choose a new password:',
    olderLink: 'Choose a new password here',
    linkSubject: 'Choose a new Voltrix password',
    linkHeading: 'Choose a new password',
    linkIntro: 'Open this link to choose a new password for Voltrix.',
    button: 'Choose a new password',
    ignore: 'If you didn’t ask for it, your password hasn’t changed and you can ignore this email.',
  },
  magiclink: {
    codeIntro: 'Enter this code in the Voltrix app to sign in:',
    olderLink: 'Sign in here',
    linkSubject: 'Sign in to Voltrix',
    linkHeading: 'Sign in to Voltrix',
    linkIntro: 'Open this link to sign in to Voltrix.',
    button: 'Sign in',
    ignore: 'If you didn’t ask for it, you can ignore this email.',
  },
  reauthentication: {
    codeIntro: 'Enter this code in the Voltrix app to confirm it’s you:',
    olderLink: '',
    linkSubject: '',
    linkHeading: '',
    linkIntro: '',
    button: '',
    ignore: 'If you didn’t ask for it, sign in to Voltrix and change your password.',
  },
  invite: {
    codeIntro: '',
    olderLink: '',
    linkSubject: 'You’re invited to Voltrix',
    linkHeading: 'You’re invited to Voltrix',
    linkIntro: 'Open this link to set up your Voltrix account.',
    button: 'Set up your account',
    ignore: 'If you weren’t expecting this, you can ignore this email.',
  },
  other: {
    codeIntro: 'Enter this code in the Voltrix app:',
    olderLink: '',
    linkSubject: '',
    linkHeading: '',
    linkIntro: '',
    button: '',
    ignore: 'If you didn’t ask for it, you can ignore this email.',
  },
};

// A change of email: the new address confirms it's theirs; the current one confirms the change is wanted.
function changeWords(to: 'new' | 'current', newEmail: string): Words {
  return to === 'new'
    ? {
        codeIntro: `Enter this code in the Voltrix app to confirm ${newEmail} as your new email address:`,
        olderLink: 'Confirm it here',
        linkSubject: 'Confirm your new email for Voltrix',
        linkHeading: 'Confirm your new email',
        linkIntro: `Open this link to confirm ${newEmail} as your new email address for Voltrix.`,
        button: 'Confirm your new email',
        ignore: 'If you didn’t ask for this, you can ignore this email.',
      }
    : {
        codeIntro: `Enter this code in the Voltrix app to confirm you’re changing your email to ${newEmail}:`,
        olderLink: 'Confirm it here',
        linkSubject: 'Confirm your new email for Voltrix',
        linkHeading: 'Confirm the change',
        linkIntro: `Open this link to confirm you’re changing your Voltrix email to ${newEmail}.`,
        button: 'Confirm the change',
        ignore: 'If you didn’t ask for this, sign in to Voltrix and change your password.',
      };
}

// One email in the owner's mode. Null when the mode needs a code or a link that isn't there.
function withMode(mode: EmailMode, token: string, link: string | null, words: Words): Omit<Email, 'to'> | null {
  if (mode === 'link') {
    if (!link) return token ? withMode('code', token, null, words) : null;
    return render(words.linkSubject, words.linkHeading, [
      { kind: 'p', text: words.linkIntro },
      { kind: 'button', label: words.button, href: link },
      { kind: 'p', text: LINK_ONCE },
      { kind: 'note', text: words.ignore },
    ]);
  }
  if (!/^\d{4,10}$/.test(token)) return link ? withMode('link', '', link, words) : null;
  const blocks: Block[] = [
    { kind: 'p', text: words.codeIntro },
    { kind: 'code', code: token },
    { kind: 'p', text: WORKS_FOR },
  ];
  if (mode === 'both' && link && words.olderLink) blocks.push({ kind: 'older', label: words.olderLink, href: link });
  blocks.push({ kind: 'note', text: words.ignore });
  return render(subjectFor(token), 'Your Voltrix code', blocks);
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const P = 'margin:0 0 16px;font-size:16px;line-height:24px';

function render(subject: string, heading: string, blocks: Block[]): Omit<Email, 'to'> {
  const html: string[] = [];
  const text: string[] = [heading, ''];
  for (const block of blocks) {
    if (block.kind === 'p') {
      html.push(`<p style="${P}">${escapeHtml(block.text)}</p>`);
      text.push(block.text, '');
    } else if (block.kind === 'code') {
      html.push(
        `<p dir="ltr" style="margin:0 0 16px;font-size:32px;line-height:40px;letter-spacing:6px;font-weight:700;font-family:ui-monospace,Menlo,Consolas,monospace">${escapeHtml(block.code)}</p>`,
      );
      text.push(block.code, '');
    } else if (block.kind === 'button') {
      html.push(
        `<p style="margin:0 0 16px"><a href="${escapeHtml(block.href)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#111827;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(block.label)}</a></p>`,
      );
      text.push(`${block.label}: ${block.href}`, '');
    } else if (block.kind === 'older') {
      html.push(
        `<p style="${P}">Using an older version of the app? <a href="${escapeHtml(block.href)}" style="color:#2563eb">${escapeHtml(block.label)}</a> instead.</p>`,
      );
      text.push(`Using an older version of the app? ${block.label} instead: ${block.href}`, '');
    } else {
      html.push(`<p style="margin:0;font-size:14px;line-height:20px;color:#6b7280">${escapeHtml(block.text)}</p>`);
      text.push(block.text);
    }
  }
  return {
    subject,
    html:
      '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      `<title>${escapeHtml(subject)}</title></head>` +
      '<body style="margin:0;padding:24px 16px;background:#f3f4f6;color:#111827;' +
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif\">" +
      '<div style="max-width:480px;margin:0 auto;padding:24px;border-radius:12px;background:#ffffff">' +
      '<p style="margin:0 0 16px;font-size:13px;font-weight:700;letter-spacing:2px;color:#6b7280">VOLTRIX</p>' +
      `<h2 style="margin:0 0 16px;font-size:22px;line-height:28px">${escapeHtml(heading)}</h2>` +
      html.join('') +
      '</div></body></html>',
    text: text.join('\n').trim() + '\n',
  };
}

// ---------------------------------------------------------------------------------------------------------
// Resend

// Resend: POST /emails with the API key; the Idempotency-Key makes a retried hook call send once.
async function send(
  email: Email,
  from: string,
  key: string,
  idempotency: string,
  fetchFn: typeof fetch,
): Promise<'sent' | 'busy' | 'failed'> {
  try {
    const res = await fetchFn(RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(idempotency.length > 2 ? { 'Idempotency-Key': idempotency.slice(0, 256) } : null),
      },
      body: JSON.stringify({ from, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
      signal: AbortSignal.timeout(SEND_WAIT_MS),
    });
    if (res.ok) return 'sent';
    return res.status === 429 ? 'busy' : 'failed';
  } catch {
    return 'failed';
  }
}
