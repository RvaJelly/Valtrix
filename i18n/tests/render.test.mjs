// The renderer (DESIGN 1.3, 1.7, 1.8, 1.10, 4.3) and createI18n (1.5, 1.11): isolation, plurals through a PluralFn
// that takes the operand string, compact plurals, select, tags, relative-time context, the key map.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FSI, LRI, LRM, PDI } from '../core/bidi.ts';
import { BUNDLE_VERSION, createI18n, readBundle } from '../core/index.ts';
import { compileText } from '../core/message.ts';
import { pluralCase, renderRich, renderText } from '../core/render.ts';
import { env, stubFormatters, stubPlural } from './fixtures/engine/helpers.mjs';

const c = compileText;

test('text and name arguments are wrapped in FSI and PDI; ltr ones in LRI and PDI; formatted values are not', () => {
  const e = env();
  assert.equal(renderText(c('Hello {name}!', { name: 'name' }), { name: 'Thabo' }, e), `Hello ${FSI}Thabo${PDI}!`);
  assert.equal(renderText(c('Call {p}', { p: 'ltr' }), { p: '+27 82 555 0101' }, e), `Call ${LRI}+27 82 555 0101${PDI}`);
  assert.equal(renderText(c('{n, number} at {d, time} on {d, date, short}'), { n: 5, d: '2026-11-16T09:30:00Z' }, e), '5 at T(09:30) on D(2026-11-16,short)');
  // Nothing to show, no marks.
  assert.equal(renderText(c('[{x}]'), { x: '' }, e), '[]');
  assert.equal(renderText(c('[{x}]'), {}, e), '[]');
});

test('plain: no isolates; in a right-to-left language LRM on both sides of an ltr argument', () => {
  const kinds = { p: 'ltr', name: 'name' };
  const msg = c('{name}: {p}', kinds);
  assert.equal(renderText(msg, { name: 'Thabo', p: '+27 82' }, env('en', false), 'plain'), 'Thabo: +27 82');
  assert.equal(renderText(msg, { name: 'ثابو', p: '+27 82' }, env('ar', true), 'plain'), `ثابو: ${LRM}+27 82${LRM}`);
  assert.equal(renderText(msg, { name: 'ثابو', p: '+27 82' }, env('ar', true), 'isolated'), `${FSI}ثابو${PDI}: ${LRI}+27 82${PDI}`);
});

test('plurals: the PluralFn gets the operand string; =n first; other as the fallback', () => {
  const seen = [];
  const calls = [];
  const e = env('en', false, { plural: stubPlural(seen), formatters: stubFormatters(calls) });
  const msg = c('{n, plural, =0 {none} one {# client} other {# clients}}');
  assert.equal(renderText(msg, { n: 0 }, e), 'none');
  assert.equal(seen.length, 0, 'an exact match needs no plural rule');
  assert.equal(renderText(msg, { n: 1 }, e), '1 client');
  assert.equal(renderText(msg, { n: 2 }, e), '2 clients');
  assert.deepEqual(seen.map((s) => s[1]), ['1', '2']);
  assert.ok(seen.every(([, n]) => typeof n === 'string'));
  assert.equal(renderText(msg, { n: NaN }, e), ' clients', 'no number, no digits');
  assert.equal(renderText(msg, {}, e), ' clients');
  // A category the message lacks falls back to other.
  assert.equal(pluralCase({ other: [] }, 1, false, e), 'other');
});

test('Russian and Arabic categories through the operand', () => {
  const ru = c('{n, plural, one {# клиент} few {# клиента} many {# клиентов} other {# клиента}}');
  const e = env('ru');
  assert.deepEqual([1, 2, 5, 21, 1.5].map((n) => renderText(ru, { n }, e)), ['1 клиент', '2 клиента', '5 клиентов', '21 клиент', '1.5 клиента']);
  const ar = c('{n, plural, zero {z} one {o} two {t} few {f#} many {m#} other {x#}}');
  const ea = env('ar', true);
  assert.deepEqual([0, 1, 2, 3, 11, 100].map((n) => renderText(ar, { n }, ea)), ['z', 'o', 't', 'f3', 'm11', 'x100']);
});

test('compact plurals take the compact operand and # shows the compact number', () => {
  const seen = [];
  const e = env('en', false, { plural: stubPlural(seen) });
  const msg = c('{n, plural, one {# like} other {# likes}}', { n: 'compact' });
  assert.equal(renderText(msg, { n: 1 }, e), '1 like');
  assert.equal(renderText(msg, { n: 1234 }, e), '1.2K likes');
  assert.deepEqual(seen.map((s) => s[1]), ['1', '1.2c3']);
});

