/// <reference types="node" />
// lib/money.ts (Voltrix Coach) in other format locales (design-worldwide 4.5): formatMoney against Node's Intl, which
// carries the same CLDR 48, with U+00A0 and U+202F read as spaces on both sides; parseMoney with every example of
// design-worldwide 4.4 in cents, and reading back every amount formatMoney and moneyInput write.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT, type Formats } from '@/i18n/storage';
import * as money from '@/lib/money';

type Digits = NonNullable<Formats['digits']>;

if (process.versions.cldr !== '48.0') {
  throw new Error(`These tests compare with Node's Intl, which must carry CLDR 48.0 (Node 22.23.4); this Node carries ${process.versions.cldr}.`);
}

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

function inLocale(lang: string, region: string, digits: Digits | null = null) {
  if (lang === 'en' && region === 'ZA') {
    activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });
    return;
  }
  const pack = JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
  const dir = ['ar', 'fa', 'he', 'ur', 'ps', 'ckb'].includes(lang) ? 'rtl' : 'ltr';
  const bundle = { v: 1, locale: lang, dir, hash: en.hash, messages: en.messages, format: pack };
  activate(lang, bundle as unknown as typeof en, { formats: { region, hourCycle: null, firstDay: null, digits }, device: NO_DEVICE });
}

const spaces = (s: string) => s.replace(/[  ]/g, ' ');
const CODES = money.CURRENCIES.map((c) => c.code);
const AMOUNTS = [0, 99, 40000, 45050, 125000, 125050, money.MAX_PRICE_CENTS];

const LOCALES: { lang: string; region: string; digits: Digits; intl: string }[] = [
  { lang: 'de', region: 'DE', digits: 'latn', intl: 'de-DE' },
  { lang: 'en', region: 'US', digits: 'latn', intl: 'en-US' },
  { lang: 'en', region: 'GB', digits: 'latn', intl: 'en-GB' },
  { lang: 'en', region: 'NG', digits: 'latn', intl: 'en-NG' },
  { lang: 'fr', region: 'FR', digits: 'latn', intl: 'fr-FR' },
  { lang: 'ar', region: 'EG', digits: 'arab', intl: 'ar-EG' },
  { lang: 'fa', region: 'IR', digits: 'arabext', intl: 'fa-IR' },
  { lang: 'hi', region: 'IN', digits: 'latn', intl: 'hi-IN' },
  { lang: 'ja', region: 'JP', digits: 'latn', intl: 'ja-JP' },
  { lang: 'ru', region: 'RU', digits: 'latn', intl: 'ru-RU' },
  { lang: 'pt-BR', region: 'BR', digits: 'latn', intl: 'pt-BR' },
  { lang: 'zu', region: 'ZA', digits: 'latn', intl: 'zu-ZA' },
  { lang: 'af', region: 'ZA', digits: 'latn', intl: 'af-ZA' },
  { lang: 'sw', region: 'KE', digits: 'latn', intl: 'sw-KE' },
];

for (const l of LOCALES) {
  const tag = `${l.intl}-u-nu-${l.digits}`;

  test(`${l.intl} (${l.digits}): formatMoney against Intl, cents only when not whole`, () => {
    inLocale(l.lang, l.region, l.digits);
    for (const code of CODES) {
      for (const cents of AMOUNTS) {
        const digits = cents % 100 === 0 ? 0 : 2;
        const want = new Intl.NumberFormat(tag, { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits });
        assert.equal(spaces(money.formatMoney(cents, code)), spaces(want.format(cents / 100)), `${tag} ${code} ${cents}`);
      }
    }
  });

  test(`${l.intl} (${l.digits}): parseMoney reads back what formatMoney and moneyInput write`, () => {
    inLocale(l.lang, l.region, l.digits);
    for (const code of CODES) {
      for (const cents of AMOUNTS) {
        assert.deepEqual(money.parseMoney(money.formatMoney(cents, code), code), { cents, error: null }, `${tag} ${code} ${money.formatMoney(cents, code)}`);
      }
    }
    for (const cents of AMOUNTS) assert.deepEqual(money.parseMoney(money.moneyInput(cents)), { cents, error: null }, `${tag} ${money.moneyInput(cents)}`);
    assert.equal(money.parseMoney(money.moneyInput(money.MAX_PRICE_CENTS + 1)).cents, null);
  });

  test(`${l.intl} (${l.digits}): currency symbols and names come from CLDR`, () => {
    inLocale(l.lang, l.region, l.digits);
    for (const code of CODES) {
      const parts = new Intl.NumberFormat(tag, { style: 'currency', currency: code }).formatToParts(5);
      assert.equal(money.currencySymbol(code), parts.find((p) => p.type === 'currency')?.value, `${tag} ${code} symbol`);
      assert.ok(money.currencyOf(code).name.length > 0, `${tag} ${code} name`);
    }
  });
}

