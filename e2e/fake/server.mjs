// A fake Supabase (DESIGN 12.1): Auth, a PostgREST subset, RPC, Storage, Functions and Realtime, answering from
// fixture modules. A fixture module exports { tables, rpc, storage, functions } (and, when it needs live messages,
// `realtime`; for a computed field a select names, `computed`): rows per table, a handler per RPC `(args, ctx) =>
// result` (ctx.user, ctx.uid, ctx.now, ctx.db, ctx.refuse), stored files, Edge Function handlers `(body, ctx) =>
// result`, and `computed[table][field](row, ctx)` working out a computed field's value as the database does.
//
// One fake answers one screen state: `createFake({ fixtures })` copies the rows, so whatever a screen writes is gone
// for the next. The harness plugs a fake into a browser context with `attach()` (Playwright answers the requests to
// the fake's address in the page, so parallel screens never share a server or a port); `listen()` serves the same
// fake on 127.0.0.1:54321 for tools and tests (`node e2e/fake/server.mjs [fixtures...]`).
//
// Everything a screen asked that the fixtures did not have (an RPC with no handler, a table nobody declared, a
// stored file that is not there, a function with no handler, a handler that threw) is kept in `fake.notes`, so a
// sweep can say why a screen shows an error.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { REPO } from '../lib/paths.mjs';
import { createAuth } from './auth.mjs';
import { createDb } from './db.mjs';
import { migrationSchema } from './migrations.mjs';
import { createRest, RestError } from './postgrest.mjs';
import { createRealtime } from './realtime.mjs';
import { createStorage } from './storage.mjs';
// F2c: every fake is held to e2e/fake/schema.json when it exists (strict.mjs); `strict: false` turns that off.
import { holdToSchema } from './strict.mjs';

export const FAKE_ORIGIN = 'http://127.0.0.1:54321';
export const FAKE_KEY = 'e2e-publishable-key';
// The fixtures' clock: Monday 16 November 2026, 09:00 in Johannesburg (DESIGN 12.1).
export const CLOCK = '2026-11-16T07:00:00.000Z';

// Merges fixture modules; a primary key, RPC, stored file or function defined twice is an error.
export function mergeFixtures(modules, { schema } = {}) {
  const out = { tables: {}, rpc: {}, computed: {}, storage: [], functions: {}, realtime: [], names: [] };
  const seenKeys = new Map();
  const seenStore = new Map();
  for (const mod of modules) {
    const name = mod.name ?? mod.__name ?? '(fixture)';
    out.names.push(name);
    for (const [table, rows] of Object.entries(mod.tables ?? {})) {
      const list = (out.tables[table] ??= []);
      const pk = schema?.tables?.[table]?.primaryKey?.length ? schema.tables[table].primaryKey : ['id'];
      for (const row of rows) {
        if (pk.every((c) => row[c] !== undefined)) {
          const key = `${table}:${pk.map((c) => row[c]).join('|')}`;
          if (seenKeys.has(key)) {
            throw new Error(`Fixture ${name}: ${table} row ${pk.map((c) => row[c]).join(', ')} is already in ${seenKeys.get(key)}`);
          }
          seenKeys.set(key, name);
        }
        list.push(row);
      }
    }
    for (const [fn, handler] of Object.entries(mod.rpc ?? {})) {
      if (out.rpc[fn]) throw new Error(`Fixture ${name}: RPC ${fn} is already defined by ${out.rpc[fn].__fixture}`);
      out.rpc[fn] = Object.assign((args, ctx) => handler(args, ctx), { __fixture: name });
    }
    for (const [table, fields] of Object.entries(mod.computed ?? {})) {
      for (const [field, fn] of Object.entries(fields)) {
        const list = (out.computed[table] ??= {});
        if (list[field]) throw new Error(`Fixture ${name}: computed field ${table}.${field} is already defined by ${list[field].__fixture}`);
        list[field] = Object.assign((row, ctx) => fn(row, ctx), { __fixture: name });
      }
    }
    for (const [fn, handler] of Object.entries(mod.functions ?? {})) {
      if (out.functions[fn]) throw new Error(`Fixture ${name}: function ${fn} is already defined by ${out.functions[fn].__fixture}`);
      out.functions[fn] = Object.assign((body, ctx) => handler(body, ctx), { __fixture: name });
    }
    if (mod.storage) {
      for (const key of Object.keys(mod.storage)) {
        if (seenStore.has(key)) throw new Error(`Fixture ${name}: stored file ${key} is already in ${seenStore.get(key)}`);
        seenStore.set(key, name);
      }
      out.storage.push(mod.storage);
    }
    if (mod.realtime) out.realtime.push(mod.realtime);
  }
  return out;
}

