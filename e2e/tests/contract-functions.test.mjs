// Part 2 of e2e/tools/contract.mjs, the fixtures' functions against the real ones: the pieces on their own, and
// one run on the database harness (supabase/tests/run.mjs) with planted handlers.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { SCHEMA_FILE, loadSchema } from '../fake/strict.mjs';
import * as baseModule from '../fixtures/base.mjs';
import {
  applyKnown,
  callFrame,
  callSql,
  checkFunctions,
  compareShapes,
  emptiness,
  KNOWN,
  mergeItems,
  misfit,
  planFunctionCalls,
  RPC_CALLS,
  shiftFixtures,
  stringKind,
} from '../tools/contract.mjs';
import { findPostgres } from '../../supabase/tests/run.mjs';

const U1 = 'a1a10000-0000-4000-8000-000000000001';
const U2 = 'a1a10000-0000-4000-8000-000000000002';

// ---------- Comparing two answers ----------

test('stringKind reads a uuid, a date, a timestamp and a time of day; anything else is text', () => {
  assert.equal(stringKind(U1), 'uuid');
  assert.equal(stringKind('2026-11-16'), 'date');
  assert.equal(stringKind('2026-11-16T07:00:00.000Z'), 'timestamp');
  assert.equal(stringKind('2026-11-16 07:00:00+00'), 'timestamp');
  assert.equal(stringKind('2026-11-16T07:00:00+02:00'), 'timestamp');
  assert.equal(stringKind('07:00'), 'time');
  assert.equal(stringKind('07:00:00.5'), 'time');
  assert.equal(stringKind('Thandi'), 'text');
  assert.equal(stringKind('2026-11'), 'text');
});

test('mergeItems makes one value of a list: objects key by key, the first value that is not null of each', () => {
  assert.equal(typeof mergeItems([]), 'symbol');
  assert.equal(typeof mergeItems([null, undefined]), 'symbol');
  assert.deepEqual(mergeItems([null, { a: 1, b: null }, { b: 2, c: 'x' }]), { a: 1, b: 2, c: 'x' });
  assert.deepEqual(mergeItems([{ o: { x: 1 } }, { o: { y: 2 } }]), { o: { x: 1, y: 2 } });
  assert.deepEqual(mergeItems([{ l: [1] }, { l: [2] }]), { l: [1, 2] });
  assert.equal(mergeItems([null, 'a', 'b']), 'a');
});

test('compareShapes: the same keys, each of the same JSON type; null goes with anything, an empty list with any list', () => {
  assert.deepEqual(compareShapes({ a: 1, b: 'x', c: [1] }, { a: 2, b: 'y', c: [3, 4] }), []);
  assert.deepEqual(compareShapes({ a: 1, b: null }, { a: null, b: { z: 1 } }), []);
  assert.deepEqual(compareShapes({ l: [] }, { l: [{ a: 1 }] }), []);
  assert.deepEqual(compareShapes(null, 5), []);
  assert.deepEqual(compareShapes({ a: 1, b: 2 }, { a: 1, c: 3 }), ['$: the fake leaves out b', '$: the fake adds c, which the database does not answer']);
  assert.deepEqual(compareShapes({ a: '1' }, { a: 1 }), ['$.a: the database answers a string ("1"), the fake a number (1)']);
  assert.deepEqual(compareShapes([{ a: { b: true } }], [{ a: { b: 'yes' } }]), ['$[].a.b: the database answers a boolean (true), the fake a string ("yes")']);
  // Strings: a uuid and a date differ; text goes with any form.
  assert.deepEqual(compareShapes({ id: U1 }, { id: '2026-11-16' }), [`$.id: the database answers a uuid ("${U1}"), the fake a date ("2026-11-16")`]);
  assert.deepEqual(compareShapes({ id: U1 }, { id: 'trainer' }), []);
  // Lists compare their items merged; an object keyed by ids or dates compares its values.
  assert.deepEqual(compareShapes([{ a: 1 }, { b: 2 }], [{ a: 1, b: 2 }]), []);
  assert.deepEqual(compareShapes({ [U1]: { n: 1 } }, { [U2]: { n: 'x' } }), ['${}.n: the database answers a number (1), the fake a string ("x")']);
  assert.deepEqual(compareShapes({ a: 1 }, [1]), ['$: the database answers an object (a), the fake an array']);
});

test('emptiness names an answer with nothing in it: no rows, or null', () => {
  assert.equal(emptiness([]), 'no rows');
  assert.equal(emptiness(null), 'nothing (null)');
  assert.equal(emptiness(undefined), 'nothing (null)');
  assert.equal(emptiness([null]), null);
  assert.equal(emptiness({}), null);
  assert.equal(emptiness(0), null);
  assert.equal(emptiness(''), null);
});

