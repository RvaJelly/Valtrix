// Where the words for an error come from (design-worldwide 7.9), in this order:
//   1. a `vt:` hint from the database: the key, with its arguments as JSON in `details`;
//   2. the request gate's marker (`voltrix_suspended`, ... in `details`, or the Edge Function's `code`), and the
//      English of the sign-in service (AUTH below);
//   3. the error map (i18n/data/error-map.json): the database's sentence to its key and arguments;
//   4. the code's own sentence (CODES below).
// A sentence the map doesn't know shows as it comes in English, and as its code's sentence (or the caller's fallback)
// in any other language. The apps' own errors match codes, not English: `code: 'timeout'` has a key, and the network
// pattern stays only for errors from outside the app.
//
// No `@/` imports, so Node's tests load it with the map itself (tests/errors-*.test.ts). lib/errors.ts gives it the map
// and turns what it finds into words. The same file in both apps.

// i18n/data/error-map.json (written by i18n/tools/raises.mjs).
export type ErrorMap = {
  version: number;
  generic: string;
  standIns: readonly string[];
  exact: Readonly<Record<string, string>>;
  args: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  patterns: readonly {
    format: string;
    re: string;
    key: string;
    name?: string;
    noName?: string;
    numbers?: readonly string[];
  }[];
};

export type Found = { key: string; args: Record<string, unknown> };

// A key and its arguments, English to show as it came, or nothing (the caller's fallback).
export type Words = Found | { text: string } | null;

export const APP_KEYS = {
  tryAgain: 'errors.app.tryAgain',
  offline: 'errors.app.offline',
  timeout: 'errors.app.timeout',
  signedOut: 'errors.app.signedOut',
  suspended: 'errors.app.suspended',
  cantMakeAccount: 'errors.app.cantMakeAccount',
  maintenance: 'errors.app.gate.maintenance',
  update: 'errors.app.gate.update',
  passwordShort: 'errors.app.auth.passwordShort',
  noMoreFreeDays: 'errors.app.store.noMoreFreeDays',
  coachNotActive: 'errors.app.store.coachNotActive',
  onlyCoach: 'errors.app.store.onlyCoach',
} as const;

// The request gate's marker (supabase/migrations/20261015090000_owner_centre.sql:773-776, lib/gate-events.ts).
const GATE = /voltrix_(suspended|signed_out|maintenance|update)/;
const GATE_KEYS: Record<string, string> = {
  suspended: APP_KEYS.suspended,
  signed_out: APP_KEYS.signedOut,
  maintenance: APP_KEYS.maintenance,
  update: APP_KEYS.update,
};

// What Supabase's sign-in service says, in English: its message or its code.
const AUTH: readonly [RegExp, string][] = [
  [/invalid login credentials|invalid_credentials/i, 'errors.app.auth.wrongPassword'],
  [/email not confirmed|email_not_confirmed/i, 'errors.app.auth.notConfirmed'],
  [/user already registered|already been registered|email_exists|user_already_exists/i, 'errors.app.auth.exists'],
  [/password should be at least (\d+)/i, APP_KEYS.passwordShort],
  [/different from the old password|same_password/i, 'errors.app.auth.samePassword'],
  [/weak_password|password is known|pwned/i, 'errors.app.auth.weakPassword'],
  [/(invalid|unable to validate) email|email address .*invalid|email_address_invalid/i, 'errors.app.auth.emailInvalid'],
  [/signups? not allowed|signup_disabled/i, 'errors.app.auth.signupsOff'],
  [/rate limit|too many requests|over_\w*_rate_limit|for security purposes/i, 'errors.app.auth.tooMany'],
  [/otp_expired|link is invalid or has expired|token has expired/i, 'errors.app.auth.linkExpired'],
  [/jwt expired|invalid jwt|refresh token|session_not_found|session_expired|auth session missing/i, APP_KEYS.signedOut],
  // A suspended account signing in (the hold screen adds how to ask Voltrix to look again), and a sign-up the
  // database refused (a blocked email address, number or phone: it never says which).
  [/user_banned|user is banned/i, APP_KEYS.suspended],
  [/database error saving new user|can.t make an account/i, APP_KEYS.cantMakeAccount],
];

// From outside the app (fetch, the browser, a proxy): the connection.
const NETWORK = /failed to fetch|network request failed|networkerror|load failed|fetch failed|timed out|timeout/i;

// Database and API codes people can meet.
export const CODES: Readonly<Record<string, string>> = {
  '23505': 'errors.app.code.duplicate',
  '23503': 'errors.app.code.inUse',
  '23514': 'errors.app.code.notAllowed',
  '22001': 'errors.app.code.tooLong',
  '22P02': 'errors.app.code.badInput',
  '42501': 'errors.app.code.forbidden',
  '57014': 'errors.app.code.slow',
  PGRST116: 'errors.app.code.notFound',
  PGRST301: APP_KEYS.signedOut,
  PGRST303: APP_KEYS.signedOut,
};

// The codes whose message the database wrote for people: a raise (P0001), something gone (P0002), a refused value
// (22023) or a refused change (42501), but not its row-level security wording.
const SPOKEN = /^(?:P0001|P0002|22023|42501)$/;

// Developer language that must never reach the screen.
export const TECHNICAL =
  /row-level security|permission denied|violates|constraint|relation "|column |syntax|schema cache|JSON|uuid|null value|PGRST|TypeError|undefined|unexpected token|statusCode/i;
// A gateway's or proxy's own page, which supabase-js hands over as `{ message: body }` with no code.
export const GATEWAY =
  /<!doctype|<html|upstream|bad gateway|service unavailable|gateway time|internal server error|non-2xx|edge function/i;

