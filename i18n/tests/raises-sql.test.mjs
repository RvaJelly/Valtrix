// tools/raises.mjs, reading SQL (DESIGN 7.9): the lexer, function and do-block bodies, argument types and overloads,
// drops, and every form of `raise`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SqlError, argTypes, lex, liveFunctions, placeholders, raisesIn, scan, scanMigration, sendsSentence, sqlFormat,
} from '../tools/raises.mjs';

const values = (toks) => toks.map((t) => (t.type === 'dollar' ? `${t.tag}…` : t.value));

test('the lexer drops comments, nested ones too, and keeps strings, names and dollar quotes whole', () => {
  const sql = [
    "select 'it''s' , E'a\\nb\\'c' , \"Odd \"\"Name\"\" \" -- raise exception 'no'",
    "/* outer /* inner raise exception 'no' */ still a comment */ $1 , $$ raise exception 'body' $$ , $tag$ a $$ b $tag$;",
  ].join('\n');
  const toks = lex(sql);
  assert.deepEqual(values(toks), ['select', "it's", ',', "a\nb'c", ',', 'Odd "Name" ', '$1', ',', '$$…', ',', '$tag$…', ';']);
  assert.equal(toks[1].type, 'string');
  assert.equal(toks[5].type, 'ident');
  assert.equal(toks[8].value, " raise exception 'body' ");
  assert.equal(toks[10].value, ' a $$ b ', 'a dollar quote ends only at its own tag');
  assert.equal(sql.slice(toks[8].inner, toks[8].inner + 6), ' raise', 'offsets point into the text');
  assert.deepEqual(values(lex('a::text || b := 1.5e3 <> c')), ['a', '::', 'text', '||', 'b', ':=', '1.5e3', '<>', 'c']);
  assert.equal(lex('x', 100)[0].start, 100, 'a base offset is added');
});

