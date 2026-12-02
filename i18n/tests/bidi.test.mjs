// Direction and isolation marks (DESIGN 1.7, 5.1, 11).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FSI, LRI, LRM, PDF, PDI, RLM, RLO, dirOf, hasMarks, isRtl, isolate, isolateLtr, plainLtr, stripMarks } from '../core/bidi.ts';
import { compileText } from '../core/message.ts';
import { renderText } from '../core/render.ts';
import { env } from './fixtures/engine/helpers.mjs';

test('the marks are the Unicode characters DESIGN 1.7 and 11 name', () => {
  assert.deepEqual([LRM, RLM, LRI, FSI, PDI, RLO, PDF].map((m) => m.codePointAt(0).toString(16)), ['200e', '200f', '2066', '2068', '2069', '202e', '202c']);
});

test('dirOf: the script subtag decides, then the language', () => {
  for (const l of ['ar', 'he', 'fa', 'ur', 'ps', 'ckb', 'ar-EG', 'ar_EG', 'az-Arab', 'uz-Arab', 'pa-Arab', 'iw', 'ar-XB']) assert.equal(dirOf(l), 'rtl', l);
  for (const l of ['en', 'zu', 'ru', 'ja', 'en-XA', 'sd-Deva', 'ku-Latn', 'az', 'ar-Latn', 'zh-Hant', 'tr-u-nu-arab']) assert.equal(dirOf(l), 'ltr', l);
  assert.equal(isRtl('he-IL'), true);
});

test('isolate, isolateLtr and plainLtr leave empty values alone', () => {
  assert.equal(isolate('Ayşe'), `${FSI}Ayşe${PDI}`);
  assert.equal(isolate(''), '');
  assert.equal(isolateLtr('a@b.co'), `${LRI}a@b.co${PDI}`);
  assert.equal(isolateLtr(''), '');
  assert.equal(plainLtr('+27 82', true), `${LRM}+27 82${LRM}`);
  assert.equal(plainLtr('+27 82', false), '+27 82');
  assert.equal(plainLtr('', true), '');
});

test('stripMarks and hasMarks', () => {
  const s = `${RLM}${RLO}abc${PDF} ${LRI}1${PDI} ${FSI}x${PDI}${LRM}؜`;
  assert.equal(hasMarks(s), true);
  assert.equal(stripMarks(s), 'abc 1 x');
  assert.equal(hasMarks('plain'), false);
});

test('placement in a right-to-left sentence: FSI around names, LRI around ltr values, LRM from plain', () => {
  const msg = compileText('اتصل بـ {who} على {phone} الساعة {t, time}', { who: 'name', phone: 'ltr' });
  const values = { who: 'Thabo', phone: '+27 82 555 0101', t: '2026-11-16T18:00:00Z' };
  assert.equal(renderText(msg, values, env('ar', true)), `اتصل بـ ${FSI}Thabo${PDI} على ${LRI}+27 82 555 0101${PDI} الساعة T(18:00)`);
  assert.equal(renderText(msg, values, env('ar', true), 'plain'), `اتصل بـ Thabo على ${LRM}+27 82 555 0101${LRM} الساعة T(18:00)`);
  // Left to right: plain adds nothing.
  assert.equal(renderText(compileText('Call {p}', { p: 'ltr' }), { p: '+27' }, env('en', false), 'plain'), 'Call +27');
});
