// What the fake knows about the database before F2c's schema.json exists: the public tables, their columns with
// simple defaults, primary keys and foreign keys, read from supabase/migrations/*.sql in name order (DESIGN 12.1).
// It is a reader for the statements these migrations use (create table, alter table add/drop column and add
// constraint), not a SQL parser. The fake uses it for three things: which tables exist (any other answers PGRST205,
// as PostgREST does), how embeds join (the foreign keys), and the defaults an insert fills in.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO } from '../lib/paths.mjs';

export const MIGRATIONS = join(REPO, 'supabase', 'migrations');

// Splits SQL into statements at top-level semicolons, skipping comments, quoted text and dollar-quoted bodies.
export function statements(sql) {
  const out = [];
  let cur = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? sql.length : end;
      continue;
    }
    if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 2;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") break;
        else j += 1;
      }
      cur += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === '$') {
      const m = /^\$[A-Za-z_0-9]*\$/.exec(sql.slice(i));
      if (m) {
        const end = sql.indexOf(m[0], i + m[0].length);
        const stop = end === -1 ? sql.length : end + m[0].length;
        cur += sql.slice(i, stop);
        i = stop;
        continue;
      }
    }
    if (c === ';') {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
      i += 1;
      continue;
    }
    cur += c;
    i += 1;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Splits at commas outside parentheses and quotes.
export function topLevel(text, sep = ',') {
  const parts = [];
  let depth = 0;
  let cur = '';
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      cur += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      cur += c;
      continue;
    }
    if (c === '(') depth += 1;
    if (c === ')') depth -= 1;
    if (c === sep && depth === 0) {
      parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

const NAME = '(?:"[^"]+"|[A-Za-z_][A-Za-z_0-9]*)';
const unquote = (s) => s.replace(/^"|"$/g, '');
const KEYWORDS = new Set(['constraint', 'primary', 'unique', 'check', 'foreign', 'exclude', 'like']);

// A column default the fake can fill in by itself; anything else (a function of other columns, auth.uid()) is
// left to the fixture or to null.
function parseDefault(def) {
  const d = def.trim().replace(/::[a-z_ \[\]]+$/i, '').trim();
  if (/^now\(\)$|^current_timestamp$|^timezone\('utc'::text, now\(\)\)$/i.test(d)) return { kind: 'now' };
  if (/^current_date$/i.test(d)) return { kind: 'today' };
  if (/^gen_random_uuid\(\)$|^uuid_generate_v4\(\)$/i.test(d)) return { kind: 'uuid' };
  if (/^auth\.uid\(\)$|^\(select auth\.uid\(\)\)$/i.test(d)) return { kind: 'uid' };
  if (/^(true|false)$/i.test(d)) return { kind: 'value', value: d.toLowerCase() === 'true' };
  if (/^null$/i.test(d)) return { kind: 'value', value: null };
  if (/^-?\d+(\.\d+)?$/.test(d)) return { kind: 'value', value: Number(d) };
  const text = /^'((?:[^']|'')*)'$/.exec(d);
  if (text) {
    const v = text[1].replace(/''/g, "'");
    if (v === '{}') return { kind: 'array' };
    if (/^[[{]/.test(v)) {
      try {
        return { kind: 'json', value: JSON.parse(v) };
      } catch {
        return { kind: 'value', value: v };
      }
    }
    return { kind: 'value', value: v };
  }
  if (/^array\[\]/i.test(d)) return { kind: 'array' };
  return null;
}

function columnDef(table, def) {
  const m = new RegExp(`^(${NAME})\\s+([\\s\\S]*)$`).exec(def);
  if (!m || KEYWORDS.has(unquote(m[1]).toLowerCase())) return null;
  const name = unquote(m[1]);
  const rest = m[2];
  const type = /^([a-z_ ]+?(?:\([^)]*\))?(?:\[\])?)(?=\s|$)/i.exec(rest)?.[1]?.trim().toLowerCase() ?? '';
  const col = { name, type, array: /\[\]/.test(rest.split(/\s/)[0] ?? '') || /\[\]/.test(type) };
  const dm = /\bdefault\s+((?:'(?:[^']|'')*'|\([^()]*(?:\([^()]*\))*[^()]*\)|[^\s,]+(?:\([^)]*\))?)(?:::[a-z_\[\]]+)?)/i.exec(rest);
  if (dm) {
    col.default = parseDefault(dm[1]);
    // '{}' is an empty array for an array column and an empty object for jsonb.
    if (col.default?.kind === 'array' && /^jsonb?/.test(type)) col.default = { kind: 'json', value: {} };
    // '{60}' for an array column is a list.
    if (col.array && col.default?.kind === 'value' && typeof col.default.value === 'string' && /^\{.*\}$/.test(col.default.value)) {
      const items = col.default.value.slice(1, -1).split(',').filter(Boolean);
      col.default = { kind: 'json', value: items.map((v) => (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v)) };
    }
  }
  if (/\bprimary key\b/i.test(rest)) col.primary = true;
  if (/\bnot null\b/i.test(rest)) col.notNull = true;
  const ref = new RegExp(`\\breferences\\s+(?:(${NAME})\\.)?(${NAME})\\s*(?:\\(\\s*(${NAME})\\s*\\))?`, 'i').exec(rest);
  if (ref) {
    col.references = {
      schema: ref[1] ? unquote(ref[1]) : 'public',
      table: unquote(ref[2]),
      column: ref[3] ? unquote(ref[3]) : 'id',
    };
  }
  return col;
}

