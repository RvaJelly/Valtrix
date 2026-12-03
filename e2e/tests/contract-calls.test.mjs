// Part 1 of e2e/tools/contract.mjs, the apps' calls: planted TypeScript read with the apps' own TypeScript and
// supabase-js, checked against a planted schema in the form of e2e/fake/schema.json and replayed against the fake.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { appRequire, checkCalls, combinations, createScanner, inventory, makeProgram, MAX_VARIANTS, placeholder, REPO, replay } from '../tools/contract.mjs';

let req = null;
try {
  req = appRequire('coach');
} catch {
  // no node_modules in the apps: skipped below
}
const skip = !req && 'needs the apps’ node_modules (typescript and @supabase/supabase-js): npm ci in apps/coach';

// ---------- A planted app ----------

// Every line a test names is a line of this file (line 1 is the import).
const SOURCE = `import { createClient } from '@supabase/supabase-js';

const supabase = createClient('http://127.0.0.1:54321', 'key');
const TABLE = 'exercises';
const COLUMNS = ['id', 'name'].join(',');
const GROUP = 'muscle_group';

export async function constants() {
  return supabase.from(TABLE).select(COLUMNS).eq(GROUP, 'legs').order('created_at', { ascending: false });
}

export async function reassigned(onlyLegs: boolean, owner: string) {
  let q = supabase.from('exercises').select(\`id, \${GROUP}\`);
  if (onlyLegs) q = q.eq('muscle_group', 'legs');
  q = q.eq('trainer_id', owner);
  return q;
}

function callRpc(name: 'count_exercises' | 'no_such_fn', args: Record<string, unknown>) {
  return supabase.rpc(name, args);
}
export const wrapped = () => callRpc('count_exercises', { p_trainer: 'x' });
export const wrappedUnknown = () => callRpc('no_such_fn', {});

function ownOnly<Q extends { eq(column: string, value: unknown): Q }>(q: Q) {
  return q.eq('trainer_id', 'x');
}
export const generic = () => ownOnly(supabase.from('exercises').select('id'));

export const ghostTable = () => supabase.from('ghosts').select('*');
export const unknownColumn = () => supabase.from('exercises').select('id, nope');
export const unknownFilter = () => supabase.from('exercises').select('id').eq('nope', 1);
export const wrongArgs = () => supabase.rpc('count_exercises', { owner: 'x' });
export const mayLeaveOut = (all: boolean) => supabase.rpc('count_exercises', all ? { p_done: true } : { p_trainer: 'x', p_done: true });
export const notExecutable = () => supabase.rpc('secret');
export const bucket = () => supabase.storage.from('photos').createSignedUrl('a.png', 60);
export const ghostBucket = () => supabase.storage.from('videos').createSignedUrl('a.png', 60);
export const edge = () => supabase.functions.invoke('turn-credentials');
export const ghostEdge = () => supabase.functions.invoke('no-such-function');
export const csv = () => supabase.from('exercises').select('id').csv();
export const unknowable = (t: string) => supabase.from(t).select('id');
export const signIn = () => supabase.auth.signInWithPassword({ email: 'a@example.com', password: 'b' });
export const ghostAuth = () => supabase.auth.signInWithSSO({ domain: 'example.com' });
export const forOf = async () => {
  for (const t of ['exercises', 'push_devices'] as const) await supabase.from(t).select('id');
};
export const write = () => supabase.from('exercises').insert({ name: 'x', muscle_group: 'legs' });
export const writeGenerated = () => supabase.from('exercises').insert({ name: 'x', words: 3 });
export const writeNotAllowed = () => supabase.from('exercises').update({ muscle_group: 'arms' }).eq('id', 'x');
export const signedOut = () => supabase.rpc('anon_only', { p_code: 'x' });
export const triggerFn = () => supabase.rpc('touch_row');
`;

