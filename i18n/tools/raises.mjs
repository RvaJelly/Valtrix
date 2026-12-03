#!/usr/bin/env node
// Database refusals to catalogue keys (docs/worldwide/DESIGN.md 7.9 and 7.10).
//
//   node i18n/tools/raises.mjs              what the migrations hold: statements, functions, sentences, patterns
//   node i18n/tools/raises.mjs --write      writes i18n/data/error-map.json and i18n/en/errors/server.json; after F3
//                                          only the conductor runs it, at a train merge
//   node i18n/tools/raises.mjs --check      fails when a migration dated 20261203000000 or later (Release C on) has a
//                                          people-facing raise without a vt: hint
//   node i18n/tools/raises.mjs --check-map  rebuilds both files in memory and fails when they differ from the committed
//                                          ones; renders every key's English against the database's sentence, and
//                                          tests both keys of every name-capturing pattern with a name, an empty
//                                          capture, <NULL> and each stand-in of DESIGN 7.8. What hinted raises in
//                                          migrations newer than the committed files add (a new key, a function in a
//                                          key's note) is listed as pending, not a failure: --write adds it at the
//                                          next train merge
//   --root <dir> reads another repository tree (the tests use it).
//
// What it reads. Every file in supabase/migrations, in name order: each `create [or replace] function` (or
// procedure) body, each `do` block and each `drop function`, and in the bodies every `raise`. A function is identified
// by its name and argument types; its live body is the last definition not dropped since.
//
// What it writes.
// - From the migrations dated before 20261203000000: every sentence a person can meet, that is every
//   `raise exception` in a live body that is not owner-only (DESIGN 7.10, OWNER_ONLY below, or any function calling
//   private.assert_owner) and not for the push sender (SERVICE_ONLY). Each distinct sentence gets one key under
//   errors.server, with a note naming the functions that raise it; its English is the sentence with straight
//   apostrophes curled, as plainError shows it today. The 15 sentences in developer wording (DEVELOPER) map to
//   errors.server.generic. A sentence with values inside (`%`) becomes a pattern with named groups (VALUE_PATTERNS);
//   one that captures a person's name gets two keys, with the name and without it, and the map sends an empty
//   capture, <NULL> or a stand-in to the one without. A sentence with digits gets its numbers as arguments with fixed
//   values (NUMBER_TEXTS, DESIGN 4.4), and real plurals.
// - From every migration: the English sentence of each raise that carries `hint = 'vt:<key>'`, under that key (a `%`
//   becomes the argument whose value `detail = jsonb_build_object(...)` gives it). The English of
//   errors.server.generic is fixed here, whatever the raises say.
// - A raise sends a sentence when it has a format string (`raise exception '...'`) or a message in USING, whatever
//   names its error: `raise exception using message = ...`, `raise sqlstate '22023' using message = ...`,
//   `raise invalid_parameter_value using message = ...`. Only `raise sqlstate 'PGRST'`, the request gate's form, whose
//   message is JSON for PostgREST, is not one.
// - Keys already in the committed files are kept from run to run: a sentence keeps its key, and a key once used is
//   never given to another sentence.
//
// i18n/data/error-map.json: { version, generic, standIns, exact: { sentence: key }, args: { key: { name: number } },
// patterns: [{ format, re, key, numbers?, name?, noName? }] }. `lookup()` below is the reference reading of it.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, UsageError, catalogText, parseArgs, prettyJson } from './lib/util.mjs';

const MIN = [22, 18];
const have = process.versions.node.split('.').map(Number);
if (have[0] < MIN[0] || (have[0] === MIN[0] && have[1] < MIN[1])) {
  console.error(
    'raises.mjs needs Node 22.18 or newer, which runs TypeScript without a build step; this is Node ' +
      process.versions.node + '. The repository pins 22.23.4 (.nvmrc).',
  );
  process.exit(1);
}

const { KEY_RE, compileText } = await import('../core/message.ts');
const { renderText } = await import('../core/render.ts');

// ---------- What the tool knows ----------

export const RELEASE_C = '20261203000000';
export const PREFIX = 'errors.server.';
export const GENERIC = 'errors.server.generic';
export const GENERIC_TEXT = 'Something went wrong. Try again.';
export const MIGRATIONS_DIR = 'supabase/migrations';
export const MAP_FILE = 'i18n/data/error-map.json';
export const CATALOG_FILE = 'i18n/en/errors/server.json';
export const FIT = 'body';

// DESIGN 7.8: the words the server puts where a name or a title would go.
export const STAND_INS = ['Client', 'Your trainer', 'Someone', 'Session', 'Busy', '🎬 Reel'];

// server-texts.md section 1.2: the 15 sentences in developer wording (58 statements), one key for all.
export const DEVELOPER = [
  'A reel can only be sent as a text message',
  'Call not found',
  'Invalid location',
  'Not available',
  'Not signed in',
  'Send the workout to save.',
  'The workout needs an id.',
  'Unknown app.',
  'Unknown call action %',
  'Unknown phone type.',
  'Unknown setting.',
  "Videos must be in the trainer's own folder",
  'You are not in this chat',
  'You can only call people you chat with',
  'p_seconds must be 0 or more.',
];

// DESIGN 7.10 and server-texts.md section 1.4: the functions only the owner meets (their refusals stay English).
// A function calling private.assert_owner() is owner-only too, so a new owner function needs no entry here.
export const OWNER_ONLY = [
  'private.account_bans_no_owner', 'private.assert_owner', 'private.assert_trainer', 'private.blocked_ids_no_owner',
  'private.check_reason', 'private.owner_audit_append_only', 'public.admin_list_trainers', 'public.admin_set_free_access',
  'public.hold_terms_proof', 'public.owner_ban', 'public.owner_block', 'public.owner_block_device',
  'public.owner_clear_profile_text', 'public.owner_delete_account', 'public.owner_dismiss_report',
  'public.owner_end_free_access', 'public.owner_end_sessions', 'public.owner_end_trial', 'public.owner_guard_auth_user',
  'public.owner_log', 'public.owner_people', 'public.owner_person', 'public.owner_person_content',
  'public.owner_remove_comment', 'public.owner_remove_photo', 'public.owner_remove_post', 'public.owner_report',
  'public.owner_save_announcement', 'public.owner_send_notice', 'public.owner_set_app_controls',
  'public.owner_set_early_access', 'public.owner_set_email_mode', 'public.owner_set_free_access',
  'public.owner_set_verified', 'public.owner_sign_out', 'public.owner_warn', 'public.profiles_guard_owner',
];

// server-texts.md summary: refusals only the push sender (the service role) meets.
export const SERVICE_ONLY = ['public.push_claim', 'public.push_done'];

// Hints and codes that stay from before Release C (DESIGN 7.9): a raise carrying one needs no vt: hint.
export const LEGACY_HINTS = ['busy', 'mfa'];
export const LEGACY_CODES = ['VT001'];

// The sentences with values inside (`%`), by their format string. `groups` names each `%` in order (null: not
// captured; a name used twice is captured once); `numbers` are the groups holding counts; `name` is a group holding a
// person's name, whose sentence without it is `noName`.
export const VALUE_PATTERNS = {
  'This pack has % sessions booked or done. Pick % or more.': {
    groups: ['count', null],
    numbers: ['count'],
    text: 'This pack has {count, plural, one {# session} other {# sessions}} booked or done. Pick {count, number} or more.',
    note: '{count} is how many of the pack\'s sessions are booked or done, more than the number of sessions just typed.',
  },
  'You have % sessions booked already. Book more after the next one.': {
    groups: ['count'],
    numbers: ['count'],
    text: 'You have {count, plural, one {# session} other {# sessions}} booked already. Book more after the next one.',
    note: '{count} is how many sessions the client has booked and not yet had: the most their trainer allows.',
  },
  'Message % to cancel.': {
    groups: ['name'],
    name: 'name',
    text: 'Message {name} to cancel.',
    noName: 'Message your trainer to cancel.',
    note: '{name} is the trainer\'s first name, or their business name.',
  },
  "It's too late to cancel in the app. Message % instead.": {
    groups: ['name'],
    name: 'name',
    text: 'It’s too late to cancel in the app. Message {name} instead.',
    noName: 'It’s too late to cancel in the app. Message your trainer instead.',
    note: '{name} is the trainer\'s first name, or their business name.',
  },
  'Agree to what % will see first.': {
    groups: ['name'],
    name: 'name',
    text: 'Agree to what {name} will see first.',
    noName: 'Agree to what this trainer will see first.',
    note: '{name} is the first name, or the business name, of the trainer the person is asking to train them.',
  },
};