function tableConstraint(def) {
  const pk = /^(?:constraint\s+\S+\s+)?primary key\s*\(([^)]+)\)/i.exec(def);
  if (pk) return { primary: pk[1].split(',').map((s) => unquote(s.trim())) };
  const fk = new RegExp(
    `^(?:constraint\\s+(${NAME})\\s+)?foreign key\\s*\\(([^)]+)\\)\\s*references\\s+(?:(${NAME})\\.)?(${NAME})\\s*(?:\\(([^)]+)\\))?`,
    'i',
  ).exec(def);
  if (fk) {
    return {
      foreign: {
        name: fk[1] ? unquote(fk[1]) : null,
        columns: fk[2].split(',').map((s) => unquote(s.trim())),
        schema: fk[3] ? unquote(fk[3]) : 'public',
        table: unquote(fk[4]),
        refColumns: fk[5] ? fk[5].split(',').map((s) => unquote(s.trim())) : ['id'],
      },
    };
  }
  return null;
}

function addForeign(schema, table, f) {
  const t = schema.tables[table];
  if (!t || f.schema !== 'public') return;
  t.foreignKeys.push({
    name: f.name ?? `${table}_${f.columns.join('_')}_fkey`,
    columns: f.columns,
    table: f.table,
    refColumns: f.refColumns,
  });
}

function addColumn(schema, table, col) {
  const t = schema.tables[table];
  if (!t || !col) return;
  t.columns[col.name] = col;
  if (col.primary) t.primaryKey = [col.name];
  if (col.references && col.references.schema === 'public') {
    addForeign(schema, table, {
      name: null,
      columns: [col.name],
      schema: 'public',
      table: col.references.table,
      refColumns: [col.references.column],
    });
  }
}

// { tables: { name: { columns: { name: { type, default, primary, notNull } }, primaryKey, foreignKeys } } }
export function readMigrations(dir = MIGRATIONS) {
  const schema = { tables: {} };
  let files;
  try {
    files = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
  } catch {
    return schema;
  }
  for (const file of files) {
    for (const st of statements(readFileSync(join(dir, file), 'utf8'))) {
      const create = new RegExp(
        `^create\\s+(?:unlogged\\s+)?table\\s+(?:if not exists\\s+)?(?:(${NAME})\\.)?(${NAME})\\s*\\(([\\s\\S]*)\\)[^)]*$`,
        'i',
      ).exec(st);
      if (create) {
        const sch = create[1] ? unquote(create[1]) : 'public';
        if (sch !== 'public') continue;
        const name = unquote(create[2]);
        schema.tables[name] = { columns: {}, primaryKey: [], foreignKeys: [] };
        for (const def of topLevel(create[3])) {
          const c = tableConstraint(def.replace(/\s+/g, ' '));
          if (c?.primary) schema.tables[name].primaryKey = c.primary;
          else if (c?.foreign) addForeign(schema, name, c.foreign);
          else addColumn(schema, name, columnDef(name, def.replace(/\s+/g, ' ')));
        }
        continue;
      }
      const alter = new RegExp(
        `^alter\\s+table\\s+(?:if exists\\s+)?(?:only\\s+)?(?:(${NAME})\\.)?(${NAME})\\s+([\\s\\S]*)$`,
        'i',
      ).exec(st);
      if (alter) {
        const sch = alter[1] ? unquote(alter[1]) : 'public';
        const name = unquote(alter[2]);
        if (sch !== 'public' || !schema.tables[name]) continue;
        for (const action of topLevel(alter[3].replace(/\s+/g, ' '))) {
          const add = /^add\s+column\s+(?:if not exists\s+)?([\s\S]*)$/i.exec(action);
          if (add) {
            addColumn(schema, name, columnDef(name, add[1]));
            continue;
          }
          const drop = new RegExp(`^drop\\s+column\\s+(?:if exists\\s+)?(${NAME})`, 'i').exec(action);
          if (drop) {
            const col = unquote(drop[1]);
            delete schema.tables[name].columns[col];
            schema.tables[name].foreignKeys = schema.tables[name].foreignKeys.filter((f) => !f.columns.includes(col));
            continue;
          }
          const con = /^add\s+([\s\S]*)$/i.exec(action);
          if (con) {
            const c = tableConstraint(con[1]);
            if (c?.primary) schema.tables[name].primaryKey = c.primary;
            else if (c?.foreign) addForeign(schema, name, c.foreign);
          }
        }
      }
    }
  }
  return schema;
}

let cached = null;
export function migrationSchema() {
  cached ??= readMigrations();
  return cached;
}