// The schema: tables the fake's database also has (it is made from the migrations), with planted columns.
const JSON_OF = { uuid: 'string', text: 'string', boolean: 'boolean', integer: 'number', 'timestamp with time zone': 'string' };
const col = (type, extra = {}) => ({ type, json: JSON_OF[type] ?? 'string', nullable: true, default: null, generated: null, identity: null, ...extra });
const ALL = { select: true, insert: true, update: true, delete: true };
const NONE = { select: false, insert: false, update: false, delete: false };
const table = (name, columns, authenticated = ALL) => ({
  schema: 'public',
  name,
  kind: 'table',
  rls: true,
  columns,
  primaryKey: ['id'],
  unique: [['id']],
  foreignKeys: [],
  checks: [],
  privileges: { anon: NONE, authenticated, service_role: ALL },
});
const fn = (args, type, execute = { anon: false, authenticated: true, service_role: true }) => [
  {
    identity: args.map(([n, t]) => `${n} ${t}`).join(', '),
    args: args.map(([name, t, withDefault]) => ({ name, type: t, json: JSON_OF[t], mode: 'in', default: Boolean(withDefault) })),
    returns: { type, json: JSON_OF[type] ?? 'object', set: false, columns: null },
    kind: 'function',
    volatility: 'stable',
    securityDefiner: false,
    language: 'sql',
    execute,
  },
];
const SCHEMA = {
  format: 1,
  tables: {
    profiles: table('profiles', { id: col('uuid'), role: col('text') }),
    exercises: table(
      'exercises',
      {
        id: col('uuid', { nullable: false, default: { sql: 'gen_random_uuid()', kind: 'uuid' } }),
        trainer_id: col('uuid'),
        name: col('text'),
        muscle_group: col('text'),
        words: col('integer', { generated: 's' }),
        created_at: col('timestamp with time zone', { default: { sql: 'now()', kind: 'now' } }),
      },
      { select: true, insert: ['name', 'muscle_group', 'words'], update: ['name'], delete: true },
    ),
    push_devices: table('push_devices', { id: col('uuid') }, NONE),
  },
  functions: {
    count_exercises: fn([['p_trainer', 'uuid'], ['p_done', 'boolean', true]], 'integer'),
    secret: fn([], 'text', { anon: false, authenticated: false, service_role: true }),
    // Only signed out (as signup_check): replayed signed out; the service role may not run it either.
    anon_only: fn([['p_code', 'text']], 'boolean', { anon: true, authenticated: false, service_role: false }),
    touch_row: fn([], 'trigger'),
  },
  types: {},
  buckets: { photos: { public: false, fileSizeLimit: null, mimeTypes: null } },
};

let dir;
let sc;
let scanned;
before(() => {
  if (skip) return;
  dir = mkdtempSync(join(tmpdir(), 'contract-'));
  writeFileSync(join(dir, 'planted.ts'), SOURCE);
  const ts = req('typescript');
  const program = makeProgram(ts, {
    files: [join(dir, 'planted.ts')],
    options: {
      paths: { '@supabase/*': [join(REPO, 'apps', 'coach', 'node_modules', '@supabase', '*')] },
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      skipLibCheck: true,
    },
  });
  sc = createScanner(ts, program);
  scanned = sc.scan(`${dir}/`);
});
after(() => dir && rmSync(dir, { recursive: true, force: true }));

const at = (problems, line) => problems.filter((p) => p.line === line).map((p) => p.what);

// ---------- Reading the calls ----------

test('the scanner finds each call and follows constants, templates, join(), reassigned variables, generics and for-of', { skip }, () => {
  const chains = scanned.chains.map((c) => ({ line: c.line, kind: c.kind, names: sc.strings(c.args[0]), calls: c.calls.map((x) => x.method) }));
  const of = (line) => chains.filter((c) => c.line === line);
  assert.deepEqual(of(9), [{ line: 9, kind: 'table', names: ['exercises'], calls: ['select', 'eq', 'order'] }]);
  assert.deepEqual(sc.strings(scanned.chains.find((c) => c.line === 9).calls[0].args[0]), ['id,name']);
  // `let q = ...; q = q.eq(...)`: the calls on the variable belong to the chain it was made from.
  assert.deepEqual(of(13)[0].calls, ['select', 'eq', 'eq']);
  assert.deepEqual(sc.strings(scanned.chains.find((c) => c.line === 13).calls[0].args[0]), ['id, muscle_group']);
  // A type parameter that takes a builder: its .eq() is on the chain passed in.
  assert.deepEqual(of(28)[0].calls, ['select', 'eq']);
  // `for (const t of [...])`: both tables.
  assert.deepEqual(of(45)[0].names, ['exercises', 'push_devices']);
  // A parameter nothing passes cannot be worked out.
  assert.equal(of(41)[0].names, null);
  assert.deepEqual(
    scanned.auth.map((a) => a.method),
    ['signInWithPassword', 'signInWithSSO'],
  );
  assert.equal(scanned.functions.length, 2);
  assert.deepEqual(scanned.unresolved, []);
  const inv = inventory(sc, scanned);
  assert.deepEqual(inv.tables, ['exercises', 'ghosts', 'push_devices']);
  assert.deepEqual(inv.rpc, ['anon_only', 'count_exercises', 'no_such_fn', 'secret', 'touch_row']);
  assert.deepEqual(inv.functions, ['no-such-function', 'turn-credentials']);
});