test('an unclosed string, quote or comment is an error with its place', () => {
  for (const bad of ["select 'x", 'select "x', 'do $$ begin', 'select 1 /* x']) {
    const at = 1 + bad.search(/['"$]|\/\*/);
    assert.throws(() => lex(`\n${bad}`), (e) => e instanceof SqlError && e.at === at, bad);
  }
  const r = scan([{ name: '20261001000000_bad.sql', text: "select 1;\nselect 'oops;\n" }]);
  assert.deepEqual(r.problems, ['supabase/migrations/20261001000000_bad.sql:2: a string is not closed']);
});

test('argument types: names, modes, defaults and OUT arguments left out; aliases spelled out', () => {
  const types = (s) => argTypes(lex(s));
  assert.deepEqual(types("p_user uuid, p_terms jsonb, p_via text default 'app'"), ['uuid', 'jsonb', 'text']);
  assert.deepEqual(types('uuid, int, bool'), ['uuid', 'integer', 'boolean']);
  assert.deepEqual(types('in p_at timestamptz = now(), out ok boolean, variadic p_ids uuid[]'), ['timestamp with time zone', 'uuid[]']);
  assert.deepEqual(types('p_kind public.workout_kind, p_at timestamp with time zone'), ['public.workout_kind', 'timestamp with time zone']);
  assert.deepEqual(types('p_n numeric(10, 2), "p_Odd" text'), ['numeric( 10, 2)', 'text']);
  assert.deepEqual(types(''), []);
});

test('functions, do blocks and drops, in order, with their lines; an unqualified name is public', () => {
  const text = [
    '-- header',
    'create or replace function private.a(p_x text default null)',
    "returns void language plpgsql security definer set search_path = '' as $$",
    'begin',
    "  raise exception 'A.' using errcode = '22023';",
    'end $$;',
    "create function b() returns int language sql as 'select 1';",
    "create table t (x text check (x <> 'create function c() as $$ $$'));",
    'do language plpgsql $d$ begin raise exception $q$Checked.$q$; end $d$;',
    "create or replace procedure \"Odd\".p(int) language plpgsql as $$ begin raise notice 'n'; end $$;",
    'drop function if exists private.a(text), public.b;',
  ].join('\n');
  const items = scanMigration('20261001000000_x.sql', text);
  assert.deepEqual(items.map((i) => [i.kind, i.name, i.id ?? null, i.line]), [
    ['function', 'private.a', 'private.a(text)', 2],
    ['function', 'public.b', 'public.b()', 7],
    ['do', 'do block', null, 9],
    ['function', 'Odd.p', 'Odd.p(integer)', 10],
    ['drop', 'private.a', 'private.a(text)', 11],
    ['drop', 'public.b', null, 11],
  ]);
  assert.equal(items[0].language, 'plpgsql');
  assert.equal(items[1].language, 'sql');
  assert.deepEqual(items[0].raises.map((r) => [r.line, r.format, r.errcode]), [[5, 'A.', '22023']]);
  assert.deepEqual(items[2].raises.map((r) => [r.line, r.format]), [[9, 'Checked.']], 'a dollar-quoted format is a format too');
  assert.deepEqual(items[3].raises.map((r) => r.level), ['notice']);
});

test('the live body of a function is its last definition not dropped since; overloads are separate', () => {
  const f = (file, body) => `create or replace function public.f(${body}) returns void language plpgsql as $$ begin raise exception '${file}'; end $$;\n`;
  const { items } = scan([
    { name: '20261001000000_a.sql', text: f('a', 'p uuid') + f('a2', 'p text') },
    { name: '20261002000000_b.sql', text: f('b', 'p_other uuid') },
    { name: '20261203100000_c.sql', text: 'drop function public.f(text);\n' + f('c', 'x uuid') },
  ]);
  const before = liveFunctions(items, '20261203000000');
  assert.deepEqual([...before.keys()].sort(), ['public.f(text)', 'public.f(uuid)']);
  assert.equal(before.get('public.f(uuid)').raises[0].format, 'b', 'redefined with another argument name: the same function');
  const after = liveFunctions(items);
  assert.deepEqual([...after.keys()], ['public.f(uuid)']);
  assert.equal(after.get('public.f(uuid)').raises[0].format, 'c');
  const dropAll = scan([{ name: '20261001000000_a.sql', text: f('a', 'p uuid') + f('a2', 'p text') + 'drop function public.f;\n' }]);
  assert.equal(liveFunctions(dropAll.items).size, 0, 'a drop without arguments drops every overload');
});

test('every form of raise: levels, re-raise, sqlstate, conditions, values and USING options', () => {
  const body = `
begin
  raise exception 'One %, two %.', a, coalesce(b, 'x, y') using errcode = '22023', hint = 'vt:errors.server.one', detail = jsonb_build_object('a', a, 'b', coalesce(b, 'x, y'))::text;
  raise 'No level %', f(1, 2);
  raise warning 'Logged %', sqlerrm;
  raise notice 'n';
  raise sqlstate 'PGRST' using message = 'gate';
  raise unique_violation using message = 'Taken.';
  raise exception using message = 'In using.', errcode = '42501';
  raise exception 'Hinted' using hint := 'vt:' || k;
  raise exception '%', case why when 'a' then 'First.' else 'Second.' end using errcode = '22023';
exception when others then
  raise;
end`;
  const rs = raisesIn(body, 0, body);
  assert.deepEqual(rs.map((r) => [r.line, r.level, r.kind]), [
    [3, 'exception', 'format'], [4, 'exception', 'format'], [5, 'warning', 'format'], [6, 'notice', 'format'],
    [7, 'exception', 'sqlstate'], [8, 'exception', 'condition'], [9, 'exception', 'using'], [10, 'exception', 'format'],
    [11, 'exception', 'format'], [13, 'exception', 'reraise'],
  ]);
  const [one, noLevel] = rs;
  assert.equal(one.format, 'One %, two %.');
  assert.deepEqual(one.args.map((a) => a.canon), ['a', "coalesce ( b , 'x, y' )"]);
  assert.equal(one.errcode, '22023');
  assert.equal(one.hint, 'vt:errors.server.one');
  assert.equal(one.options.detail.tokens[0].value, 'jsonb_build_object');
  assert.deepEqual(noLevel.args.map((a) => a.canon), ['f ( 1 , 2 )']);
  assert.equal(rs[4].code, 'PGRST');
  assert.equal(rs[5].condition, 'unique_violation');
  assert.equal(rs[6].options.message.literal, 'In using.');
  assert.deepEqual(rs[7].hint, { expression: "'vt:' || k" }, 'a hint that is not a literal is kept as an expression');
  assert.equal(rs[8].args[0].tokens[0].value, 'case');
  // What sends a sentence of its own: any exception with a format or a message, whatever names the error; not the
  // request gate's raise sqlstate 'PGRST', not a warning or notice, not a re-raise.
  assert.deepEqual(rs.map((r) => sendsSentence(r)), [true, true, false, false, false, true, true, true, true, false]);
  const more = raisesIn("raise sqlstate '22023' using message = 'Pick a phone.'; raise invalid_parameter_value; raise notice sqlstate '01000';", 0, '');
  assert.deepEqual(more.map((r) => [r.kind, sendsSentence(r)]), [['sqlstate', true], ['condition', true], ['sqlstate', false]]);
  assert.throws(() => raisesIn("raise exception 'x' using errcode", 0, ''), SqlError);
  assert.throws(() => raisesIn("raise exception 'x'", 0, ''), /ends with ;/);
});

test('placeholders and the message PL/pgSQL makes: %% is a percent sign, a null prints <NULL>', () => {
  assert.equal(placeholders('a % b %% c %'), 2);
  assert.equal(placeholders('100%%'), 0);
  assert.equal(sqlFormat('Message % to cancel.', ['Thabo']), 'Message Thabo to cancel.');
  assert.equal(sqlFormat('Agree to what % will see first.', [null]), 'Agree to what <NULL> will see first.');
  assert.equal(sqlFormat('% of %%, %', [5, undefined]), '5 of %, <NULL>');
});