// The sentences with digits in them: each number becomes an argument whose value the map gives (DESIGN 4.4).
export const NUMBER_TEXTS = {
  'Write a reply of up to 2000 characters.': {
    text: 'Write a reply of up to {max, plural, one {# character} other {# characters}}.',
    args: { max: 2000 },
  },
  'You have 200 programs. Remove some you no longer use first.': {
    text: 'You have {count, plural, one {# program} other {# programs}}. Remove some you no longer use first.',
    args: { count: 200 },
  },
  'Pick a start time and a length from 5 minutes to 10 hours.': {
    text: 'Pick a start time and a length from {min, plural, one {# minute} other {# minutes}} to {max, plural, one {# hour} other {# hours}}.',
    args: { min: 5, max: 10 },
  },
  'Enter a price up to 100 000.': { text: 'Enter a price up to {max, number}.', args: { max: 100000 } },
  'Skip up to 53 weeks.': { text: 'Skip up to {max, plural, one {# week} other {# weeks}}.', args: { max: 53 } },
  'You have 100 repeat bookings. Stop some you no longer use first.': {
    text: 'You have {count, plural, one {# repeat booking} other {# repeat bookings}}. Stop some you no longer use first.',
    args: { count: 100 },
  },
  'A pack holds 1 to 200 sessions.': {
    text: 'A pack holds {min, number} to {max, plural, one {# session} other {# sessions}}.',
    args: { min: 1, max: 200 },
  },
  'Enter the price of the whole pack, up to 1 000 000.': {
    text: 'Enter the price of the whole pack, up to {max, number}.',
    args: { max: 1000000 },
  },
  'Enter a pack price up to 100 000 a session.': {
    text: 'Enter a pack price up to {max, number} a session.',
    args: { max: 100000 },
  },
  'Pick an end date from today, within 3 years.': {
    text: 'Pick an end date from today, within {max, plural, one {# year} other {# years}}.',
    args: { max: 3 },
  },
  'Mark up to 500 at a time.': { text: 'Mark up to {max, number} at a time.', args: { max: 500 } },
  'This trainer said no to your last request. You can ask again 30 days after their answer.': {
    text: 'This trainer said no to your last request. You can ask again {days, plural, one {# day} other {# days}} after their answer.',
    args: { days: 30 },
  },
  "You've sent 3 requests today. Try again tomorrow.": {
    text: 'You’ve sent {count, plural, one {# request} other {# requests}} today. Try again tomorrow.',
    args: { count: 3 },
  },
  'Show 1 to 7 days at a time.': {
    text: 'Show {min, number} to {max, plural, one {# day} other {# days}} at a time.',
    args: { min: 1, max: 7 },
  },
  'You can see up to 4 weeks ahead.': {
    text: 'You can see up to {max, plural, one {# week} other {# weeks}} ahead.',
    args: { max: 4 },
  },
};

// The tables above as one value; every function below takes it, so the tests can give their own.
export const TABLES = {
  developer: DEVELOPER,
  valuePatterns: VALUE_PATTERNS,
  numberTexts: NUMBER_TEXTS,
  ownerOnly: OWNER_ONLY,
  serviceOnly: SERVICE_ONLY,
};

const LEVELS = new Set(['debug', 'log', 'info', 'notice', 'warning', 'exception']);

// ---------- Lexing ----------

export class SqlError extends Error {
  constructor(message, at) {
    super(message);
    this.at = at;
  }
}

const ESCAPES = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
const TWO = new Set(['::', ':=', '||', '<=', '>=', '<>', '!=', '=>', '->', '#>', '..', '<<', '>>']);

function isWordStart(c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c > '\u007f';
}
function isWordChar(c) {
  return isWordStart(c) || (c >= '0' && c <= '9') || c === '$';
}
function isDigit(c) {
  return c >= '0' && c <= '9';
}