test('a wrapper whose parameter names the function is checked at each of its calls', { skip }, () => {
  const rpc = scanned.chains.find((c) => c.line === 20);
  assert.equal(rpc.kind, 'rpc');
  assert.equal(rpc.envs.length, 2);
  const { problems } = checkCalls(sc, scanned, SCHEMA);
  assert.deepEqual(at(problems, 22), []);
  assert.equal(at(problems, 23).length, 1);
  assert.match(at(problems, 23)[0], /^\.rpc\('no_such_fn'\): the database has no function no_such_fn \(through .*planted\.ts:20\)$/);
});

// ---------- Checking them against the schema ----------

test('checkCalls: what the database does not have, and what the contract cannot work out', { skip }, () => {
  const { problems, plans } = checkCalls(sc, scanned, SCHEMA);
  assert.deepEqual(at(problems, 30), [".from('ghosts'): the database has no table ghosts"]);
  assert.match(at(problems, 33)[0], /^\.rpc\('count_exercises', \{ owner \}\): Could not find the function public\.count_exercises\(owner\).*count_exercises\(p_trainer, p_done\)/);
  assert.deepEqual(at(problems, 34), [".rpc('count_exercises'): p_trainer may be left out, and count_exercises has no default for it"]);
  assert.deepEqual(at(problems, 35), [".rpc('secret'): neither anon nor authenticated may execute secret"]);
  assert.deepEqual(at(problems, 37), ["storage.from('videos'): the database has no bucket videos"]);
  assert.deepEqual(at(problems, 39), ["functions.invoke('no-such-function'): there is no supabase/functions/no-such-function/index.ts"]);
  assert.deepEqual(at(problems, 38), [], 'turn-credentials is an Edge Function of supabase/functions');
  assert.deepEqual(at(problems, 40), ['.csv() is not something the fake models']);
  assert.deepEqual(at(problems, 41), ['cannot tell the table of .from()']);
  assert.deepEqual(at(problems, 43), ['auth.signInWithSSO() is not an Auth call the fake answers']);
  assert.deepEqual(at(problems, 50), []);
  assert.deepEqual(at(problems, 51), [".rpc('touch_row'): touch_row is a trigger function, which only a trigger can call"]);
  assert.equal(plans.find((p) => p.at.line === 50).as, 'anon');
  assert.equal(plans.find((p) => p.at.line === 22).as, 'authenticated');
  for (const line of [9, 13, 22, 28, 31, 32, 36, 42, 45, 47, 48]) assert.deepEqual(at(problems, line), [], `line ${line}`);
  // A plan for each chain it could check, with placeholder values of the columns' types.
  const reassigned = plans.find((p) => p.at.line === 13);
  assert.deepEqual(reassigned.steps.map((s) => [s.method, s.variants]), [
    ['select', [['id, muscle_group']]],
    ['eq', [['muscle_group', 'legs']]],
    ['eq', [['trainer_id', '00000000-0000-4000-8000-000000000000']]],
  ]);
  assert.deepEqual(plans.filter((p) => p.at.line === 45).map((p) => p.table), ['exercises', 'push_devices']);
});

