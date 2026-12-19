// The fake held to the real schema (fake/strict.mjs, DESIGN 12.1): a planted schema in the form of
// e2e/fake/schema.json, and the real one when e2e/tools/schema.mjs has written it.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { createFake, FAKE_KEY, FAKE_ORIGIN, loadFixtures } from '../fake/server.mjs';
import {
  checkFixtureRows,
  computedField,
  holdToSchema,
  loadSchema,
  matchFunction,
  migrationsDigest,
  resolveEmbed,
  SCHEMA_FILE,
  StaleSchema,
  storageBucket,
} from '../fake/strict.mjs';
import { ids } from '../fixtures/base.mjs';
import { missingColumns } from '../lib/hooks.mjs';

// ---------- A planted schema ----------

const JSON_OF = { uuid: 'string', text: 'string', boolean: 'boolean', integer: 'number', bigint: 'number', 'timestamp with time zone': 'string' };
const col = (type, extra = {}) => ({ type, json: JSON_OF[type] ?? 'string', nullable: true, default: null, generated: null, identity: null, ...extra });
const ALL = { select: true, insert: true, update: true, delete: true };
const NONE = { select: false, insert: false, update: false, delete: false };
const fk = (name, columns, table) => ({ name, columns, schema: 'public', table, refColumns: ['id'] });
const table = (name, columns, { unique = [], fks = [], privileges } = {}) => ({
  schema: 'public',
  name,
  kind: 'table',
  rls: true,
  columns,
  primaryKey: ['id'],
  unique: [['id'], ...unique],
  foreignKeys: fks,
  checks: [],
  privileges: privileges ?? { anon: NONE, authenticated: ALL, service_role: ALL },
});
const fn = (args, type, execute = { anon: false, authenticated: true, service_role: true }) => [
  {
    identity: args.map(([n, t]) => `${n} ${t}`).join(', '),
    args: args.map(([name, t, withDefault]) => ({ name, type: t, json: JSON_OF[t] ?? 'object', mode: 'in', default: Boolean(withDefault) })),
    returns: { type, json: JSON_OF[type] ?? 'object', set: false, columns: null },
    kind: 'function',
    volatility: 'stable',
    securityDefiner: false,
    language: 'sql',
    execute,
  },
];

const P1 = 'a1a10000-0000-4000-8000-000000000001';
const N1 = 'a1a10000-0000-4000-8000-000000000101';

function planted() {
  return {
    format: 1,
    migrations: { names: [], digest: 'planted' },
    postgres: 'planted',
    tables: {
      profiles: table('profiles', { id: col('uuid', { nullable: false }), role: col('text'), full_name: col('text') }),
      notes: table(
        'notes',
        {
          id: col('uuid', { nullable: false, default: { sql: 'gen_random_uuid()', kind: 'uuid' } }),
          owner_id: col('uuid'),
          editor_id: col('uuid'),
          body: col('text'),
          done: col('boolean', { default: { sql: 'false', kind: 'value', value: false } }),
          words: col('integer', { generated: 's' }),
          created_at: col('timestamp with time zone', { default: { sql: 'now()', kind: 'now' } }),
        },
        {
          fks: [fk('notes_owner_id_fkey', ['owner_id'], 'profiles'), fk('notes_editor_id_fkey', ['editor_id'], 'profiles')],
          privileges: {
            anon: NONE,
            authenticated: { select: ['id', 'owner_id', 'editor_id', 'done', 'words', 'created_at'], insert: ['body', 'done'], update: ['done'], delete: false },
            service_role: ALL,
          },
        },
      ),
      tags: table('tags', { id: col('uuid'), note_id: col('uuid'), label: col('text') }, { unique: [['note_id']], fks: [fk('tags_note_id_fkey', ['note_id'], 'notes')] }),
      // No fixture gives it rows; its id is an identity column.
      logs: table('logs', { id: col('bigint', { nullable: false, identity: 'always' }), line: col('text') }),
    },
    functions: {
      count_notes: fn([['p_owner', 'uuid'], ['p_done', 'boolean', true]], 'integer'),
      secret: fn([], 'text', { anon: false, authenticated: false, service_role: true }),
      // Revoked from service_role, as the migrations do for my_notices and others.
      mine_only: fn([], 'text', { anon: false, authenticated: true, service_role: false }),
      note_label: fn([['n', 'notes']], 'text'),
      note_rows: [
        {
          ...fn([], 'record')[0],
          returns: { type: 'record', json: 'object', set: true, columns: [{ name: 'id', type: 'uuid', json: 'string' }, { name: 'body', type: 'text', json: 'string' }] },
        },
      ],
    },
    types: {},
    buckets: { photos: { public: false, fileSizeLimit: null, mimeTypes: null } },
  };
}