// ---------- The fixtures, moved in time ----------

test('shiftFixtures moves timestamps by the time given and dates by whole days, by the columns’ types', () => {
  const schema = {
    tables: {
      plans: { columns: { id: { type: 'uuid' }, starts_on: { type: 'date' }, at: { type: 'timestamp with time zone' }, days: { type: 'date[]' }, label: { type: 'text' } } },
    },
  };
  const mods = [
    { __name: 'base', tables: { plans: [{ id: U1, starts_on: '2026-11-16', at: '2026-11-16T07:00:00.000Z', days: ['2026-11-17'], label: '2026-11-16' }], 'auth.users': [{ id: U1, created_at: '2026-11-01T00:00:00Z' }] } },
    { name: 'empty' },
  ];
  const week = 7 * 86_400_000;
  const [base, empty] = shiftFixtures(mods, schema, 3 * week, 21);
  assert.deepEqual(base.tables.plans[0], { id: U1, starts_on: '2026-12-07', at: '2026-12-07T07:00:00.000Z', days: ['2026-12-08'], label: '2026-11-16' });
  assert.equal(base.tables['auth.users'][0].created_at, '2026-11-22T00:00:00.000Z');
  assert.equal(new Date(`${base.tables.plans[0].starts_on}T00:00:00Z`).getUTCDay(), 1, 'a Monday stays a Monday');
  assert.equal(base.__name, 'base');
  assert.deepEqual(empty, { name: 'empty' });
  assert.equal(mods[0].tables.plans[0].starts_on, '2026-11-16', 'the modules themselves are left as they were');
});

test('misfit says why a value cannot go in a column of its type', () => {
  assert.equal(misfit(null, { type: 'uuid' }), null);
  assert.equal(misfit(U1, { type: 'uuid' }), null);
  assert.equal(misfit('trainer', { type: 'uuid' }), 'is not a uuid (the column is uuid)');
  assert.equal(misfit('2026-11-16', { type: 'date' }), null);
  assert.equal(misfit('16/11/2026', { type: 'date' }), 'is not a date (the column is date)');
  assert.equal(misfit('soon', { type: 'timestamp with time zone' }), 'is not a timestamp (the column is timestamp with time zone)');
  assert.equal(misfit('07:30', { type: 'time without time zone' }), null);
  assert.equal(misfit('half past', { type: 'time without time zone' }), 'is not a time of day (the column is time without time zone)');
  assert.equal(misfit('yes', { type: 'boolean' }), 'is not true or false (the column is boolean)');
  assert.equal(misfit(3, { type: 'integer' }), null);
  assert.equal(misfit(1.5, { type: 'integer' }), 'is not a whole number (the column is integer)');
  assert.equal(misfit('1.5', { type: 'numeric(10,2)' }), null);
  assert.equal(misfit('many', { type: 'numeric' }), 'is not a number (the column is numeric)');
  assert.equal(misfit([U1, 'x'], { type: 'uuid[]' }), 'has "x", which is not a uuid (the column is uuid)');
  assert.equal(misfit('x', { type: 'uuid[]' }), 'is not a list (the column is uuid[])');
  assert.equal(misfit('gym', { type: 'equipment', enum: ['gym', 'home'] }), null);
  assert.equal(misfit('none', { type: 'equipment', enum: ['gym', 'home'] }), 'is not one of gym, home');
});

// ---------- SQL ----------

const overload = (args, returns) => ({ args: args.map(([name, type]) => ({ name, type })), returns: { set: false, columns: null, ...returns } });

