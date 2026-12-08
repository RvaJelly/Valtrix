// The invite page reads codes exactly like the apps, and picks the language the way §3.3 and design-worldwide
// §9.2 say.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { KEPT } from '../../i18n/tools/lib/targets/site.mjs';
import { visibleLanguages } from '../../i18n/tools/lib/sources.mjs';
import { REPO, SITE, loadInviteCore, loadTsModule } from './helpers.mjs';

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
  const index = JSON.parse(readFileSync(join(SITE, 'src/i/l/index.json'), 'utf8'));
  const codes = index.languages.map((l) => l.code);
  const aliases = index.aliases;

  test('the site has every visible language, English first', () => {
    const locales = JSON.parse(readFileSync(join(REPO, 'i18n/locales.json'), 'utf8'));
    const visible = visibleLanguages({ locales, i18nDir: join(REPO, 'i18n') });
    // Today's hand-made Afrikaans and Arabic stay until those languages are visible (design-worldwide §9.2).
    const kept = KEPT.filter((code) => !visible.includes(code) && existsSync(join(SITE, 'src/i/l', `${code}.json`)));
    assert.equal(codes[0], 'en');
    assert.deepEqual([...codes].sort(), ['en', ...visible, ...kept].sort());
  });

  test('a tag matches exactly first, then through the alias table, then by its language', () => {
    assert.equal(site.matchLanguage('af', codes, aliases), 'af');
    assert.equal(site.matchLanguage('af-ZA', codes, aliases), 'af');
    assert.equal(site.matchLanguage('af_ZA.UTF-8', codes, aliases), 'af');
    assert.equal(site.matchLanguage('AR-eg', codes, aliases), 'ar');
    assert.equal(site.matchLanguage('en-GB', codes, aliases), 'en');
    const variants = ['en', 'zh-Hans', 'zh-Hant', 'pt-BR', 'pt-PT', 'es', 'es-419', 'nb', 'he', 'ckb'];
    assert.equal(site.matchLanguage('zh-TW', variants, aliases), 'zh-Hant');
    assert.equal(site.matchLanguage('zh-HK', variants, aliases), 'zh-Hant');
    assert.equal(site.matchLanguage('zh-CN', variants, aliases), 'zh-Hans');
    assert.equal(site.matchLanguage('zh', variants, aliases), 'zh-Hans');
    assert.equal(site.matchLanguage('zh-Hant-CN', variants, aliases), 'zh-Hant');
    assert.equal(site.matchLanguage('zh-Latn', variants, aliases), null);
    assert.equal(site.matchLanguage('pt-PT', variants, aliases), 'pt-PT');
    assert.equal(site.matchLanguage('pt-AO', variants, aliases), 'pt-PT');
    assert.equal(site.matchLanguage('pt', variants, aliases), 'pt-BR');
    assert.equal(site.matchLanguage('es-AR', variants, aliases), 'es-419');
    assert.equal(site.matchLanguage('es-ES', variants, aliases), 'es');
    assert.equal(site.matchLanguage('no', variants, aliases), 'nb');
    assert.equal(site.matchLanguage('iw-IL', variants, aliases), 'he');
    assert.equal(site.matchLanguage('ku-Arab-IQ', variants, aliases), 'ckb');
    // A variant the site lacks is no match: never Spain's Spanish for Argentina, never Brazil's for Portugal.
    assert.equal(site.matchLanguage('es-AR', ['en', 'es'], aliases), null);
    assert.equal(site.matchLanguage('pt-PT', ['en', 'pt-BR'], aliases), null);
    // Without the table (index.json could not be read), exact codes and languages still match.
    assert.equal(site.matchLanguage('af-ZA', codes), 'af');
    for (const bad of ['fr', 'x', '', null, undefined, '<b>', '../en', 'und', '*', 'C']) {
      assert.equal(site.matchLanguage(bad, codes, aliases), null, String(bad));
    }
  });

  test('?l= in the link wins and goes on to the app', () => {
    assert.deepEqual({ ...site.pickLanguage('af', ['ar-EG'], codes, aliases) }, { lang: 'af', explicit: true });
    assert.deepEqual({ ...site.pickLanguage('ar-EG', ['en'], codes, aliases) }, { lang: 'ar', explicit: true });
    const variants = ['en', 'zh-Hans', 'zh-Hant'];
    assert.deepEqual({ ...site.pickLanguage('zh-Hant', ['zh-CN'], variants, aliases) }, { lang: 'zh-Hant', explicit: true });
  });

  test('else the phone’s languages, in the order the person put them', () => {
    assert.deepEqual({ ...site.pickLanguage(null, ['fr-FR', 'ar-EG', 'af'], codes, aliases) }, { lang: 'ar', explicit: false });
    assert.deepEqual({ ...site.pickLanguage('zz', ['af-ZA', 'en'], codes, aliases) }, { lang: 'af', explicit: false });
    const variants = ['en', 'es', 'zh-Hant'];
    assert.deepEqual({ ...site.pickLanguage(null, ['es-MX', 'zh-TW'], variants, aliases) }, { lang: 'zh-Hant', explicit: false });
  });

  test('else English', () => {
    assert.deepEqual({ ...site.pickLanguage(null, ['de-DE', 'fr'], codes, aliases) }, { lang: 'en', explicit: false });
    assert.deepEqual({ ...site.pickLanguage(null, [], codes, aliases) }, { lang: 'en', explicit: false });
    assert.deepEqual({ ...site.pickLanguage(null, undefined, codes, aliases) }, { lang: 'en', explicit: false });
  });

  test('right-to-left languages read right to left', () => {
    for (const code of ['ar', 'fa', 'he', 'ur', 'ps', 'ckb']) {
      assert.equal(site.isRtl(code, index.rtl), true, code);
      assert.equal(site.isRtl(`${code}-XX`, index.rtl), true, code);
    }
    assert.equal(site.isRtl('ar-EG', index.rtl), true);
    assert.equal(site.isRtl('af', index.rtl), false);
    assert.equal(site.isRtl('en', index.rtl), false);
  });
});

test('the Play link carries the code (and an asked-for language) to the app after the install', () => {
  const play = 'https://play.google.com/store/apps/details?id=com.voltrix.client';
  assert.equal(site.playLink(play, 'K7QM2XJ9', null), `${play}&referrer=invite%3DK7QM2XJ9`);
  assert.equal(site.playLink(play, 'K7QM2XJ9', 'af'), `${play}&referrer=invite%3DK7QM2XJ9%26l%3Daf`);
  const referrer = new URL(site.playLink(play, 'K7QM2XJ9', 'ar')).searchParams.get('referrer');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(referrer)), { invite: 'K7QM2XJ9', l: 'ar' });
});
