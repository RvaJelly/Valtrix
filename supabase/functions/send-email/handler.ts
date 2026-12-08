// Voltrix's own sender for Supabase's sign-in emails: the Send Email Hook. When the hook is on, Supabase
// sends no email itself. It calls this function with what the email needs (the code, the link's token and
// the kind of email), and this function writes the email in the person's language and sends it through Resend.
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
// The language (docs/worldwide/DESIGN.md 7.3): the words are the catalogue's server.email.*
// (i18n/en/server/email.json), from the packs node i18n/tools/build.mjs --functions writes into
// supabase/functions/_shared/i18n/ (one per visible language). The language is profiles.locale for the user's
// id, read with the service role key while the owner's switch is read, waiting at most 1.5 seconds; when that
// fails, or the person has none, the locale in the user's metadata (the apps put the chosen language there at
// sign-up, when the hook can come before the profile can be read); else English. A language that is not
// visible here, or whose pack fails, is English too. The account's formats and country give the digits, as for
// notifications (i18n/core/format/server.ts). The page says its language and direction (<html lang dir>), the
// code and the addresses stay left to right, and the brand line stays VOLTRIX. The answers to Supabase Auth
// ("Not allowed." and the others) stay English: Auth reads them, not the person.
//
// Nothing personal is logged: not an address, a code, a link, a name or a language. Only the kind of email,
// the mode, how many emails went out and why one didn't.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).
import { createI18n, type I18n, type RichPart } from '../_shared/i18n/core/index.ts';
import { createFormatters } from '../_shared/i18n/core/format/index.ts';
import { serverPrefs, type StoredFormats } from '../_shared/i18n/core/format/server.ts';
import { pluralCategory } from '../_shared/i18n/core/plural.ts';
import { textOps } from '../_shared/i18n/core/text.ts';
import { packs as builtPacks, type Pack } from '../_shared/i18n/packs.ts';
import englishPack from '../_shared/i18n/en.json' with { type: 'json' };
import regions from '../_shared/i18n/data/regions.json' with { type: 'json' };
import tables from '../_shared/i18n/data/text-tables.json' with { type: 'json' };

// url: SUPABASE_URL. anonKey: the public key (publicKey below), for service_status(). serviceKey:
// SUPABASE_SERVICE_ROLE_KEY, which Supabase gives every function, for the person's language. hookSecret,
// resendKey, from: the three secrets above, missing until set up.
export type Env = {
  url: string;
  anonKey: string;
  serviceKey?: string | null;
  hookSecret?: string | null;
  resendKey?: string | null;
  from?: string | null;
};
// packs: the languages' packs (the build's; tests pass their own).
export type Loaders = Record<string, () => Promise<{ default: Pack }>>;
export type Deps = { fetch: typeof fetch; now: () => number; log: (line: string) => void; packs: Loaders };
export type EmailMode = 'link' | 'both' | 'code';
export type Email = { to: string; subject: string; html: string; text: string };

export const RESEND = 'https://api.resend.com/emails';
// How old a signed call may be (Standard Webhooks' usual five minutes), either way.
export const TOLERANCE_SECONDS = 5 * 60;
const MAX_BODY_BYTES = 64 * 1024;
// Supabase waits only a few seconds for the hook, so each step has its own short limit.
const STATUS_WAIT_MS = 1500;
export const PROFILE_WAIT_MS = 1500;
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
  const d: Deps = {
    fetch: deps.fetch ?? fetch,
    now: deps.now ?? Date.now,
    log: deps.log ?? console.log,
    packs: deps.packs ?? builtPacks,
  };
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
  // The owner's switch and the person's language, side by side: 1.5 seconds at most for both.
  const [mode, words] = await Promise.all([emailMode(env, d.fetch), wordsFor(payload, env, d)]);
  const built = emailsFor(payload, mode, env.url, words);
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
// The person's language