test('callSql calls the function by its argument names, cast to their types, and answers as PostgREST would', () => {
  const scalar = callSql('count_notes', overload([['p_owner', 'uuid']], { type: 'integer' }), { p_owner: U1 });
  assert.match(scalar, /^select to_json\(public\."count_notes"\("p_owner" => a\."p_owner"\)\) from json_to_record\(\$c\$\{"p_owner":"a1a1[^$]*\}\$c\$::json\) as a\("p_owner" uuid\)$/);
  assert.equal(callSql('now_please', overload([], { type: 'text' }), {}), 'select to_json(public."now_please"()) from (select 1) as a');
  assert.equal(callSql('touch', overload([], { type: 'void' }), {}), 'select to_json(public."touch"()::text) from (select 1) as a');
  assert.equal(callSql('ids', overload([], { type: 'uuid', set: true }), {}), `select coalesce(json_agg(r), '[]'::json) from (select 1) as a, lateral public."ids"() as r`);
  // A function with columns answers objects, even with one column.
  assert.equal(
    callSql('rows', overload([], { type: 'record', set: true, columns: [{ name: 'id' }] }), {}),
    `select coalesce(json_agg(x), '[]'::json) from (select r.* from (select 1) as a, lateral public."rows"() as r) as x`,
  );
  assert.equal(callSql('one', overload([], { type: 'record', columns: [{ name: 'id' }] }), {}), 'select to_json(x) from (select r.* from (select 1) as a, lateral public."one"() as r) as x');
  // An argument's text with $c$ in it gets a longer quote.
  assert.match(callSql('say', overload([['p_text', 'text']], { type: 'text' }), { p_text: 'a $c$ b' }), /\$cc\$\{"p_text":"a \$c\$ b"\}\$cc\$/);
});

// ---------- Planning the calls ----------

test('planFunctionCalls: the calls by set of fixtures, and handlers or calls with nothing to compare', () => {
  const sig = [{ args: [], returns: { type: 'integer', set: false, columns: null } }];
  const schema = { functions: { a: sig, b: sig, c: sig, d: sig } };
  const mods = [
    { __name: 'base', rpc: { a: () => 1, ghost: () => 1, d: () => 1 } },
    { __name: 'area', rpc: { b: () => 2, a: () => 3 }, contract: { b: [{ as: 'thandi', args: {} }, { as: null, args: {}, with: 'more' }] } },
  ];
  const { problems, sets } = planFunctionCalls(mods, schema, { a: [{ as: 'thandi', args: {} }], c: [{ as: null, args: {} }] });
  assert.deepEqual(problems, [
    { file: 'e2e/fixtures/base.mjs', what: 'rpc ghost: the fixture answers a function the database does not have' },
    { file: 'e2e/fixtures/base.mjs', what: "rpc d: no call to compare with the database (add one to RPC_CALLS in e2e/tools/contract.mjs or to the fixture's contract export)" },
    { file: 'e2e/tools/contract.mjs', what: 'RPC_CALLS has calls of c, which no fixture answers' },
  ]);
  assert.deepEqual([...sets.keys()], ['base', 'base+area', 'base+area+more']);
  // A function the base fixture answers runs with base alone, whoever else answers it too.
  assert.deepEqual(sets.get('base').map((x) => [x.fn, x.fixture, x.call.from]), [['a', 'base', 'RPC_CALLS']]);
  assert.deepEqual(sets.get('base+area').map((x) => [x.fn, x.fixture, x.call.from]), [['b', 'area', 'area.mjs contract']]);
  assert.deepEqual(sets.get('base+area+more').map((x) => x.fn), ['b']);
});

const fnsBySet = (r) => new Map([...r.sets].map(([k, list]) => [k, list.map((x) => x.fn)]));

test('planFunctionCalls: calls answeredBy a fixture that is not there yet wait; once it is there they must be answered', () => {
  const sig = [{ args: [], returns: { type: 'integer', set: false, columns: null } }];
  const calls = { later: [{ as: 'thandi', args: {}, answeredBy: 'area' }], typo: [{ as: 'thandi', args: {}, answeredBy: 'base' }] };
  let r = planFunctionCalls([{ __name: 'base', rpc: {} }], { functions: { later: sig } }, calls);
  assert.deepEqual(r.waiting, [{ fn: 'later', fixture: 'area' }]);
  assert.deepEqual(r.problems, [{ file: 'e2e/tools/contract.mjs', what: 'RPC_CALLS has calls of typo, which no fixture answers' }]);
  // The fixture has come, and answers it: compared with it.
  r = planFunctionCalls([{ __name: 'base', rpc: {} }, { __name: 'area', rpc: { later: () => 1 } }], { functions: { later: sig } }, { later: calls.later });
  assert.deepEqual(r.waiting, []);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(fnsBySet(r).get('base+area'), ['later']);
  // The fixture has come but does not answer it.
  r = planFunctionCalls([{ __name: 'base', rpc: {} }, { __name: 'area', rpc: {} }], { functions: { later: sig } }, { later: calls.later });
  assert.deepEqual(r.problems, [{ file: 'e2e/tools/contract.mjs', what: 'RPC_CALLS has calls of later, which no fixture answers' }]);
});

test('RPC_CALLS and KNOWN are well formed: each call as a person of the base fixture (or signed out), each known difference with its reason', () => {
  for (const [fn, list] of Object.entries(RPC_CALLS)) {
    assert.ok(Array.isArray(list) && list.length, fn);
    for (const c of list) {
      assert.ok(c.as === null || c.as in baseModule.ids || /^[0-9a-f-]{36}$/.test(c.as), `${fn} as ${c.as}`);
      assert.ok(typeof c.args === 'function' || (c.args && typeof c.args === 'object'), `${fn} args`);
    }
  }
  for (const k of KNOWN) {
    assert.equal(typeof k.match, 'string');
    assert.ok(k.why.length > 10, k.match);
  }
});

test('applyKnown sets aside what KNOWN lists, and fails an entry that no longer happens', () => {
  const known = [{ match: 'rpc x as thandi', why: 'the fake answers x as y' }, { match: 'rpc gone as', why: 'fixed since' }];
  const problems = [
    { file: 'e2e/fixtures/base.mjs', what: 'rpc x as thandi: $: the fake leaves out y' },
    { file: 'e2e/fixtures/base.mjs', what: 'rpc z as signed out: $: the fake adds q' },
  ];
  const { rest, known: matched } = applyKnown(problems, known);
  assert.deepEqual(matched, [{ ...problems[0], why: 'the fake answers x as y' }]);
  assert.deepEqual(rest, [problems[1], { file: 'e2e/tools/contract.mjs', what: 'KNOWN lists "rpc gone as", which no longer happens: take the entry out' }]);
});

test("callFrame writes a call's dates at the fixtures' clock, and today() at the database's", () => {
  const clock = Date.parse('2026-11-16T07:00:00.000Z'); // a Monday, 09:00 in Johannesburg
  const db = Date.parse('2026-11-12T22:30:00.000Z'); // a Friday, 00:30 there
  const f = callFrame(clock, { ids: { thandi: U1 } }, db);
  assert.equal(f.ids.thandi, U1);
  assert.equal(f.now, '2026-11-16T07:00:00.000Z');
  assert.equal(f.day(), '2026-11-16');
  assert.equal(f.day(-1), '2026-11-15');
  assert.equal(f.at(1, '09:30'), '2026-11-17T07:30:00.000Z');
  assert.equal(f.at('2026-12-01', '00:00'), '2026-11-30T22:00:00.000Z');
  assert.equal(f.next(1), '2026-11-16');
  assert.equal(f.next(1, 1), '2026-11-23');
  assert.equal(f.next(7), '2026-11-22');
  assert.equal(f.today(), '2026-11-13');
  assert.equal(f.today(-1), '2026-11-12');
  assert.equal(f.dbNow, '2026-11-12T22:30:00.000Z');
  assert.equal(callFrame(clock).today(), '2026-11-16');
});

// ---------- On the database ----------

let postgres = null;
try {
  postgres = findPostgres();
} catch {
  // skipped below
}
const skipDatabase = !existsSync(SCHEMA_FILE) ? 'no e2e/fake/schema.json: run node e2e/tools/schema.mjs' : !postgres && 'needs PostgreSQL 16 (supabase/tests/run.mjs)';

test('checkFunctions runs each call on the real function and on the fake, and names a difference in shape', { skip: skipDatabase, timeout: 300_000 }, async () => {
  const schema = loadSchema();
  const rpc = {
    current_terms_version: () => 42,
    has_coach_access: () => true,
    // Thandi has blocked nobody in the base fixture: the database answers no rows.
    my_blocks: () => [{ blocked_id: baseModule.ids.sipho, name: 'Sipho', avatar_url: null, created_at: '2026-11-01T00:00:00.000Z' }],
    my_notices: () => [],
  };
  const modules = [{ ...baseModule, __name: 'base', contract: undefined, rpc }];
  const calls = {
    current_terms_version: [{ as: null, args: {} }],
    has_coach_access: [{ as: 'thandi', args: {} }],
    my_blocks: [{ as: 'thandi', args: {} }],
    my_notices: [{ as: 'thandi', args: {} }],
  };
  const lines = [];
  const problems = await checkFunctions(schema, { modules, calls, log: (s) => lines.push(s), verbose: true });
  const found = problems.filter((p) => p.what.startsWith('rpc '));
  assert.equal(found.length, 2, JSON.stringify(found));
  assert.equal(found[0].file, 'e2e/fixtures/base.mjs');
  assert.match(found[0].what, /^rpc current_terms_version as signed out: \$: the database answers a string \("[^"]+"\), the fake a number \(42\)$/);
  assert.equal(found[1].what, 'rpc my_blocks as thandi: the database answers no rows, the fake 1 row');
  assert.ok(lines.some((l) => /^ {2}ok {2}rpc has_coach_access as thandi$/.test(l)), lines.join('\n'));
  assert.ok(lines.includes('  ok  rpc my_notices as thandi (nothing to compare: both answer no rows)'), lines.join('\n'));
  assert.ok(lines.some((l) => /^functions: 2 answers alike \(1 of them with nothing to compare.*\), 0 refused alike, 2 differ/.test(l)), lines.join('\n'));
});