// Imports fixture modules by name (e2e/fixtures/<name>.mjs), or takes module objects as they are.
export async function loadFixtures(list) {
  const mods = [];
  for (const item of list) {
    if (typeof item === 'string') {
      const file = item.includes('/') ? item : join(REPO, 'e2e', 'fixtures', `${item}.mjs`);
      const mod = await import(pathToFileURL(file).href);
      mods.push({ ...mod, __name: item });
    } else mods.push(item);
  }
  return mods;
}

// Server error keys live under `errors.server.` (i18n/en/errors/server.json); a fixture may name one with or without
// the prefix.
export const SERVER_PREFIX = 'errors.server.';
export const serverKey = (key) => (String(key).startsWith(SERVER_PREFIX) ? String(key) : SERVER_PREFIX + key);

// The English sentence of a server error key as the database writes it (DESIGN 7.9), so a fixture names the key and
// never retypes the words. The sentence comes from i18n/en/errors/server.json and is rendered by i18n/core in plain
// mode (no isolation marks), with the arguments the fixture gives and the numbers the database fixes
// (i18n/data/error-map.json `args`). Then it is put back into the database's own spelling:
// - apostrophes straight, as the migrations write them (the catalogue curls them; an argument keeps its own, and a
//   sentence the migrations write out keeps the apostrophes it has there: round 4 writes two curly ones);
// - a plural always takes its `other` branch, because the database fills `%` with the number in front of a fixed
//   word ("This pack has 1 sessions booked or done.");
// - numbers as Postgres prints them, and where the migrations wrote the sentence out (the map's `exact`), that
//   sentence itself ("Enter a price up to 100 000.");
// - a no-name key (DESIGN 7.9: "Message your trainer to cancel.") as the database writes it when it has no name: its
//   stand-in when the catalogue's no-name sentence is one, otherwise the PL/pgSQL `<NULL>`.
// So the apps' lookup (raises.mjs `lookup`, X1's lib/error-lookup.ts) finds the same key in the fake's answer as in
// the database's.
const { compileText } = await import(pathToFileURL(join(REPO, 'i18n', 'core', 'message.ts')).href);
const { renderText } = await import(pathToFileURL(join(REPO, 'i18n', 'core', 'render.ts')).href);
const raises = await import(pathToFileURL(join(REPO, 'i18n', 'tools', 'raises.mjs')).href);

const PLAIN_SQL = {
  locale: 'en',
  rtl: false,
  plural: () => 'other',
  formatters: {
    number: (n) => String(n),
    operand: (n) => String(n),
    date() {
      throw new Error('the database writes no dates in its refusals');
    },
    time() {
      throw new Error('the database writes no times in its refusals');
    },
    relative() {
      throw new Error('the database writes no relative times in its refusals');
    },
  },
  now: () => new Date(0),
};

const straight = (s) => s.replace(/’/g, "'");
// A compiled message with the curly apostrophes of its literal text straightened (arguments are filled in later).
function straighten(part) {
  if (typeof part === 'string') return straight(part);
  if (Array.isArray(part)) return part.map(straighten);
  if (part && typeof part === 'object') return Object.fromEntries(Object.entries(part).map(([k, v]) => [k, straighten(v)]));
  return part;
}
// A sentence with the grouping spaces of its numbers taken out ("100 000" is "100000") and its apostrophes straight,
// to compare spellings.
const spelling = (s) => straight(s).replace(/(\d) (?=\d{3}\b)/g, '$1');

