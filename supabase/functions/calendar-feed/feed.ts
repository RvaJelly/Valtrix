// Turns a private calendar link into an .ics file (RFC 5545) that Google Calendar, Apple Calendar
// and Outlook can subscribe to. The token in the link is the only secret: the database function
// calendar_feed_v2() (service role only) answers null for a token that opens nothing, and never
// returns notes, prices, payments, phone numbers, emails or health answers.
//
// calendar_feed_v2() answers facts (a client's first name and last initial, the session's title, the trainer's
// first name and business name, whether it is online) with the owner's language and formats; wordFeed() words
// them from server.calendar.* (i18n/en/server/calendar.json) in that language, by the server rule of
// docs/worldwide/DESIGN.md 4.1, without isolation marks, as text that leaves the app (DESIGN 1.7). English is
// word for word what calendar_feed() writes today; a language not visible here gets that English. Where the
// database has no calendar_feed_v2() yet (PGRST202), calendar_feed() answers with its English, as before
// (DESIGN 7.4). The HTTP error texts stay English: whose dead link it is, nobody knows.
//
// No Deno globals here, so the same file runs under Node for tests (index.ts is the Deno entry).
import { createI18n, type I18n } from '../_shared/i18n/core/index.ts';
import { createFormatters } from '../_shared/i18n/core/format/index.ts';
import { serverPrefs, type StoredFormats } from '../_shared/i18n/core/format/server.ts';
import { pluralCategory } from '../_shared/i18n/core/plural.ts';
import { textOps } from '../_shared/i18n/core/text.ts';
import { packs as builtPacks, type Pack } from '../_shared/i18n/packs.ts';
import regions from '../_shared/i18n/data/regions.json' with { type: 'json' };
import tables from '../_shared/i18n/data/text-tables.json' with { type: 'json' };

export type FeedEvent = {
  id: string;
  starts_at: string;
  minutes: number;
  summary: string;
  location: string | null;
  updated_at: string;
};
// calendar_feed()'s answer (20261011120000_round3.sql), and the file's contents once worded.
export type Feed = { name: string; time_zone: string; events: FeedEvent[] };

// calendar_feed_v2()'s answer (20261203110000_release_c_push_calendar.sql).
export type FactEvent = {
  id: string;
  starts_at: string;
  minutes: number;
  as: 'trainer' | 'client';
  client_first: string | null; // as "trainer", when a client is booked
  client_initial: string | null;
  title: string | null; // as "trainer", when no client is booked; null: "Busy"
  trainer_first: string | null; // as "client"
  business_name: string | null;
  online: boolean;
  location: string | null;
  updated_at: string;
};
export type Facts = {
  app: 'coach' | 'client';
  locale: string | null;
  formats: StoredFormats | null;
  country: string | null;
  time_zone: string;
  events: FactEvent[];
};
// rest: the PostgREST base URL (SUPABASE_URL + '/rest/v1'); key: the service role key.
export type Env = { rest: string; key: string };
export type Loaders = Record<string, () => Promise<{ default: Pack }>>;

// 64 hex characters (256 bits from two random UUIDs, 244 of them random).
const TOKEN = /^[0-9a-f]{64}$/;
// The same answer for a token that is malformed, unknown, reset or turned off.
const GONE =
  'This calendar link no longer works. Open Voltrix or Voltrix Coach, go to Settings, Calendar link, and add the new link.';
const LATER = 'Your calendar is not available right now. Your calendar app will try again later.';

// The token from the last part of the path: /calendar-feed/<token>.ics (".ics" optional, any case).
export function tokenFrom(url: URL): string | null {
  const last = (url.pathname.split('/').filter(Boolean).pop() ?? '').replace(/\.ics$/i, '').toLowerCase();
  return TOKEN.test(last) ? last : null;
}

