// Fixtures: a primary key, RPC, Edge Function or stored file defined twice across fixture modules fails, between
// any two files of e2e/fixtures and not only between the base and one area's file; each file's row ids share one
// prefix no other file uses; the base fixtures name only tables and functions the migrations have, with the ids of
// their own prefix.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrationSchema } from '../fake/migrations.mjs';
import { createFake, loadFixtures, mergeFixtures } from '../fake/server.mjs';
import { REPO } from '../lib/paths.mjs';

const schema = migrationSchema();

// Every fixture file of a folder (top level only: base/ holds the base's database functions, which base.mjs
// spreads into its own rpc, and ids.mjs makes ids), loaded as a screen state loads them.
async function fixtureFiles(dir) {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.mjs') && f !== 'ids.mjs')
    .sort();
  return loadFixtures(files.map((f) => join(dir, f)));
}

// A screen state loads the base and its own area's file only, so two area files (from packages of one train) are
// never merged at run time: the same RPC, row, Edge Function or stored file in both would pass every sweep while
// their two handlers disagree. Merging every file at once catches it.
test('no two fixture files define the same row, RPC, Edge Function or stored file', async () => {
  const mods = await fixtureFiles(join(REPO, 'e2e', 'fixtures'));
  assert.ok(mods.some((m) => m.name === 'base'), 'the base fixtures are among the files');
  assert.doesNotThrow(() => mergeFixtures(mods, { schema }));
});

test('a duplicate between two area files fails, though no state loads both', async () => {
  const root = mkdtempSync(join(tmpdir(), 'e2e-fixtures-'));
  // One folder per case: a module is imported once per path.
  const plant = (files) => {
    const dir = mkdtempSync(join(root, 'case-'));
    writeFileSync(join(dir, 'ids.mjs'), 'export const fixtureId = () => null;\n');
    for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), `export const name = '${file.replace(/\.mjs$/, '')}';\n${text}`);
    return dir;
  };
  const merged = async (dir) => mergeFixtures(await fixtureFiles(dir), { schema });
  const row = "export const tables = { posts: [{ id: 'c0a10000-0000-4000-8000-000000000001' }] };\n";
  try {
    await assert.rejects(
      merged(plant({ 'client-home.mjs': 'export const rpc = { my_chats: () => [{}] };\n', 'coach-clients.mjs': 'export const rpc = { my_chats: () => [] };\n' })),
      /coach-clients: RPC my_chats is already defined by client-home/,
    );
    await assert.rejects(merged(plant({ 'client-home.mjs': row, 'coach-clients.mjs': row })), /coach-clients: posts row c0a10000-0000-4000-8000-000000000001 is already in client-home/);
    await assert.rejects(
      merged(plant({ 'client-home.mjs': "export const functions = { 'turn-credentials': () => ({}) };\n", 'coach-clients.mjs': "export const functions = { 'turn-credentials': () => ({}) };\n" })),
      /coach-clients: function turn-credentials is already defined by client-home/,
    );
    await assert.rejects(
      merged(plant({ 'client-home.mjs': "export const storage = { 'posts/x.png': { body: 'x' } };\n", 'coach-clients.mjs': "export const storage = { 'posts/x.png': { body: 'y' } };\n" })),
      /coach-clients: stored file posts\/x.png is already in client-home/,
    );
    await assert.doesNotReject(merged(plant({ 'client-home.mjs': row, 'coach-clients.mjs': 'export const rpc = { my_chats: () => [] };\n' })));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The prefixes of a fixture's row ids (the id column), so a reviewer can tell where a row came from (rule 9).
function idPrefixes(mod) {
  const out = new Set();
  for (const rows of Object.values(mod.tables ?? {})) {
    for (const row of rows) if (typeof row.id === 'string' && /^[0-9a-f]{8}-/.test(row.id)) out.add(row.id.slice(0, 4));
  }
  return out;
}

// Each file's prefix, and what breaks the rule: a file with two prefixes, or a prefix two files use.
function prefixOwners(mods) {
  const owner = new Map();
  const problems = [];
  for (const mod of mods) {
    const prefixes = [...idPrefixes(mod)];
    if (prefixes.length > 1) problems.push(`${mod.name}: row ids start with ${prefixes.join(', ')}; a fixture file uses one prefix`);
    for (const p of prefixes) {
      if (owner.has(p)) problems.push(`${mod.name}: the id prefix ${p} is already ${owner.get(p)}'s`);
      else owner.set(p, mod.name);
    }
  }
  return { owner, problems };
}

test('each fixture file makes its row ids with one prefix that no other file uses', async () => {
  const { owner, problems } = prefixOwners(await fixtureFiles(join(REPO, 'e2e', 'fixtures')));
  assert.deepEqual(problems, []);
  assert.equal(owner.get('ba5e'), 'base');
  assert.equal(owner.get('ca11'), 'call-ringing');
  const id = (p, n) => `${p}0000-0000-4000-8000-00000000000${n}`;
  const planted = [
    { name: 'coach-clients', tables: { posts: [{ id: id('c0a1', 1) }], post_likes: [{ post_id: id('ba5e', 1), user_id: id('ba5e', 2) }] } },
    { name: 'client-home', tables: { posts: [{ id: id('c0a1', 2) }, { id: id('c1a1', 1) }] } },
  ];
  assert.deepEqual(prefixOwners(planted).problems, [
    'client-home: row ids start with c0a1, c1a1; a fixture file uses one prefix',
    "client-home: the id prefix c0a1 is already coach-clients's",
  ]);
});

test('a row id defined twice fails, naming both fixtures', async () => {
  const [base] = await loadFixtures(['base']);
  const again = { name: 'coach-clients', tables: { clients: [{ ...base.tables.clients[0] }] } };
  assert.throws(() => mergeFixtures([base, again], { schema }), /coach-clients: clients row .* is already in base/);
  assert.throws(() => createFake({ fixtures: [base, again] }), /already in base/);
});

test('a composite primary key defined twice fails', () => {
  const a = { name: 'a', tables: { post_likes: [{ post_id: 'p1', user_id: 'u1' }] } };
  const b = { name: 'b', tables: { post_likes: [{ post_id: 'p1', user_id: 'u1' }] } };
  const c = { name: 'c', tables: { post_likes: [{ post_id: 'p1', user_id: 'u2' }] } };
  assert.throws(() => mergeFixtures([a, b], { schema }), /post_likes row p1, u1 is already in a/);
  assert.doesNotThrow(() => mergeFixtures([a, c], { schema }));
});

test('an RPC, a function or a stored file defined twice fails', () => {
  const one = { name: 'one', rpc: { my_chats: () => [] }, functions: { 'turn-credentials': () => ({}) }, storage: { 'posts/x.png': { body: 'x' } } };
  assert.throws(() => mergeFixtures([one, { name: 'two', rpc: { my_chats: () => [] } }]), /two: RPC my_chats is already defined by one/);
  assert.throws(() => mergeFixtures([one, { name: 'two', functions: { 'turn-credentials': () => ({}) } }]), /function turn-credentials is already defined by one/);
  assert.throws(() => mergeFixtures([one, { name: 'two', storage: { 'posts/x.png': { body: 'y' } } }]), /stored file posts\/x.png is already in one/);
});

test('the base fixtures name real tables and functions, and their ids start with ba5e', async () => {
  const [base] = await loadFixtures(['base']);
  const functions = new Set();
  const dir = join(REPO, 'supabase', 'migrations');
  for (const f of readdirSync(dir)) {
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/create (?:or replace )?function public\.([a-z_0-9]+)\s*\(/gi)) functions.add(m[1]);
  }
  for (const fn of Object.keys(base.rpc)) assert.ok(functions.has(fn), `base answers ${fn}, which no migration makes`);
  const privateTables = new Set();
  for (const f of readdirSync(dir)) {
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/create table (private\.[a-z_]+)/g)) privateTables.add(m[1]);
  }
  for (const [table, rows] of Object.entries(base.tables)) {
    if (table === 'auth.users') continue;
    assert.ok(schema.tables[table] || privateTables.has(table), `base has rows for ${table}, which no migration makes`);
    for (const row of rows) {
      for (const [col, value] of Object.entries(row)) {
        if (schema.tables[table]) assert.ok(col in schema.tables[table].columns, `${table}.${col} is not a column`);
        if ((col === 'id' || col.endsWith('_id')) && typeof value === 'string' && /^[0-9a-f]{8}-/.test(value)) {
          assert.ok(value.startsWith('ba5e'), `${table}.${col} ${value} does not start with ba5e`);
        }
      }
    }
  }
});