let serverTexts = null;
function readServerTexts() {
  if (serverTexts) return serverTexts;
  let catalog;
  try {
    catalog = JSON.parse(readFileSync(join(REPO, 'i18n', 'en', 'errors', 'server.json'), 'utf8'));
  } catch {
    throw new Error('A fixture refused with a server error key, but i18n/en/errors/server.json is not there');
  }
  let map = null;
  try {
    map = JSON.parse(readFileSync(join(REPO, 'i18n', 'data', 'error-map.json'), 'utf8'));
  } catch {
    map = null;
  }
  const written = new Map();
  for (const [sentence, key] of Object.entries(map?.exact ?? {})) {
    if (!written.has(key)) written.set(key, []);
    written.get(key).push(sentence);
  }
  const noName = new Map();
  for (const p of map?.patterns ?? []) if (p.noName) noName.set(p.noName, p);
  const standIns = new Set((map?.standIns ?? []).map((s) => s.trim().toLowerCase()));
  serverTexts = { catalog, map, fixed: map?.args ?? {}, written, noName, standIns, compiled: new Map() };
  return serverTexts;
}

export function serverSentence(key, args = {}) {
  const s = readServerTexts();
  const full = serverKey(key);
  const short = full.slice(SERVER_PREFIX.length);
  const entry = s.catalog[short];
  if (!entry || typeof entry.text !== 'string') throw new Error(`No sentence for ${full} in i18n/en/errors/server.json`);
  let compiled = s.compiled.get(short);
  if (!compiled) {
    const lookup = (ref) => {
      const target = ref.startsWith(SERVER_PREFIX) ? s.catalog[ref.slice(SERVER_PREFIX.length)] : null;
      if (!target) throw new Error(`${full} refers to {@${ref}}, which i18n/en/errors/server.json does not have`);
      return target.text;
    };
    compiled = straighten(compileText(entry.text, entry.args, lookup));
    s.compiled.set(short, compiled);
  }
  const text = renderText(compiled, { ...(s.fixed[full] ?? {}), ...args }, PLAIN_SQL, 'plain');
  const written = s.written.get(full)?.find((w) => spelling(w) === spelling(text));
  if (written) return written;
  const pattern = s.noName.get(full);
  if (pattern) {
    const name = new RegExp(pattern.re).exec(text)?.groups?.[pattern.name];
    const nameless = name !== undefined && (name.trim() === '' || name.trim() === '<NULL>' || s.standIns.has(name.trim().toLowerCase()));
    if (!nameless) return pattern.format.replace(/%%|%/g, (m) => (m === '%%' ? '%' : '<NULL>'));
  }
  return text;
}

// The generic key (DESIGN 7.9) stands for a refusal in developer wording: its catalogue sentence ("Something went
// wrong. Try again.") is what the apps show, and the database never writes it. A fixture that refuses as such a raise
// does gives the database's own sentence (`ctx.refuse('generic', { sentence: 'Not signed in' })`), which must be one
// the database writes under the key: a sentence or pattern of i18n/data/error-map.json for errors.server.generic, or
// the sentence of a raise hinted vt:errors.server.generic in the migrations (raises.mjs reads them; the map does not
// list those).
const GENERIC = `${SERVER_PREFIX}generic`;
let genericWritten = null;
function genericSentence(sentence) {
  if (!genericWritten) {
    const s = readServerTexts();
    const patterns = (s.map?.patterns ?? []).filter((p) => p.key === GENERIC).map((p) => new RegExp(p.re));
    const { items } = raises.scan(raises.readMigrations(REPO));
    for (const def of items) {
      for (const r of def.kind === 'function' ? def.raises : []) {
        if (r.hint !== `vt:${GENERIC}` || !raises.sendsSentence(r)) continue;
        const format = r.kind === 'format' ? r.format : r.options.message?.literal;
        // Not `raise exception '%', ...`, whose sentence is not in its format.
        if (typeof format === 'string' && /[A-Za-z]/.test(format)) patterns.push(new RegExp(raises.patternFor(format, {})));
      }
    }
    genericWritten = { exact: new Set(s.written.get(GENERIC) ?? []), patterns };
  }
  const written = typeof sentence === 'string' && (genericWritten.exact.has(sentence) || genericWritten.patterns.some((re) => re.test(sentence)));
  if (!written) throw new Error(`ctx.refuse('generic', { sentence: ${JSON.stringify(sentence)} }): the database writes no such sentence under ${GENERIC}`);
  return sentence;
}

