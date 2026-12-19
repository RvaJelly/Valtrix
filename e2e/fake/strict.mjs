// Holds the fake to the real schema (DESIGN 12.1 "Held to the real schema"): e2e/fake/schema.json, which
// e2e/tools/schema.mjs writes from the database harness after every migration has applied. With it, the fake answers
// only what the real database has, the way PostgREST and Postgres answer:
//
//   a table the database does not have (or one outside public, such as auth.users)   PGRST205, 404
//   a column it does not have, in select, a filter, an order or an embedded resource  42703, 400
//     (a computed field, a function of one argument of the table's row type, reads as a column there: the fake
//     answers it with the fixture's function for it (`computed` in fixtures/base/functions.mjs, such as
//     clients.app_status; postgrest.mjs createRest), and with nothing where no fixture defines one)
//   a filter or order on an embedded resource the select does not name                PGRST108, 400
//   a column it does not have in an insert, update or upsert                          PGRST204, 400
//   a value written to a generated column                                             428C9, 400
//   an on_conflict that is not a primary key or unique constraint                     42P10, 400
//   an embed: only through the foreign keys, one-to-one where the key is unique        PGRST200 (none), PGRST201 (two)
//   a function it does not have, or no version whose arguments match the call         PGRST202, 404 (PGRST203, 300)
//   a column a function's result does not have, in the select, a filter or the order  42703, 400
//   a function the caller's role (service_role too) may not execute                    42501, 401 or 403
//   a column the caller's role may not read (select, filters, order, returned rows)   42501, 401 or 403
//   a storage bucket it does not have                                                 "Bucket not found"
//
// Of the API roles' privileges, a fake enforces by default only which functions each role may execute.
// Table privileges (the columns each role may read, insert and update, and delete) are enforced with `privileges:
// 'read'` or `'all'`: e2e/tools/contract.mjs replays every call in the apps with 'all', while the harness's own tests
// read and write past them (fake.test.mjs reads clients signed out to see row security answer nothing, and inserts
// an id to see the duplicate key). Row level security stays the fake's (policies.mjs).
//
// The fake's rows follow the schema too: fixture rows naming a table or column the database lacks stop the fake
// with an error naming them; every row gets the database's columns in the database's order, with the column defaults
// Postgres would fill in (fake/db.mjs reads the migrations' text for those until this file plugs in), identity
// columns counting up; every public table is served, whether a fixture gives it rows or not.
//
// e2e/fake/server.mjs loads this file: createFake() holds every fake to schema.json when the file exists (pass
// `strict: false` for a fake that is not). A schema.json made from other migrations than supabase/migrations holds
// now is an error that says to run node e2e/tools/schema.mjs (e2e/run.mjs and the gate do it first).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { E2E } from '../lib/paths.mjs';
import { MIGRATIONS } from './migrations.mjs';
import { parseSelect, readParams, RestError } from './postgrest.mjs';

export const SCHEMA_FILE = join(E2E, 'fake', 'schema.json');

// ---------------------------------------------------------------------------------------------------------------
// schema.json
// ---------------------------------------------------------------------------------------------------------------

// The migrations the schema is made from: their names in order and a sha256 of each name and its bytes.
export function migrationsDigest(dir = MIGRATIONS) {
  const names = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const hash = createHash('sha256');
  for (const name of names) {
    hash.update(name);
    hash.update('\0');
    hash.update(readFileSync(join(dir, name)));
    hash.update('\0');
  }
  return { names, digest: hash.digest('hex') };
}

export class StaleSchema extends Error {}

let cached = null; // { key, schema }
let digestCache = null; // { key, digest }

function currentDigest(dir) {
  // The migrations folder changes rarely within a run; its file names and times make the key.
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const key = files.map((f) => `${f}:${statSync(join(dir, f)).mtimeMs}:${statSync(join(dir, f)).size}`).join('|');
  if (digestCache?.key !== key) digestCache = { key, digest: migrationsDigest(dir).digest };
  return digestCache.digest;
}