const fixture = (more = {}) => ({
  name: 'planted',
  tables: {
    'auth.users': [{ id: P1, email: 'planted@example.com' }],
    profiles: [{ id: P1, role: 'trainer', full_name: 'Planted' }],
    notes: [{ id: N1, owner_id: P1, editor_id: P1, body: 'hello' }],
    tags: [{ id: 'a1a10000-0000-4000-8000-000000000201', note_id: N1, label: 'first' }],
    ...more,
  },
  rpc: {
    count_notes: () => 1,
    secret: () => 'shh',
    mine_only: () => 'mine',
    note_label: () => 'label',
    note_rows: () => [{ id: N1, body: 'hello' }],
  },
  storage: { 'photos/a.png': { type: 'image/png', body: 'x' } },
});

const fakeOf = (options = {}, more) => createFake({ fixtures: [fixture(more)], strict: holdToSchema(planted(), options) });

// A request to the fake, as supabase-js would send it: { status, body }.
function request(fake, method, path, { token, body, prefer } = {}) {
  const headers = new Headers({ apikey: FAKE_KEY, 'content-type': 'application/json' });
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (prefer) headers.set('prefer', prefer);
  const res = fake.handle({ method, url: `${FAKE_ORIGIN}${path}`, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = res.body === undefined || res.body === null ? '' : Buffer.isBuffer(res.body) ? res.body.toString('utf8') : typeof res.body === 'string' ? res.body : JSON.stringify(res.body);
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
}
const SERVICE = 'service-role';
const signedIn = (fake) => fake.auth.savedLogin(P1).access_token;

// ---------- Columns and tables ----------

test('an unknown column is 42703 in a select, a filter, an order and an embedded resource', () => {
  const fake = fakeOf();
  for (const path of [
    '/rest/v1/notes?select=id,nope',
    '/rest/v1/notes?select=id&nope=eq.1',
    '/rest/v1/notes?select=id&order=nope.desc',
    '/rest/v1/notes?select=id,tags(nope)',
    '/rest/v1/notes?select=id,tags(label)&tags.nope=eq.x',
    '/rest/v1/notes?select=id&or=(done.eq.true,nope.eq.1)',
  ]) {
    const res = request(fake, 'GET', path, { token: SERVICE });
    assert.equal(res.status, 400, path);
    assert.equal(res.body.code, '42703', path);
    assert.match(res.body.message, /column (notes|tags)\.nope does not exist/, path);
  }
  // A filter on an embed the select does not name.
  const res = request(fake, 'GET', '/rest/v1/notes?select=id&tags.label=eq.x', { token: SERVICE });
  assert.equal(res.body.code, 'PGRST108');
  // What the schema has is answered.
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,body,done&done=eq.false&order=created_at', { token: SERVICE }).status, 200);
});

test('a table the database does not have is PGRST205, and auth.users is not served', () => {
  const fake = fakeOf();
  for (const t of ['ghosts', 'clients', 'auth.users']) {
    const res = request(fake, 'GET', `/rest/v1/${t}?select=*`, { token: SERVICE });
    assert.equal(res.status, 404, t);
    assert.equal(res.body.code, 'PGRST205', t);
  }
});

test('every table of the database is served, rows or none; an identity column counts up', () => {
  const fake = fakeOf();
  let res = request(fake, 'GET', '/rest/v1/logs?select=id,line', { token: SERVICE });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
  res = request(fake, 'POST', '/rest/v1/logs', { token: SERVICE, body: [{ line: 'a' }, { line: 'b' }], prefer: 'return=representation' });
  assert.equal(res.status, 201);
  assert.deepEqual(res.body, [{ id: 1, line: 'a' }, { id: 2, line: 'b' }]);
  assert.equal(request(fake, 'POST', '/rest/v1/logs', { token: SERVICE, body: { id: 9, line: 'c' } }).body.code, '428C9');
});

test('writes: an unknown column is PGRST204, a generated one 428C9, an on_conflict that is not unique 42P10', () => {
  const fake = fakeOf();
  let res = request(fake, 'POST', '/rest/v1/notes', { token: SERVICE, body: { body: 'x', nope: 1 } });
  assert.equal(res.body.code, 'PGRST204');
  assert.match(res.body.message, /'nope' column of 'notes'/);
  res = request(fake, 'PATCH', `/rest/v1/notes?id=eq.${N1}`, { token: SERVICE, body: { nope: 1 } });
  assert.equal(res.body.code, 'PGRST204');
  res = request(fake, 'POST', '/rest/v1/notes', { token: SERVICE, body: { body: 'x', words: 3 } });
  assert.equal(res.body.code, '428C9');
  res = request(fake, 'POST', '/rest/v1/notes?on_conflict=body', { token: SERVICE, body: { body: 'x' }, prefer: 'resolution=merge-duplicates' });
  assert.equal(res.body.code, '42P10');
  res = request(fake, 'POST', '/rest/v1/notes?on_conflict=nope', { token: SERVICE, body: { body: 'x' }, prefer: 'resolution=merge-duplicates' });
  assert.equal(res.body.code, '42703');
  res = request(fake, 'POST', '/rest/v1/notes', { token: SERVICE, body: { body: 'new' }, prefer: 'return=representation' });
  assert.equal(res.status, 201);
  assert.equal(res.body[0].done, false);
});

test('embeds follow the foreign keys: none is PGRST200, two PGRST201, a hint or a key column picks one, a unique key is one-to-one', () => {
  const fake = fakeOf();
  let res = request(fake, 'GET', '/rest/v1/notes?select=id,profiles(full_name)', { token: SERVICE });
  assert.equal(res.status, 300);
  assert.equal(res.body.code, 'PGRST201');
  res = request(fake, 'GET', '/rest/v1/profiles?select=id,tags(label)', { token: SERVICE });
  assert.equal(res.body.code, 'PGRST200');
  res = request(fake, 'GET', '/rest/v1/notes?select=id,owner:profiles!notes_owner_id_fkey(full_name),editor:editor_id(full_name)', { token: SERVICE });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, [{ id: N1, owner: { full_name: 'Planted' }, editor: { full_name: 'Planted' } }]);
  res = request(fake, 'GET', '/rest/v1/notes?select=id,tags(label)', { token: SERVICE });
  assert.deepEqual(res.body, [{ id: N1, tags: { label: 'first' } }]);
  res = request(fake, 'GET', '/rest/v1/profiles?select=id,notes!notes_owner_id_fkey(count)', { token: SERVICE });
  assert.equal(res.status, 200);
  const schema = planted();
  assert.equal(resolveEmbed(schema, 'notes', { name: 'owner_id' }).table, 'profiles');
  assert.equal(resolveEmbed(schema, 'profiles', { name: 'notes', hint: 'editor_id' }).fk.name, 'notes_editor_id_fkey');
});

test('a computed field (a function of the row) reads as a column, but is not one to write', () => {
  const fake = fakeOf();
  assert.ok(computedField(planted(), 'notes', 'note_label'));
  assert.equal(computedField(planted(), 'profiles', 'note_label'), null);
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,note_label&order=note_label', { token: SERVICE }).status, 200);
  assert.equal(request(fake, 'POST', '/rest/v1/notes', { token: SERVICE, body: { note_label: 'x' } }).body.code, 'PGRST204');
});

test("a computed field is worked out by the fixture's `computed`, as the database does, for a select that names it", () => {
  const fake = createFake({
    fixtures: [{ ...fixture(), computed: { notes: { note_label: (row, ctx) => `${row.body} for ${ctx.uid ?? 'nobody'}` } } }],
    strict: holdToSchema(planted()),
  });
  // The planted tables have no row security of their own: read them as the service role (no user).
  const token = SERVICE;
  let res = request(fake, 'GET', '/rest/v1/notes?select=id,note_label', { token });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, [{ id: N1, note_label: `hello for nobody` }]);
  // Aliased, and through an embed.
  res = request(fake, 'GET', `/rest/v1/profiles?select=id,notes!notes_owner_id_fkey(label:note_label)&id=eq.${P1}`, { token });
  assert.deepEqual(res.body, [{ id: P1, notes: [{ label: `hello for nobody` }] }]);
  // `*` is the table's own columns only.
  res = request(fake, 'GET', '/rest/v1/notes?select=*', { token });
  assert.equal(Object.hasOwn(res.body[0], 'note_label'), false);
  // With no `computed` for it, the field reads as null.
  assert.deepEqual(request(fakeOf(), 'GET', '/rest/v1/notes?select=note_label', { token: SERVICE }).body, [{ note_label: null }]);
  // Two fixtures may not both work one out.
  assert.throws(
    () => createFake({ fixtures: [{ name: 'a', computed: { notes: { note_label: () => 1 } } }, { name: 'b', computed: { notes: { note_label: () => 2 } } }] }),
    /computed field notes.note_label is already defined by a/,
  );
});