test('every database function the base answers runs for a signed-in trainer and client without throwing', async () => {
  const fake = createFake({ fixtures: await loadFixtures(['base']) });
  const reads = [
    ['thandi', 'clients_overview_v2', { p_today: '2026-11-16' }],
    ['thandi', 'money_totals', { p_from: '2026-11-01T00:00:00+02:00', p_to: '2026-12-01T00:00:00+02:00' }],
    ['thandi', 'session_totals', { p_from: '2026-11-01T00:00:00+02:00', p_to: '2026-12-01T00:00:00+02:00' }],
    ['thandi', 'booking_preview', { p_from: '2026-11-16', p_days: 7, p_minutes: 60 }],
    ['thandi', 'my_chats', { p_as: 'trainer' }],
    ['sipho', 'my_chats', { p_as: 'client' }],
    ['sipho', 'my_plan_v2', { p_from: '2026-11-16', p_to: '2026-11-22' }],
    ['sipho', 'my_sessions_v3', { range_start: '2026-11-01T00:00:00Z', range_end: '2026-12-01T00:00:00Z' }],
    ['sipho', 'trainer_week', { p_trainer: '' }],
    ['kagiso', 'list_trainers_v2', {}],
  ];
  const { ids } = await import('../fixtures/base.mjs');
  for (const [who, fn, args] of reads) {
    if (fn === 'trainer_week') args.p_trainer = ids.thandi;
    const res = fake.handle({
      method: 'POST',
      url: `/rest/v1/rpc/${fn}`,
      headers: { authorization: `Bearer ${fake.auth.savedLogin(ids[who]).access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
    assert.equal(res.status, 200, `${fn} for ${who}: ${res.body}`);
  }
  assert.deepEqual(fake.notes, []);
});
