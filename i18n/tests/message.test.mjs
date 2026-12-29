// The parser and compiler (DESIGN 1.3): every form parses to its compiled part, every refused form is refused, and
// references resolve with an unknown key or a cycle as an error.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MessageError, argProblems, compileText, describe, literalText, parse } from '../core/message.ts';
import { Compiler } from '../tools/lib/compile.mjs';
import { textHash as hash } from '../tools/lib/util.mjs';

const c = (text, kinds) => compileText(text, kinds);

test('arguments: text and name are [0, arg], ltr is [0, arg, "ltr"]', () => {
  assert.deepEqual(c('Hello {name}', { name: 'name' }), ['Hello ', [0, 'name']]);
  assert.deepEqual(c('{title}'), [[0, 'title']]);
  assert.deepEqual(c('Call {phone}', { phone: 'ltr' }), ['Call ', [0, 'phone', 'ltr']]);
  assert.deepEqual(c('{  spaced  }'), [[0, 'spaced']]);
});

test('numbers: decimal, integer, percent, compact', () => {
  assert.deepEqual(c('{n, number}'), [[1, 'n', 'decimal']]);
  assert.deepEqual(c('{n, number, integer}'), [[1, 'n', 'integer']]);
  assert.deepEqual(c('{n, number, percent}'), [[1, 'n', 'percent']]);
  assert.deepEqual(c('{n, number, compact}'), [[1, 'n', 'compact']]);
  assert.deepEqual(c('{ n ,  number ,  integer }'), [[1, 'n', 'integer']]);
});

test('dates: every named style, medium by default; times short; relative', () => {
  for (const s of ['short', 'medium', 'long', 'full', 'dayMonth', 'dayMonthShort', 'dayMonthYear', 'dayMonthShortOrYear', 'month', 'monthShort', 'weekdayDayMonth', 'monthYear', 'monthYearGenitive', 'weekday', 'weekdayShort']) {
    assert.deepEqual(c(`{d, date, ${s}}`), [[2, 'd', s]]);
  }
  assert.deepEqual(c('{d, date}'), [[2, 'd', 'medium']]);
  assert.deepEqual(c('{d, time}'), [[3, 'd', 'short']]);
  assert.deepEqual(c('{d, time, short}'), [[3, 'd', 'short']]);
  assert.deepEqual(c('Seen {when, relative}'), ['Seen ', [7, 'when']]);
});

test('plural: exact cases, categories, # as the number; compact arguments', () => {
  assert.deepEqual(c('{count, plural, =0 {No clients} one {# client} other {# clients}}'), [
    [4, 'count', { '=0': ['No clients'], one: [[1, 'count', 'decimal'], ' client'], other: [[1, 'count', 'decimal'], ' clients'] }],
  ]);
  assert.deepEqual(c('{n, plural, one {# like} other {# likes}}', { n: 'compact' }), [
    [4, 'n', { one: [[1, 'n', 'compact'], ' like'], other: [[1, 'n', 'compact'], ' likes'] }, 'compact'],
  ]);
  // # belongs to the innermost plural.
  assert.deepEqual(c('{a, plural, other {{b, plural, other {#} } #}}'), [
    [4, 'a', { other: [[4, 'b', { other: [[1, 'b', 'decimal']] }], ' ', [1, 'a', 'decimal']] }],
  ]);
});

test('select, nesting and rich text', () => {
  assert.deepEqual(c('{kind, select, session {a session} call {a call} other {it}}'), [
    [5, 'kind', { session: ['a session'], call: ['a call'], other: ['it'] }],
  ]);
  assert.deepEqual(c('{n, plural, one {{k, select, a {x} other {y}}} other {z}}'), [
    [4, 'n', { one: [[5, 'k', { a: ['x'], other: ['y'] }]], other: ['z'] }],
  ]);
  assert.deepEqual(c('Read the <link>terms of <b>{name}</b></link>.'), [
    'Read the ', [6, 'link', ['terms of ', [6, 'b', [[0, 'name']]]]], '.',
  ]);
  assert.equal(c('Only text'), 'Only text');
  assert.equal(c(''), '');
});

test('quoting is ICU double optional', () => {
  assert.equal(c("don't"), "don't");
  assert.equal(c("it''s"), "it's");
  assert.equal(c("'{'braces'}'"), '{braces}');
  assert.equal(c("'{literal}'"), '{literal}');
  assert.equal(c("'<b>'"), '<b>');
  assert.deepEqual(c("{n, plural, other {'#' is #}}"), [[4, 'n', { other: ['# is ', [1, 'n', 'decimal']] }]]);
  assert.equal(c('a # outside a plural'), 'a # outside a plural');
  assert.equal(c('curly ’ apostrophe'), 'curly ’ apostrophe');
});