export class Refusal extends Error {
  constructor(status, body) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, x-client-info, apikey, content-type, prefer, accept, accept-profile, content-profile, range, x-upsert, cache-control, x-retry-count',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
  'access-control-expose-headers': 'content-range, content-length, x-supabase-api-version',
};

export function createFake({ fixtures = [], now = CLOCK, hooks = {}, strict = holdToSchema() } = {}) {
  const fake = {
    now: new Date(now),
    notes: [],
    requests: [],
    inflight: 0,
    hooks,
  };
  const merged = mergeFixtures(fixtures, { schema: migrationSchema() });
  fake.fixtures = merged;
  fake.db = createDb({ tables: merged.tables, now: fake.now });
  fake.note = (kind, detail) => {
    fake.notes.push({ kind, detail });
  };
  fake.auth = createAuth(fake);
  fake.storage = createStorage(fake);
  fake.realtime = createRealtime(fake);
  // A sign-up makes the profile, as the trigger on_auth_user_created does (trainers_and_clients.sql:52-70).
  fake.onSignUp = (u) => {
    const meta = u.raw_user_meta_data ?? {};
    const name = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
    fake.db.insert('profiles', fake.db.withDefaults('profiles', {
      id: u.id,
      full_name: name || null,
      role: meta.role === 'client' ? 'client' : 'trainer',
    }, { uid: u.id }));
  };
  if (strict) strict(fake);
  const rest = createRest({ db: fake.db, rpc: merged.rpc, hooks: fake.hooks, computed: merged.computed });

  function context(token) {
    const user = fake.auth.userForToken(token);
    const uid = user?.id ?? null;
    const ctx = {
      uid,
      user: user ? fake.auth.publicUser(user) : null,
      profile: uid ? (fake.db.rows('profiles').find((p) => p.id === uid) ?? null) : null,
      role: token === 'service-role' ? 'service_role' : uid ? 'authenticated' : 'anon',
      now: fake.now,
      db: fake.db,
      fake,
      // A refusal with the English sentence of a server error key, as the database writes it; `hint: true` adds
      // `vt:errors.server.<key>` and the arguments as JSON in `details`, as Release C's raises do (DESIGN 7.9,
      // 15.1: `hint = 'vt:errors.server.language.invalid', detail = '{}'`). The key may be given with or without
      // `errors.server.`; the hint always carries the whole key. `sentence`, for the generic key only, is the
      // database's own words for a refusal in developer wording (genericSentence): `ctx.refuse('generic', { hint:
      // true, code: '42501', sentence: 'Not signed in' })` is set_my_language's.
      refuse(key, { args = {}, code = '22023', status = 400, hint = false, sentence } = {}) {
        if (sentence !== undefined && serverKey(key) !== GENERIC) {
          throw new Error(`ctx.refuse(${JSON.stringify(key)}, { sentence }): only ${GENERIC} takes a sentence; the database writes the others' from the catalogue`);
        }
        throw new Refusal(status, {
          code,
          message: sentence !== undefined ? genericSentence(sentence) : serverSentence(key, args),
          details: hint ? JSON.stringify(args) : null,
          hint: hint ? `vt:${serverKey(key)}` : null,
        });
      },
      // Any other database error, for states that need one (42703 for a column an older database lacks).
      fail(status, body) {
        throw new Refusal(status, { code: null, details: null, hint: null, ...body });
      },
    };
    return ctx;
  }

  // Answers one request: { method, url, headers (a Headers or plain object), body (Buffer or string) }.
  fake.handle = function handle(request) {
    const url = new URL(request.url, FAKE_ORIGIN);
    const headers = request.headers instanceof Headers ? request.headers : new Headers(request.headers ?? {});
    const method = request.method.toUpperCase();
    const raw = request.body === undefined || request.body === null ? null : Buffer.from(request.body);
    let body = null;
    if (raw && raw.length && /json/.test(headers.get('content-type') ?? 'application/json')) {
      try {
        body = JSON.parse(raw.toString('utf8'));
      } catch {
        body = null;
      }
    }
    const auth = headers.get('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    const ctx = context(token);
    const entry = { method, path: url.pathname + url.search, status: 0 };
    fake.requests.push(entry);
    const finish = (res) => {
      entry.status = res.status;
      const out = { status: res.status, headers: { ...CORS, ...(res.headers ?? {}) }, body: res.body };
      if (out.body !== undefined && out.body !== null && !Buffer.isBuffer(out.body) && typeof out.body !== 'string') {
        out.body = JSON.stringify(out.body);
        out.headers['content-type'] ??= 'application/json; charset=utf-8';
      }
      return out;
    };
    if (method === 'OPTIONS') return finish({ status: 204 });
    const path = url.pathname;
    try {
      if (path.startsWith('/rest/v1/')) {
        const name = decodeURIComponent(path.slice('/rest/v1/'.length));
        const rpcName = name.startsWith('rpc/') ? name.slice(4) : undefined;
        const res = rest.handle({
          method,
          table: rpcName === undefined ? name : undefined,
          fn: rpcName,
          params: url.searchParams,
          headers,
          body,
          ctx,
        });
        if (res.status === 404 && res.body?.code === 'PGRST202') fake.note('rpc', `no handler for ${rpcName}`);
        if (res.status === 404 && res.body?.code === 'PGRST205') fake.note('table', `no table ${name}`);
        if (res.status >= 400 && res.body?.code && /^PGRST(1|2)/.test(res.body.code) && !['PGRST116', 'PGRST202', 'PGRST205'].includes(res.body.code)) {
          fake.note('rest', `${method} ${name}: ${res.body.code} ${res.body.message}`);
        }
        return finish(res);
      }
      if (path.startsWith('/auth/v1/')) {
        const res = fake.auth.handle({ method, path: path.slice('/auth/v1/'.length), params: url.searchParams, body, token });
        if (res) return finish(res);
        fake.note('auth', `${method} ${path}`);
        return finish({ status: 404, body: { code: 404, error_code: 'not_found', msg: 'Not found' } });
      }
      if (path.startsWith('/storage/v1/')) {
        const res = fake.storage.handle({ method, path: path.slice('/storage/v1/'.length), body, raw, headers, ctx });
        if (res) return finish(res);
        fake.note('storage', `${method} ${path}`);
        return finish({ status: 400, body: { statusCode: '400', error: 'invalid', message: 'Not supported by the fake' } });
      }
      if (path.startsWith('/functions/v1/')) {
        const name = path.slice('/functions/v1/'.length).split('/')[0];
        const handler = merged.functions[name];
        if (!handler) {
          fake.note('function', `no handler for ${name}`);
          return finish({ status: 404, body: { code: 'NOT_FOUND', message: 'Requested function was not found' } });
        }
        const result = handler(body ?? (raw ? raw.toString('utf8') : null), ctx);
        if (result && typeof result === 'object' && 'status' in result && 'body' in result) return finish(result);
        return finish({ status: 200, body: result ?? {} });
      }
      fake.note('path', `${method} ${path}`);
      return finish({ status: 404, body: { message: 'Not found' } });
    } catch (e) {
      if (e instanceof Refusal || e instanceof RestError) return finish({ status: e.status, body: e.body });
      fake.note('error', `${method} ${path}: ${e.stack ?? e.message}`);
      return finish({ status: 500, body: { code: 'XX000', message: e.message, details: null, hint: null } });
    }
  };

  return fake;
}

// ---------- In a browser: Playwright answers the fake's address ----------

// Routes every request and socket to the fake's address in this browser context to `fake`. Counts open requests
// so the harness can wait until the fake has none (the ready condition of DESIGN 12.1).
export async function attach(context, fake, { origin = FAKE_ORIGIN } = {}) {
  const host = new URL(origin).host;
  await context.route(
    (u) => u.host === host && u.protocol === 'http:',
    async (route) => {
      const req = route.request();
      // abort(method, path, body): body is the request's JSON (an RPC's arguments), or null.
      let sent = null;
      try {
        sent = req.postDataJSON();
      } catch {
        sent = null;
      }
      if (fake.hooks.abort?.(req.method(), new URL(req.url()).pathname, sent)) {
        fake.requests.push({ method: req.method(), path: new URL(req.url()).pathname, status: 'aborted' });
        await route.abort('failed').catch(() => {});
        return;
      }
      fake.inflight += 1;
      try {
        const res = fake.handle({
          method: req.method(),
          url: req.url(),
          headers: await req.allHeaders(),
          body: req.postDataBuffer(),
        });
        const delay = fake.hooks.delay?.(req.method(), new URL(req.url()).pathname) ?? 0;
        if (delay) await new Promise((r) => setTimeout(r, delay));
        await route.fulfill({
          status: res.status,
          headers: res.headers,
          body: res.body === undefined || res.body === null ? '' : res.body,
        });
      } catch (e) {
        if (!/Target page, context or browser has been closed|Route is already handled/.test(String(e))) {
          fake.note('error', `route: ${e.message}`);
        }
      } finally {
        fake.inflight -= 1;
      }
    },
  );
  await context.routeWebSocket(
    (u) => u.host === host,
    (ws) => {
      const conn = fake.realtime.connect({
        url: ws.url(),
        send: (text) => {
          try {
            ws.send(text);
          } catch {
            // The page has gone.
          }
        },
        close: () => ws.close(),
      });
      ws.onMessage((m) => {
        try {
          conn.message(m);
        } catch (e) {
          fake.note('realtime', e.message);
        }
      });
      ws.onClose(() => conn.closed());
    },
  );
}

// ---------- On a port: for tools and tests ----------

// A minimal WebSocket server side (RFC 6455): handshake, text and binary frames, ping, close.
function upgradeSocket(fake, req, socket) {
  const key = req.headers['sec-websocket-key'];
  const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  const frame = (opcode, payload) => {
    const len = payload.length;
    const head = len < 126 ? Buffer.from([0x80 | opcode, len]) : len < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (len >= 126 && len < 65536) {
      head[0] = 0x80 | opcode;
      head[1] = 126;
      head.writeUInt16BE(len, 2);
    } else if (len >= 65536) {
      head[0] = 0x80 | opcode;
      head[1] = 127;
      head.writeBigUInt64BE(BigInt(len), 2);
    }
    socket.write(Buffer.concat([head, payload]));
  };
  const conn = fake.realtime.connect({
    url: req.url,
    send: (data) => frame(typeof data === 'string' ? 1 : 2, Buffer.from(data)),
    close: () => socket.end(),
  });
  let buf = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      let len = buf[1] & 0x7f;
      let at = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        at = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        at = 10;
      }
      const masked = (buf[1] & 0x80) !== 0;
      const mask = masked ? buf.subarray(at, at + 4) : null;
      if (masked) at += 4;
      if (buf.length < at + len) return;
      const payload = Buffer.from(buf.subarray(at, at + len));
      if (mask) for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
      buf = buf.subarray(at + len);
      if (opcode === 8) {
        frame(8, Buffer.alloc(0));
        socket.end();
        return;
      }
      if (opcode === 9) frame(10, payload);
      else if (opcode === 1) conn.message(payload.toString('utf8'));
      else if (opcode === 2) conn.message(payload);
    }
  });
  socket.on('close', () => conn.closed());
  socket.on('error', () => conn.closed());
}

export function listen(fake, { port = 54321, host = '127.0.0.1' } = {}) {
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      fake.inflight += 1;
      const out = fake.handle({
        method: req.method,
        url: req.url,
        headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v])),
        body: chunks.length ? Buffer.concat(chunks) : null,
      });
      fake.inflight -= 1;
      res.writeHead(out.status, out.headers);
      res.end(out.body === undefined || out.body === null ? undefined : out.body);
    });
  });
  server.on('upgrade', (req, socket) => {
    if (new URL(req.url, 'http://x').pathname === '/realtime/v1/websocket') upgradeSocket(fake, req, socket);
    else socket.destroy();
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

// node e2e/fake/server.mjs [fixture ...] [--port <n>]: the fake with the base fixtures (or those named) on a port.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const portAt = args.indexOf('--port');
  const port = portAt >= 0 ? Number(args.splice(portAt, 2)[1]) : 54321;
  const names = args.length ? args : ['base'];
  const fake = createFake({ fixtures: await loadFixtures(names) });
  await listen(fake, { port });
  console.log(`Fake Supabase on http://127.0.0.1:${port} with ${names.join(', ')}. Publishable key: ${FAKE_KEY}`);
}