// ---------- Functions ----------

test('an unknown function is PGRST202, as are argument names no version takes; the role must be allowed to execute', () => {
  const fake = fakeOf();
  const token = signedIn(fake);
  let res = request(fake, 'POST', '/rest/v1/rpc/no_such_fn', { token, body: {} });
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PGRST202');
  res = request(fake, 'POST', '/rest/v1/rpc/count_notes', { token, body: { owner: P1 } });
  assert.equal(res.body.code, 'PGRST202');
  assert.match(res.body.hint, /count_notes\(p_owner, p_done\)/);
  res = request(fake, 'POST', '/rest/v1/rpc/count_notes', { token, body: { p_done: true } });
  assert.equal(res.body.code, 'PGRST202');
  assert.equal(request(fake, 'POST', '/rest/v1/rpc/count_notes', { token, body: { p_owner: P1 } }).status, 200);
  res = request(fake, 'POST', '/rest/v1/rpc/secret', { token, body: {} });
  assert.equal(res.status, 403);
  assert.equal(res.body.code, '42501');
  res = request(fake, 'POST', '/rest/v1/rpc/count_notes', { body: { p_owner: P1 } });
  assert.equal(res.status, 401);
  assert.equal(request(fake, 'POST', '/rest/v1/rpc/secret', { token: SERVICE, body: {} }).status, 200);
  assert.throws(() => matchFunction(planted(), 'count_notes', ['p_owner', 'p_x']), (e) => e.body.code === 'PGRST202');
  // The service role is held to its grants too: the migrations revoke some functions from it.
  res = request(fake, 'POST', '/rest/v1/rpc/mine_only', { token: SERVICE, body: {} });
  assert.equal(res.status, 403);
  assert.equal(res.body.message, 'permission denied for function mine_only');
  assert.equal(request(fake, 'POST', '/rest/v1/rpc/mine_only', { token, body: {} }).status, 200);
  // privileges: 'none' holds no role to its grants.
  assert.equal(request(fakeOf({ privileges: 'none' }), 'POST', '/rest/v1/rpc/mine_only', { token: SERVICE, body: {} }).status, 200);
});

