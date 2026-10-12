// The invite page reads codes exactly like the apps, and picks the language the way §3.3 says.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { SITE, loadInviteCore, loadTsModule } from './helpers.mjs';

const site = loadInviteCore();
const app = loadTsModule('apps/client/src/lib/invite-code.ts');
const CODE = /^[0-9A-HJKMNP-TV-Z]{8}$/;

describe('reading a code', () => {
  const corpus = [
    'K7QM2XJ9',
    'k7qm-2xj9',
    'K7QM 2XJ9',
    ' k7qm 2xj9 ',
    'KOQM-2XJl',
    'kiqm-2xjo',
    'K7QM\t2XJ9',
    'K7QM 2XJ9',
    'K7QM—2XJ9',
    'K7QM',
    'K7QM2XJ9U',
    'UUUUUUUU',
    'K7QM2XJ',
    'K7QM2XJ99',
    '',
    '--------',
    'ｋ７ｑｍ２ｘｊ９',
    'K7QM_2XJ9',
    'ıiİl0oO',
    'ß7QM2XJ9',
  ];

  test('the same as the apps’ normalizeCode and isCode, for every sample', () => {
    for (const s of corpus) {
      assert.equal(site.normalise(s), app.normalizeCode(s), JSON.stringify(s));
      assert.equal(CODE.test(site.normalise(s)), app.isCode(s), JSON.stringify(s));
    }
  });

  test('the same as the apps for 20,000 random strings', () => {
    const pool = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz -_\t.,!?/ıİßﬀ€ǅ'];
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 20000; i++) {
      const length = Math.floor(random() * 12);
      let s = '';
      for (let j = 0; j < length; j++) s += pool[Math.floor(random() * pool.length)];
      assert.equal(site.normalise(s), app.normalizeCode(s), JSON.stringify(s));
      assert.equal(CODE.test(site.normalise(s)), app.isCode(s), JSON.stringify(s));
    }
  });

  test('every code the apps can make comes back unchanged from its link', () => {
    const alphabet = app.CODE_ALPHABET;
    for (let i = 0; i < 2000; i++) {
      let code = '';
      for (let j = 0; j < 8; j++) code += alphabet[(i * 7 + j * 13 + ((i * j) % 5)) % alphabet.length];
      assert.equal(site.codeFromPath(`/i/${code}`), code);
      assert.equal(site.codeFromPath(`/i/${site.shown(code).toLowerCase()}`), code);
    }
  });

  test('links as people really send them', () => {
    const cases = [
      ['/i/K7QM2XJ9', 'K7QM2XJ9'],
      ['/i/k7qm-2xj9', 'K7QM2XJ9'],
      ['/i/K7QM2XJ9/', 'K7QM2XJ9'],
      ['/I/K7QM2XJ9', 'K7QM2XJ9'],
      ['/i/K7QM%202XJ9', 'K7QM2XJ9'],
      ['/i/K7QM-2XJ9.', 'K7QM2XJ9'],
      ['/i/K7QM-2XJ9).', 'K7QM2XJ9'],
      ['/i/K7QM-2XJ9!', 'K7QM2XJ9'],
      ['/i/K7QM-2XJ9%E2%80%9D', 'K7QM2XJ9'],
      ['/i/KOQM-2XJl', 'K0QM2XJ1'],
      ['/i/', null],
      ['/i', null],
      ['/i/bad', null],
      ['/i/K7QM', null],
      ['/i/K7QM2XJ9U', null],
      ['/i/%E0%A4%A', null],
      ['/i/K7QM.2XJ9', null],
      ['/terms', null],
      ['', null],
    ];
    for (const [path, want] of cases) assert.equal(site.codeFromPath(path), want, path);
  });

  test('a code is shown in two groups of four', () => {
    assert.equal(site.shown('K7QM2XJ9'), 'K7QM-2XJ9');
  });
});

describe('choosing the language', () => {
  const codes = JSON.parse(readFileSync(join(SITE, 'src/i/l/index.json'), 'utf8')).languages.map((l) => l.code);

  test('the site has English, Afrikaans and Arabic', () => {
    assert.deepEqual(codes, ['en', 'af', 'ar']);
  });

  test('a tag matches exactly first, then by its language', () => {
    assert.equal(site.matchLanguage('af', codes), 'af');
    assert.equal(site.matchLanguage('af-ZA', codes), 'af');
    assert.equal(site.matchLanguage('AR-eg', codes), 'ar');
    assert.equal(site.matchLanguage('en-GB', codes), 'en');
    assert.equal(site.matchLanguage('pt-BR', ['pt', 'pt-BR']), 'pt-BR');
    assert.equal(site.matchLanguage('pt-PT', ['pt', 'pt-BR']), 'pt');
    for (const bad of ['fr', 'x', '', null, undefined, '<b>', 'af_ZA', '../en', 'en-']) {
      assert.equal(site.matchLanguage(bad, codes), null, String(bad));
    }
  });

  test('?l= in the link wins and goes on to the app', () => {
    assert.deepEqual({ ...site.pickLanguage('af', ['ar-EG'], codes) }, { lang: 'af', explicit: true });
    assert.deepEqual({ ...site.pickLanguage('ar-EG', ['en'], codes) }, { lang: 'ar', explicit: true });
  });

  test('else the phone’s languages, in the order the person put them', () => {
    assert.deepEqual({ ...site.pickLanguage(null, ['fr-FR', 'ar-EG', 'af'], codes) }, { lang: 'ar', explicit: false });
    assert.deepEqual({ ...site.pickLanguage('zz', ['af-ZA', 'en'], codes) }, { lang: 'af', explicit: false });
  });

  test('else English', () => {
    assert.deepEqual({ ...site.pickLanguage(null, ['de-DE', 'fr'], codes) }, { lang: 'en', explicit: false });
    assert.deepEqual({ ...site.pickLanguage(null, [], codes) }, { lang: 'en', explicit: false });
    assert.deepEqual({ ...site.pickLanguage(null, undefined, codes) }, { lang: 'en', explicit: false });
  });

  test('Arabic reads right to left', () => {
    const rtl = ['ar', 'fa', 'he', 'ur'];
    assert.equal(site.isRtl('ar', rtl), true);
    assert.equal(site.isRtl('ar-EG', rtl), true);
    assert.equal(site.isRtl('af', rtl), false);
    assert.equal(site.isRtl('en', rtl), false);
  });
});

test('the Play link carries the code (and an asked-for language) to the app after the install', () => {
  const play = 'https://play.google.com/store/apps/details?id=com.voltrix.client';
  assert.equal(site.playLink(play, 'K7QM2XJ9', null), `${play}&referrer=invite%3DK7QM2XJ9`);
  assert.equal(site.playLink(play, 'K7QM2XJ9', 'af'), `${play}&referrer=invite%3DK7QM2XJ9%26l%3Daf`);
  const referrer = new URL(site.playLink(play, 'K7QM2XJ9', 'ar')).searchParams.get('referrer');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(referrer)), { invite: 'K7QM2XJ9', l: 'ar' });
});
