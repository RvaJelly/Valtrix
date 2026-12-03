#!/usr/bin/env node
// Writes e2e/fake/schema.json from the database harness (DESIGN 12.1 "Held to the real schema", 12.3): every
// migration in supabase/migrations applied to a throwaway PostgreSQL 16 (supabase/tests/run.mjs), then read back
// from the catalogue. The fake (fake/strict.mjs) and the contract check (tools/contract.mjs) read the file; it is
// generated, git-ignored and never committed. The gate writes it before any e2e step, and e2e/run.mjs writes it
// again when a migration is newer than it.
//
//   node e2e/tools/schema.mjs [--out <file>] [--check]
//
//   --out <file>   write there instead of e2e/fake/schema.json
//   --check        write nothing; exit 1 when the file is missing or differs from what the migrations make now
//
// What the file holds (format 1):
//
//   migrations   { names, digest }: the files it was made from, and the sha256 of their names and bytes, so the
//                fake can tell when it is older than supabase/migrations (strict.mjs, migrationsDigest())
//   tables       every table and view of the database's own schemas, keyed by name for public ('profiles') and by
//                schema and name otherwise ('private.account_bans', 'auth.users'):
//                { schema, name, kind: 'table' | 'view' | ..., rls, columns, primaryKey, unique, foreignKeys,
//                  checks, privileges }
//                columns: ordered as the table's, each { type (as Postgres writes it), json, nullable,
//                  default, generated, identity }; json is how PostgREST writes a value of the type: 'string',
//                  'number', 'boolean', 'json' (any), 'object', 'array:<json of the element>', 'null';
//                  default is null or { sql, kind: 'now' | 'today' | 'uuid' | 'uid' | 'serial' | 'value' | 'sql',
//                  value (for 'value'), offsetMs (for 'now' plus an interval) }
//                unique: the column lists of every primary key, unique constraint and unique index without a
//                  predicate or an expression (what an upsert's on_conflict can name)
//                foreignKeys: { name, columns, schema, table, refColumns }; table is keyed the same way as tables
//                privileges: per API role (anon, authenticated, service_role), { select, insert, update } each
//                  true (the whole table), a list of the columns granted, or false; delete true or false
//   functions    the functions of public (what PostgREST serves as /rpc), by name, a list of overloads:
//                { identity, args: [{ name, type, json, mode: 'in' | 'inout' | 'variadic', default }],
//                  returns: { type, json, set, columns: null | [{ name, type, json }] }, kind, volatility,
//                  securityDefiner, language, execute: { anon, authenticated, service_role } }
//   types        the enum types the columns and arguments use, by name, with their labels
//   buckets      storage.buckets by id: { public, fileSizeLimit, mimeTypes }
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { withDatabase } from '../../supabase/tests/run.mjs';
import { migrationsDigest, SCHEMA_FILE } from '../fake/strict.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FORMAT = 1;
export const API_ROLES = ['anon', 'authenticated', 'service_role'];
// Schemas that are Postgres's or a tool's own, not the database's.
const SYSTEM_SCHEMAS = ['pg_catalog', 'information_schema', 'pg_toast', 'extensions', 'supabase_migrations', 'tests'];

const sqlList = (values) => values.map((v) => `'${String(v).replaceAll("'", "''")}'`).join(', ');

// ---------------------------------------------------------------------------------------------------------------
// Types and defaults
// ---------------------------------------------------------------------------------------------------------------

// How PostgREST writes a value of a type in JSON: numbers (smallint to bigint, numeric, real, double) as numbers,
// booleans as booleans, json and jsonb as themselves, arrays as arrays, composite types as objects, everything else
// (text, uuid, dates and times, enums, intervals) as strings.
export function jsonKind(types, oid, depth = 0) {
  const t = types.get(oid);
  if (!t || depth > 8) return 'string';
  if (t.typtype === 'd') return jsonKind(types, t.typbasetype, depth + 1);
  if (t.typname === 'json' || t.typname === 'jsonb') return 'json';
  if (t.typname === 'void') return 'null';
  if (t.typname === 'record') return 'object';
  if (t.typcategory === 'A' && t.typelem) return `array:${jsonKind(types, t.typelem, depth + 1)}`;
  if (t.typtype === 'c') return 'object';
  if (t.typname === 'money') return 'string';
  if (t.typcategory === 'N' && !['oid', 'regclass', 'regproc', 'regprocedure', 'regtype', 'regrole', 'regnamespace', 'regconfig', 'regdictionary', 'regoper', 'regoperator', 'regcollation'].includes(t.typname)) return 'number';
  if (t.typcategory === 'B') return 'boolean';
  return 'string';
}