test("what a call reads of a function's rows must be columns the function returns", () => {
  const fake = fakeOf();
  const token = signedIn(fake);
  for (const query of ['select=id,nope', 'select=id&nope=eq.1', 'select=id&order=nope.desc', 'or=(body.eq.x,nope.eq.y)']) {
    const res = request(fake, 'POST', `/rest/v1/rpc/note_rows?${query}`, { token, body: {} });
    assert.equal(res.status, 400, query);
    assert.equal(res.body.code, '42703', query);
    assert.equal(res.body.message, 'column note_rows.nope does not exist', query);
  }
  const res = request(fake, 'POST', '/rest/v1/rpc/note_rows?select=id,body&body=eq.hello&order=id', { token, body: {} });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, [{ id: N1, body: 'hello' }]);
  // A function that answers one value has no columns to hold a select to.
  assert.equal(request(fake, 'POST', '/rest/v1/rpc/count_notes?select=whatever', { token, body: { p_owner: P1 } }).status, 200);
});

// ---------- Privileges ----------

test("privileges: 'execute' (the default) leaves tables to row security; 'read' and 'all' hold the role to its columns", () => {
  let fake = fakeOf();
  let token = signedIn(fake);
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,body', { token }).status, 200);
  fake = fakeOf({ privileges: 'read' });
  token = signedIn(fake);
  let res = request(fake, 'GET', '/rest/v1/notes?select=id,body', { token });
  assert.equal(res.status, 403);
  assert.equal(res.body.message, 'permission denied for table notes');
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,done&body=eq.x', { token }).status, 403);
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,done', { token }).status, 200);
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id', {}).status, 401);
  // 'read' leaves writes to row security.
  assert.match(request(fake, 'POST', '/rest/v1/notes', { token, body: { owner_id: P1 } }).body.message, /row-level security/);
  fake = fakeOf({ privileges: 'all' });
  token = signedIn(fake);
  res = request(fake, 'POST', '/rest/v1/notes', { token, body: { owner_id: P1 } });
  assert.equal(res.body.message, 'permission denied for table notes');
  assert.match(request(fake, 'POST', '/rest/v1/notes', { token, body: { body: 'x', done: true } }).body.message, /row-level security/);
  assert.equal(request(fake, 'PATCH', `/rest/v1/notes?id=eq.${N1}`, { token, body: { body: 'x' } }).body.message, 'permission denied for table notes');
  assert.equal(request(fake, 'DELETE', `/rest/v1/notes?id=eq.${N1}`, { token }).body.message, 'permission denied for table notes');
  assert.throws(() => holdToSchema(planted(), { privileges: 'some' }), /privileges is one of/);
  // The service role is held to its grants as well.
  const schema = planted();
  schema.tables.notes.privileges.service_role = { select: ['id'], insert: false, update: false, delete: false };
  fake = createFake({ fixtures: [fixture()], strict: holdToSchema(schema, { privileges: 'all' }) });
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id', { token: SERVICE }).status, 200);
  res = request(fake, 'GET', '/rest/v1/notes?select=id,body', { token: SERVICE });
  assert.equal(res.status, 403);
  assert.equal(res.body.message, 'permission denied for table notes');
  assert.equal(request(fake, 'DELETE', `/rest/v1/notes?id=eq.${N1}`, { token: SERVICE }).status, 403);
});