function text(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

async function etagOf(body: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  return `"${Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')}"`;
}

// One pack per loader, loaded once while warm; a failed load is forgotten, so the next fetch tries again.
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

let textTables: ReturnType<typeof textOps> | null = null;
// Messages per language and look; a few dozen at most while warm.
const made = new Map<string, I18n>();

// The owner's language when this build shows it, else English; the formats by the server rule (DESIGN 4.1), for
// any date or number a calendar text may hold one day (none does yet).
async function i18nOf(facts: Facts, loaders: Loaders): Promise<I18n> {
  const shown = typeof facts.locale === 'string' && Object.prototype.hasOwnProperty.call(loaders, facts.locale);
  const pack = await packOf(loaders[shown ? (facts.locale as string) : 'en']);
  const prefs = serverPrefs(
    {
      locale: shown ? facts.locale : null,
      account: facts.formats ?? null,
      country: facts.country ?? null,
      zone: facts.time_zone ?? null,
    },
    regions,
    pack.format ?? undefined,
  );
  const id = `${pack.locale}|${pack.hash}|${JSON.stringify(prefs)}`;
  let i = made.get(id);
  if (!i) {
    if (!pack.format) throw new Error('no format data');
    textTables ??= textOps(tables as Parameters<typeof textOps>[0]);
    const formatters = createFormatters(pack.format, regions, prefs, textTables);
    i = createI18n({ locale: pack.locale, dir: pack.dir, bundle: pack, plural: pluralCategory, formatters });
    if (made.size >= 64) made.clear();
    made.set(id, i);
  }
  return i;
}

// SQL's btrim(): spaces only, at both ends.
const trimSpaces = (s: string) => s.replace(/^ +| +$/g, '');

// calendar_feed_v2()'s facts as the file's words, in the owner's language. In English, word for word what
// calendar_feed() writes (20261011120000_round3.sql:3089,3096-3108): "Sipho D." (or "Sipho" with no last name),
// the blocked time's own title or "Busy", "Training with Thandi" (her business name when she has no name, "your
// trainer" when neither), "Video call in Voltrix" for the place of an online session.
export async function wordFeed(facts: Facts, loaders: Loaders = builtPacks): Promise<Feed> {
  const i = await i18nOf(facts, loaders);
  const words = (key: string, args?: Record<string, unknown>) => i.plain(`server.calendar.${key}`, args);
  const online = words('event.online');
  const events = (Array.isArray(facts.events) ? facts.events : []).map((e): FeedEvent => {
    let summary: string;
    if (e.as === 'client') {
      const name = e.trainer_first ?? e.business_name;
      summary = name == null ? words('event.trainingWithNoName') : words('event.trainingWith', { name });
    } else if (e.client_first != null) {
      summary = trimSpaces(
        e.client_initial ? words('event.client', { first: e.client_first, initial: e.client_initial }) : e.client_first,
      );
    } else {
      summary = e.title ?? words('event.busy');
    }
    return {
      id: e.id,
      starts_at: e.starts_at,
      minutes: e.minutes,
      summary,
      location: e.online ? online : e.location,
      updated_at: e.updated_at,
    };
  });
  return { name: words('name', { app: facts.app === 'coach' ? 'coach' : 'client' }), time_zone: facts.time_zone, events };
}

// PostgREST's code for a function the database doesn't have: calendar_feed_v2() before its migration.
const NO_FUNCTION = 'PGRST202';

type Answer = { ok: true; value: unknown } | { ok: false; status: number; code: string };

export async function handle(
  req: Request,
  env: Env,
  fetchFn: typeof fetch = fetch,
  loaders: Loaders = builtPacks,
): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return text(405, 'Use GET.', { Allow: 'GET, HEAD' });
  const token = tokenFrom(new URL(req.url));
  if (!token) return text(404, GONE);

  // A new-style secret key (sb_secret_...) goes in apikey only; the older service role JWT in both.
  const auth: Record<string, string> = { apikey: env.key, 'Content-Type': 'application/json' };
  if (!env.key.startsWith('sb_')) auth.Authorization = `Bearer ${env.key}`;
  const call = async (fn: string): Promise<Answer> => {
    const res = await fetchFn(`${env.rest}/rpc/${fn}`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ p_token: token }),
    });
    if (res.ok) return { ok: true, value: await res.json() };
    let code = '';
    try {
      const answer = (await res.json()) as { code?: unknown } | null;
      code = typeof answer?.code === 'string' ? answer.code.slice(0, 10) : '';
    } catch {}
    return { ok: false, status: res.status, code };
  };

  let feed: Feed | null = null;
  let coach = false;
  try {
    let answer = await call('calendar_feed_v2');
    // A database older than calendar_feed_v2(): calendar_feed() and its English words, as before.
    const old = !answer.ok && answer.code === NO_FUNCTION;
    if (old) answer = await call('calendar_feed');
    if (!answer.ok) {
      // Only the status and the database's error code: never the token, the link or an error's
      // words, which could quote them. (Supabase's own request log still records the path.)
      console.error('calendar_feed failed', answer.status, answer.code);
      return text(503, LATER, { 'Retry-After': '600' });
    }
    if (old) {
      feed = answer.value as Feed | null;
      coach = feed?.name === 'Voltrix Coach';
    } else if (answer.value) {
      const facts = answer.value as Facts;
      feed = await wordFeed(facts, loaders);
      coach = facts.app === 'coach';
    }
  } catch (error) {
    console.error('calendar_feed failed', error instanceof Error ? error.name : 'error');
    return text(503, LATER, { 'Retry-After': '600' });
  }
  if (!feed) return text(404, GONE);

  const body = toIcs(feed);
  const etag = await etagOf(body);
  const headers = {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': `inline; filename="${coach ? 'voltrix-coach' : 'voltrix'}.ics"`,
    // Calendar apps fetch every few hours at most; five minutes keeps repeat fetches cheap.
    'Cache-Control': 'private, max-age=300',
    ETag: etag,
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  };
  const seen = (req.headers.get('if-none-match') ?? '').split(',').map((s) => s.trim().replace(/^W\//, ''));
  if (seen.includes(etag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : body, { status: 200, headers });
}

// 2026-10-12T07:00:00+02:00 -> 20261012T050000Z
export function utc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`Not a time: ${iso}`);
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

// TEXT values (RFC 5545 3.3.11): backslash, semicolon and comma escaped, line breaks as \n,
// other control characters dropped.
export function esc(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

const encoder = new TextEncoder();

// Lines longer than 75 octets are folded: CRLF and one space, never inside a UTF-8 character.
export function fold(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (size + n > limit) {
      parts.push(cur);
      cur = '';
      size = 0;
      limit = 74; // the leading space counts
    }
    cur += ch;
    size += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

// Times in UTC ("Z"), so no time zone block is needed and every calendar shows them on the
// phone's own clock. DTSTAMP is the session's last change, so the file (and its ETag) only
// changes when a session does. Cancelled sessions aren't in the feed, so they disappear.
export function toIcs(feed: Feed): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Voltrix//Calendar link//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(feed.name)}`,
    `X-WR-TIMEZONE:${esc(feed.time_zone)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  for (const e of feed.events) {
    const start = new Date(e.starts_at);
    const end = new Date(start.getTime() + e.minutes * 60_000).toISOString();
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@voltrix`,
      `DTSTAMP:${utc(e.updated_at)}`,
      `LAST-MODIFIED:${utc(e.updated_at)}`,
      `DTSTART:${utc(e.starts_at)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${esc(e.summary)}`,
    );
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    lines.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