const NOW = /^(now\(\)|CURRENT_TIMESTAMP|statement_timestamp\(\)|transaction_timestamp\(\)|clock_timestamp\(\)|timezone\('utc'::text, now\(\)\))$/i;
const NOW_PLUS = /^\(?(?:now\(\)|CURRENT_TIMESTAMP|clock_timestamp\(\)) ([+-]) ('(?:[^']|'')*'::interval)\)?$/i;
const UUID = /^(gen_random_uuid\(\)|(extensions\.)?uuid_generate_v4\(\))$/i;
const UID = /^(auth\.uid\(\)|\(\s*select auth\.uid\(\)( as uid)?\s*\))$/i;
// A literal with an optional cast: a quoted string, a number, true, false or null.
const LITERAL = /^(\(?('(?:[^']|'')*'|-?\d+(\.\d+)?|true|false|null)\)?(::[a-z_ ]+(\(\d+(,\d+)?\))?(\[\])?)*)$/i;

// What a column default is, for a fake that fills in what an insert leaves out. Literals are evaluated by
// Postgres itself (evaluate(sql) => JSON value), so '{60}'::smallint[] is [60] and '06:00:00'::time is "06:00:00".
export function classifyDefault(sql) {
  if (sql === null || sql === undefined) return null;
  const s = sql.trim();
  if (NOW.test(s)) return { sql: s, kind: 'now' };
  const plus = NOW_PLUS.exec(s);
  if (plus) return { sql: s, kind: 'now', sign: plus[1], interval: plus[2] };
  if (/^CURRENT_DATE$/i.test(s)) return { sql: s, kind: 'today' };
  if (UUID.test(s)) return { sql: s, kind: 'uuid' };
  if (UID.test(s)) return { sql: s, kind: 'uid' };
  if (/^nextval\(/i.test(s)) return { sql: s, kind: 'serial' };
  if (LITERAL.test(s)) return { sql: s, kind: 'value', literal: true };
  return { sql: s, kind: 'sql' };
}

// ---------------------------------------------------------------------------------------------------------------
// Reading the catalogue
// ---------------------------------------------------------------------------------------------------------------

// Reads the schema of a database the harness started (db.json(sql) -> rows). Returns the object written to
// schema.json, without `migrations`.
export async function readSchema(db) {
  const notSystem = `n.nspname not in (${sqlList(SYSTEM_SCHEMAS)}) and n.nspname not like 'pg\\_%'`;

  const typeRows = await db.json(`
    select t.oid::int as oid, t.typname, n.nspname as schema, t.typtype, t.typcategory, t.typelem::int as typelem,
           t.typbasetype::int as typbasetype, t.typrelid::int as typrelid, format_type(t.oid, null) as name
    from pg_type t join pg_namespace n on n.oid = t.typnamespace`);
  const types = new Map(typeRows.map((t) => [t.oid, t]));
  const typeName = (oid) => types.get(oid)?.name ?? String(oid);

  const relRows = await db.json(`
    select c.oid::int as oid, n.nspname as schema, c.relname as name, c.relkind as kind, c.relrowsecurity as rls
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'v', 'm', 'p', 'f') and ${notSystem}
    order by n.nspname = 'public' desc, n.nspname, c.relname`);
  const KINDS = { r: 'table', p: 'table', v: 'view', m: 'materialized view', f: 'foreign table' };
  const keyOf = (schema, name) => (schema === 'public' ? name : `${schema}.${name}`);
  const byOid = new Map();
  const tables = {};
  for (const r of relRows) {
    const t = {
      schema: r.schema,
      name: r.name,
      kind: KINDS[r.kind] ?? r.kind,
      rls: r.rls,
      columns: {},
      primaryKey: [],
      unique: [],
      foreignKeys: [],
      checks: [],
      privileges: {},
    };
    tables[keyOf(r.schema, r.name)] = t;
    byOid.set(r.oid, t);
  }
  const oids = relRows.map((r) => r.oid).join(', ') || '0';

  const colRows = await db.json(`
    select a.attrelid::int as rel, a.attnum as num, a.attname as name, a.atttypid::int as type_oid,
           format_type(a.atttypid, a.atttypmod) as type, a.attnotnull as not_null,
           pg_get_expr(d.adbin, d.adrelid) as def, a.attgenerated as generated, a.attidentity as identity
    from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid in (${oids}) and a.attnum > 0 and not a.attisdropped
    order by a.attrelid, a.attnum`);
  const colNames = new Map(); // rel -> num -> name
  const literals = new Map(); // sql -> [defaults to fill]
  for (const c of colRows) {
    const t = byOid.get(c.rel);
    if (!colNames.has(c.rel)) colNames.set(c.rel, new Map());
    colNames.get(c.rel).set(c.num, c.name);
    const generated = c.generated === 's' ? 'stored' : null;
    const def = generated ? null : classifyDefault(c.def);
    t.columns[c.name] = {
      type: c.type,
      json: jsonKind(types, c.type_oid),
      nullable: !c.not_null,
      default: def,
      generated: generated ? { kind: generated, sql: c.def } : null,
      identity: c.identity === 'a' ? 'always' : c.identity === 'd' ? 'by default' : null,
    };
    const enumType = types.get(c.type_oid);
    if (enumType?.typtype === 'e') t.columns[c.name].enum = enumType.name;
    if (def?.literal || def?.interval) {
      const sql = def.literal ? def.sql : `extract(epoch from ${def.interval}) * 1000`;
      if (!literals.has(sql)) literals.set(sql, []);
      literals.get(sql).push(def);
    }
  }
  // Literal defaults (and the intervals of now() + interval) as Postgres writes them in JSON.
  if (literals.size) {
    const list = [...literals.keys()];
    const values = await db.json(`select ${list.map((sql, i) => `to_jsonb(${sql}) as v${i}`).join(', ')}`);
    list.forEach((sql, i) => {
      for (const def of literals.get(sql)) {
        if (def.literal) def.value = values[0][`v${i}`];
        else def.offsetMs = (def.sign === '-' ? -1 : 1) * Number(values[0][`v${i}`]);
        delete def.literal;
        delete def.sign;
        delete def.interval;
      }
    });
  }

  const conRows = await db.json(`
    select c.conrelid::int as rel, c.conname as name, c.contype as type, c.conkey::int[] as keys,
           c.confrelid::int as ref, c.confkey::int[] as refkeys, pg_get_constraintdef(c.oid) as def
    from pg_constraint c where c.conrelid in (${oids})
    order by c.conrelid, c.contype, c.conname`);
  const cols = (rel, nums) => (nums ?? []).map((n) => colNames.get(rel)?.get(n) ?? String(n));
  const addUnique = (t, list) => {
    if (!t.unique.some((u) => u.length === list.length && u.every((c, i) => c === list[i]))) t.unique.push(list);
  };
  for (const c of conRows) {
    const t = byOid.get(c.rel);
    if (c.type === 'p') {
      t.primaryKey = cols(c.rel, c.keys);
      addUnique(t, t.primaryKey);
    } else if (c.type === 'u') addUnique(t, cols(c.rel, c.keys));
    else if (c.type === 'c') t.checks.push(c.def);
    else if (c.type === 'f') {
      const refRel = relRows.find((r) => r.oid === c.ref);
      const refCols = refRel ? cols(c.ref, c.refkeys) : [];
      t.foreignKeys.push({
        name: c.name,
        columns: cols(c.rel, c.keys),
        schema: refRel?.schema ?? null,
        table: refRel ? keyOf(refRel.schema, refRel.name) : null,
        refColumns: refCols,
      });
    }
  }
  const idxRows = await db.json(`
    select i.indrelid::int as rel, i.indkey::int2[]::int[] as keys
    from pg_index i
    where i.indisunique and i.indrelid in (${oids}) and i.indpred is null and i.indexprs is null
    order by i.indrelid, i.indexrelid`);
  for (const i of idxRows) addUnique(byOid.get(i.rel), cols(i.rel, i.keys));
  for (const t of Object.values(tables)) {
    t.unique.sort((a, b) => a.join(',').localeCompare(b.join(',')));
  }

  const privRows = await db.json(`
    select c.oid::int as rel, r.role,
           has_table_privilege(r.role, c.oid, 'SELECT') as sel,
           has_table_privilege(r.role, c.oid, 'INSERT') as ins,
           has_table_privilege(r.role, c.oid, 'UPDATE') as upd,
           has_table_privilege(r.role, c.oid, 'DELETE') as del,
           array(select a.attname from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege(r.role, c.oid, a.attnum, 'SELECT') order by a.attnum) as sel_cols,
           array(select a.attname from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege(r.role, c.oid, a.attnum, 'INSERT') order by a.attnum) as ins_cols,
           array(select a.attname from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege(r.role, c.oid, a.attnum, 'UPDATE') order by a.attnum) as upd_cols
    from pg_class c, unnest(array[${sqlList(API_ROLES)}]) as r(role)
    where c.oid in (${oids})
    order by c.oid, r.role`);
  const level = (whole, list) => (whole ? true : list.length ? list : false);
  for (const p of privRows) {
    byOid.get(p.rel).privileges[p.role] = {
      select: level(p.sel, p.sel_cols),
      insert: level(p.ins, p.ins_cols),
      update: level(p.upd, p.upd_cols),
      delete: p.del,
    };
  }

  const fnRows = await db.json(`
    select p.oid::int as oid, p.proname as name, p.prokind as kind, p.provolatile as volatility,
           p.prosecdef as secdef, l.lanname as language, pg_get_function_identity_arguments(p.oid) as identity,
           p.pronargdefaults as ndefaults, p.proargnames as names, p.proargmodes::text[] as modes,
           coalesce(p.proallargtypes::int[], p.proargtypes::oid[]::int[]) as argtypes,
           p.prorettype::int as rettype, p.proretset as retset,
           has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
           has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
    where n.nspname = 'public' and p.prokind in ('f', 'p')
    order by p.proname, p.oid`);
  const MODES = { i: 'in', o: 'out', b: 'inout', v: 'variadic', t: 'table' };
  const VOLATILITY = { i: 'immutable', s: 'stable', v: 'volatile' };
  const functions = {};
  const usedTypes = new Set();
  for (const f of fnRows) {
    const all = f.argtypes.map((oid, i) => ({
      name: f.names?.[i] ?? '',
      oid,
      mode: MODES[f.modes?.[i] ?? 'i'],
    }));
    const inputs = all.filter((a) => a.mode === 'in' || a.mode === 'inout' || a.mode === 'variadic');
    const outputs = all.filter((a) => a.mode === 'out' || a.mode === 'inout' || a.mode === 'table');
    const firstDefault = inputs.length - (f.ndefaults ?? 0);
    const args = inputs.map((a, i) => {
      usedTypes.add(a.oid);
      return { name: a.name, type: typeName(a.oid), json: jsonKind(types, a.oid), mode: a.mode, default: i >= firstDefault };
    });
    let columns = null;
    if (outputs.length) {
      columns = outputs.map((a) => ({ name: a.name, type: typeName(a.oid), json: jsonKind(types, a.oid) }));
    } else {
      const ret = types.get(f.rettype);
      const rel = ret?.typtype === 'c' && ret.typrelid ? relRows.find((r) => r.oid === ret.typrelid) : null;
      if (rel) {
        const t = tables[keyOf(rel.schema, rel.name)];
        columns = Object.entries(t.columns).map(([name, c]) => ({ name, type: c.type, json: c.json }));
      }
    }
    usedTypes.add(f.rettype);
    (functions[f.name] ??= []).push({
      identity: f.identity,
      args,
      returns: {
        type: typeName(f.rettype),
        json: outputs.length > 1 || (outputs.length === 1 && f.retset) ? 'object' : outputs.length === 1 ? columns[0].json : jsonKind(types, f.rettype),
        set: f.retset,
        columns,
      },
      kind: f.kind === 'p' ? 'procedure' : 'function',
      volatility: VOLATILITY[f.volatility] ?? f.volatility,
      securityDefiner: f.secdef,
      language: f.language,
      execute: { anon: f.anon, authenticated: f.authenticated, service_role: f.service_role },
    });
  }
  // A function with one OUT column and no set returns that column's value (PostgREST writes the scalar).
  for (const list of Object.values(functions)) {
    for (const f of list) if (f.returns.columns?.length === 1 && !f.returns.set) f.returns.scalar = true;
  }

  for (const c of colRows) usedTypes.add(c.type_oid);
  const enumRows = await db.json(`
    select e.enumtypid::int as oid, array_agg(e.enumlabel order by e.enumsortorder) as labels
    from pg_enum e group by e.enumtypid`);
  const enums = {};
  for (const e of enumRows) if (usedTypes.has(e.oid)) enums[typeName(e.oid)] = e.labels;

  let buckets = {};
  if (tables['storage.buckets']) {
    const rows = await db.json(`select id, public, file_size_limit, allowed_mime_types from storage.buckets order by id`);
    buckets = Object.fromEntries(
      rows.map((b) => [b.id, { public: b.public, fileSizeLimit: b.file_size_limit, mimeTypes: b.allowed_mime_types }]),
    );
  }

  const version = (await db.json('select version() as v'))[0].v.split(' on ')[0];
  return { format: FORMAT, postgres: version, tables, functions, types: enums, buckets };
}

// Applies the migrations through the harness and reads the schema back. Resolves to the whole schema.json object.
export async function makeSchema({ log } = {}) {
  const digest = migrationsDigest();
  const schema = await withDatabase(
    async (db) => {
      const read = await readSchema(db);
      // The migrations the harness applied are those the digest was made from.
      const applied = db.migrations.map((m) => m.name);
      if (applied.join('\n') !== digest.names.join('\n')) {
        throw new Error('supabase/migrations changed while the schema was being read; run again');
      }
      return read;
    },
    { lib: false, log },
  );
  return { format: schema.format, migrations: digest, ...schema };
}

export function serialise(schema) {
  return `${JSON.stringify(schema, null, 1)}\n`;
}

// ---------------------------------------------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------------------------------------------

async function main(argv) {
  const started = Date.now();
  let out = SCHEMA_FILE;
  let check = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') out = resolve(argv[++i] ?? '');
    else if (a.startsWith('--out=')) out = resolve(a.slice(6));
    else if (a === '--check') check = true;
    else if (a === '--help' || a === '-h') {
      const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
      console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
      return 0;
    } else {
      console.error(`Unknown option ${a} (see --help)`);
      return 2;
    }
  }
  let schema;
  try {
    schema = await makeSchema();
  } catch (e) {
    console.error(`FAIL  ${e.message}`);
    return 1;
  }
  const text = serialise(schema);
  const shown = relative(REPO, out) || out;
  const counts = `${Object.values(schema.tables).filter((t) => t.schema === 'public').length} public tables, ${Object.keys(schema.tables).length} in all, ${Object.keys(schema.functions).length} functions, ${Object.keys(schema.buckets).length} buckets, from ${schema.migrations.names.length} migrations`;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (check) {
    const now = existsSync(out) ? readFileSync(out, 'utf8') : null;
    if (now === text) {
      console.log(`ok    ${shown} is what the migrations make (${counts}; ${seconds} s)`);
      return 0;
    }
    console.log(`FAIL  ${shown} ${now === null ? 'is missing' : 'differs from what the migrations make'}: run node e2e/tools/schema.mjs (${seconds} s)`);
    return 1;
  }
  mkdirSync(dirname(out), { recursive: true });
  // Written whole or not at all: a fake reading it never sees half a file.
  const tmp = join(dirname(out), `.${process.pid}.schema.json.tmp`);
  writeFileSync(tmp, text);
  renameSync(tmp, out);
  console.log(`ok    wrote ${shown}: ${counts} (${seconds} s)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