test('refused forms are refused with an offset', () => {
  const refused = [
    ['{n, selectordinal, one {#st} other {#th}}', /selectordinal/],
    ['{n, plural, offset:1 one {a} other {b}}', /offset/],
    ['{d, date, yyyy-MM-dd}', /free date patterns/],
    ['{d, date, ::yyyyMMdd}', /free date patterns/],
    ['{n, choice, 0#a|1#b}', /choice/],
    ['{n, spellout}', /spellout/],
    ['{n, ordinal}', /ordinal/],
    ['{n, duration}', /duration/],
    ['{n, list}', /list/],
    ['{n, number, ::currency/EUR}', /number style/],
    ['{n, number, 0.00}', /number style/],
    ['{d, time, long}', /time style/],
    ['<br/>', /self-closing/],
    ['<a href="x">y</a>', /attributes/],
    ['<b>x</i>', /closed by/],
    ['<b>x', /not closed/],
    ['</b>', /closing tag/],
    ['{n, plural, one {a}}', /other/],
    ['{k, select, a {x}}', /other/],
    ['{n, plural, one {a} one {b} other {c}}', /twice/],
    ['{n, plural, few {a} other {b} =x {c}}', /whole number/],
    ['{name', /ended/],
    ['name}', /unmatched/],
    ['{}', /argument/],
    ['{1abc}', /argument name/],
    ['{@Bad.key}', /reference/],
    ['{@a.b, x}', /expected/],
  ];
  for (const [text, re] of refused) {
    assert.throws(() => parse(text), (e) => e instanceof MessageError && re.test(e.message) && typeof e.offset === 'number', text);
  }
});

test('describe and argProblems: kinds, mixed uses, code arguments', () => {
  const s = describe(parse('{n, plural, one {# of {who}} other {#}} <b>{when, relative}</b> {@a.b}'));
  assert.deepEqual([...s.args.keys()].sort(), ['n', 'when', 'who']);
  assert.deepEqual(s.tags, ['b']);
  assert.deepEqual(s.refs, ['a.b']);
  assert.match(argProblems(describe(parse('{x} {x, number}')), {})[0], /used both as/);
  assert.match(argProblems(describe(parse('Paid {m}')), { m: { code: ['cash'] } })[0], /shown as it is/);
  assert.match(argProblems(describe(parse('{m, select, card {a} other {b}}')), { m: { code: ['cash'] } })[0], /not one of its codes/);
  assert.deepEqual(argProblems(describe(parse('{m, select, cash {a} other {b}}')), { m: { code: ['cash'] } }), []);
  assert.match(argProblems(describe(parse('{n}')), { n: 'compact' })[0], /compact/);
  assert.match(argProblems(describe(parse('{p, number}')), { p: 'ltr' })[0], /used as a number/);
  assert.equal(literalText(parse('A {x} <b>b</b> {n, plural, one {c} other {d}}')), 'A  b  c d');
});

test('references resolve in the same language; unknown keys and cycles are errors', () => {
  const en = new Map();
  const add = (key, text, extra = {}) => en.set(key, { key, text, ...extra });
  add('client.home.inviteCode', 'Invite code');
  add('coach.a.quote', 'Tap “{@client.home.inviteCode}”.');
  add('coach.a.nested', 'See: {@coach.a.quote}');
  add('coach.a.unknown', 'Tap {@coach.a.missing}');
  add('coach.a.one', 'One {@coach.a.two}');
  add('coach.a.two', 'Two {@coach.a.one}');
  add('coach.a.args', 'Hi {name}');
  add('coach.a.refArgs', 'Say “{@coach.a.args}”');
  const tr = new Map([['zu', new Map([['client.home.inviteCode', { t: 'Ikhodi', h: '', by: 'mt' }]])]]);
  const comp = new Compiler(en, tr);
  assert.equal(comp.compiled('en', 'coach.a.quote').compiled, 'Tap “Invite code”.');
  assert.equal(comp.compiled('en', 'coach.a.nested').compiled, 'See: Tap “Invite code”.');
  assert.match(comp.compiled('en', 'coach.a.unknown').error.message, /unknown reference \{@coach\.a\.missing\}/);
  assert.match(comp.compiled('en', 'coach.a.one').error.message, /cycle/);
  assert.match(comp.compiled('en', 'coach.a.refArgs').error.message, /arguments or tags/);
  // A stale translation shows English, which still quotes the label in the language when that one is translated.
  const zu = new Compiler(en, new Map([['zu', new Map([['client.home.inviteCode', { t: 'Ikhodi', h: hash('Invite code'), by: 'mt' }]])]]));
  assert.equal(zu.compiled('zu', 'coach.a.quote').compiled, 'Tap “Ikhodi”.');
});

