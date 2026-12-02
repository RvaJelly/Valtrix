// Fixtures: a primary key, RPC, Edge Function or stored file defined twice across fixture modules fails; the base
// fixtures name only tables and functions the migrations have, with the ids of their own prefix.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrationSchema } from '../fake/migrations.mjs';
import { createFake, loadFixtures, mergeFixtures } from '../fake/server.mjs';
import { REPO } from '../lib/paths.mjs';

const schema = migrationSchema();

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