// ---------- Rows ----------

test("the fixtures' rows must fit the schema, and get its columns in its order with its defaults", () => {
  assert.throws(() => fakeOf({}, { ghosts: [{ id: 'x' }] }), /rows for public\.ghosts, which the database does not have/);
  assert.throws(() => fakeOf({}, { notes: [{ id: N1, nope: 1 }] }), /a notes row \(a1a10000-0000-4000-8000-000000000101\) has a column nope, which public\.notes does not have/);
  assert.deepEqual(checkFixtureRows(planted(), { 'auth.users': [{ id: P1, password: 'x' }] }), []);
  const fake = fakeOf();
  const [row] = fake.db.rows('notes');
  assert.deepEqual(Object.keys(row), ['id', 'owner_id', 'editor_id', 'body', 'done', 'words', 'created_at']);
  assert.equal(row.done, false);
  assert.equal(row.created_at, fake.now.toISOString());
  const made = fake.db.withDefaults('notes', { body: 'x' }, { uid: P1 });
  assert.match(made.id, /^[0-9a-f-]{36}$/);
  assert.equal(made.words, null);
});

// ---------- Storage ----------

test('storage: a bucket the database does not have is "Bucket not found"; calls the fake does not model are refused and noted', () => {
  const fake = fakeOf();
  const token = signedIn(fake);
  let res = request(fake, 'POST', '/storage/v1/object/sign/nope/a.png', { token, body: { expiresIn: 60 } });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Bucket not found');
  res = request(fake, 'POST', '/storage/v1/object/sign/photos/a.png', { token, body: { expiresIn: 60 } });
  assert.equal(res.status, 200);
  res = request(fake, 'POST', '/storage/v1/object/move', { token, body: { bucketId: 'photos', sourceKey: 'a.png', destinationKey: 'b.png' } });
  assert.equal(res.status, 400);
  assert.ok(fake.notes.some((n) => n.kind === 'storage' && /not modelled/.test(n.detail)));
  assert.deepEqual(storageBucket('object/photos/a.png'), { bucket: 'photos' });
  assert.deepEqual(storageBucket('render/image/authenticated/photos/a.png'), { bucket: 'photos' });
  assert.deepEqual(storageBucket('object/upload/sign/photos/a.png'), { unsupported: true });
  assert.throws(
    () => createFake({ fixtures: [{ ...fixture(), storage: { 'nope/a.png': { body: 'x' } } }], strict: holdToSchema(planted()) }),
    /a stored file nope\/a\.png, in a bucket the database does not have/,
  );
});

