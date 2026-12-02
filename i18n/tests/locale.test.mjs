// Locale matching (DESIGN 2.2): exact tag, language plus script, the variant and alias rules, the language alone,
// then nothing; a language that comes in variants never falls back to another variant.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { aliasTable, candidates, matchLocale, matchLocales, parseTag } from '../core/locale.ts';

const SUPPORTED = JSON.parse(readFileSync(new URL('../locales.json', import.meta.url), 'utf8')).filter((l) => !l.pseudo).map((l) => l.code);
const m = (tag) => matchLocale(tag, SUPPORTED);

test('the language list has the variant codes the rules name', () => {
  for (const c of ['zh-Hans', 'zh-Hant', 'pt-BR', 'pt-PT', 'es', 'es-419', 'nb', 'fil', 'he', 'id', 'ckb']) assert.ok(SUPPORTED.includes(c), c);
  assert.equal(SUPPORTED.length, 99);
});

test('parseTag reads BCP 47, POSIX and Android forms', () => {
  assert.deepEqual(parseTag('en-ZA'), { language: 'en', script: '', region: 'ZA' });
  assert.deepEqual(parseTag('en_ZA.UTF-8@euro'), { language: 'en', script: '', region: 'ZA' });
  assert.deepEqual(parseTag('en-rZA'), { language: 'en', script: '', region: 'ZA' });
  assert.deepEqual(parseTag('ZH-hant-tw'), { language: 'zh', script: 'Hant', region: 'TW' });
  assert.deepEqual(parseTag('es-419'), { language: 'es', script: '', region: '419' });
  assert.deepEqual(parseTag('de-DE-u-co-phonebk'), { language: 'de', script: '', region: 'DE' });
  assert.equal(parseTag(''), null);
  assert.equal(parseTag('C'), null);
  assert.equal(parseTag('und'), null);
  assert.equal(parseTag('123'), null);
});

test('exact tags and language plus script come first', () => {
  assert.equal(m('zu'), 'zu');
  assert.equal(m('pt-PT'), 'pt-PT');
  assert.equal(m('es-419'), 'es-419');
  assert.equal(m('zh-Hant'), 'zh-Hant');
  assert.equal(m('zh-Hans-HK'), 'zh-Hans', 'the script beats the region');
  assert.equal(m('zh-Hant-CN'), 'zh-Hant');
  assert.deepEqual(candidates('sr-Cyrl-RS').slice(0, 2), ['sr-Cyrl-RS', 'sr-Cyrl']);
});

test('then the language alone', () => {
  assert.equal(m('en-US'), 'en');
  assert.equal(m('en-GB'), 'en');
  assert.equal(m('fr-CA'), 'fr');
  assert.equal(m('de-AT'), 'de');
  assert.equal(m('af-NA'), 'af');
  assert.equal(m('ar-EG'), 'ar');
  assert.equal(m('sr-Latn'), 'sr', 'no Latin Serbian is offered: the language alone');
});

test('Portuguese by region: pt-PT and its children, pt-BR otherwise', () => {
  for (const t of ['pt-AO', 'pt-MZ', 'pt-CV', 'pt-PT', 'pt-LU', 'pt-CH']) assert.equal(m(t), 'pt-PT', t);
  for (const t of ['pt-BR', 'pt', 'pt-US']) assert.equal(m(t), 'pt-BR', t);
});

test('Spanish by region: es-419 for Latin America and the US, es otherwise', () => {
  for (const t of ['es-AR', 'es-MX', 'es-US', 'es-CO', 'es-419']) assert.equal(m(t), 'es-419', t);
  for (const t of ['es-ES', 'es', 'es-GQ']) assert.equal(m(t), 'es', t);
});

test('Chinese by script, then by region', () => {
  for (const t of ['zh-HK', 'zh-TW', 'zh-MO']) assert.equal(m(t), 'zh-Hant', t);
  for (const t of ['zh-CN', 'zh-SG', 'zh', 'zh-MY']) assert.equal(m(t), 'zh-Hans', t);
  assert.equal(m('zh-Latn'), null, 'Chinese in another script is no variant Voltrix has');
});

test('old and merged codes', () => {
  for (const t of ['nb', 'no', 'nn', 'nb-NO', 'nn-NO', 'no-NO']) assert.equal(m(t), 'nb', t);
  for (const t of ['fil', 'tl', 'tl-PH', 'fil-PH']) assert.equal(m(t), 'fil', t);
  assert.equal(m('iw'), 'he');
  assert.equal(m('iw-IL'), 'he');
  assert.equal(m('in'), 'id');
  assert.equal(m('in-ID'), 'id');
  assert.equal(m('mo'), 'ro');
});

test('Kurdish only in Arabic script, as Central Kurdish', () => {
  assert.equal(m('ku-Arab'), 'ckb');
  assert.equal(m('ku-Arab-IQ'), 'ckb');
  assert.equal(m('ckb-IQ'), 'ckb');
  assert.equal(m('ku'), null);
  assert.equal(m('ku-Latn-TR'), null);
});

test('then nothing', () => {
  assert.equal(m('tlh'), null);
  assert.equal(m('xx-YY'), null);
  assert.equal(m(''), null);
  assert.equal(matchLocale('fr-CA', ['en', 'zu']), null);
});

test('matchLocales: up to three distinct languages in the device order', () => {
  assert.deepEqual(matchLocales(['zu-ZA', 'en-ZA', 'en-US', 'af', 'xh'], SUPPORTED), ['zu', 'en', 'af']);
  assert.deepEqual(matchLocales(['tlh', 'pt-AO', 'pt-PT'], SUPPORTED, 3), ['pt-PT']);
  assert.deepEqual(matchLocales(['ja', 'ko', 'th', 'vi'], SUPPORTED, 2), ['ja', 'ko']);
});

test('aliasTable gives the same answers as the matcher', () => {
  const t = aliasTable();
  for (const [tag, code] of Object.entries(t)) {
    if (!SUPPORTED.includes(code)) continue; // ji -> yi, jw -> jv: no such languages here
    assert.equal(m(tag), code, tag);
  }
  assert.equal(t['zh-TW'], 'zh-Hant');
  assert.equal(t['es-AR'], 'es-419');
  assert.equal(t['ku-Arab'], 'ckb');
});
