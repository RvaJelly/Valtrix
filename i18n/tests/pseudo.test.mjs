// Pseudo-locales (DESIGN 11): en-XA grows each message to its fit class's budget, or to max; ar-XB starts with RLM,
// overrides only literal text, keeps formatter output and # in LRI ... PDI, and has Arabic's six categories.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FSI, LRI, PDF, PDI, RLM, RLO } from '../core/bidi.ts';
import { compileText } from '../core/message.ts';
import { renderText } from '../core/render.ts';
import { FIT, graphemes, pseudoTarget } from '../tools/lib/fit.mjs';
import { ARABIC_CATEGORIES, accent, arXB, enXA, literalLength, pseudo } from '../tools/pseudo.mjs';
import { env } from './fixtures/engine/helpers.mjs';

const c = compileText;

test('en-XA: accented letters in brackets, "Settings" as DESIGN 11 shows it', () => {
  assert.equal(accent('Settings'), 'Šéţţîñĝš');
  const out = enXA(c('Settings'), { fit: 'header' });
  assert.match(out, /^\[Šéţţîñĝš one/);
  assert.ok(out.endsWith(']'));
});

test('en-XA grows to each fit class budget, never below its floor', () => {
  for (const text of ['OK', 'Save', 'Settings', 'Units and formats', 'Your trainer will see this note before the session.']) {
    for (const fit of Object.keys(FIT)) {
      const out = enXA(c(text), { fit });
      const want = pseudoTarget(graphemes(text), fit);
      assert.equal(graphemes(out), want, `${fit}: ${text}`);
      assert.ok(want >= Math.ceil(FIT[fit].ratio * graphemes(text) - 1e-9), `${fit} ratio`);
    }
  }
  // At least twice the English for short body and long messages.
  assert.ok(graphemes(enXA(c('Done'), { fit: 'body' })) >= 8);
  assert.ok(graphemes(enXA(c('Done'), {})) >= 8, 'no fit is body');
});

test('en-XA: exactly max where one is set, cutting the text when it must', () => {
  assert.equal(graphemes(enXA(c('Mute'), { fit: 'button', max: 10 })), 10);
  const cut = enXA(c('A very long label for a call control'), { fit: 'button', max: 12 });
  assert.equal(graphemes(cut), 12);
  assert.ok(cut.startsWith('[') && cut.endsWith(']'));
});

test('en-XA keeps arguments, tags and plurals, and counts only literal text', () => {
  const msg = c('{n, plural, one {# client of <b>{who}</b>} other {# clients}}', { who: 'name' });
  const out = enXA(msg, { fit: 'row' });
  assert.equal(out[0], '[');
  const plural = out.find((p) => Array.isArray(p) && p[0] === 4);
  assert.deepEqual(plural[2].one[0], [1, 'n', 'decimal']);
  assert.deepEqual(plural[2].one[2][0], 6);
  assert.deepEqual(plural[2].one[2][2], [[0, 'who']]);
  assert.equal(literalLength(msg), ' client of '.length, 'the longest branch, arguments left out');
  const shown = renderText(out, { n: 2, who: 'Thabo' }, env());
  assert.match(shown, /^\[2 çļîéñţš/);
  assert.ok(shown.endsWith(']'));
});

test('ar-XB: RLM first, RLO ... PDF around literal text only', () => {
  assert.equal(arXB(c('Settings')), RLM + RLO + 'Settings' + PDF);
  const out = arXB(c('Hello {name}, see you at {t, time}', { name: 'name' }));
  assert.deepEqual(out, [RLM + RLO + 'Hello ' + PDF, [0, 'name'], RLO + ', see you at ' + PDF + LRI, [3, 't', 'short'], PDI]);
});

test('ar-XB: formatter output and # sit in LRI ... PDI; arguments stay isolated by the renderer', () => {
  const msg = arXB(c('{d, date, short} {n, number} {w, relative} for {who}', { who: 'name' }));
  const shown = renderText(msg, { d: '2026-11-16T00:00:00Z', n: 18, w: '2026-11-15T07:00:00Z', who: 'Thabo' }, env('ar-XB', true));
  assert.ok(shown.startsWith(RLM));
  assert.ok(shown.includes(`${LRI}D(2026-11-16,short)${PDI}`));
  assert.ok(shown.includes(`${LRI}18${PDI}`));
  assert.ok(shown.includes(`${LRI}yesterday${PDI}`));
  assert.ok(shown.includes(`${FSI}Thabo${PDI}`));
  // DESIGN 11's bidi check: every value inside a text with an override sits in an isolate.
  for (const v of ['Thabo', '18', 'D(2026-11-16,short)']) {
    const at = shown.indexOf(v);
    const before = shown.slice(0, at);
    assert.ok([FSI, LRI].includes(before[before.length - 1]), v);
    assert.equal(shown[at + v.length], PDI, v);
  }
});

test('ar-XB: plurals take Arabic\'s six categories, each the English branch prefixed with its category', () => {
  const msg = arXB(c('{n, plural, =0 {nobody} one {# client} other {# clients}}'));
  const p = msg.find((x) => Array.isArray(x) && x[0] === 4);
  assert.deepEqual(Object.keys(p[2]).filter((k) => !k.startsWith('=')).sort(), [...ARABIC_CATEGORIES].sort());
  assert.deepEqual(p[2].one, ['[one] ' + LRI, [1, 'n', 'decimal'], PDI + RLO + ' client' + PDF]);
  assert.deepEqual(p[2].few, ['[few] ' + LRI, [1, 'n', 'decimal'], PDI + RLO + ' clients' + PDF]);
  assert.deepEqual(p[2]['=0'], [RLO + 'nobody' + PDF]);
  const e = env('ar', true);
  const show = (n) => renderText(msg, { n }, e).replace(/[‏‮‬⁦⁩]/g, '');
  assert.deepEqual([0, 1, 2, 3, 11, 100].map(show), ['nobody', '[one] 1 client', '[two] 2 clients', '[few] 3 clients', '[many] 11 clients', '[other] 100 clients']);
});

test('ar-XB: in a message with a max, a one-letter category and the branch held to max, as en-XA is', () => {
  const visible = (x) => x.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  const stat = c('{which, select, today {Today} other {{days, plural, one {# day} other {# days}}}}');
  const msg = arXB(stat, { max: 12 });
  const e = env('ar', true);
  const show = (days) => visible(renderText(msg, { which: 'other', days }, e));
  assert.deepEqual([0, 1, 2, 3, 11, 23, 100].map(show), ['[z] 0 days', '[o] 1 day', '[t] 2 days', '[f] 3 days', '[m] 11 days', '[m] 23 days', '[x] 100 days']);
  assert.equal(visible(renderText(msg, { which: 'today', days: 0 }, e)), 'Today');
  // Literal text (arguments left out) never over max, the marker included; a long branch is cut.
  const long = arXB(c('Seen {n, plural, one {# time by one person} other {# times by everyone}}'), { max: 16 });
  const shown = visible(renderText(long, { n: 7 }, e));
  assert.ok(graphemes(shown.replace('7', '')) <= 16, shown);
  assert.equal(shown, 'Seen [f] 7 times ');
  // Without a max the full category name stays.
  assert.equal(visible(renderText(arXB(stat), { which: 'other', days: 23 }, e)), '[many] 23 days');
  assert.equal(visible(renderText(pseudo('ar-XB', stat, { max: 12 }), { which: 'other', days: 23 }, e)), '[m] 23 days');
});

test('pseudo() leaves messages that are never translated alone, and refuses other locales', () => {
  const msg = c('Use Voltrix in Zulu?');
  assert.equal(pseudo('en-XA', msg, { translate: false }), msg);
  assert.equal(pseudo('ar-XB', msg, { translate: false }), msg);
  assert.throws(() => pseudo('fr', msg), /not a pseudo-locale/);
});

test('the command line prints what a message becomes', () => {
  const tool = fileURLToPath(new URL('../tools/pseudo.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [tool, '--locale', 'en-XA', '--text', 'Settings', '--fit', 'header'], { encoding: 'utf8' });
  assert.equal(JSON.parse(out), enXA(c('Settings'), { fit: 'header' }));
  const rtl = execFileSync(process.execPath, [tool, '--locale', 'ar-XB', '--text', 'Hi'], { encoding: 'utf8' });
  assert.equal(rtl.trim(), '"\\u200F\\u202EHi\\u202C"');
});