type HookPayload = {
  user?: { id?: unknown; email?: unknown; new_email?: unknown; user_metadata?: unknown };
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

// What the email is written from: the person's language (null: never chosen) and their formats and country.
export type Reader = { locale: string | null; formats: StoredFormats | null; country: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// A well-formed language tag, as profiles.locale holds it (20261203100000_release_c_language.sql).
const TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;
const isTag = (v: unknown): v is string => typeof v === 'string' && v.length <= 16 && TAG.test(v);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// profiles.locale, formats and country for the user's id, read with the service role key (a new-style secret key
// in apikey only, the older JWT in Authorization too). Null when there is no key or no id, or when the read
// fails, answers anything but one row, or takes more than 1.5 seconds, whether or not fetch heeds its signal.
async function profileOf(payload: HookPayload, env: Env, fetchFn: typeof fetch): Promise<Record<string, unknown> | null> {
  const key = (env.serviceKey ?? '').trim();
  const id = typeof payload?.user?.id === 'string' ? payload.user.id : '';
  if (!key || !UUID.test(id) || !/^https?:\/\//.test(env.url)) return null;
  const headers: Record<string, string> = { apikey: key, Accept: 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      stop.abort();
      resolve(null);
    }, PROFILE_WAIT_MS);
  });
  const read = (async () => {
    try {
      const url = `${env.url.replace(/\/+$/, '')}/rest/v1/profiles?select=locale,formats,country&id=eq.${id.toLowerCase()}`;
      const res = await fetchFn(url, { headers, signal: stop.signal });
      if (!res.ok) return null;
      const rows = (await res.json()) as unknown;
      return Array.isArray(rows) && rows.length === 1 && isObject(rows[0]) ? rows[0] : null;
    } catch {
      return null;
    }
  })();
  try {
    return await Promise.race([read, late]);
  } finally {
    clearTimeout(timer);
  }
}

// Whose words: the profile's language, else the metadata's, else none (English in today's look).
export async function readerOf(payload: HookPayload, env: Env, fetchFn: typeof fetch): Promise<Reader> {
  const profile = await profileOf(payload, env, fetchFn);
  const meta = isObject(payload?.user?.user_metadata) ? payload.user.user_metadata : {};
  const locale = isTag(profile?.locale) ? profile.locale : isTag(meta.locale) ? meta.locale : null;
  return {
    locale,
    formats: isObject(profile?.formats) ? (profile.formats as StoredFormats) : null,
    country: typeof profile?.country === 'string' ? profile.country : null,
  };
}

const english = englishPack as unknown as Pack;
// Every key the emails use: a pack without one of them (another build's) is not used.
const EMAIL_KEYS = (english.keys ?? []).filter((k) => k.startsWith('server.email.'));

// One pack per loader, loaded once while warm; a failed load is forgotten, so the next email tries again.
const loaded = new Map<() => Promise<{ default: Pack }>, Promise<Pack>>();
function packOf(load: () => Promise<{ default: Pack }>): Promise<Pack> {
  let p = loaded.get(load);
  if (!p) {
    p = load().then((m) => m.default);
    p.catch(() => loaded.delete(load));
    loaded.set(load, p);
  }
  return p;
}

let text: ReturnType<typeof textOps> | null = null;
// The words per pack and look; a few dozen at most while warm.
const made = new WeakMap<Pack, Map<string, I18n>>();

function wordsOf(pack: Pack, reader: Reader): I18n {
  const prefs = serverPrefs(
    { locale: reader.locale, account: reader.formats, country: reader.country },
    regions,
    pack.format ?? undefined,
  );
  const id = JSON.stringify(prefs);
  let looks = made.get(pack);
  if (!looks) made.set(pack, (looks = new Map()));
  let i = looks.get(id);
  if (!i) {
    if (!pack.format) throw new Error('no format data');
    text ??= textOps(tables as Parameters<typeof textOps>[0]);
    const formatters = createFormatters(pack.format, regions, prefs, text, () => new Date());
    i = createI18n({ locale: pack.locale, dir: pack.dir, bundle: pack, plural: pluralCategory, formatters });
    if (looks.size >= 64) looks.clear();
    looks.set(id, i);
  }
  return i;
}