test('replay: each chain through supabase-js against the fake with every privilege enforced', { skip }, async () => {
  const { plans } = checkCalls(sc, scanned, SCHEMA);
  const { problems, count } = await replay(plans, scanned.auth, SCHEMA, { supabase: req('@supabase/supabase-js') });
  assert.ok(count >= plans.length);
  assert.match(at(problems, 31).join('\n'), /select\("id, nope"\): 42703: column exercises\.nope does not exist/);
  assert.match(at(problems, 32).join('\n'), /eq\("nope", 1\): 42703: column exercises\.nope does not exist/);
  assert.match(at(problems, 45).join('\n'), /from\('push_devices'\)\.select\("id"\): 42501: permission denied for table push_devices/);
  assert.match(at(problems, 48).join('\n'), /428C9|generated/);
  assert.match(at(problems, 49).join('\n'), /permission denied for table exercises/);
  // What the database would answer (rows, nothing, a row-security refusal) is not a problem; a function only anon
  // may execute is called signed out.
  for (const line of [9, 13, 22, 28, 36, 42, 47, 50]) assert.deepEqual(at(problems, line), [], `line ${line}`);
  assert.equal(problems.filter((p) => p.line === 45).length, 1, 'exercises at line 45 is fine; push_devices is not');
});

test('combinations: every combination of the values, up to the cap, and how many there are in all', () => {
  assert.deepEqual(combinations([[1, 2], ['a'], [true, false]]), {
    variants: [
      [1, 'a', true],
      [1, 'a', false],
      [2, 'a', true],
      [2, 'a', false],
    ],
    total: 4,
  });
  assert.deepEqual(combinations([]), { variants: [[]], total: 1 });
  const six = Array.from({ length: 6 }, () => [0, 1]);
  const { variants, total } = combinations(six);
  assert.equal(total, 64);
  assert.equal(variants.length, MAX_VARIANTS);
  assert.equal(MAX_VARIANTS, 32);
  assert.deepEqual(variants[0], [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(variants[31], [0, 1, 1, 1, 1, 1]);
  assert.deepEqual(combinations(six, 3).variants.length, 3);
});

test('replay: a chain with more combinations than the cap is a problem; one with as many is not', { skip }, async () => {
  const chain = (line, n) => ({
    at: { file: 'apps/coach/src/planted.ts', line },
    table: 'exercises',
    steps: [
      { method: 'select', variants: [['id']] },
      ...Array.from({ length: n }, () => ({ method: 'eq', variants: [['muscle_group', 'legs'], ['muscle_group', 'arms']] })),
      { method: 'limit', variants: [[1], [5]] },
    ],
  });
  const { problems, count } = await replay([chain(7, 5), chain(8, 4)], [], SCHEMA, { supabase: req('@supabase/supabase-js') });
  assert.deepEqual(problems, [
    {
      file: 'apps/coach/src/planted.ts',
      line: 7,
      what: ".from('exercises'): 64 combinations of the values its calls may take (.eq() 2 x .eq() 2 x .eq() 2 x .eq() 2 x .eq() 2 x .limit() 2), more than the 32 the contract replays; the first 32 are replayed and the rest would go unchecked: split the chain or give it fewer values",
    },
  ]);
  assert.equal(count, 32 + 32, 'each chain replays its first 32');
});

test('placeholder values follow the column type', () => {
  assert.equal(placeholder({ type: 'uuid', json: 'string' }), '00000000-0000-4000-8000-000000000000');
  assert.equal(placeholder({ type: 'date', json: 'string' }), '2026-01-01');
  assert.equal(placeholder({ type: 'timestamp with time zone', json: 'string' }), '2026-01-01T00:00:00+00:00');
  assert.equal(placeholder({ type: 'time without time zone', json: 'string' }), '00:00:00');
  assert.equal(placeholder({ type: 'integer', json: 'number' }), 1);
  assert.equal(placeholder({ type: 'boolean', json: 'boolean' }), true);
  assert.deepEqual(placeholder({ type: 'jsonb', json: 'json' }), {});
  assert.deepEqual(placeholder({ type: 'uuid[]', json: 'array:string' }), ['00000000-0000-4000-8000-000000000000']);
  assert.equal(placeholder(null), 'x');
});