// schema.json, or null when there is none. Throws StaleSchema when it was made from other migrations than those in
// supabase/migrations now (check: false skips that).
export function loadSchema({ file = SCHEMA_FILE, check = true, migrations = MIGRATIONS } = {}) {
  if (!existsSync(file)) return null;
  const st = statSync(file);
  const key = `${file}:${st.mtimeMs}:${st.size}`;
  if (cached?.key !== key) cached = { key, schema: JSON.parse(readFileSync(file, 'utf8')) };
  const schema = cached.schema;
  if (check && schema.migrations?.digest !== currentDigest(migrations)) {
    throw new StaleSchema(
      `e2e/fake/schema.json was made from other migrations than supabase/migrations has now: run node e2e/tools/schema.mjs`,
    );
  }
  return schema;
}

// ---------------------------------------------------------------------------------------------------------------
// Errors, as PostgREST and Postgres write them
// ---------------------------------------------------------------------------------------------------------------

const roleStatus = (role) => (role === 'anon' ? 401 : 403);

export const errors = {
  noTable: (table) =>
    new RestError(404, { code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` }),
  noColumn: (table, column) => new RestError(400, { code: '42703', message: `column ${table}.${column} does not exist` }),
  noWriteColumn: (table, column) =>
    new RestError(400, { code: 'PGRST204', message: `Could not find the '${column}' column of '${table}' in the schema cache` }),
  generated: (column) =>
    new RestError(400, {
      code: '428C9',
      message: `cannot insert a non-DEFAULT value into column "${column}"`,
      details: `Column "${column}" is a generated column.`,
    }),
  noEmbed: (path) =>
    new RestError(400, {
      code: 'PGRST108',
      message: `'${path}' is not an embedded resource in this request`,
      hint: `Verify that '${path}' is included in the 'select' query parameter.`,
    }),
  onConflict: () =>
    new RestError(400, { code: '42P10', message: 'there is no unique or exclusion constraint matching the ON CONFLICT specification' }),
  tableDenied: (table, role) => new RestError(roleStatus(role), { code: '42501', message: `permission denied for table ${table}` }),
  functionDenied: (fn, role) => new RestError(roleStatus(role), { code: '42501', message: `permission denied for function ${fn}` }),
};

// ---------------------------------------------------------------------------------------------------------------
// Tables, columns and embeds
// ---------------------------------------------------------------------------------------------------------------

// A table PostgREST serves: one of public's.
export function publicTable(schema, name) {
  const t = schema.tables[name];
  return t && t.schema === 'public' ? t : null;
}

function sameSet(a, b) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

function isUnique(t, columns) {
  return t.unique.some((u) => sameSet(u, columns));
}

// Every relationship of a public table PostgREST could embed: many-to-one through its own foreign keys, and
// one-to-many (one-to-one when the other table's key columns are unique) through the foreign keys of others.
export function relationships(schema, table) {
  const out = [];
  const here = publicTable(schema, table);
  if (!here) return out;
  for (const fk of here.foreignKeys) {
    if (fk.schema !== 'public' || !publicTable(schema, fk.table)) continue;
    out.push({ table: fk.table, from: fk.columns, to: fk.refColumns, many: false, fk, side: 'own' });
  }
  for (const [name, other] of Object.entries(schema.tables)) {
    if (other.schema !== 'public') continue;
    for (const fk of other.foreignKeys) {
      if (fk.table !== table) continue;
      out.push({ table: name, from: fk.refColumns, to: fk.columns, many: !isUnique(other, fk.columns), fk, side: 'other' });
    }
  }
  return out;
}

// The relationship an embed node ({ name, hint }) names from `table`, as PostgREST resolves it: by the other
// table's name, or by a foreign key column or constraint name of this table; a hint (`!hint`) picks by constraint
// name or one of the key's columns. Throws PGRST200 for none and PGRST201 for more than one.
export function resolveEmbed(schema, table, node) {
  const all = relationships(schema, table);
  let found;
  if (publicTable(schema, node.name)) found = all.filter((r) => r.table === node.name);
  else {
    found = all.filter(
      (r) => r.side === 'own' && (r.fk.name === node.name || (r.fk.columns.length === 1 && r.fk.columns[0] === node.name)),
    );
  }
  if (node.hint) {
    found = found.filter((r) => r.fk.name === node.hint || r.fk.columns.includes(node.hint) || r.table === node.hint);
  }
  if (found.length === 1) return found[0];
  if (!found.length) {
    throw new RestError(400, {
      code: 'PGRST200',
      message: `Could not find a relationship between '${table}' and '${node.name}' in the schema cache`,
      details: `Searched for a foreign key relationship between '${table}' and '${node.name}'${node.hint ? ` using the hint '${node.hint}'` : ''} in the schema 'public', but no matches were found.`,
      hint: null,
    });
  }
  throw new RestError(300, {
    code: 'PGRST201',
    message: `Could not embed because more than one relationship was found for '${table}' and '${node.name}'`,
    details: found.map((r) => ({
      cardinality: r.many ? 'one-to-many' : r.side === 'other' ? 'one-to-one' : 'many-to-one',
      embedding: `${table} with ${r.table}`,
      relationship: `${r.fk.name} using ${r.side === 'own' ? table : r.table}(${r.fk.columns.join(', ')}) and ${r.side === 'own' ? r.table : table}(${r.fk.refColumns.join(', ')})`,
    })),
    hint: `Try changing '${node.name}' to one of the following: ${found.map((r) => `'${node.name}!${r.fk.name}'`).join(', ')}. Find the desired relationship in the 'details' key.`,
  });
}

// A computed field of a table: a function PostgREST serves as one of its columns (one argument of the table's row
// type, one value back), or null.
export function computedField(schema, table, name) {
  const list = schema.functions?.[name] ?? [];
  return list.find((o) => o.args.length === 1 && o.args[0].type === table && !o.returns.set && o.returns.type !== 'void') ?? null;
}

// Walks a parsed select (postgrest.mjs parseSelect) from `table`: every column must be one of the table's (or a
// computed field), every embed a relationship. Returns the embed paths ('' for the top, then aliases or names joined
// with dots, as filters name them) with each one's table, a `has(name)` for its columns, the columns its select reads
// and (filled by checkLevels) those its filters and order read.
export function walkSelect(schema, table, nodes) {
  const paths = new Map();
  const visit = (tbl, list, path) => {
    const t = publicTable(schema, tbl);
    const selected = new Set();
    const has = (name) => Boolean(t.columns[name] || computedField(schema, tbl, name));
    paths.set(path, { table: tbl, columns: t.columns, has, selected, filtered: new Set() });
    // `embed(count)` counts the embedded rows.
    const countOnly =
      path !== '' && list.length === 1 && list[0].kind === 'col' && list[0].field.name === 'count' && !list[0].field.path.length;
    for (const node of list) {
      if (node.kind === 'star') {
        for (const c of Object.keys(t.columns)) selected.add(c);
      } else if (node.kind === 'col') {
        if (countOnly) continue;
        if (!has(node.field.name)) throw errors.noColumn(tbl, node.field.name);
        selected.add(node.field.name);
      } else if (node.kind === 'embed') {
        const rel = resolveEmbed(schema, tbl, node);
        for (const c of rel.from) selected.add(c);
        visit(rel.table, node.nodes, path ? `${path}.${node.alias ?? node.name}` : (node.alias ?? node.name));
      }
    }
  };
  visit(table, nodes, '');
  return paths;
}

// The columns a filter tree names (logic trees included).
export function filterFields(tree, out = []) {
  if (tree.kind === 'filter') out.push(tree.field.name);
  else if (tree.kind === 'not') filterFields(tree.item, out);
  else for (const item of tree.items) filterFields(item, out);
  return out;
}

// Checks the filters and order of every level of a request (postgrest.mjs readParams) against the tables of the
// select's paths, and adds the columns they read to each path's `filtered`.
export function checkLevels(levels, paths) {
  for (const [path, lv] of levels) {
    const at = paths.get(path);
    if (!at) {
      if (!lv.filters.length && !lv.order.length && lv.limit === null && lv.offset === null) continue;
      throw errors.noEmbed(path);
    }
    for (const name of [...lv.filters.flatMap((f) => filterFields(f)), ...lv.order.map((o) => o.field.name)]) {
      if (!at.has(name)) throw errors.noColumn(at.table, name);
      at.filtered.add(name);
    }
  }
}

// The keys of a write's body (an object or a list of objects), or of its `columns` parameter.
function payloadColumns(req) {
  const listed = req.params.get('columns');
  if (listed) {
    return listed
      .split(',')
      .map((c) => c.trim().replace(/^"|"$/g, ''))
      .filter(Boolean);
  }
  const body = req.body;
  const rows = Array.isArray(body) ? body : body && typeof body === 'object' ? [body] : [];
  const keys = new Set();
  for (const row of rows) for (const k of Object.keys(row)) keys.add(k);
  return [...keys];
}

function prefer(headers) {
  const raw = (headers.get('prefer') ?? '').toLowerCase();
  const out = {};
  for (const part of raw.split(/\s*,\s*/)) {
    const [k, v] = part.split('=');
    if (k) out[k.trim()] = (v ?? '').trim();
  }
  return out;
}

// Whether `role` holds `privilege` on `column` of t (a table's privileges, schema.json).
export function columnAllowed(t, role, privilege, column) {
  const p = t.privileges?.[role]?.[privilege];
  return p === true || (Array.isArray(p) && p.includes(column));
}

// Checks one REST request on a table against the schema: the table, the select with its embeds, filters, order,
// the write's columns and on_conflict, and the role's privileges. Throws the error PostgREST would answer with.
export function checkTableRequest(schema, req, nodes, { privileges = 'read' } = {}) {
  const table = req.table;
  const t = publicTable(schema, table);
  if (!t) throw errors.noTable(table);
  const paths = walkSelect(schema, table, nodes);
  const levels = readParams(req.params).levels;
  checkLevels(levels, paths);
  const method = req.method;
  const role = req.ctx?.role ?? 'anon';
  const write = method === 'POST' || method === 'PATCH';
  const pref = prefer(req.headers);
  let written = [];
  if (write) {
    written = payloadColumns(req);
    for (const c of written) {
      if (!t.columns[c]) throw errors.noWriteColumn(table, c);
      if (t.columns[c].generated || t.columns[c].identity === 'always') throw errors.generated(c);
    }
  }
  const upsert = method === 'POST' && (pref.resolution === 'merge-duplicates' || pref.resolution === 'ignore-duplicates');
  if (upsert) {
    const raw = req.params.get('on_conflict');
    const conflict = raw ? raw.split(',').map((c) => c.trim().replace(/^"|"$/g, '')) : t.primaryKey;
    for (const c of conflict) if (!t.columns[c]) throw new RestError(400, { code: '42703', message: `column "${c}" does not exist` });
    if (!conflict.length || !isUnique(t, conflict)) throw errors.onConflict();
  }
  // Every role, service_role too, is held to its grants (today the migrations leave service_role all of them).
  if (privileges === 'none' || privileges === 'execute') return;
  // Reading: a write's filters (its WHERE); the select, its embeds, filters and order when rows come back (GET and
  // HEAD, and a write with return=representation).
  const returns = method === 'GET' || method === 'HEAD' || pref.return === 'representation';
  for (const [path, at] of paths) {
    const tt = publicTable(schema, at.table);
    const read = returns ? [...at.selected, ...at.filtered] : path === '' ? [...at.filtered] : [];
    for (const c of read) {
      if (tt.columns[c]) {
        if (!columnAllowed(tt, role, 'select', c)) throw errors.tableDenied(at.table, role);
      } else if (!computedField(schema, at.table, c).execute?.[role]) throw errors.functionDenied(c, role);
    }
  }
  if (privileges !== 'all') return;
  if (method === 'POST') {
    for (const c of written) if (!columnAllowed(t, role, 'insert', c)) throw errors.tableDenied(table, role);
    if (pref.resolution === 'merge-duplicates') {
      for (const c of written) if (!columnAllowed(t, role, 'update', c)) throw errors.tableDenied(table, role);
    }
  } else if (method === 'PATCH') {
    for (const c of written) if (!columnAllowed(t, role, 'update', c)) throw errors.tableDenied(table, role);
  } else if (method === 'DELETE') {
    if (!t.privileges?.[role]?.delete) throw errors.tableDenied(table, role);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Functions
// ---------------------------------------------------------------------------------------------------------------

const signature = (fn, o) => `public.${fn}(${o.args.map((a) => a.name).join(', ')})`;

// The version of `fn` a call with these argument names reaches, as PostgREST chooses it: every name is one of the
// function's arguments and every argument without a default is named; a function with one unnamed json or jsonb
// argument takes any body. Throws PGRST202 when none matches and PGRST203 when two do.
export function matchFunction(schema, fn, names) {
  const overloads = schema.functions[fn] ?? [];
  const keys = [...names].sort();
  const fits = overloads.filter(
    (o) => keys.every((k) => o.args.some((a) => a.name === k)) && o.args.every((a) => a.default || keys.includes(a.name)),
  );
  const single = overloads.filter((o) => o.args.length === 1 && o.args[0].name === '' && /^jsonb?$/.test(o.args[0].type));
  const found = fits.length ? fits : single;
  if (found.length === 1) return found[0];
  const shown = keys.join(', ');
  if (!found.length) {
    throw new RestError(404, {
      code: 'PGRST202',
      message: `Could not find the function public.${fn}${shown ? `(${shown})` : ' without parameters'} in the schema cache`,
      details: `Searched for the function public.${fn}${shown ? ` with parameters ${shown}` : ' without parameters'} or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache.`,
      hint: overloads.length ? `Perhaps you meant to call the function ${signature(fn, overloads[0])}` : null,
    });
  }
  throw new RestError(300, {
    code: 'PGRST203',
    message: `Could not choose the best candidate function between: ${found.map((o) => `public.${fn}(${o.identity})`).join(', ')}`,
    details: null,
    hint: 'Try renaming the parameters or the function itself in the database so function overloading can be resolved',
  });
}

// The version of `fn` a call reaches, when `role` (anon, authenticated or service_role, which the migrations revoke
// from some functions too) may execute it; a null role skips that check.
export function checkRpc(schema, fn, args, role) {
  const o = matchFunction(schema, fn, Object.keys(args ?? {}));
  if (role && !o.execute?.[role]) throw errors.functionDenied(fn, role);
  return o;
}

// What a call reads of a function's result (`/rpc/fn?select=...`, its filters and order) must be columns the
// function returns (a table, out arguments or a table's row type); PostgREST answers 42703 otherwise. A function
// that returns a single value or json has no columns to check.
export function checkRpcResult(fn, o, params) {
  const cols = o.returns.columns;
  if (!cols) return;
  const has = (name) => cols.some((c) => c.name === name);
  const unknown = (name) => new RestError(400, { code: '42703', message: `column ${fn}.${name} does not exist` });
  for (const node of parseSelect(params.get('select') ?? '*')) {
    if (node.kind === 'col' && !has(node.field.name)) throw unknown(node.field.name);
  }
  const top = readParams(params, { rpc: true }).levels.get('');
  for (const name of [...top.filters.flatMap((f) => filterFields(f)), ...top.order.map((x) => x.field.name)]) {
    if (!has(name)) throw unknown(name);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Rows and defaults
// ---------------------------------------------------------------------------------------------------------------

// The value Postgres fills in for a column the insert leaves out. `next()` gives an identity or serial column its
// next number. A default the fake cannot work out by itself (kind 'sql': a function of other values) is null.
function defaultValue(col, db, ctx, next) {
  if (col.identity || col.default?.kind === 'serial') return next ? next() : null;
  const d = col.default;
  if (!d) return null;
  if (d.kind === 'now') return new Date(db.now.getTime() + (d.offsetMs ?? 0)).toISOString();
  if (d.kind === 'today') return db.now.toISOString().slice(0, 10);
  if (d.kind === 'uuid') return db.newId();
  if (d.kind === 'uid') return ctx?.uid ?? null;
  if (d.kind === 'value') return structuredClone(d.value);
  return null;
}

// A row with the table's columns in the table's order: what it has, and the defaults of what it lacks.
function fullRow(t, values, db, ctx, next) {
  const row = {};
  for (const [name, col] of Object.entries(t.columns)) {
    row[name] = name in values ? values[name] : defaultValue(col, db, ctx, () => next(name));
  }
  return row;
}

// The fixtures' rows must fit the schema: a table it has (auth.* is the fake's own model of Supabase Auth and is
// left alone) and only its columns.
export function checkFixtureRows(schema, tables) {
  const problems = [];
  for (const [table, rows] of Object.entries(tables)) {
    if (table.startsWith('auth.')) continue;
    const t = schema.tables[table];
    if (!t) {
      problems.push(`rows for ${table.includes('.') ? table : `public.${table}`}, which the database does not have`);
      continue;
    }
    const pk = t.primaryKey.length ? t.primaryKey : ['id'];
    for (const row of rows) {
      for (const k of Object.keys(row)) {
        if (!t.columns[k]) {
          problems.push(`a ${table} row (${pk.map((c) => row[c]).join(', ')}) has a column ${k}, which ${t.schema}.${t.name} does not have`);
        }
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------------------------------------------

// The bucket a storage request names, as the fake reads its path; `unsupported` for Storage API calls the fake
// does not model (move, copy, info, signed uploads, the bucket endpoints).
export function storageBucket(path, body) {
  const parts = path.split('/').map(decodeURIComponent);
  if (parts[0] === 'bucket') return { unsupported: true };
  if (parts[0] === 'render' && parts[1] === 'image') return { bucket: parts[3] };
  if (parts[0] !== 'object') return { unsupported: true };
  if (['move', 'copy', 'info'].includes(parts[1]) || (parts[1] === 'upload' && parts[2] === 'sign')) return { unsupported: true };
  if (['sign', 'list', 'public', 'authenticated'].includes(parts[1])) return { bucket: parts[2] };
  return { bucket: parts[1] ?? body?.bucketId };
}

// ---------------------------------------------------------------------------------------------------------------
// Plugging in
// ---------------------------------------------------------------------------------------------------------------

// The function createFake() calls with each new fake to hold it to the schema, or null when there is no
// schema.json. options.privileges, the role's privileges the fake enforces: 'execute' (the default: functions),
// 'read' (functions, and the columns a request reads), 'all' (writes too) or 'none'.
export const PRIVILEGES = ['none', 'execute', 'read', 'all'];
export function holdToSchema(schema = loadSchema(), options = {}) {
  if (!schema) return null;
  const privileges = options.privileges ?? 'execute';
  if (!PRIVILEGES.includes(privileges)) throw new Error(`privileges is one of ${PRIVILEGES.join(', ')}, not ${privileges}`);
  return function strict(fake) {
    const problems = checkFixtureRows(schema, fake.fixtures.tables);
    for (const key of fake.fixtures.storage.flatMap((s) => Object.keys(s))) {
      if (!schema.buckets?.[key.split('/')[0]]) problems.push(`a stored file ${key}, in a bucket the database does not have`);
    }
    if (problems.length) {
      throw new Error(`The fixtures (${fake.fixtures.names.join(', ')}) do not fit the database (e2e/fake/schema.json):\n  ${problems.join('\n  ')}`);
    }

    // Rows: the schema's columns, order and defaults (auth.* stays the fake's own model of Supabase Auth). Every
    // table PostgREST serves is there, with rows from the fixtures or none.
    const db = fake.db;
    for (const [key, t] of Object.entries(schema.tables)) if (t.schema === 'public') db.rows(key);
    const tableOf = (table) => (table.startsWith('auth.') ? null : schema.tables[table]);
    // Identity and serial columns count up from the largest number the rows already have.
    const sequences = new Map();
    const counter = (table) => (column) => {
      const key = `${table}\0${column}`;
      if (!sequences.has(key)) {
        sequences.set(key, Math.max(0, ...db.rows(table).map((r) => Number(r[column])).filter(Number.isInteger)));
      }
      sequences.set(key, sequences.get(key) + 1);
      return sequences.get(key);
    };
    const before = { withDefaults: db.withDefaults, primaryKey: db.primaryKey };
    db.withDefaults = (table, values, ctx) => {
      const t = tableOf(table);
      return t ? fullRow(t, values, db, ctx, counter(table)) : before.withDefaults(table, values, ctx);
    };
    db.primaryKey = (table) => {
      const t = tableOf(table);
      return t?.primaryKey.length ? t.primaryKey : before.primaryKey(table);
    };
    // fake/db.mjs made each fixture row (in the fixtures' order) from the migrations' text: keep the fixture's own
    // values, and the ids it gave, and take the database's defaults for the rest.
    for (const table of db.tables()) {
      const t = tableOf(table);
      if (!t) continue;
      const rows = db.rows(table);
      const given = fake.fixtures.tables[table] ?? [];
      const next = counter(table);
      rows.forEach((row, i) => {
        const own = given[i] ?? {};
        const out = {};
        for (const [name, col] of Object.entries(t.columns)) {
          if (name in own) out[name] = row[name];
          else if (col.default?.kind === 'uuid' && typeof row[name] === 'string') out[name] = row[name];
          else out[name] = defaultValue(col, db, { uid: null }, () => next(name));
        }
        rows[i] = out;
      });
    }

    // Requests.
    const user = fake.hooks ?? {};
    fake.hooks = {
      ...user,
      table(req) {
        user.table?.(req);
        if (!publicTable(schema, req.table)) throw errors.noTable(req.table);
      },
      select(table, nodes, req) {
        user.select?.(table, nodes, req);
        checkTableRequest(schema, req, nodes, { privileges });
      },
      relation(table, node) {
        const custom = user.relation?.(table, node);
        if (custom) return custom;
        if (!table) return null;
        const rel = resolveEmbed(schema, table, node);
        return { table: rel.table, from: rel.from, to: rel.to, many: rel.many, fk: rel.fk };
      },
      rpc(fn, args, req) {
        user.rpc?.(fn, args, req);
        const o = checkRpc(schema, fn, args, privileges === 'none' ? null : (req.ctx?.role ?? 'anon'));
        checkRpcResult(fn, o, req.params);
      },
    };

    // Storage: the database's buckets only, and only the calls the fake models.
    const storage = fake.storage.handle;
    fake.storage.handle = (req) => {
      const { bucket, unsupported } = storageBucket(req.path, req.body);
      if (unsupported) {
        fake.note('storage', `not modelled by the fake: ${req.method} ${req.path}`);
        return { status: 400, body: { statusCode: '400', error: 'invalid', message: 'Not supported by the fake' } };
      }
      if (!bucket || !schema.buckets?.[bucket]) {
        return { status: 400, body: { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' } };
      }
      return storage(req);
    };

    fake.strict = { schema, privileges };
  };
}