// SQL (and PL/pgSQL) tokens: words, "quoted identifiers", 'strings' (E'' too), $tag$ dollar quotes (one token, its
// inside kept as text), numbers and punctuation. Comments, -- and nested /* */, are dropped. `base` is added to every
// offset, so a body lexed on its own keeps the offsets of its file.
export function lex(text, base = 0) {
  const out = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f') {
      i++;
      continue;
    }
    if (c === '-' && text[i + 1] === '-') {
      const j = text.indexOf('\n', i);
      i = j < 0 ? n : j + 1;
      continue;
    }
    const start = i;
    if (c === '/' && text[i + 1] === '*') {
      let depth = 1;
      i += 2;
      while (i < n && depth > 0) {
        if (text[i] === '/' && text[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (text[i] === '*' && text[i + 1] === '/') {
          depth--;
          i += 2;
        } else i++;
      }
      if (depth > 0) throw new SqlError('a /* comment */ is not closed', base + start);
      continue;
    }
    if (c === "'" || ((c === 'E' || c === 'e') && text[i + 1] === "'")) {
      const escapes = c !== "'";
      i += escapes ? 2 : 1;
      let value = '';
      for (;;) {
        if (i >= n) throw new SqlError('a string is not closed', base + start);
        const ch = text[i];
        if (ch === "'") {
          if (text[i + 1] === "'") {
            value += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        if (escapes && ch === '\\' && i + 1 < n) {
          const e = text[i + 1];
          value += ESCAPES[e] ?? e;
          i += 2;
          continue;
        }
        value += ch;
        i++;
      }
      out.push({ type: 'string', value, start: base + start, end: base + i });
      continue;
    }
    if (c === '"') {
      i++;
      let value = '';
      for (;;) {
        if (i >= n) throw new SqlError('a "quoted name" is not closed', base + start);
        if (text[i] === '"') {
          if (text[i + 1] === '"') {
            value += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        value += text[i++];
      }
      out.push({ type: 'ident', value, lower: value, start: base + start, end: base + i });
      continue;
    }
    if (c === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(i, i + 80));
      if (m) {
        const tag = m[0];
        const from = i + tag.length;
        const to = text.indexOf(tag, from);
        if (to < 0) throw new SqlError(`a ${tag} quote is not closed`, base + start);
        out.push({ type: 'dollar', tag, value: text.slice(from, to), inner: base + from, start: base + start, end: base + to + tag.length });
        i = to + tag.length;
        continue;
      }
      let j = i + 1;
      while (j < n && isDigit(text[j])) j++;
      out.push({ type: 'word', value: text.slice(i, j), lower: text.slice(i, j), start: base + start, end: base + j });
      i = j;
      continue;
    }
    if (isWordStart(c)) {
      let j = i + 1;
      while (j < n && isWordChar(text[j])) j++;
      const value = text.slice(i, j);
      out.push({ type: 'word', value, lower: value.toLowerCase(), start: base + start, end: base + j });
      i = j;
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(text[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < n && (isDigit(text[j]) || (text[j] === '.' && text[j + 1] !== '.'))) j++;
      if ((text[j] === 'e' || text[j] === 'E') && /[0-9+-]/.test(text[j + 1] ?? '')) {
        j += 2;
        while (j < n && isDigit(text[j])) j++;
      }
      out.push({ type: 'number', value: text.slice(i, j), start: base + start, end: base + j });
      i = j;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (TWO.has(two)) {
      out.push({ type: 'punct', value: two, start: base + start, end: base + i + 2 });
      i += 2;
      continue;
    }
    out.push({ type: 'punct', value: c, start: base + start, end: base + i + 1 });
    i++;
  }
  return out;
}

const isWord = (t, w) => !!t && t.type === 'word' && t.lower === w;
const isPunct = (t, p) => !!t && t.type === 'punct' && t.value === p;

function lineAt(text, offset) {
  let line = 1;
  for (let i = text.indexOf('\n'); i >= 0 && i < offset; i = text.indexOf('\n', i + 1)) line++;
  return line;
}

// The index of the token closing the bracket at `open`.
function closing(toks, open) {
  let depth = 0;
  for (let k = open; k < toks.length; k++) {
    const v = toks[k].type === 'punct' ? toks[k].value : null;
    if (v === '(' || v === '[') depth++;
    else if (v === ')' || v === ']') {
      depth--;
      if (depth === 0) return k;
    }
  }
  throw new SqlError('a bracket is not closed', toks[open].start);
}

// ---------- Functions, do blocks, drops ----------

function nameOf(t) {
  return t.type === 'ident' ? t.value : t.lower;
}

// A possibly qualified name at toks[j]: { name: 'schema.name', next }.
function qualifiedName(toks, j) {
  const parts = [];
  for (;;) {
    const t = toks[j];
    if (!t || (t.type !== 'word' && t.type !== 'ident')) throw new SqlError('a function name was expected', t ? t.start : -1);
    parts.push(nameOf(t));
    j++;
    if (isPunct(toks[j], '.')) {
      j++;
      continue;
    }
    break;
  }
  const name = parts.length === 1 ? `public.${parts[0]}` : parts.slice(-2).join('.');
  return { name, next: j };
}

const TYPE_ALIASES = {
  int: 'integer', int4: 'integer', int8: 'bigint', int2: 'smallint', bool: 'boolean', float8: 'double precision',
  float4: 'real', timestamptz: 'timestamp with time zone', timetz: 'time with time zone', varchar: 'character varying',
  decimal: 'numeric',
};
const TYPE_WORDS = new Set([
  'bigint', 'bit', 'bool', 'boolean', 'bytea', 'char', 'character', 'cidr', 'date', 'decimal', 'double', 'float4',
  'float8', 'inet', 'int', 'int2', 'int4', 'int8', 'integer', 'interval', 'json', 'jsonb', 'name', 'numeric', 'oid',
  'real', 'record', 'regclass', 'regprocedure', 'smallint', 'text', 'time', 'timestamp', 'timestamptz', 'timetz',
  'trigger', 'uuid', 'varchar', 'void', 'anyelement', 'anyarray',
]);

// The argument types of a declaration list, for telling overloads apart: names, defaults and OUT arguments left out.
export function argTypes(toks) {
  const decls = [];
  let cur = [];
  let depth = 0;
  for (const t of toks) {
    if (t.type === 'punct' && (t.value === '(' || t.value === '[')) depth++;
    if (t.type === 'punct' && (t.value === ')' || t.value === ']')) depth--;
    if (depth === 0 && isPunct(t, ',')) {
      decls.push(cur);
      cur = [];
    } else cur.push(t);
  }
  if (cur.length) decls.push(cur);
  const out = [];
  for (let d of decls) {
    const cut = d.findIndex((t) => isWord(t, 'default') || isPunct(t, '='));
    if (cut >= 0) d = d.slice(0, cut);
    if (!d.length) continue;
    if (['in', 'out', 'inout', 'variadic'].includes(d[0].lower)) {
      if (d[0].lower === 'out') continue;
      d = d.slice(1);
    }
    if (d.length >= 2 && !isPunct(d[1], '.') && !TYPE_WORDS.has(d[0].lower)) d = d.slice(1);
    let s = '';
    for (const t of d) {
      const v = t.type === 'word' ? t.lower : t.value;
      s += t.type === 'punct' || s === '' || s.endsWith('.') ? v : ` ${v}`;
    }
    const first = s.split(/[ .[(]/)[0];
    if (TYPE_ALIASES[first] && s.startsWith(first)) s = TYPE_ALIASES[first] + s.slice(first.length);
    out.push(s);
  }
  return out;
}

// One migration: its function definitions (with their raises), do blocks and drops, in order.
export function scanMigration(file, text) {
  const toks = lex(text);
  const items = [];
  let atStart = true;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (isPunct(t, ';')) {
      atStart = true;
      continue;
    }
    if (!atStart) continue;
    atStart = false;
    if (isWord(t, 'create')) {
      let j = k + 1;
      if (isWord(toks[j], 'or') && isWord(toks[j + 1], 'replace')) j += 2;
      if (!isWord(toks[j], 'function') && !isWord(toks[j], 'procedure')) continue;
      const { name, next } = qualifiedName(toks, j + 1);
      if (!isPunct(toks[next], '(')) throw new SqlError(`${name}: its arguments were expected`, toks[next]?.start ?? -1);
      const close = closing(toks, next);
      const types = argTypes(toks.slice(next + 1, close));
      let body = null;
      let language = null;
      let m = close + 1;
      for (; m < toks.length && !isPunct(toks[m], ';'); m++) {
        const nx = toks[m + 1];
        if (isWord(toks[m], 'as') && nx && (nx.type === 'dollar' || nx.type === 'string') && !body) body = nx;
        if (isWord(toks[m], 'language') && nx) language = nameOf(nx);
      }
      if (!body) throw new SqlError(`${name}: no body`, t.start);
      const bodyStart = body.type === 'dollar' ? body.inner : body.start + 1;
      items.push({
        kind: 'function', file, name, id: `${name}(${types.join(',')})`, language, line: lineAt(text, t.start),
        start: t.start, body: body.value, bodyStart, raises: body.type === 'dollar' ? raisesIn(body.value, bodyStart, text) : [],
      });
      k = m - 1;
    } else if (isWord(t, 'do')) {
      let j = k + 1;
      if (isWord(toks[j], 'language')) j += 2;
      const b = toks[j];
      if (!b || (b.type !== 'dollar' && b.type !== 'string')) continue;
      const bodyStart = b.type === 'dollar' ? b.inner : b.start + 1;
      items.push({ kind: 'do', file, name: 'do block', line: lineAt(text, t.start), start: t.start, body: b.value, bodyStart, raises: b.type === 'dollar' ? raisesIn(b.value, bodyStart, text) : [] });
    } else if (isWord(t, 'drop') && (isWord(toks[k + 1], 'function') || isWord(toks[k + 1], 'procedure'))) {
      let j = k + 2;
      if (isWord(toks[j], 'if') && isWord(toks[j + 1], 'exists')) j += 2;
      for (;;) {
        const { name, next } = qualifiedName(toks, j);
        let id = null;
        j = next;
        if (isPunct(toks[j], '(')) {
          const close = closing(toks, j);
          id = `${name}(${argTypes(toks.slice(j + 1, close)).join(',')})`;
          j = close + 1;
        }
        items.push({ kind: 'drop', file, name, id, line: lineAt(text, t.start), start: t.start });
        if (isPunct(toks[j], ',')) {
          j++;
          continue;
        }
        break;
      }
    }
  }
  return items;
}

// ---------- Raises ----------

// An expression in a raise: its tokens up to a `,`, `;` or `using` outside brackets.
function expression(toks, from, stopAtUsing) {
  let depth = 0;
  let k = from;
  for (; k < toks.length; k++) {
    const t = toks[k];
    if (t.type === 'punct' && (t.value === '(' || t.value === '[')) depth++;
    else if (t.type === 'punct' && (t.value === ')' || t.value === ']')) depth--;
    else if (depth === 0 && (isPunct(t, ',') || isPunct(t, ';') || (stopAtUsing && isWord(t, 'using')))) break;
  }
  const tokens = toks.slice(from, k);
  if (!tokens.length) throw new SqlError('an empty expression in a raise', toks[from]?.start ?? -1);
  return { tokens, next: k, canon: canon(tokens), literal: tokens.length === 1 && isText(tokens[0]) ? tokens[0].value : null };
}

// A string constant: 'quoted' or $tag$ quoted.
const isText = (t) => !!t && (t.type === 'string' || t.type === 'dollar');

// An expression as comparable text.
function canon(tokens) {
  return tokens.map((t) => (isText(t) ? `'${t.value.replace(/'/g, "''")}'` : t.type === 'word' ? t.lower : t.value)).join(' ');
}

// Every `raise` in a PL/pgSQL body: { line, level, kind, format, args, options }. kind: 'format' (a format string),
// 'using' (the message in USING), 'sqlstate', 'condition' or 'reraise'.
export function raisesIn(body, bodyStart, fileText) {
  const toks = lex(body, bodyStart);
  const out = [];
  for (let k = 0; k < toks.length; k++) {
    if (!isWord(toks[k], 'raise')) continue;
    const r = { line: lineAt(fileText, toks[k].start), start: toks[k].start, level: 'exception', kind: null, format: null, args: [], options: {} };
    let j = k + 1;
    if (toks[j] && toks[j].type === 'word' && LEVELS.has(toks[j].lower)) {
      r.level = toks[j].lower;
      j++;
    }
    const t = toks[j];
    if (!t || isPunct(t, ';')) {
      r.kind = 'reraise';
    } else {
      if (isText(t)) {
        r.kind = 'format';
        r.format = t.value;
        j++;
      } else if (isWord(t, 'sqlstate')) {
        r.kind = 'sqlstate';
        r.code = toks[j + 1]?.value;
        j += 2;
      } else if (isWord(t, 'using')) {
        r.kind = 'using';
      } else if (t.type === 'word') {
        r.kind = 'condition';
        r.condition = t.lower;
        j++;
      } else throw new SqlError('a raise with no message, condition or USING', t.start);
      while (isPunct(toks[j], ',')) {
        const e = expression(toks, j + 1, true);
        r.args.push(e);
        j = e.next;
      }
      if (isWord(toks[j], 'using')) {
        j++;
        for (;;) {
          const nameTok = toks[j];
          if (!nameTok || nameTok.type !== 'word' || !(isPunct(toks[j + 1], '=') || isPunct(toks[j + 1], ':='))) {
            throw new SqlError('a USING option is written name = value', nameTok ? nameTok.start : -1);
          }
          const e = expression(toks, j + 2, false);
          r.options[nameTok.lower] = e;
          j = e.next;
          if (isPunct(toks[j], ',')) {
            j++;
            continue;
          }
          break;
        }
      }
    }
    if (!isPunct(toks[j], ';')) throw new SqlError('a raise ends with ;', toks[j] ? toks[j].start : -1);
    r.errcode = r.options.errcode?.literal ?? null;
    r.hint = r.options.hint ? (r.options.hint.literal ?? { expression: r.options.hint.canon }) : null;
    out.push(r);
    k = j;
  }
  return out;
}

// The number of values a format string takes (`%%` is a percent sign).
export function placeholders(format) {
  let n = 0;
  for (let i = 0; i < format.length; i++) {
    if (format[i] !== '%') continue;
    if (format[i + 1] === '%') i++;
    else n++;
  }
  return n;
}

// The message PL/pgSQL makes from a format and its values: a null value prints <NULL>.
export function sqlFormat(format, values = []) {
  let k = 0;
  let out = '';
  for (let i = 0; i < format.length; i++) {
    if (format[i] === '%' && format[i + 1] === '%') {
      out += '%';
      i++;
    } else if (format[i] === '%') {
      const v = values[k++];
      out += v === null || v === undefined ? '<NULL>' : String(v);
    } else out += format[i];
  }
  return out;
}

// Whether a raise reaches the caller with a message of its own: an exception with a format string or with a message
// in USING, whatever names the error (raise exception using, raise sqlstate '...', raise <condition>). A condition or
// SQLSTATE raised with no message sends its name as the message, so it counts too (and needs a sentence). Not
// `raise sqlstate 'PGRST'`: the request gate's form (owner_centre.sql's private.refuse), whose message is JSON.
export function sendsSentence(r) {
  if (r.level !== 'exception') return false;
  if (r.kind === 'format' || r.kind === 'using' || r.kind === 'condition') return true;
  return r.kind === 'sqlstate' && r.code !== 'PGRST';
}

// The sentences one raise can send: its format, its USING message, or each literal branch of
// `raise exception '%', case ... end`.
function sentencesOf(r, problems, where) {
  if (r.kind === 'using' || r.kind === 'sqlstate' || r.kind === 'condition') {
    const m = r.options.message;
    if (m && m.literal !== null) return [{ format: m.literal, args: [] }];
    if (!m && r.kind !== 'using') {
      const what = r.kind === 'sqlstate' ? `sqlstate '${r.code}'` : r.condition;
      problems.push(`${where}: raise ${what} has no sentence (people would read "${r.kind === 'sqlstate' ? r.code : r.condition}"); write raise exception '<sentence>' using errcode = ..., hint = 'vt:<key>'`);
      return [];
    }
    problems.push(`${where}: a raise whose message is not a literal string; write raise exception '<sentence>' using ...`);
    return [];
  }
  if (r.kind !== 'format') return [];
  if (placeholders(r.format) !== r.args.length) {
    problems.push(`${where}: the format has ${placeholders(r.format)} % but the raise gives ${r.args.length} values`);
    return [];
  }
  if (r.format === '%' && r.args.length === 1 && isWord(r.args[0].tokens[0], 'case')) {
    const toks = r.args[0].tokens;
    const out = [];
    let depth = 0;
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (isWord(t, 'case')) depth++;
      else if (isWord(t, 'end')) depth--;
      else if (depth === 1 && (isWord(t, 'then') || isWord(t, 'else'))) {
        const v = toks[k + 1];
        const after = toks[k + 2];
        if (!isText(v) || !(isWord(after, 'when') || isWord(after, 'else') || isWord(after, 'end'))) {
          problems.push(`${where}: a branch of raise '%', case ... that is not one literal sentence`);
          return [];
        }
        out.push({ format: v.value, args: [] });
      }
    }
    return out;
  }
  if (r.format.trim() === '%' || !/[A-Za-z]/.test(r.format)) {
    problems.push(`${where}: a raise whose sentence is not in its format string`);
    return [];
  }
  return [{ format: r.format, args: r.args }];
}

// ---------- The migrations as a whole ----------

export function readMigrations(root) {
  const dir = join(root, MIGRATIONS_DIR);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8') }));
}

// Every migration scanned: { items, problems }. A file that does not lex is a problem, not a crash.
export function scan(migrations) {
  const items = [];
  const problems = [];
  for (const m of migrations) {
    try {
      items.push(...scanMigration(m.name, m.text));
    } catch (e) {
      if (!(e instanceof SqlError)) throw e;
      problems.push(`${MIGRATIONS_DIR}/${m.name}${e.at >= 0 ? `:${lineAt(m.text, e.at)}` : ''}: ${e.message}`);
    }
  }
  return { items, problems };
}

// The live definition of each function after the migrations named before `before` (all of them when null).
export function liveFunctions(items, before = null) {
  const live = new Map();
  for (const it of items) {
    if (before && it.file >= before) continue;
    if (it.kind === 'function') live.set(it.id, it);
    else if (it.kind === 'drop') {
      if (it.id) live.delete(it.id);
      else for (const [id, d] of live) if (d.name === it.name) live.delete(id);
    }
  }
  return live;
}

// Why a function's raises reach no person: 'owner', 'service' or null.
export function exemption(def, tables = TABLES) {
  if (def.kind !== 'function') return 'do';
  if (tables.ownerOnly.includes(def.name)) return 'owner';
  if (tables.serviceOnly.includes(def.name)) return 'service';
  if (def.callsAssertOwner === undefined) def.callsAssertOwner = /\bprivate \. assert_owner \(/.test(stripCode(def.body));
  return def.callsAssertOwner ? 'owner' : null;
}

// A body with its comments and strings blanked, for searching calls.
function stripCode(body) {
  return lex(body).filter((t) => t.type !== 'string' && t.type !== 'dollar').map((t) => t.lower ?? t.value).join(' ');
}

const where = (def, r) => `${MIGRATIONS_DIR}/${def.file}:${r.line} ${def.name}`;

// The refusals people can meet before Release C: one row per statement, with its sentences.
export function inventory(items, problems = [], tables = TABLES) {
  const live = liveFunctions(items, RELEASE_C);
  const statements = [];
  const defs = [...live.values()].sort((a, b) => (a.file === b.file ? a.start - b.start : a.file < b.file ? -1 : 1));
  for (const def of defs) {
    if (exemption(def, tables)) continue;
    for (const r of def.raises) {
      if (!sendsSentence(r)) continue;
      const sentences = sentencesOf(r, problems, where(def, r));
      if (sentences.length) statements.push({ def, raise: r, sentences });
    }
  }
  return statements;
}

// ---------- Keys ----------

const STOP = new Set(
  ('a an the to of is are was were be been this that these those it its your you youre youve yours for and at ' +
    'with by as so can do does did has have had there theres their they them then than what which who will would any ' +
    'some just also here now one').split(' '),
);

function camel(words) {
  const s = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
  return /^[a-z]/.test(s) ? s : `n${s}`;
}

// A short key for a sentence: up to four of its words that say something, more when taken, then a number.
export function keyFor(sentence, taken) {
  const all = sentence
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !/^[0-9]+$/.test(w));
  let words = all.filter((w) => !STOP.has(w));
  if (!words.length) words = all.length ? all : ['message'];
  for (let n = Math.min(4, words.length); n <= words.length; n++) {
    const k = camel(words.slice(0, n));
    if (!taken.has(k)) return k;
  }
  const base = camel(words);
  for (let i = 2; ; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
}

export function curl(s) {
  return s.replace(/'/g, '’');
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

// The pattern for a format with values: each % a named group (or not captured), anchored. A text value is
// `[\s\S]*`, not `.*`, so a name with a line break in it (a business name is any text) still matches; the pattern
// needs no flags.
export function patternFor(format, spec) {
  let re = '^';
  let k = 0;
  let lit = '';
  const seen = new Set();
  for (let i = 0; i < format.length; i++) {
    if (format[i] === '%' && format[i + 1] === '%') {
      lit += '%';
      i++;
      continue;
    }
    if (format[i] !== '%') {
      lit += format[i];
      continue;
    }
    re += escapeRe(lit);
    lit = '';
    const g = spec.groups ? spec.groups[k] : null;
    k++;
    const body = spec.numbers && g && spec.numbers.includes(g) ? '-?[0-9]+' : spec.numbers && !g && spec.numbers.length ? '-?[0-9]+' : '[\\s\\S]*';
    if (g && !seen.has(g)) {
      re += `(?<${g}>${body})`;
      seen.add(g);
    } else re += `(?:${body})`;
  }
  return `${re}${escapeRe(lit)}$`;
}

// ---------- Building the map and the catalogue ----------

function fnList(names) {
  return [...new Set(names)].sort().join(', ');
}

// The English of a vt: raise and its arguments: each % becomes the detail key whose value is the same expression.
function vtSentence(def, r, sentence, problems) {
  const at = where(def, r);
  if (!sentence.args.length) return { text: curl(sentence.format.replace(/%%/g, '%')), args: null };
  const detail = r.options.detail;
  const pairs = detail ? buildObjectPairs(detail.tokens) : null;
  if (!pairs) {
    problems.push(`${at}: a vt: raise with values needs detail = jsonb_build_object('<name>', <the same value>, ...)`);
    return null;
  }
  let k = 0;
  const kinds = {};
  let text = '';
  for (let i = 0; i < sentence.format.length; i++) {
    const c = sentence.format[i];
    if (c === '%' && sentence.format[i + 1] === '%') {
      text += '%';
      i++;
    } else if (c === '%') {
      const arg = sentence.args[k++];
      const hit = pairs.find((p) => p.value === arg.canon);
      if (!hit) {
        problems.push(`${at}: the value ${arg.canon} is not in its detail's jsonb_build_object, so the apps cannot show it`);
        return null;
      }
      text += `{${hit.name}}`;
      if (/(^|_)name$|Name$/.test(hit.name)) kinds[hit.name] = 'name';
    } else text += c;
  }
  return { text: curl(text), args: Object.keys(kinds).length ? kinds : null };
}

// The 'name', value pairs of jsonb_build_object(...) (or json_build_object), with a trailing cast allowed.
function buildObjectPairs(tokens) {
  let t = tokens;
  while (t.length > 2 && isPunct(t[t.length - 2], '::')) t = t.slice(0, -2);
  if (!(isWord(t[0], 'jsonb_build_object') || isWord(t[0], 'json_build_object')) || !isPunct(t[1], '(')) return null;
  const close = closing(t, 1);
  if (close !== t.length - 1) return null;
  const inner = t.slice(2, close);
  const parts = [];
  let cur = [];
  let depth = 0;
  for (const x of inner) {
    if (x.type === 'punct' && (x.value === '(' || x.value === '[')) depth++;
    if (x.type === 'punct' && (x.value === ')' || x.value === ']')) depth--;
    if (depth === 0 && isPunct(x, ',')) {
      parts.push(cur);
      cur = [];
    } else cur.push(x);
  }
  if (cur.length) parts.push(cur);
  if (parts.length % 2) return null;
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i].length !== 1 || !isText(parts[i][0])) return null;
    out.push({ name: parts[i][0].value, value: canon(parts[i + 1]) });
  }
  return out;
}

// Reads the committed files of a tree: { map, catalog } (null where a file is missing or not JSON).
export function readCommitted(root) {
  const read = (rel) => {
    const p = join(root, rel);
    if (!existsSync(p)) return { text: null, value: null };
    const text = readFileSync(p, 'utf8');
    try {
      return { text, value: JSON.parse(text) };
    } catch {
      return { text, value: null };
    }
  };
  const map = read(MAP_FILE);
  const catalog = read(CATALOG_FILE);
  return { map: map.value, catalog: catalog.value, mapText: map.text, catalogText: catalog.text };
}

// Builds both files from the migrations: { map, catalog (relative key -> entry), mapText, catalogText, stats, problems,
// items, entries }. `existing` ({ map, catalog }, the committed files) keeps keys stable. `entries` is the catalogue
// before it is written: relative key -> { text, args?, functions, from, vt? }.
export function build(migrations, existing = {}, tables = TABLES) {
  return buildFrom(scan(migrations), existing, tables);
}

// The same, from migrations already scanned ({ items, problems }, as scan() returns them).
function buildFrom(scanned, existing, tables) {
  const { developer: DEV, valuePatterns: VALUES, numberTexts: NUMBERS } = tables;
  const items = scanned.items;
  const problems = [...scanned.problems];
  const statements = inventory(items, problems, tables);
  const oldMap = existing.map && typeof existing.map === 'object' ? existing.map : {};
  const oldExact = oldMap.exact && typeof oldMap.exact === 'object' ? oldMap.exact : {};
  const oldPatterns = new Map((Array.isArray(oldMap.patterns) ? oldMap.patterns : []).map((p) => [p.format, p]));
  const oldKeys = new Set(Object.keys(existing.catalog && typeof existing.catalog === 'object' ? existing.catalog : {}));
  const rel = (key) => key.slice(PREFIX.length);

  // The distinct sentences, in the order they first appear.
  const sentences = new Map();
  const developerSeen = new Set();
  let developerStatements = 0;
  for (const s of statements) {
    let dev = false;
    for (const x of s.sentences) {
      let e = sentences.get(x.format);
      if (!e) sentences.set(x.format, (e = { format: x.format, functions: [], statements: 0, first: where(s.def, s.raise) }));
      e.functions.push(s.def.name);
      e.statements++;
      if (DEV.includes(x.format)) {
        developerSeen.add(x.format);
        dev = true;
      }
    }
    if (dev) developerStatements++;
  }
  for (const d of DEV) if (!developerSeen.has(d)) problems.push(`"${d}" is listed in DEVELOPER but no live people-facing raise says it`);
  for (const f of Object.keys(VALUES)) if (!sentences.has(f)) problems.push(`"${f}" is listed in VALUE_PATTERNS but no live people-facing raise says it`);
  for (const f of Object.keys(NUMBERS)) if (!sentences.has(f)) problems.push(`"${f}" is listed in NUMBER_TEXTS but no live people-facing raise says it`);

  // The vt: raises of every migration.
  const liveAll = liveFunctions(items);
  const vt = new Map(); // key -> [{ text, args, def, live }]
  for (const def of items) {
    if (def.kind !== 'function' || exemption(def, tables)) continue;
    for (const r of def.raises) {
      if (!sendsSentence(r) || typeof r.hint !== 'string' || !r.hint.startsWith('vt:')) continue;
      const key = r.hint.slice(3);
      if (!key.startsWith(PREFIX) || !KEY_RE.test(key)) {
        problems.push(`${where(def, r)}: the hint ${r.hint} must name a key under ${PREFIX} (segments of [a-z][a-zA-Z0-9]*)`);
        continue;
      }
      const ss = sentencesOf(r, problems, where(def, r));
      for (const s of ss) {
        const e = key === GENERIC ? { text: GENERIC_TEXT, args: null } : vtSentence(def, r, s, problems);
        if (!e) continue;
        if (!vt.has(key)) vt.set(key, []);
        vt.get(key).push({ ...e, def, live: liveAll.get(def.id) === def, at: where(def, r) });
      }
    }
  }

  // Keys: kept ones first, then vt: keys, then new ones.
  const taken = new Set([...oldKeys, 'generic']);
  for (const key of vt.keys()) {
    const r = rel(key);
    taken.add(r);
    taken.add(r.split('.')[0]);
  }
  const catalog = new Map(); // relative key -> { text, note, fit, args?, functions, from }
  const exact = {};
  const fixedArgs = {};
  const patterns = [];
  const add = (key, entry) => {
    const r = rel(key);
    const had = catalog.get(r);
    if (had) {
      if (had.text !== entry.text) {
        problems.push(`${key} has two English sentences: "${had.text}" (${had.from}) and "${entry.text}" (${entry.from})`);
        return;
      }
      had.functions.push(...entry.functions);
      return;
    }
    catalog.set(r, entry);
    taken.add(r);
  };
  add(GENERIC, { text: GENERIC_TEXT, functions: [], from: 'raises.mjs', generic: true });

  const order = [...sentences.values()];
  const keyOf = new Map();
  const keep = (format) => {
    const k = oldExact[format] ?? oldPatterns.get(format)?.key;
    return typeof k === 'string' && k.startsWith(PREFIX) && k !== GENERIC && KEY_RE.test(k) ? k : null;
  };
  for (const s of order) {
    if (DEV.includes(s.format)) continue;
    const k = keep(s.format);
    if (k) {
      keyOf.set(s.format, k);
      taken.add(rel(k));
    }
  }
  for (const s of order) {
    if (DEV.includes(s.format) || keyOf.has(s.format)) continue;
    const k = PREFIX + keyFor(s.format.replace(/%/g, ' '), taken);
    keyOf.set(s.format, k);
    taken.add(rel(k));
  }

  for (const s of order) {
    const fns = s.functions;
    const n = placeholders(s.format);
    if (DEV.includes(s.format)) {
      catalog.get('generic').functions.push(...fns);
      if (n === 0) exact[s.format] = GENERIC;
      else patterns.push({ format: s.format, re: patternFor(s.format, {}), key: GENERIC });
      continue;
    }
    const key = keyOf.get(s.format);
    if (n > 0) {
      const spec = VALUES[s.format];
      if (!spec) {
        problems.push(`${s.first}: "${s.format}" has values inside; describe it in VALUE_PATTERNS in i18n/tools/raises.mjs`);
        continue;
      }
      if (spec.groups.length !== n) {
        problems.push(`VALUE_PATTERNS "${s.format}": ${spec.groups.length} groups for ${n} values`);
        continue;
      }
      const p = { format: s.format, re: patternFor(s.format, spec), key };
      if (spec.numbers) p.numbers = spec.numbers.slice();
      const entry = { text: spec.text, functions: fns.slice(), from: s.first, extra: spec.note };
      if (spec.name) {
        p.name = spec.name;
        const old = oldPatterns.get(s.format)?.noName;
        let noName = typeof old === 'string' && old.startsWith(PREFIX) && old !== key && KEY_RE.test(old) ? old : null;
        if (!noName) {
          let r = `${rel(key)}NoName`;
          for (let i = 2; taken.has(r); i++) r = `${rel(key)}NoName${i}`;
          noName = PREFIX + r;
        }
        taken.add(rel(noName));
        p.noName = noName;
        entry.args = { [spec.name]: 'name' };
        add(noName, {
          text: spec.noName, functions: fns.slice(), from: s.first,
          extra: `The same as ${key}, for when the database has no name to put in (it sends a stand-in such as "your trainer", or nothing).`,
        });
      }
      patterns.push(p);
      add(key, entry);
      continue;
    }
    if (/[0-9]/.test(s.format)) {
      const spec = NUMBERS[s.format];
      if (!spec) {
        problems.push(`${s.first}: "${s.format}" has digits in it; give its numbers as arguments in NUMBER_TEXTS in i18n/tools/raises.mjs (DESIGN 4.4)`);
        continue;
      }
      exact[s.format] = key;
      fixedArgs[key] = { ...spec.args };
      const vals = Object.entries(spec.args).map(([a, v]) => `{${a}} is ${v}`).join(', ');
      add(key, { text: spec.text, functions: fns.slice(), from: s.first, extra: `The numbers are fixed by the database: ${vals}.` });
      continue;
    }
    exact[s.format.replace(/%%/g, '%')] = key;
    add(key, { text: curl(s.format.replace(/%%/g, '%')), functions: fns.slice(), from: s.first });
  }

  // vt: keys: the live raises must agree; with none live, the latest raise's English.
  for (const [key, list] of vt) {
    const live = list.filter((x) => x.live);
    const use = live.length ? live : [list[list.length - 1]];
    const texts = [...new Set(use.map((x) => x.text))];
    if (texts.length > 1) {
      problems.push(`${key} is raised with different English: ${use.map((x) => `"${x.text}" (${x.at})`).join(', ')}`);
      continue;
    }
    const args = use[0].args;
    const fns = use.map((x) => x.def.name);
    if (key === GENERIC) {
      catalog.get('generic').functions.push(...fns);
      continue;
    }
    const entry = { text: texts[0], functions: fns, from: use[0].at, vt: true };
    if (args) entry.args = args;
    add(key, entry);
  }

  // Every text must be a message the core reads.
  for (const [r, e] of catalog) {
    try {
      compileText(e.text, e.args);
    } catch (err) {
      problems.push(`${PREFIX}${r}: "${e.text}" is not a valid message: ${err.message}`);
    }
  }

  const out = {};
  for (const r of [...catalog.keys()].sort()) {
    const e = catalog.get(r);
    const fns = fnList(e.functions);
    let note;
    if (e.generic) {
      note = 'Shown in place of a database refusal in developer wording, which only a call the apps never make can meet (for example "Not signed in" or "Unknown app."), and for a refusal hinted vt:errors.server.generic.' + (fns ? ` Raised by ${fns}.` : '');
    } else {
      note = `A refusal from the database, shown when a change could not be made. Raised by ${fns}.` + (e.extra ? ` ${e.extra}` : '');
    }
    const entry = { text: e.text, note, fit: FIT };
    if (e.args) entry.args = e.args;
    out[r] = entry;
  }
  const map = {
    version: 1,
    generic: GENERIC,
    standIns: STAND_INS.slice(),
    exact: Object.fromEntries(Object.keys(exact).sort().map((k) => [k, exact[k]])),
    args: Object.fromEntries(Object.keys(fixedArgs).sort().map((k) => [k, fixedArgs[k]])),
    patterns: patterns.sort((a, b) => (a.format < b.format ? -1 : a.format > b.format ? 1 : 0)),
  };
  const fnCount = new Set(statements.map((s) => s.def.id)).size;
  const stats = {
    statements: statements.length,
    functions: fnCount,
    strings: sentences.size,
    developer: developerSeen.size,
    developerStatements,
    patterns: patterns.length,
    keys: out ? Object.keys(out).length : 0,
    vt: vt.size,
  };
  return { map, catalog: out, mapText: prettyJson(map), catalogText: catalogText(out), stats, problems, items, entries: catalog };
}

// ---------- The lookup (DESIGN 7.9's map step), the reference for the apps ----------

function isNoName(v, standIns) {
  const t = String(v ?? '').trim();
  return t === '' || t === '<NULL>' || standIns.some((s) => s.toLowerCase() === t.toLowerCase());
}

// The key and arguments for a database sentence, or null. Straight and curly apostrophes match alike.
export function lookup(map, message) {
  if (typeof message !== 'string' || !map) return null;
  const straight = (x) => x.replace(/’/g, "'");
  for (const m of new Set([message, message.trim(), straight(message), straight(message.trim())])) {
    const key = map.exact?.[m];
    if (key) return { key, args: { ...(map.args?.[key] ?? {}) } };
    for (const p of map.patterns ?? []) {
      const hit = new RegExp(p.re).exec(m);
      if (!hit) continue;
      const groups = hit.groups ?? {};
      const args = {};
      for (const [g, v] of Object.entries(groups)) args[g] = p.numbers?.includes(g) ? Number(v) : v;
      if (p.name && isNoName(groups[p.name], map.standIns ?? [])) {
        delete args[p.name];
        return { key: p.noName, args };
      }
      if (p.key === map.generic) return { key: p.key, args: {} };
      return { key: p.key, args };
    }
  }
  return null;
}

// ---------- Checks ----------

// Release C raises: each people-facing one carries a vt: hint (or a legacy hint or code), and its values reach the
// apps. Returns { problems, raises } where raises counts what was checked.
export function checkReleaseC(migrations, tables = TABLES) {
  const { items, problems } = scan(migrations);
  let checked = 0;
  let hinted = 0;
  for (const def of items) {
    if (def.file < RELEASE_C || def.kind !== 'function' || exemption(def, tables)) continue;
    for (const r of def.raises) {
      if (!sendsSentence(r)) continue;
      checked++;
      const at = where(def, r);
      if (r.hint && typeof r.hint === 'object') {
        problems.push(`${at}: its hint is an expression (${r.hint.expression}); write hint = 'vt:<key>' as a literal`);
        continue;
      }
      if (typeof r.hint === 'string' && r.hint.startsWith('vt:')) {
        const key = r.hint.slice(3);
        if (!key.startsWith(PREFIX) || !KEY_RE.test(key)) {
          problems.push(`${at}: the hint ${r.hint} must name a key under ${PREFIX}`);
          continue;
        }
        const ss = sentencesOf(r, problems, at);
        if (key !== GENERIC) for (const s of ss) vtSentence(def, r, s, problems);
        hinted++;
        continue;
      }
      if (LEGACY_HINTS.includes(r.hint) || LEGACY_CODES.includes(r.errcode)) {
        hinted++;
        continue;
      }
      const named = r.kind === 'sqlstate' ? `sqlstate '${r.code}'` : r.kind === 'condition' ? r.condition : '';
      const text = r.kind === 'format' ? r.format : r.options.message?.canon ?? named;
      problems.push(`${at}: "${text}" reaches people without a vt: hint; add hint = 'vt:errors.server.<key>', detail = '<json arguments>' (DESIGN 7.9)`);
    }
  }
  return { problems, checked, hinted };
}

const PLAIN_ENV = {
  locale: 'en',
  rtl: false,
  plural: (locale, n) => (String(n) === '1' ? 'one' : 'other'),
  formatters: {
    number: (n) => String(n),
    operand: (n) => String(n),
    date() {
      throw new Error('no dates in database refusals');
    },
    time() {
      throw new Error('no times in database refusals');
    },
    relative() {
      throw new Error('no relative times in database refusals');
    },
  },
  now: () => new Date(0),
};

// A catalogue message in plain English, numbers without grouping.
export function renderEnglish(entry, values = {}) {
  return renderText(compileText(entry.text, entry.args), values, PLAIN_ENV, 'plain');
}

// The database's sentence with grouping spaces taken out of its numbers ("100 000" -> "100000").
function ungroup(s) {
  return s.replace(/(\d) (?=\d{3}\b)/g, '$1');
}

// A value in a problem line: a text quoted with its line breaks escaped ("Message FitLife\nStudio to cancel."),
// anything else in plain quotes.
const quote = (v) => (typeof v === 'string' ? JSON.stringify(v) : `"${v}"`);

function diffKeys(label, want, have) {
  const out = [];
  const a = want ?? {};
  const b = have ?? {};
  for (const k of Object.keys(a)) if (!(k in b)) out.push(`${label}: ${k} is missing`);
  for (const k of Object.keys(b)) if (!(k in a)) out.push(`${label}: ${k} is there but the migrations do not give it`);
  for (const k of Object.keys(a)) if (k in b && JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(`${label}: ${k} differs`);
  return out;
}

// The migrations the committed files were written from: the longest run of them, in name order, whose build is the
// committed text exactly. The cut falls only before a Release C file (the older ones never change). Returns
// { build, newer: [names after the cut] }, or null when no such run exists.
function committedBase(scanned, migrations, committed, tables) {
  if (scanned.problems.length) return null;
  const first = migrations.findIndex((m) => m.name >= RELEASE_C);
  if (first < 0) return null;
  for (let k = migrations.length - 1; k >= first; k--) {
    const cut = migrations[k].name;
    const b = buildFrom({ items: scanned.items.filter((it) => it.file < cut), problems: [] }, committed, tables);
    if (!b.problems.length && b.mapText === committed.mapText && b.catalogText === committed.catalogText) {
      return { build: b, newer: migrations.slice(k).map((m) => m.name) };
    }
  }
  return null;
}

const WRITE_HINT = 'run node i18n/tools/raises.mjs --write: the conductor, at a train merge';

// --check-map: { problems, pending, newer, tested }.
//
// The committed files must be what the migrations make. A package that adds a Release C migration cannot run --write
// (only the conductor does, at train merges), so what the hinted raises of migrations newer than the committed files
// add is pending, not a problem: a key the catalogue does not have yet, and a function joining (or leaving) a key's
// "Raised by" note. Everything else still fails: a map entry (exact sentence, pattern, args) changed or missing, a
// committed key whose English or arguments a newer raise would change, hinted English that differs from a committed
// key's, English the core cannot read, and any difference in the files from the migrations they were written from.
export function checkMap(root, tables = TABLES) {
  const migrations = readMigrations(root);
  const committed = readCommitted(root);
  const problems = [];
  const pending = [];
  let newer = [];
  let tested = 0;
  if (committed.mapText === null) problems.push(`${MAP_FILE} is missing`);
  if (committed.catalogText === null) problems.push(`${CATALOG_FILE} is missing`);
  if (problems.length) return { problems, pending, newer, tested };
  if (!committed.map) problems.push(`${MAP_FILE} is not JSON`);
  if (!committed.catalog) problems.push(`${CATALOG_FILE} is not JSON`);
  if (problems.length) return { problems, pending, newer, tested };
  const scanned = scan(migrations);
  const b = buildFrom(scanned, committed, tables);
  problems.push(...b.problems);
  // With problems in the migrations (a hint without a sentence, two English sentences for one key), the build is
  // not what --write would make, so the catalogue is compared once they are fixed; the map does not depend on them.
  const differs = b.mapText !== committed.mapText || b.catalogText !== committed.catalogText;
  const base = differs && !b.problems.length ? committedBase(scanned, migrations, committed, tables) : null;
  if (b.mapText !== committed.mapText) {
    const d = [
      ...diffKeys(`${MAP_FILE} exact`, b.map.exact, committed.map.exact),
      ...diffKeys(`${MAP_FILE} args`, b.map.args, committed.map.args),
      ...diffKeys(`${MAP_FILE} patterns`, Object.fromEntries(b.map.patterns.map((p) => [p.format, p])), Object.fromEntries((committed.map.patterns ?? []).map((p) => [p.format, p]))),
    ];
    problems.push(`${MAP_FILE} is not what the migrations make (${WRITE_HINT})${d.length ? `: ${d.slice(0, 12).join('; ')}` : ''}`);
  }
  if (b.problems.length) {
    // Reported above.
  } else if (b.catalogText !== committed.catalogText && base) {
    // The committed files are those of the migrations before base.newer[0]; what the newer ones change, key by key.
    newer = base.newer;
    const before = base.build.entries;
    for (const [r, e] of b.entries) {
      const key = PREFIX + r;
      const was = committed.catalog[r];
      const now = b.catalog[r];
      if (!was) {
        if (e.vt) pending.push(`${key}: a new key, "${now.text}" (${e.from})`);
        else problems.push(`${CATALOG_FILE}: ${r} is missing (${WRITE_HINT})`);
        continue;
      }
      if (was.text !== now.text) {
        problems.push(`${key}: ${e.from} gives it the English "${now.text}", but ${CATALOG_FILE} has "${was.text}"; a key keeps its English once written, so give the new sentence a new key`);
        continue;
      }
      if (JSON.stringify({ ...was, note: null }) !== JSON.stringify({ ...now, note: null })) {
        problems.push(`${key}: ${e.from} gives it ${JSON.stringify(now.args ?? {})} as arguments, but ${CATALOG_FILE} has ${JSON.stringify(was.args ?? {})}; give the new sentence a new key`);
        continue;
      }
      if (was.note === now.note) continue;
      const had = new Set(before.get(r)?.functions ?? []);
      const has = new Set(e.functions);
      const added = [...has].filter((f) => !had.has(f)).sort();
      const dropped = [...had].filter((f) => !has.has(f)).sort();
      const what = [added.length ? `adds ${added.join(', ')}` : '', dropped.length ? `drops ${dropped.join(', ')}` : ''].filter(Boolean).join(' and ');
      pending.push(`${key}: its note ${what || 'changes'}`);
    }
    for (const r of Object.keys(committed.catalog)) {
      if (!b.entries.has(r)) problems.push(`${CATALOG_FILE}: ${r} is there but the migrations do not give it (${WRITE_HINT})`);
    }
  } else if (b.catalogText !== committed.catalogText) {
    const d = diffKeys(CATALOG_FILE, b.catalog, committed.catalog);
    problems.push(`${CATALOG_FILE} is not what the migrations make (${WRITE_HINT})${d.length ? `: ${d.slice(0, 12).join('; ')}` : ''}`);
  }

  // From here on the committed files are tested as they are.
  const map = committed.map;
  const cat = committed.catalog;
  const entry = (key) => (typeof key === 'string' && key.startsWith(PREFIX) ? cat[key.slice(PREFIX.length)] : undefined);
  const same = (got, want, what) => {
    tested++;
    if (got !== want) problems.push(`${what}: got ${quote(got)}, want ${quote(want)}`);
  };
  if (!entry(map.generic)) problems.push(`${map.generic} is not in ${CATALOG_FILE}`);
  else same(entry(map.generic).text, GENERIC_TEXT, map.generic);

  // Every exact sentence: its key, rendered with the map's arguments, says the database's words.
  for (const [sentence, key] of Object.entries(map.exact ?? {})) {
    const e = entry(key);
    if (!e) {
      problems.push(`${MAP_FILE}: "${sentence}" maps to ${key}, which ${CATALOG_FILE} lacks`);
      continue;
    }
    const hit = lookup(map, sentence);
    same(hit && hit.key, key, `lookup of ${quote(sentence)}`);
    if (key === map.generic) continue;
    same(ungroup(renderEnglish(e, map.args?.[key] ?? {})), ungroup(curl(sentence)), `${key} rendered`);
  }

  // Every pattern: sample values through the database's format, the lookup and the English.
  for (const p of map.patterns ?? []) {
    const n = placeholders(p.format);
    if (p.key === map.generic) {
      for (const v of ['end', '', null, 'two\nlines']) {
        const msg = sqlFormat(p.format, Array(n).fill(v));
        const hit = lookup(map, msg);
        same(hit && hit.key, map.generic, `lookup of ${quote(msg)}`);
      }
      continue;
    }
    const e = entry(p.key);
    if (!e) {
      problems.push(`${MAP_FILE}: the pattern for "${p.format}" maps to ${p.key}, which ${CATALOG_FILE} lacks`);
      continue;
    }
    if (p.numbers && p.numbers.length) {
      for (const count of [0, 1, 2, 3, 5, 11, 21, 100, 1000]) {
        const msg = sqlFormat(p.format, Array(n).fill(count));
        const hit = lookup(map, msg);
        same(hit && hit.key, p.key, `lookup of ${quote(msg)}`);
        if (!hit || hit.key !== p.key) continue;
        for (const g of p.numbers) same(hit.args[g], count, `lookup of ${quote(msg)}: ${g}`);
        const want = count === 1 ? curl(msg).replace(/\b1 ([a-z]+)s\b/, '1 $1') : curl(msg);
        same(renderEnglish(e, hit.args), want, `${p.key} rendered for ${count}`);
      }
    }
    if (p.name) {
      const noName = entry(p.noName);
      if (!noName) {
        problems.push(`${MAP_FILE}: the pattern for "${p.format}" sends no-name captures to ${p.noName}, which ${CATALOG_FILE} lacks`);
        continue;
      }
      // A business name is any text the trainer typed, a line break included.
      for (const who of ['Thabo', 'FitLife Studio', 'Zoë', 'O\'Brien', 'FitLife\nStudio', 'FitLife\r\nStudio']) {
        const msg = sqlFormat(p.format, Array(n).fill(who));
        const hit = lookup(map, msg);
        same(hit && hit.key, p.key, `lookup of ${quote(msg)}`);
        if (!hit || hit.key !== p.key) continue;
        same(hit.args[p.name], who, `lookup of ${quote(msg)}: ${p.name}`);
        same(renderEnglish(e, hit.args), sqlFormat(curl(p.format), Array(n).fill(who)), `${p.key} rendered for ${quote(who)}`);
      }
      const standIns = [...new Set([...STAND_INS, ...(Array.isArray(map.standIns) ? map.standIns : [])])];
      const none = ['', ' ', '\n', null, '<NULL>', ...standIns, ...standIns.map((s) => s.toLowerCase()), ...standIns.map((s) => s.toUpperCase())];
      for (const who of none) {
        const msg = sqlFormat(p.format, Array(n).fill(who));
        const hit = lookup(map, msg);
        same(hit && hit.key, p.noName, `lookup of ${quote(msg)}`);
        if (hit && p.name in hit.args) problems.push(`lookup of ${quote(msg)} passes the stand-in ${quote(hit.args[p.name])} to ${p.noName}`);
      }
      const words = renderEnglish(noName, {});
      tested++;
      if (/\{|<NULL>/.test(words) || standIns.some((s) => words.includes(s))) {
        problems.push(`${p.noName}: "${words}" holds a placeholder or a stand-in`);
      }
      tested++;
      if (e.args?.[p.name] !== 'name') problems.push(`${p.key}: {${p.name}} must be declared "name" in "args"`);
    }
  }

  // Every key of the catalogue comes from the map or from a vt: raise, and every key of the map is in it.
  const used = new Set([map.generic, ...Object.values(map.exact ?? {}), ...(map.patterns ?? []).flatMap((p) => [p.key, p.noName].filter(Boolean))]);
  for (const key of used) if (!entry(key)) problems.push(`${key} is in ${MAP_FILE} but not in ${CATALOG_FILE}`);
  for (const k of Object.keys(map.args ?? {})) if (!used.has(k)) problems.push(`${MAP_FILE} args: ${k} is no sentence's key`);
  return { problems, pending, newer, tested };
}

// ---------- Command line ----------

const USAGE = `usage: node i18n/tools/raises.mjs [--write | --check | --check-map] [--root <dir>]
  (no mode)    what the migrations hold
  --write      writes ${MAP_FILE} and ${CATALOG_FILE} (after F3, the conductor only, at a train merge)
  --check      fails when a migration dated ${RELEASE_C} or later has a people-facing raise without a vt: hint
  --check-map  rebuilds both files in memory, compares them with the committed ones and tests every pattern; what
               hinted raises in newer migrations add is listed as pending (--write adds it at the next train merge)`;

export async function main(argv, { log = console.log, error = console.error, tables = TABLES } = {}) {
  let args;
  try {
    args = parseArgs(argv, { flags: ['write', 'check', 'check-map', 'help'], options: ['root'] });
    if (args._.length) throw new UsageError(`unexpected argument ${args._[0]}`);
    if ([args.write, args.check, args['check-map']].filter(Boolean).length > 1) throw new UsageError('give one of --write, --check, --check-map');
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    error(`${e.message}\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    log(USAGE);
    return 0;
  }
  const root = resolve(args.root ?? ROOT);
  if (!existsSync(join(root, MIGRATIONS_DIR))) {
    error(`no ${MIGRATIONS_DIR} under ${root}`);
    return 2;
  }
  const migrations = readMigrations(root);
  const fail = (problems) => {
    for (const p of problems) error(`  ${p}`);
    return 1;
  };

  if (args.check) {
    const r = checkReleaseC(migrations, tables);
    const files = migrations.filter((m) => m.name >= RELEASE_C).length;
    if (r.problems.length) {
      error(`raises --check: ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'} in the migrations from Release C on (${files} file${files === 1 ? '' : 's'}):`);
      return fail(r.problems);
    }
    log(`raises --check: ok, ${r.checked} people-facing raise${r.checked === 1 ? '' : 's'} in ${files} migration${files === 1 ? '' : 's'} from Release C on, each with a vt: hint`);
    return 0;
  }

  if (args['check-map']) {
    const r = checkMap(root, tables);
    if (r.problems.length) {
      error(`raises --check-map: ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}:`);
      return fail(r.problems);
    }
    if (!r.pending.length) {
      log(`raises --check-map: ok, both files are what the migrations make; ${r.tested} lookups and renderings agree with the database's sentences`);
      return 0;
    }
    log(`raises --check-map: ok, both files are what the migrations before ${r.newer[0]} make; ${r.tested} lookups and renderings agree with the database's sentences`);
    log(`note: ${r.pending.length} pending from hinted raises in newer migrations (${r.newer.join(', ')}): --write adds ${r.pending.length === 1 ? 'it' : 'them'} at the next train merge (the conductor)`);
    for (const p of r.pending) log(`  pending ${p}`);
    return 0;
  }

  const committed = readCommitted(root);
  const b = build(migrations, committed, tables);
  const s = b.stats;
  const summary =
    `${s.statements} people-facing statements in ${s.functions} live functions before Release C, ${s.strings} distinct sentences ` +
    `(${s.developer} in developer wording, ${s.developerStatements} statements, to ${GENERIC}); ${b.map.patterns.length} patterns, ` +
    `${Object.keys(b.map.exact).length} exact sentences, ${s.vt} vt: key${s.vt === 1 ? '' : 's'}; ${s.keys} keys in ${CATALOG_FILE}`;
  if (b.problems.length) {
    error(`raises: ${b.problems.length} problem${b.problems.length === 1 ? '' : 's'}${args.write ? '; nothing written' : ''}:`);
    return fail(b.problems);
  }
  if (!args.write) {
    log(summary);
    return 0;
  }
  const writes = [
    [MAP_FILE, b.mapText, committed.mapText],
    [CATALOG_FILE, b.catalogText, committed.catalogText],
  ];
  for (const [rel, text, old] of writes) {
    if (text === old) {
      log(`${rel}: unchanged`);
      continue;
    }
    const p = join(root, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
    log(`${rel}: written`);
  }
  log(summary);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