// A store build names no plan, trial or subscription (coach lib/store-build.ts): the database's sentences about paying
// for Voltrix Coach read as plain words instead, by key.
export const STORE_KEYS: Readonly<Record<string, string>> = {
  'errors.server.voltrixCoachPlanIsnt': APP_KEYS.coachNotActive,
  'errors.server.planEndedSubscribeAgain': APP_KEYS.noMoreFreeDays,
  'errors.server.freeTrialEndedSubscribe': APP_KEYS.noMoreFreeDays,
  'errors.server.onlyVoltrixCoachAccount': APP_KEYS.onlyCoach,
};

export type Problem = {
  message?: unknown;
  error_description?: unknown;
  code?: unknown;
  details?: unknown;
  hint?: unknown;
  __isAuthError?: unknown;
  __isStorageError?: unknown;
};

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const straight = (s: string) => s.replace(/’/g, "'");
// The database's straight apostrophes as the apps write them.
export const curly = (s: string) => s.replace(/'/g, '’');

function isNoName(v: unknown, standIns: readonly string[]) {
  const s = String(v ?? '').trim();
  return s === '' || s === '<NULL>' || standIns.some((x) => x.toLowerCase() === s.toLowerCase());
}

// What lookup() reads of the map: the whole ErrorMap, or the part lib/stand-ins.ts keeps (its RefusalMap).
export type LookupMap = {
  exact: Readonly<Record<string, string>>;
  standIns?: readonly string[];
  patterns?: readonly { re: string; key: string; name?: string; noName?: string; numbers?: readonly string[] }[];
  args?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  generic?: string;
};

// The key and arguments for a database sentence, or null: i18n/tools/raises.mjs lookup(), as written there. Straight
// and curly apostrophes match alike. A name the sentence carries that is empty, <NULL> or a stand-in ("your trainer",
// 7.8) gives the key without a name, and no key when the pattern has none: no English stand-in inside a sentence.
export function lookup(map: LookupMap, message: unknown): Found | null {
  if (typeof message !== 'string' || !map) return null;
  for (const m of new Set([message, message.trim(), straight(message), straight(message.trim())])) {
    const key = map.exact?.[m];
    if (key) return { key, args: { ...(map.args?.[key] ?? {}) } };
    for (const p of map.patterns ?? []) {
      const hit = new RegExp(p.re).exec(m);
      if (!hit) continue;
      const groups = hit.groups ?? {};
      const args: Record<string, unknown> = {};
      for (const [g, v] of Object.entries(groups)) args[g] = p.numbers?.includes(g) ? Number(v) : v;
      if (p.name && isNoName(groups[p.name], map.standIns ?? [])) {
        if (!p.noName) return null;
        delete args[p.name];
        return { key: p.noName, args };
      }
      if (p.key === map.generic) return { key: p.key, args: {} };
      return { key: p.key, args };
    }
  }
  return null;
}

// The key a `vt:` hint names, with the arguments the database put in `details` as JSON.
function hinted(e: Problem): Found | null {
  const hint = text(e.hint);
  if (!hint.startsWith('vt:')) return null;
  const key = hint.slice(3).trim();
  if (!key) return null;
  let args: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(text(e.details) || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
  } catch {}
  return { key, args };
}

export type Options = {
  // Whether the words show in English: a sentence the map doesn't know may then show as it came.
  english: boolean;
  // Whether this build has the key (a newer database may name one it doesn't). Every key, when left out.
  known?: (key: string) => boolean;
  // A store build of Voltrix Coach (STORE_KEYS).
  store?: boolean;
};

// The words for an error, in the order above.
export function findWords(error: unknown, map: ErrorMap, { english, known = () => true, store = false }: Options): Words {
  if (!error) return null;
  const e = (typeof error === 'object' ? error : { message: String(error) }) as Problem;
  const message = text(e.message) || text(e.error_description);
  const code = text(e.code);
  const swap = (found: Found): Found =>
    store && STORE_KEYS[found.key] ? { key: STORE_KEYS[found.key], args: {} } : found;

  const fromHint = hinted(e);
  if (fromHint && known(fromHint.key)) return swap(fromHint);

  const gate = GATE.exec(`${text(e.details)} ${code}`);
  if (gate) return { key: GATE_KEYS[gate[1]], args: {} };
  for (const [pattern, key] of AUTH) {
    const match = pattern.exec(message) ?? pattern.exec(code);
    if (!match) continue;
    return { key, args: key === APP_KEYS.passwordShort ? { min: Number(match[1]) } : {} };
  }

  // The app's own timeouts carry a code; anything else that timed out or failed to fetch is the connection.
  if (code === 'timeout') return { key: APP_KEYS.timeout, args: {} };
  if (NETWORK.test(message)) return { key: APP_KEYS.offline, args: {} };

  const fromSupabase = !!code || 'details' in e || 'hint' in e || !!e.__isAuthError || !!e.__isStorageError;
  if (fromSupabase) {
    const general = CODES[code] ? { key: CODES[code], args: {} } : null;
    if (SPOKEN.test(code) && message && !TECHNICAL.test(message) && !GATEWAY.test(message)) {
      const mapped = lookup(map, message);
      if (mapped && known(mapped.key)) return swap(mapped);
      return english ? { text: curly(message) } : general;
    }
    return general;
  }
  // A message the app wrote itself, already in the person's language.
  return message && !TECHNICAL.test(message) && !GATEWAY.test(message) ? { text: message } : null;
}
