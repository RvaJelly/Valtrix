// The language the language suite's invite case names (e2e/suites/language.mjs): one the harness's build does not list,
// worked out from the build's own list, never a fixed code. Afrikaans was fixed there until it had translations, and a
// harness build lists every language that has some.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';

import { loadAll } from '../../i18n/tools/lib/catalog.mjs';
import { REPO } from '../lib/paths.mjs';
import { listedLanguages, unlistedLanguage } from '../suites/language.mjs';

const LOCALES = [{ code: 'en' }, { code: 'af' }, { code: 'zu' }, { code: 'ha' }, { code: 'yo' }, { code: 'en-XA', pseudo: true }, { code: 'ar-XB', pseudo: true }];

test('the first language the build leaves out, in the order of locales.json', () => {
  assert.deepEqual(unlistedLanguage(LOCALES, ['en', 'af', 'zu', 'en-XA', 'ar-XB']), { code: 'ha', passed: [] });
  assert.deepEqual(unlistedLanguage(LOCALES, ['en', 'zu', 'ha']), { code: 'af', passed: [] });
  assert.deepEqual(unlistedLanguage(LOCALES, ['en']), { code: 'af', passed: [] });
});

test('none when every language is listed: English and the pseudo-locales never count', () => {
  assert.deepEqual(unlistedLanguage(LOCALES, LOCALES.map((l) => l.code)), { code: null, passed: [] });
  assert.deepEqual(unlistedLanguage(LOCALES, ['af', 'zu', 'ha', 'yo']), { code: null, passed: [] });
});

test('a code the app reads as a listed language is passed over for the next', () => {
  const locales = [{ code: 'en' }, { code: 'nb' }, { code: 'nn' }, { code: 'ha' }];
  assert.deepEqual(unlistedLanguage(locales, ['en', 'nb']), { code: 'ha', passed: [{ code: 'nn', means: 'nb' }] });
  assert.deepEqual(unlistedLanguage(locales, ['en', 'nb', 'ha']), { code: null, passed: [{ code: 'nn', means: 'nb' }] });
  assert.deepEqual(unlistedLanguage(locales, ['en']), { code: 'nb', passed: [] });
});

test('the build lists a language with a translation of an app text, not one translated for the website alone', () => {
  const { en } = loadAll(join(REPO, 'i18n'));
  const text = { t: 'x', h: '00000000', by: 'mt' };
  // Codes no status file names, so only the planted translations count.
  const locales = [{ code: 'en' }, { code: 'qaa' }, { code: 'qab' }, { code: 'qac' }, { code: 'en-XA', pseudo: true }];
  const tr = new Map([
    ['qaa', new Map([['language.picker.title', text]])],
    ['qab', new Map([['site.invite.title', text]])],
  ]);
  const listed = listedLanguages('client', { locales, en, tr });
  assert.deepEqual(listed, ['en', 'qaa', 'en-XA']);
  assert.equal(unlistedLanguage(locales, listed).code, 'qab');
});

test('on this checkout: Afrikaans is listed in both apps, and the language picked is not', () => {
  const catalog = loadAll(join(REPO, 'i18n'));
  for (const app of ['coach', 'client']) {
    const listed = listedLanguages(app, catalog);
    for (const code of ['en', 'af', 'en-XA', 'ar-XB']) assert.ok(listed.includes(code), `${app}: ${code}`);
    const { code } = unlistedLanguage(catalog.locales, listed);
    if (code === null) for (const l of catalog.locales) assert.ok(listed.includes(l.code), `${app}: ${l.code}`);
    else assert.ok(!listed.includes(code), `${app}: ${code}`);
  }
});
