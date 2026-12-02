// Small shared helpers for the i18n tools: paths, arguments, hashes, strict JSON and canonical writing.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOLS_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const I18N_DIR = dirname(TOOLS_DIR);
export const ROOT = dirname(I18N_DIR);

// The oldest Node the tools run on: 22.18 strips TypeScript types by default (DESIGN 1.1).
export const NODE_MIN = [22, 18, 0];

// ---------- Arguments ----------

// Parses `--flag`, `--name value` and `--name=value`; repeated options collect into arrays when listed in `many`.
export function parseArgs(argv, { flags = [], options = [], many = [] } = {}) {
  const out = { _: [] };
  for (const m of many) out[m] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    let name = a.slice(2);
    let value;
    const eq = name.indexOf('=');
    if (eq >= 0) {
      value = name.slice(eq + 1);
      name = name.slice(0, eq);
    }
    if (flags.includes(name)) {
      if (value !== undefined) throw new UsageError(`--${name} takes no value`);
      out[name] = true;
    } else if (options.includes(name) || many.includes(name)) {
      if (value === undefined) {
        value = argv[++i];
        if (value === undefined || value.startsWith('--')) throw new UsageError(`--${name} needs a value`);
      }
      if (many.includes(name)) out[name].push(value);
      else out[name] = value;
    } else {
      throw new UsageError(`unknown option --${name}`);
    }
  }
  return out;
}

export class UsageError extends Error {}

// ---------- Hashes ----------

// A translation's `h`: the first 8 hex digits of the SHA-256 of the English text it translates (DESIGN 1.2).
export function textHash(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 8);
}

// A bundle's key-list hash: the first 16 hex digits of the SHA-256 of the keys joined by newlines (DESIGN 1.5).
export function keyListHash(keys) {
  return createHash('sha256').update(keys.join('\n'), 'utf8').digest('hex').slice(0, 16);
}

// ---------- Files ----------

export function posix(p) {
  return p.split(sep).join('/');
}

export function rel(p, from = ROOT) {
  return posix(relative(from, p));
}

export function listFiles(dir, filter = () => true) {
  const out = [];
  if (!existsSync(dir)) return out;
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (filter(p)) out.push(p);
    }
  };
  walk(dir);
  return out;
}

export function isDir(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

// ---------- Strict JSON ----------

// JSON.parse keeps the last of two equal keys without a word; catalogues must not have any. This parser reports
// duplicate keys and syntax errors with a line number, and otherwise returns what JSON.parse returns.
export function parseJsonStrict(text) {
  const dups = [];
  let i = 0;
  const line = (at) => text.slice(0, at).split('\n').length;
  const fail = (msg) => {
    throw new JsonError(`${msg} (line ${line(i)})`, line(i));
  };
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i])) i++;
  };
  const str = () => {
    const start = i;
    if (text[i] !== '"') fail('expected a string');
    i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') i++;
      i++;
    }
    if (i >= text.length) fail('unterminated string');
    i++;
    return JSON.parse(text.slice(start, i));
  };
  const value = (path) => {
    ws();
    const c = text[i];
    if (c === '{') {
      i++;
      const obj = {};
      const seen = new Set();
      ws();
      if (text[i] === '}') {
        i++;
        return obj;
      }
      for (;;) {
        ws();
        const at = i;
        const k = str();
        if (seen.has(k)) dups.push({ path: [...path, k], line: line(at) });
        seen.add(k);
        ws();
        if (text[i] !== ':') fail('expected ":"');
        i++;
        Object.defineProperty(obj, k, { value: value([...path, k]), enumerable: true, writable: true, configurable: true });
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === '}') {
          i++;
          return obj;
        }
        fail('expected "," or "}"');
      }
    }
    if (c === '[') {
      i++;
      const arr = [];
      ws();
      if (text[i] === ']') {
        i++;
        return arr;
      }
      for (;;) {
        arr.push(value([...path, arr.length]));
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === ']') {
          i++;
          return arr;
        }
        fail('expected "," or "]"');
      }
    }
    if (c === '"') return str();
    const m = /^(?:-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null)/.exec(text.slice(i));
    if (!m) fail('unexpected character');
    i += m[0].length;
    return JSON.parse(m[0]);
  };
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  const v = value([]);
  ws();
  if (i < text.length) fail('unexpected text after the JSON value');
  return { value: v, duplicates: dups };
}

export class JsonError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

// ---------- Canonical writing ----------

// A catalogue file: one entry per line, keys in the given order, two-space indent, a final newline.
export function catalogText(entries) {
  const keys = Object.keys(entries);
  if (keys.length === 0) return '{}\n';
  const lines = keys.map((k) => `  ${JSON.stringify(k)}: ${oneLine(entries[k])}`);
  return '{\n' + lines.join(',\n') + '\n}\n';
}

function oneLine(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const ks = Object.keys(v);
    if (ks.length === 0) return '{}';
    return '{ ' + ks.map((k) => `${JSON.stringify(k)}: ${oneLine(v[k])}`).join(', ') + ' }';
  }
  if (Array.isArray(v)) return '[' + v.map(oneLine).join(', ') + ']';
  return JSON.stringify(v);
}

export function prettyJson(v) {
  return JSON.stringify(v, null, 2) + '\n';
}

export function versionAtLeast(version, min) {
  const p = String(version).replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let k = 0; k < 3; k++) {
    if ((p[k] || 0) > min[k]) return true;
    if ((p[k] || 0) < min[k]) return false;
  }
  return true;
}