// English in today's look: what the hook wrote before it knew languages.
const englishWords = () => wordsOf(english, { locale: null, formats: null, country: null });

// The words for this person's emails. Never throws: anything that fails gives English.
export async function wordsFor(payload: HookPayload, env: Env, d: Pick<Deps, 'fetch' | 'log' | 'packs'>): Promise<I18n> {
  const reader = await readerOf(payload, env, d.fetch);
  const locale = reader.locale;
  try {
    if (locale && locale !== 'en' && Object.prototype.hasOwnProperty.call(d.packs, locale)) {
      const pack = await packOf(d.packs[locale]);
      const i = wordsOf(pack, reader);
      if (EMAIL_KEYS.every((k) => i.has(k))) return i;
    }
    return wordsOf(english, locale === 'en' ? reader : { locale: null, formats: null, country: null });
  } catch (error) {
    d.log(`send-email: no words in the person's language (${error instanceof Error ? error.name : 'error'}); English`);
    return englishWords();
  }
}

// ---------------------------------------------------------------------------------------------------------
// The emails

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'code'; code: string }
  | { kind: 'button'; label: string; href: string; line: string }
  | { kind: 'older'; parts: RichPart[]; href: string; line: string }
  | { kind: 'note'; text: string };

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
// How long a code works (Supabase's email OTP expiry, EMAIL-CODES.md).
const CODE_MINUTES = 10;

