/// <reference types="node" />
// tests/loader.mjs (design-worldwide §12.2): `@/` paths, extensionless imports, a folder's index, JSON without
// import attributes, and the stubs for React Native, Expo and AsyncStorage.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager, Platform } from 'react-native';

import regions from '@/i18n/generated/data/regions.json';
import { matchLocale } from '@/i18n/generated/core/locale';
import * as core from '@/i18n/generated/core';
import { EPOCH } from '../src/i18n/storage';

test('@/ resolves to src/, without an extension', () => {
  assert.equal(typeof matchLocale, 'function');
  assert.equal(matchLocale('en-ZA', ['en']), 'en');
});

test('a relative import without an extension resolves to the .ts file', () => {
  assert.equal(EPOCH, '1970-01-01T00:00:00.000Z');
});

test("a folder resolves to its index.ts", () => {
  assert.equal(typeof core.createI18n, 'function');
});

test('JSON loads without import attributes', () => {
  assert.equal(typeof regions, 'object');
  assert.ok((regions as { regions: Record<string, unknown> }).regions.ZA);
});

test('React Native and AsyncStorage are stubbed', async () => {
  assert.equal(Platform.OS, 'web');
  assert.equal(I18nManager.getConstants().isRTL, false);
  await AsyncStorage.setItem('k', 'v');
  assert.equal(await AsyncStorage.getItem('k'), 'v');
});
