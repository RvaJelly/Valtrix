// Part 2 of e2e/tools/contract.mjs, the fixtures' functions against the real ones: the pieces on their own, and
// one run on the database harness (supabase/tests/run.mjs) with planted handlers.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  knownLabel,
  knownMatches,
  machineOffset,
  mergeItems,
  misfit,
  moveMachineClock,
  planFunctionCalls,
  plantClockSql,
  refusalDifferences,
  RPC_CALLS,
  stringKind,
  writeSchemaFile,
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

// ---------- The machine's clock and the schema file ----------

test('machineOffset reads a move (+3d, -12h, +3d7h, +90m) or a time', () => {
  const now = Date.parse('2026-12-03T10:00:00.000Z');
  assert.equal(machineOffset('+3d', now), 3 * 86_400_000);
  assert.equal(machineOffset('-12h', now), -12 * 3_600_000);
  assert.equal(machineOffset('+3d7h', now), 3 * 86_400_000 + 7 * 3_600_000);
  assert.equal(machineOffset('+90m', now), 90 * 60_000);
  assert.equal(machineOffset('2026-12-25T09:00:00Z', now), Date.parse('2026-12-25T09:00:00Z') - now);
  assert.throws(() => machineOffset('soon', now), /--machine-clock is a time .* not soon/);
  assert.throws(() => machineOffset('3d', now), /not 3d/);
});

test('moveMachineClock moves new Date(), Date() and Date.now(), leaves a Date with a value as it is, and puts Date back', () => {
  const Real = Date;
  const before = Real.now();
  const back = moveMachineClock(5 * 86_400_000);
  try {
    assert.ok(Date.now() - before >= 5 * 86_400_000 && Date.now() - before < 5 * 86_400_000 + 60_000);
    assert.ok(new Date().getTime() - before >= 5 * 86_400_000);
    assert.ok(Math.abs(Real.parse(Date()) - Date.now()) < 2000, 'Date() reads the moved clock too');
    assert.equal(new Date('2026-11-16T07:00:00.000Z').toISOString(), '2026-11-16T07:00:00.000Z');
    assert.equal(new Date(2026, 0, 1).getFullYear(), 2026);
    assert.equal(Date.parse('2026-11-16T07:00:00.000Z'), 1_794_812_400_000);
    assert.ok(new Date() instanceof Date && new Date() instanceof Real);
  } finally {
    back();
  }
  assert.equal(Date, Real);
  assert.ok(Date.now() - before < 60_000);
});