// ---------- Hooks ----------

test("a test's own hook still answers first: missingColumns makes a column the schema has 42703", () => {
  const fake = createFake({ fixtures: [fixture()], hooks: missingColumns('notes', ['body']), strict: holdToSchema(planted()) });
  const res = request(fake, 'GET', '/rest/v1/notes?select=id,body', { token: SERVICE });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, '42703');
  assert.equal(res.body.message, 'column notes.body does not exist');
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,done', { token: SERVICE }).status, 200);
  // And the schema still answers what the hook lets through.
  assert.equal(request(fake, 'GET', '/rest/v1/notes?select=id,nope', { token: SERVICE }).body.code, '42703');
});

// ---------- schema.json ----------

test('schema.json made from other migrations is refused until node e2e/tools/schema.mjs writes it again', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'strict-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const migrations = join(dir, 'migrations');
  const file = join(dir, 'schema.json');
  mkdirSync(migrations);
  writeFileSync(join(migrations, '20260101000000_first.sql'), 'create table a (id uuid primary key);\n');
  assert.equal(loadSchema({ file, migrations }), null, 'no schema.json: the fake is not held to one');
  const schema = { ...planted(), migrations: migrationsDigest(migrations) };
  writeFileSync(file, JSON.stringify(schema));
  assert.deepEqual(Object.keys(loadSchema({ file, migrations }).tables), ['profiles', 'notes', 'tags', 'logs']);
  writeFileSync(join(migrations, '20260102000000_second.sql'), 'alter table a add column b text;\n');
  assert.throws(() => loadSchema({ file, migrations }), (e) => e instanceof StaleSchema && /run node e2e\/tools\/schema\.mjs/.test(e.message));
  assert.ok(loadSchema({ file, migrations, check: false }), 'check: false reads it all the same');
  writeFileSync(file, JSON.stringify({ ...schema, migrations: migrationsDigest(migrations) }));
  assert.ok(loadSchema({ file, migrations }));
});

// ---------- The real schema ----------

const real = existsSync(SCHEMA_FILE);
test('the real schema: the base fixtures fit it, and what it does not have is refused', { skip: !real && 'no e2e/fake/schema.json: run node e2e/tools/schema.mjs' }, async () => {
  const schema = loadSchema();
  const fake = createFake({ fixtures: await loadFixtures(['base']), strict: holdToSchema(schema) });
  const token = fake.auth.savedLogin(ids.thandi).access_token;
  assert.equal(request(fake, 'GET', `/rest/v1/profiles?select=id,full_name&id=eq.${ids.thandi}`, { token }).status, 200);
  let res = request(fake, 'GET', '/rest/v1/profiles?select=id,planted_column', { token });
  assert.equal(res.body.code, '42703');
  assert.equal(res.body.message, 'column profiles.planted_column does not exist');
  res = request(fake, 'POST', '/rest/v1/rpc/planted_function', { token, body: {} });
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PGRST202');
  res = request(fake, 'PATCH', `/rest/v1/profiles?id=eq.${ids.thandi}`, { token, body: { planted_column: 1 } });
  assert.equal(res.body.code, 'PGRST204');
  assert.equal(request(fake, 'GET', '/rest/v1/planted_table?select=*', { token }).body.code, 'PGRST205');
  // clients.app_status, public.app_status(public.clients): worked out for the client's own trainer.
  res = request(fake, 'GET', `/rest/v1/clients?select=id,app_status&id=in.(${ids.linkSipho},${ids.linkPieter})&order=id`, { token });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, [
    { id: ids.linkSipho, app_status: 'joined' },
    { id: ids.linkPieter, app_status: 'not_on_app' },
  ]);
});