test('select: the value names the branch, other otherwise; nested in a plural', () => {
  const e = env();
  const msg = c('{n, plural, one {{k, select, call {# call} other {# session}}} other {{k, select, call {# calls} other {# sessions}}}}');
  assert.equal(renderText(msg, { n: 1, k: 'call' }, e), '1 call');
  assert.equal(renderText(msg, { n: 3, k: 'session' }, e), '3 sessions');
  assert.equal(renderText(msg, { n: 3, k: 'unknown' }, e), '3 sessions');
  assert.equal(renderText(msg, { n: 3 }, e), '3 sessions');
});

test('tags: rich parts nest; plain text keeps their content', () => {
  const e = env();
  const msg = c('Read the <link>terms of <b>{who}</b></link>.', { who: 'name' });
  assert.deepEqual(renderRich(msg, { who: 'Ayşe' }, e), [
    'Read the ',
    { tag: 'link', children: ['terms of ', { tag: 'b', children: [`${FSI}Ayşe${PDI}`] }] },
    '.',
  ]);
  assert.equal(renderText(msg, { who: 'Ayşe' }, e), `Read the terms of ${FSI}Ayşe${PDI}.`);
  assert.deepEqual(renderRich('Just text', {}, e), ['Just text']);
  assert.deepEqual(renderRich('', {}, e), []);
});

test('relative times know where they sit: start, middle or standalone', () => {
  const calls = [];
  const e = env('en', false, { formatters: stubFormatters(calls) });
  const when = '2026-11-15T07:00:00Z';
  assert.equal(renderText(c('{w, relative}'), { w: when }, e), 'yesterday');
  assert.equal(renderText(c('{w, relative} at 9'), { w: when }, e), 'Yesterday at 9');
  assert.equal(renderText(c('Seen {w, relative}'), { w: when }, e), 'Seen yesterday');
  assert.deepEqual(calls.filter((x) => x[0] === 'relative').map((x) => x[2]), ['standalone', 'start', 'middle']);
});

test('createI18n: t, plain, parts, has, index; unknown keys show the key; the key map', () => {
  const keys = ['a.b.hello', 'a.b.terms'];
  const bundle = { v: 1, locale: 'en', dir: 'ltr', hash: 'h1', keys, messages: [c('Hi {n}', { n: 'name' }), c('<link>Terms</link>')] };
  const i = createI18n({ locale: 'en', bundle, plural: stubPlural(), formatters: stubFormatters() });
  assert.equal(i.t('a.b.hello', { n: 'Lindiwe' }), `Hi ${FSI}Lindiwe${PDI}`);
  assert.equal(i.plain('a.b.hello', { n: 'Lindiwe' }), 'Hi Lindiwe');
  assert.deepEqual(i.parts('a.b.terms'), [{ tag: 'link', children: ['Terms'] }]);
  assert.equal(i.t('a.b.nothing'), 'a.b.nothing');
  assert.equal(i.has('a.b.terms'), true);
  assert.equal(i.index('a.b.terms'), 1);
  assert.equal(i.index('x.y.z'), -1);
  assert.equal(i.dir, 'ltr');
  const k = createI18n({ locale: 'ar', bundle: { ...bundle, keys: undefined, dir: 'rtl' }, keys, plural: stubPlural(), formatters: stubFormatters(), keyMap: true });
  assert.equal(k.t('a.b.terms'), '⟦1⟧');
  assert.equal(k.dir, 'rtl');
  assert.throws(() => createI18n({ locale: 'en', bundle: { ...bundle, keys: undefined }, plural: stubPlural(), formatters: stubFormatters() }), /key list/);
});

test('readBundle refuses damaged bundles and bundles for another key list', () => {
  const b = { v: BUNDLE_VERSION, locale: 'zu', dir: 'ltr', hash: 'abc', messages: ['x', ['y ', [0, 'n']]] };
  assert.deepEqual(readBundle(JSON.stringify(b), 'abc'), b);
  assert.equal(readBundle(JSON.stringify(b), 'other'), null);
  assert.equal(readBundle('{not json', 'abc'), null);
  assert.equal(readBundle(JSON.stringify({ ...b, v: 2 }), 'abc'), null);
  assert.equal(readBundle(JSON.stringify({ ...b, messages: [1] }), 'abc'), null);
  assert.equal(readBundle(JSON.stringify({ ...b, dir: 'up' }), 'abc'), null);
});