// The emails for one call, or why there can't be any, in the words given (English by default). Exported for the
// tests.
export function emailsFor(
  payload: HookPayload,
  mode: EmailMode,
  url: string,
  words: I18n = englishWords(),
): { emails: Email[] } | { problem: string } {
  const data = payload?.email_data ?? {};
  const kind = str(data.email_action_type);
  const email = str(payload?.user?.email);
  const newEmail = str(payload?.user?.new_email);
  const token = str(data.token);
  const tokenHash = str(data.token_hash);
  const redirectTo = str(data.redirect_to);
  const link = (hash: string, type: string) => verifyLink(url, hash, type, redirectTo);
  const say = (k: Kind, m: EmailMode, code: string, href: string | null) => withMode(m, code, href, k, newEmail, words);

  if (kind === 'signup' || kind === 'recovery' || kind === 'magiclink' || kind === 'email') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    const type = kind === 'email' ? 'magiclink' : kind;
    const message = say(KIND_OF[type], mode, token, link(tokenHash, type));
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no code or link' };
  }

  if (kind === 'email_change') {
    const tokenNew = str(data.token_new);
    const hashNew = str(data.token_hash_new);
    if (!LOOKS_LIKE_EMAIL.test(newEmail)) return { problem: 'no new address' };
    // Secure Email Change on: one email to each address, with the reversed names Supabase documents.
    if (tokenNew || hashNew) {
      if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no current address' };
      const toCurrent = say('currentAddress', mode, token, link(hashNew, 'email_change'));
      const toNew = say('newAddress', mode, tokenNew, link(tokenHash, 'email_change'));
      if (!toCurrent || !toNew) return { problem: 'no code or link' };
      return {
        emails: [
          { to: newEmail, ...toNew },
          { to: email, ...toCurrent },
        ],
      };
    }
    const only = say('newAddress', mode, token, link(tokenHash, 'email_change'));
    return only ? { emails: [{ to: newEmail, ...only }] } : { problem: 'no code or link' };
  }

  if (kind === 'reauthentication') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    // There is no link for this one: always the code.
    const message = say('confirmIt', 'code', token, null);
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no code' };
  }

  if (kind === 'invite') {
    if (!LOOKS_LIKE_EMAIL.test(email)) return { problem: 'no address' };
    // The apps have no code screen for an invite: always the link.
    const message = say('invite', 'link', '', link(tokenHash, 'invite'));
    return message ? { emails: [{ to: email, ...message }] } : { problem: 'no link' };
  }

  // Any other kind: with a code, a plain code email; without one (the security notices), nothing.
  if (token && LOOKS_LIKE_EMAIL.test(email)) {
    const message = say('anyCode', 'code', token, null);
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

// The kinds of email, as server.email.<kind>.* names them. Each has its words with a code (codeIntro), with the
// link (subject, heading, linkIntro, button) or both, the older-version line when it has both, and its last line
// (ignore). A change of email: the new address confirms it's theirs; the current one confirms the change is wanted.
type Kind = 'signUp' | 'newPassword' | 'signIn' | 'confirmIt' | 'invite' | 'anyCode' | 'newAddress' | 'currentAddress';
const KIND_OF = { signup: 'signUp', recovery: 'newPassword', magiclink: 'signIn' } as const;
const WITH_CODE: ReadonlySet<Kind> = new Set(['signUp', 'newPassword', 'signIn', 'confirmIt', 'anyCode', 'newAddress', 'currentAddress']);
const WITH_LINK: ReadonlySet<Kind> = new Set(['signUp', 'newPassword', 'signIn', 'invite', 'newAddress', 'currentAddress']);

// One email in the owner's mode. Null when the mode needs a code or a link that isn't there. Each sentence is the
// catalogue's, whole, with the new address as a left-to-right argument; plain, as text that leaves the app is
// (left-to-right marks around the address, the code and the links in a right-to-left language).
function withMode(
  mode: EmailMode,
  token: string,
  link: string | null,
  kind: Kind,
  newEmail: string,
  w: I18n,
): Omit<Email, 'to'> | null {
  const key = (name: string) => `server.email.${kind}.${name}`;
  if (mode === 'link') {
    if (!link || !WITH_LINK.has(kind)) return token ? withMode('code', token, null, kind, newEmail, w) : null;
    const label = w.plain(key('button'));
    return render(w, w.plain(key('subject')), w.plain(key('heading')), [
      { kind: 'p', text: w.plain(key('linkIntro'), { email: newEmail }) },
      { kind: 'button', label, href: link, line: w.plain('server.email.link.line', { label, url: link }) },
      { kind: 'p', text: w.plain('server.email.link.worksOnce') },
      { kind: 'note', text: w.plain(key('ignore')) },
    ]);
  }
  if (!/^\d{4,10}$/.test(token) || !WITH_CODE.has(kind)) {
    return link ? withMode('link', '', link, kind, newEmail, w) : null;
  }
  const blocks: Block[] = [
    { kind: 'p', text: w.plain(key('codeIntro'), { email: newEmail }) },
    { kind: 'code', code: token },
    { kind: 'p', text: w.plain('server.email.code.worksFor', { minutes: CODE_MINUTES }) },
  ];
  if (mode === 'both' && link && WITH_LINK.has(kind)) {
    blocks.push({ kind: 'older', parts: w.parts(key('older')), href: link, line: w.plain(key('olderText'), { url: link }) });
  }
  blocks.push({ kind: 'note', text: w.plain(key('ignore')) });
  return render(w, w.plain('server.email.code.subject', { code: token }), w.plain('server.email.code.heading'), blocks);
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// A sentence with its <link>…</link> as the link itself; any other tag shows its words only.
function richHtml(parts: RichPart[], href: string): string {
  return parts
    .map((p) =>
      typeof p === 'string'
        ? escapeHtml(p)
        : p.tag === 'link'
          ? `<a href="${escapeHtml(href)}" style="color:#2563eb">${richHtml(p.children, href)}</a>`
          : richHtml(p.children, href),
    )
    .join('');
}

const P = 'margin:0 0 16px;font-size:16px;line-height:24px';

function render(w: I18n, subject: string, heading: string, blocks: Block[]): Omit<Email, 'to'> {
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
      text.push(block.line, '');
    } else if (block.kind === 'older') {
      html.push(`<p style="${P}">${richHtml(block.parts, block.href)}</p>`);
      text.push(block.line, '');
    } else {
      html.push(`<p style="margin:0;font-size:14px;line-height:20px;color:#6b7280">${escapeHtml(block.text)}</p>`);
      text.push(block.text);
    }
  }
  return {
    subject,
    html:
      `<!doctype html><html lang="${escapeHtml(w.locale)}" dir="${w.dir === 'rtl' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">` +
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