// Every example of design-worldwide 4.4, as a price in cents, in the format locale it names.
const TYPED: [lang: string, region: string, typed: string, cents: number][] = [
  ['en', 'ZA', '62,5', 6250],
  ['en', 'ZA', '1 250.5', 125050],
  ['en', 'US', '1,250', 125000],
  ['de', 'DE', '1.250,5', 125050],
  ['de', 'DE', '1.250', 125000],
  ['de', 'DE', '62.5', 6250],
  ['af', 'ZA', '1 250,5', 125050],
  ['af', 'ZA', '1,5', 150],
  ['ar', 'EG', '١٢٫٥', 1250],
  ['fa', 'IR', '۱۲٫۵', 1250],
  ['ja', 'JP', '１２．５', 1250],
];

test('parseMoney reads every example of design-worldwide 4.4', () => {
  for (const [lang, region, typed, cents] of TYPED) {
    inLocale(lang, region);
    assert.deepEqual(money.parseMoney(typed), { cents, error: null }, `${lang}-${region} ${JSON.stringify(typed)}`);
  }
});

test('parseMoney keeps its rules in every locale', () => {
  for (const [lang, region] of [['en', 'ZA'], ['de', 'DE'], ['ar', 'EG'], ['ja', 'JP']]) {
    inLocale(lang, region);
    // Today's rules (lib/money.ts): at most two decimals, at most MAX_PRICE_CENTS, empty is no price.
    assert.deepEqual(money.parseMoney(''), { cents: null, error: null }, lang);
    assert.equal(money.parseMoney('400').cents, 40000, lang);
    assert.equal(money.parseMoney('R400').cents, 40000, lang);
    assert.equal(money.parseMoney('400 ZAR').cents, 40000, lang);
    assert.equal(money.parseMoney('1,250,000').cents, 125000000 > money.MAX_PRICE_CENTS ? null : 125000000, lang);
    assert.equal(money.parseMoney('12.505').cents, lang === 'de' ? 1250500 : null, lang);
    assert.equal(money.parseMoney('abc').cents, null, lang);
    assert.ok(money.parseMoney('abc').error, lang);
    assert.ok(money.parseMoney('200000').error, lang);
  }
});

test('spokenMoney says CLDR’s plural names, in English region ZA', () => {
  inLocale('en', 'ZA');
  // The amount as before Release C: plain spaces between thousands, and the minus sign money shows (U+2212, 'R\u22125').
  assert.equal(money.spokenMoney(125000, 'ZAR'), '1 250 South African rand');
  assert.equal(money.spokenMoney(-125050, 'ZAR'), '\u22121 250.50 South African rand');
  assert.equal(money.formatMoney(-500, 'ZAR'), 'R\u22125');
  assert.equal(money.spokenMoney(100, 'USD'), '1 US dollar');
  assert.equal(money.spokenMoney(8000, 'USD'), '80 US dollars');
  assert.equal(money.spokenMoney(45050, 'GBP'), '450.50 British pounds');
  assert.equal(money.spokenMoney(500, 'XYZ'), '5 XYZ');
});
