/// <reference types="node" />
// src/i18n/runtime.ts (design-worldwide §1.6, §1.11, §1.12): t, fmt(), peek(), onLanguageChange(), isRTL() and
// dirSign(), with test bundles made from the English one.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { RLM } from '@/i18n/generated/core/bidi';
import { en } from '@/i18n/generated/en';
import { PEEK_HASH, PEEK_KEYS } from '@/i18n/generated/keys';
import {
  activate,
  applyFormats,
  configure,
  dirSign,
  fmt,
  isRTL,
  languageName,
  listed,
  loadLanguage,
  locale,
  onLanguageChange,
  peek,
  t,
} from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

// A right-to-left test language: every English message with an RLM in front.
const keys = en.keys as readonly string[];
const rtl = {
  v: 1,
  locale: 'ar-XB',
  dir: 'rtl',
  hash: en.hash,
  messages: en.messages.map((m) => (typeof m === 'string' ? RLM + m : [RLM, ...m])),
  format: en.format,
};
const peekBundle = {
  v: 1,
  locale: 'ar-XB',
  dir: 'rtl',
  hash: PEEK_HASH,
  keys: PEEK_KEYS,
  messages: PEEK_KEYS.map((k) => rtl.messages[keys.indexOf(k)]),
};
const files: Record<string, string> = {
  'bundle:ar-XB': JSON.stringify(rtl),
  'peek:ar-XB': JSON.stringify(peekBundle),
  'bundle:broken': '{"v":1,',
  'bundle:stale': JSON.stringify({ ...rtl, locale: 'stale', hash: '0000000000000000' }),
};
configure({
  read: async (asset) => {
    const text = files[String(asset)];
    if (text === undefined) throw new Error('no such asset');
    return text;
  },
  assets: {
    bundles: { 'ar-XB': 'bundle:ar-XB', broken: 'bundle:broken', stale: 'bundle:stale' },
    peeks: { 'ar-XB': 'peek:ar-XB' },
  },
});

test('English from the first frame', () => {
  assert.equal(locale(), 'en');
  assert.equal(isRTL(), false);
  assert.equal(dirSign(), 1);
  assert.equal(t('language.picker.title'), 'Choose your language');
  // text arguments are isolated; t.plain adds no marks.
  assert.equal(t('language.picker.rowLabel', { own: 'isiZulu', name: 'Zulu' }), '⁨isiZulu⁩, ⁨Zulu⁩');
  assert.equal(t.plain('language.picker.rowLabel', { own: 'isiZulu', name: 'Zulu' }), 'isiZulu, Zulu');
  assert.equal(t('language.offer.question', { app: 'coach' }), 'Use Voltrix Coach in English?');
  assert.equal(t('language.offer.question', { app: 'client' }), 'Use Voltrix in English?');
});

test('the languages listed are English and the loader’s', () => {
  assert.deepEqual(
    listed().map((l) => l.code).filter((c) => c === 'en' || c === 'ar-XB'),
    listed().some((l) => l.code === 'ar-XB') ? ['en', 'ar-XB'] : ['en'],
  );
  assert.equal(languageName('zu'), 'Zulu');
});

test('a bundle that cannot be read, or was built for other keys, is no bundle', async () => {
  assert.equal(await loadLanguage('broken'), null);
  assert.equal(await loadLanguage('stale'), null);
  assert.equal(await loadLanguage('nowhere'), null);
  assert.equal(await loadLanguage('en'), en);
});

test('switching: the messages, the direction and the listeners', async () => {
  const seen: string[] = [];
  const stop = onLanguageChange((change) => seen.push(`${change.locale} ${change.dir}`));
  const bundle = await loadLanguage('ar-XB');
  if (!bundle) throw new Error('no bundle');
  activate('ar-XB', bundle, { formats: null, device: NO_DEVICE });
  assert.equal(locale(), 'ar-XB');
  assert.equal(isRTL(), true);
  assert.equal(dirSign(), -1);
  assert.equal(t('language.picker.title'), RLM + 'Choose your language');
  activate('en', en, { formats: null, device: NO_DEVICE });
  stop();
  activate('ar-XB', bundle, { formats: null, device: NO_DEVICE });
  activate('en', en, { formats: null, device: NO_DEVICE });
  assert.deepEqual(seen, ['ar-XB rtl', 'en ltr']);
});

test('fmt() follows the formats', () => {
  activate('en', en, { formats: { ...KEPT }, device: { region: 'US', hourCycle: 'h12', firstDay: 7 } });
  assert.equal(fmt().hourCycle(), 'h23');
  assert.equal(fmt().firstDay(), 1);
  assert.equal(fmt().number(1234.5), '1\u00a0234.5');
  applyFormats({ region: 'US', hourCycle: 'h12', firstDay: 7, digits: null });
  assert.equal(fmt().hourCycle(), 'h12');
  assert.equal(fmt().firstDay(), 7);
  assert.equal(fmt().number(1234.5), '1,234.5');
  applyFormats(null, NO_DEVICE);
});

test('peek() reads another language’s peek messages once', async () => {
  const ar = await peek('ar-XB');
  if (!ar) throw new Error('no peek bundle');
  assert.equal(ar.dir, 'rtl');
  assert.equal(ar.t('language.offer.switch'), RLM + 'Switch');
  assert.equal(await peek('ar-XB'), ar);
  const english = await peek('en');
  assert.equal(english?.t('language.offer.question', { app: 'client' }), 'Use Voltrix in English?');
  assert.equal(await peek('nowhere'), null);
});