test('writeSchemaFile puts the new file in place by renaming a file next to it, and leaves nothing else', () => {
  const dir = mkdtempSync(join(tmpdir(), 'contract-schema-'));
  try {
    const out = join(dir, 'schema.json');
    writeFileSync(out, '{"old": true}\n');
    const old = statSync(out).ino;
    writeSchemaFile('{"format": 1}\n', out);
    assert.equal(readFileSync(out, 'utf8'), '{"format": 1}\n');
    assert.notEqual(statSync(out).ino, old, 'a new file renamed over the old one, not the old one written over');
    assert.deepEqual(readdirSync(dir), ['schema.json']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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

test('RPC_CALLS and KNOWN are well formed: each call as a person of the base fixture (or signed out), each known difference one whole difference with its reason', () => {
  for (const [fn, list] of Object.entries(RPC_CALLS)) {
    assert.ok(Array.isArray(list) && list.length, fn);
    for (const c of list) {
      assert.ok(c.as === null || c.as in baseModule.ids || /^[0-9a-f-]{36}$/.test(c.as), `${fn} as ${c.as}`);
      assert.ok(typeof c.args === 'function' || (c.args && typeof c.args === 'object'), `${fn} args`);
    }
  }
  for (const k of KNOWN) {
    const label = knownLabel(k);
    assert.ok(typeof k.why === 'string' && k.why.length > 10, label);
    assert.ok(typeof k.difference === 'string' && k.difference.length > 10, label);
    if (k.table !== undefined) {
      // A seed value or row: of the base fixture, by its row id.
      assert.equal(k.file, 'e2e/fixtures/base.mjs', label);
      assert.ok(baseModule.tables[k.table]?.some((r) => r.id === k.row), `${label}: no ${k.table} row ${k.row} in base.mjs`);
      assert.equal(k.fn, undefined, label);
    } else {
      // An answer: a call RPC_CALLS makes, as the caller it names.
      assert.ok(RPC_CALLS[k.fn], label);
      assert.ok(RPC_CALLS[k.fn].some((c) => (c.as === null ? 'signed out' : c.as) === k.as), `${label}: RPC_CALLS has no call of ${k.fn} as ${k.as}`);
    }
  }
  const labels = KNOWN.map(knownLabel);
  assert.deepEqual(labels.filter((l, i) => labels.indexOf(l) !== i), [], 'each difference once');
});

test('applyKnown sets aside the difference each KNOWN entry is, and only that one', () => {
  const base = 'e2e/fixtures/base.mjs';
  const rpc = (fn, as, difference, more = {}) => ({ file: base, fn, as, args: {}, with: [], difference, what: `rpc ${fn} as ${as}: ${difference}`, ...more });
  const row = (row, difference, file = base) => ({ file, table: 'sessions', row, difference, what: `a sessions row (${row}) ${difference}` });
  const valueWhy = 'sessions.booked_by is a uuid';
  const known = [
    { fn: 'x', as: 'thandi', difference: '$: the fake leaves out y', why: 'the fake answers x as y' },
    { file: base, table: 'sessions', row: U1, difference: 'has booked_by "trainer", which is not a uuid', why: valueWhy },
    { fn: 'update_call', as: 'thandi', with: ['call-ringing'], args: { p_action: 'accept' }, difference: '$: the fake leaves out id', why: 'the call row' },
  ];
  const problems = [
    rpc('x', 'thandi', '$: the fake leaves out y'),
    rpc('x', 'sipho', '$: the fake leaves out y'), // another caller
    rpc('x', 'thandi', '$: the fake leaves out z'), // another difference of the same call
    row(U1, 'has booked_by "trainer", which is not a uuid'),
    row(U2, 'has booked_by "trainer", which is not a uuid'), // another row
    row(U1, 'has booked_by "trainer", which is not a uuid', 'e2e/fixtures/call-ringing.mjs'), // another fixture
    rpc('update_call', 'thandi', '$: the fake leaves out id', { args: { p_call: U1, p_action: 'accept' }, with: ['call-ringing'] }),
    rpc('update_call', 'thandi', '$: the fake leaves out id', { args: { p_call: U1, p_action: 'decline' }, with: ['call-ringing'] }), // other arguments
    rpc('update_call', 'thandi', '$: the fake leaves out id', { args: { p_call: U1, p_action: 'accept' } }), // without the area fixture
  ];
  const { rest, known: matched } = applyKnown(problems, known);
  assert.deepEqual(matched, [
    { ...problems[0], why: 'the fake answers x as y' },
    { ...problems[3], why: valueWhy },
    { ...problems[6], why: 'the call row' },
  ]);
  assert.deepEqual(rest, [problems[1], problems[2], problems[4], problems[5], problems[7], problems[8]]);
  assert.ok(knownMatches(known[0], problems[0]) && !knownMatches(known[0], problems[2]));
});

test('applyKnown fails an entry that no longer happens, one that matches two differences, and a difference listed twice', () => {
  const p = (as, args) => ({ file: 'e2e/fixtures/base.mjs', fn: 'f', as, args, with: [], difference: 'd: the fake adds q', what: `rpc f as ${as}: d: the fake adds q` });
  const problems = [p('thandi', { n: 1 }), p('thandi', { n: 2 }), p('sipho', {})];
  const gone = { fn: 'gone', as: 'sipho', difference: 'the database answers no rows, the fake 1 row', why: 'fixed since' };
  const loose = { fn: 'f', as: 'thandi', difference: 'd: the fake adds q', why: 'both calls of thandi' };
  const once = { fn: 'f', as: 'sipho', difference: 'd: the fake adds q', why: 'listed once' };
  const again = { fn: 'f', as: 'sipho', args: {}, difference: 'd: the fake adds q', why: 'listed again' };
  const { rest, known } = applyKnown(problems, [gone, loose, once, again]);
  assert.deepEqual(known, []);
  assert.deepEqual(rest, [
    { file: 'e2e/tools/contract.mjs', what: 'KNOWN lists rpc gone as sipho: the database answers no rows, the fake 1 row, which no longer happens: take the entry out' },
    {
      file: 'e2e/tools/contract.mjs',
      what: 'KNOWN lists rpc f as thandi: d: the fake adds q, which matches 2 differences: an entry is one difference (name its args or with)',
    },
    problems[0],
    problems[1],
    problems[2],
    { file: 'e2e/tools/contract.mjs', what: 'KNOWN lists rpc f as sipho: d: the fake adds q 2 times: keep one entry' },
  ]);
  assert.equal(applyKnown([row0()], [{ file: 'e2e/fixtures/base.mjs', table: 'sessions', row: U1, difference: 'x', why: 'a seed value' }]).known.length, 1);
  function row0() {
    return { file: 'e2e/fixtures/base.mjs', table: 'sessions', row: U1, difference: 'x', what: `a sessions row (${U1}) x` };
  }
});

test('refusalDifferences: a Release C refusal (a vt: hint) must have the same sentence, hint and details; any other only the code', () => {
  const real = { code: '22023', message: "That language code isn't valid.", details: '{}', hint: 'vt:errors.server.language.invalid' };
  assert.deepEqual(refusalDifferences(real, { ...real }), []);
  assert.deepEqual(refusalDifferences(real, { ...real, details: null, hint: null }), [
    'the database refuses with the hint "vt:errors.server.language.invalid", the fake with none',
    'the database refuses with the details "{}", the fake with none',
  ]);
  assert.deepEqual(refusalDifferences(real, { ...real, message: 'That code is not valid.' }), [
    'the database refuses with the sentence "That language code isn\'t valid.", the fake with "That code is not valid."',
  ]);
  // A curly apostrophe on one side and a straight one on the other: the apps' lookup reads both alike.
  assert.deepEqual(refusalDifferences(real, { ...real, message: 'That language code isn\u2019t valid.' }), []);
  assert.deepEqual(refusalDifferences({ ...real, message: 'That language code isn\u2019t valid.' }, real), []);
  assert.deepEqual(refusalDifferences({ ...real, details: '{"count":1}' }, { ...real, details: '{"count":2}' }), [
    'the database refuses with the details "{\\"count\\":1}", the fake with "{\\"count\\":2}"',
  ]);
  // The details as the JSON they hold: jsonb's text, json's text and the fake's JSON.stringify carry the same values.
  const fakeDetails = JSON.stringify({ count: 3, name: 'Thandi' });
  for (const written of ['{"count": 3, "name": "Thandi"}', '{"count" : 3, "name" : "Thandi"}', '{"name":"Thandi","count":3.0}']) {
    assert.deepEqual(refusalDifferences({ ...real, details: written }, { ...real, details: fakeDetails }), [], written);
  }
  assert.deepEqual(refusalDifferences({ ...real, details: '{"count": 3}' }, { ...real, details: '{"count":"3"}' }), [
    'the database refuses with the details "{\\"count\\": 3}", the fake with "{\\"count\\":\\"3\\"}"',
  ]);
  // Details that are not JSON are compared as text, and none is not '{}'.
  assert.deepEqual(refusalDifferences({ ...real, details: 'count 3' }, { ...real, details: 'count 3' }), []);
  assert.equal(refusalDifferences({ ...real, details: 'count 3' }, { ...real, details: 'count  3' }).length, 1);
  assert.equal(refusalDifferences({ ...real, details: '{}' }, { ...real, details: null }).length, 1);
  // Not Release C on either side: the code is enough (the sentences of older raises are X1's).
  assert.deepEqual(refusalDifferences({ code: '22023', message: 'No such request.' }, { code: '22023', message: 'Request not found.', hint: null }), []);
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
    // The database refuses a malformed tag with the Release C hint and details; this refuses without them.
    set_my_language: (args, ctx) => ctx.refuse('language.invalid'),
  };
  const modules = [{ ...baseModule, __name: 'base', contract: undefined, rpc }];
  const calls = {
    current_terms_version: [{ as: null, args: {} }],
    has_coach_access: [{ as: 'thandi', args: {} }],
    my_blocks: [{ as: 'thandi', args: {} }],
    my_notices: [{ as: 'thandi', args: {} }],
    set_my_language: [{ as: 'thandi', args: { p_locale: 'not a tag', p_formats: null, p_chosen_at: null } }],
  };
  const lines = [];
  const problems = await checkFunctions(schema, { modules, calls, log: (s) => lines.push(s), verbose: true });
  const found = problems.filter((p) => p.fn);
  assert.equal(found.length, 4, JSON.stringify(found));
  assert.equal(found[0].file, 'e2e/fixtures/base.mjs');
  assert.match(found[0].what, /^rpc current_terms_version as signed out: \$: the database answers a string \("[^"]+"\), the fake a number \(42\)$/);
  assert.deepEqual(
    { ...found[1], what: undefined },
    { file: 'e2e/fixtures/base.mjs', fn: 'my_blocks', as: 'thandi', args: {}, with: [], difference: 'the database answers no rows, the fake 1 row', what: undefined },
  );
  assert.equal(found[1].what, 'rpc my_blocks as thandi: the database answers no rows, the fake 1 row');
  assert.deepEqual(
    found.slice(2).map((p) => p.difference),
    ['the database refuses with the hint "vt:errors.server.language.invalid", the fake with none', 'the database refuses with the details "{}", the fake with none'],
  );
  assert.ok(lines.some((l) => /^ {2}ok {2}rpc has_coach_access as thandi$/.test(l)), lines.join('\n'));
  assert.ok(lines.includes('  ok  rpc my_notices as thandi (nothing to compare: both answer no rows)'), lines.join('\n'));
  assert.ok(lines.some((l) => /^functions: 2 answers alike \(1 of them with nothing to compare.*\), 0 refused alike, 3 differ/.test(l)), lines.join('\n'));
  assert.ok(lines.some((l) => l.includes("both sides at the fixtures' clock, 2026-11-16T07:00:00.000Z")), lines.join('\n'));

  // With the fake's refusal as the database's, the two refuse alike.
  rpc.set_my_language = (args, ctx) => ctx.refuse('language.invalid', { hint: true });
  const again = [];
  const second = await checkFunctions(schema, { modules, calls: { set_my_language: calls.set_my_language }, log: (s) => again.push(s), verbose: true });
  assert.deepEqual(second.filter((p) => p.fn), []);
  assert.ok(again.includes('  ok  rpc set_my_language as thandi {"p_locale":"not a tag","p_formats":null,"p_chosen_at":null}: both refuse with 22023, vt:errors.server.language.invalid'), again.join('\n'));
});

test('refusalDifferences: the details a raise writes with jsonb_build_object or json_build_object are the fake ctx.refuse details', { skip: skipDatabase, timeout: 120_000 }, async () => {
  const { withDatabase } = await import('../../supabase/tests/run.mjs');
  // The details as the contract reads them from the database (pg_exception_detail).
  const sql = `
create function pg_temp.detail_of(how text) returns text language plpgsql as $f$
declare v text;
begin
  begin
    if how = 'jsonb' then
      raise exception 'This pack has % sessions booked or done.', 3
        using errcode = '22023', hint = 'vt:errors.server.packHasSessions', detail = jsonb_build_object('count', 3, 'name', 'Thandi');
    end if;
    raise exception 'This pack has % sessions booked or done.', 3
      using errcode = '22023', hint = 'vt:errors.server.packHasSessions', detail = json_build_object('count', 3, 'name', 'Thandi');
  exception when others then
    get stacked diagnostics v = pg_exception_detail;
  end;
  return v;
end $f$;
select 'JSONB ' || pg_temp.detail_of('jsonb');
select 'JSON ' || pg_temp.detail_of('json');
`;
  const out = await withDatabase(async (db) => db.psql(sql, { args: ['-A', '-t', '-v', 'ON_ERROR_STOP=1', '-f', '-'] }), { lib: false });
  assert.equal(out.code, 0, out.stderr);
  const written = (tag) => out.stdout.split('\n').find((l) => l.startsWith(`${tag} `)).slice(tag.length + 1);
  assert.equal(written('JSONB'), '{"name": "Thandi", "count": 3}');
  assert.equal(written('JSON'), '{"count" : 3, "name" : "Thandi"}');
  const real = { code: '22023', message: 'This pack has 3 sessions booked or done.', hint: 'vt:errors.server.packHasSessions' };
  const fake = { ...real, details: JSON.stringify({ count: 3, name: 'Thandi' }) };
  for (const tag of ['JSONB', 'JSON']) assert.deepEqual(refusalDifferences({ ...real, details: written(tag) }, fake), [], tag);
});

test('plantClockSql: inside the transaction now(), defaults and functions read the time planted; after it, the machine clock again', { skip: skipDatabase, timeout: 120_000 }, async () => {
  const { withDatabase } = await import('../../supabase/tests/run.mjs');
  const at = '2026-11-16T07:00:00.000Z';
  const sql = `
begin;
create schema contract;
${plantClockSql(Date.parse(at))}
create function public.contract_now() returns timestamptz language plpgsql stable set search_path = '' as $f$ begin return now(); end $f$;
create temp table contract_t (a timestamptz default now(), b date default (now() at time zone 'Africa/Johannesburg')::date);
insert into contract_t default values;
select 'PLANTED ' || json_build_object('now', now(), 'tx', transaction_timestamp(), 'stmt', statement_timestamp(), 'clock', clock_timestamp(), 'fn', public.contract_now(), 'a', (select a from contract_t), 'b', (select b from contract_t));
set local role authenticated;
select 'ROLE ' || json_build_object('now', now(), 'fn', public.contract_now());
reset role;
rollback;
select 'AFTER ' || json_build_object('now', now(), 'fn', to_regprocedure('public.contract_now()') is not null, 'schema', to_regnamespace('contract') is not null);
`;
  const out = await withDatabase(async (db) => db.psql(sql, { args: ['-A', '-t', '-v', 'ON_ERROR_STOP=1', '-f', '-'] }), { lib: false });
  assert.equal(out.code, 0, out.stderr);
  const read = (tag) => JSON.parse(out.stdout.split('\n').find((l) => l.startsWith(`${tag} `)).slice(tag.length + 1));
  const planted = read('PLANTED');
  const ms = Date.parse(at);
  for (const k of ['now', 'tx', 'fn', 'a']) assert.equal(Date.parse(planted[k]), ms, `${k}: ${planted[k]}`);
  for (const k of ['stmt', 'clock']) assert.ok(Date.parse(planted[k]) >= ms && Date.parse(planted[k]) < ms + 60_000, `${k}: ${planted[k]}`);
  assert.equal(planted.b, '2026-11-16');
  const role = read('ROLE');
  assert.equal(Date.parse(role.now), ms);
  assert.equal(Date.parse(role.fn), ms);
  const after = read('AFTER');
  assert.ok(Math.abs(Date.parse(after.now) - Date.now()) < 3_600_000, `after: ${after.now}`);
  assert.equal(after.fn, false);
  assert.equal(after.schema, false);
});

test('part 2 answers the same whatever the machine clock reads', { skip: skipDatabase, timeout: 300_000 }, async () => {
  const schema = loadSchema();
  const run = async () => (await checkFunctions(schema)).map((p) => p.what);
  const now = await run();
  for (const move of ['+3d7h', '-40d']) {
    const back = moveMachineClock(machineOffset(move));
    let moved;
    try {
      moved = await run();
    } finally {
      back();
    }
    assert.deepEqual(moved, now, move);
  }
  const { rest } = applyKnown(await checkFunctions(schema));
  assert.deepEqual(rest, [], 'every difference part 2 finds today is one KNOWN lists');
});
