/// <reference types="node" />
// Settings, the profile and the stories page by key (PLAN C7), in English:
//   - every specialty a trainer can pick has its catalogue entry, which stores the English the database keeps and
//     shows it in today's English; a value this build doesn't know shows as it was saved (design-worldwide 7.7);
//   - timeAgo() gives today's "now", "5m", "3h", "2d" from the formats and its own two messages;
//   - the whole sentences that replace English put together in code give today's English: the plan line, the face or
//     fingerprint sentences for each kind, the reel and video limits, the Units and Appearance rows and the stories
//     likes;
//   - findMe()'s time limit is a code, never words.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { applyFormats, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { TIMEOUT } from '@/lib/location';
import { MAX_SPECIALTIES, SPECIALTIES, specialtyCode, specialtyName } from '@/lib/specialties';

// lib/posts.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { timeAgo } = await import('@/lib/posts');

// Today's look: English, region ZA (design-worldwide 2.8).
applyFormats({ ...KEPT });

const REPO = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, REPO), 'utf8');
const NBSP = '\u00a0';
// A text argument sits between isolation marks (FSI ... PDI), so a name in another script keeps its own direction.
const isolated = (text: string) => `\u2068${text}\u2069`;

test('every specialty is shown by its key, stored as the English the database keeps', () => {
  type Entry = { text: string; stored?: string };
  const catalogue = JSON.parse(read('i18n/en/content/specialties.json')) as Record<string, Entry>;
  assert.equal(SPECIALTIES.length, 18);
  assert.equal(Object.keys(catalogue).length, SPECIALTIES.length, 'one catalogue entry per specialty');
  for (const stored of SPECIALTIES) {
    const code = specialtyCode(stored);
    assert.ok(code, `${stored} has a key`);
    assert.equal(catalogue[code]?.stored, stored, `content.specialties.${code} stores ${stored}`);
    assert.equal(specialtyName(stored), stored, `${stored} in today's English`);
  }
  assert.equal(specialtyCode('Weight loss'), 'weightLoss');
  // A value saved by a newer build, typed elsewhere or not one of the list's words, as it was saved.
  for (const other of ['Kettlebells', 'strength', 'constructor', 'toString', '']) {
    assert.equal(specialtyName(other), other);
    assert.equal(specialtyCode(other), null);
  }
  assert.equal(MAX_SPECIALTIES, 6);
});

test('timeAgo gives today’s short English from the formats', () => {
  const now = Date.parse('2026-12-17T12:00:00Z');
  const ago = (ms: number) => timeAgo(new Date(now - ms).toISOString(), now);
  const MINUTE = 60_000;
  assert.equal(ago(0), 'now');
  assert.equal(ago(59_999), 'now');
  assert.equal(ago(MINUTE), '1m');
  assert.equal(ago(5 * MINUTE), '5m');
  assert.equal(ago(59 * MINUTE), '59m');
  assert.equal(ago(60 * MINUTE), '1h');
  assert.equal(ago(3 * 60 * MINUTE + 59 * MINUTE), '3h');
  assert.equal(ago(23 * 60 * MINUTE), '23h');
  assert.equal(ago(24 * 60 * MINUTE), '1d');
  assert.equal(ago(2 * 24 * 60 * MINUTE + 5 * MINUTE), '2d');
  assert.equal(ago(400 * 24 * 60 * MINUTE), '400d');
  // The signature X4's files call: now is optional.
  assert.equal(timeAgo(new Date().toISOString()), 'now');
});

test('the plan line is one sentence with its own plural, as today’s English', () => {
  // Today's code: `${STORE_BUILD ? 'Free' : 'Free trial'}, ${trialLeft(daysLeft).toLowerCase()}`.
  const left = (n: number) => (n <= 0 ? 'last day' : n === 1 ? '1 day left' : `${n} days left`);
  for (const days of [0, 1, 2, 10, 14]) {
    assert.equal(t('coach.settings.plan.trial', { build: 'tester', days }), `Free trial, ${left(days)}`);
    assert.equal(t('coach.settings.plan.trial', { build: 'store', days }), `Free, ${left(days)}`);
    assert.equal(
      t('coach.settings.subscription.spokenTrial', { build: 'tester', days }),
      `Subscription: Free trial, ${left(days)}`,
    );
    assert.equal(
      t('coach.settings.subscription.spokenTrial', { build: 'store', days }),
      `Early access: Free, ${left(days)}`,
    );
  }
  assert.equal(
    t('coach.settings.plan.subscribed', { build: 'tester', price: '$50' }),
    `Voltrix Coach, ${isolated('$50')} a month`,
  );
  assert.equal(t('coach.settings.plan.subscribed', { build: 'store', price: '$50' }), 'Voltrix Coach, active');
  assert.equal(t('coach.settings.plan.none', { build: 'tester' }), 'No active subscription');
  assert.equal(t('coach.settings.subscription.spokenNone', { build: 'store' }), 'Early access: Free days ended');
});

test('each face or fingerprint sentence is today’s English for its kind', () => {
  // Today's names: Apple's as they are, the Android words as the messages' branches hold them.
  const names = {
    faceId: 'Face ID',
    touchId: 'Touch ID',
    face: 'face unlock',
    fingerprint: 'fingerprint',
  } as const;
  for (const [kind, name] of Object.entries(names) as [keyof typeof names, string][]) {
    assert.equal(t('coach.settings.biometric.title', { kind }), `Unlock with ${name}`);
    assert.equal(t('coach.settings.biometric.reason', { kind }), `Turn on ${name} for Voltrix Coach`);
    // The name starts this sentence, so it has a capital here.
    const first = name.charAt(0).toUpperCase() + name.slice(1);
    assert.equal(t('coach.settings.biometric.failed', { kind }), `${first} didn’t work, so it is still off.`);
  }
  // A phone's other kind of unlock takes the messages' `other` branch (BiometricRow passes it as it is).
  const other = 'biometrics';
  const kind = 'other' as unknown as 'face';
  assert.equal(t('coach.settings.biometric.title', { kind }), `Unlock with ${other}`);
  assert.equal(t('coach.settings.biometric.failed', { kind }), 'Biometrics didn’t work, so it is still off.');
});

test('the reel and video limits are today’s English, each number with its unit', () => {
  const limits = { seconds: 30, max: 60, mb: 50 };
  const watch = ' Everyone on Voltrix, clients and trainers, can watch them.';
  assert.equal(
    t('coach.social.post.reelIntro', { device: 'android', ...limits }),
    `Reels are short videos, about 30${NBSP}seconds.${watch}`,
  );
  assert.equal(
    t('coach.social.post.reelIntro', { device: 'ios', ...limits }),
    `Reels are videos up to 60${NBSP}seconds.${watch}`,
  );
  assert.equal(
    t('coach.social.post.reelIntro', { device: 'web', ...limits }),
    `Reels are videos up to 60${NBSP}seconds and 50${NBSP}MB.${watch}`,
  );
  assert.equal(
    t('coach.social.media.tooLong', { max: 60, seconds: 75 }),
    `Videos can be up to 60${NBSP}seconds. This one is 75.`,
  );
  assert.equal(
    t('coach.social.media.tooBig', { device: 'android', mb: 50, seconds: 30 }),
    `This video is too big to share (over 50${NBSP}MB). Try a shorter clip, about 30${NBSP}seconds.`,
  );
  assert.equal(
    t('coach.social.media.tooBig', { device: 'ios', mb: 50, seconds: 30 }),
    `This video is too big to share (over 50${NBSP}MB). Try a shorter clip.`,
  );
  assert.equal(
    t('coach.social.post.storyIntro', { hours: 24 }),
    'Your story shows on Home for everyone on Voltrix for 24 hours, then disappears.',
  );
});

test('the Units and Appearance rows and the colour note are today’s English', () => {
  assert.equal(
    t('coach.settings.rows.units.subtitle', { weights: 'kg', lengths: 'cm' }),
    `${t('format.app.units.kg')} · ${t('format.app.lengths.cm')}`,
  );
  assert.equal(
    t('coach.settings.rows.units.subtitle', { weights: 'lb', lengths: 'in' }),
    `${t('format.app.units.lb')} · ${t('format.app.lengths.in')}`,
  );
  const themes = { dark: 'Navy', light: 'Light', system: 'Auto' } as const;
  const accents = {
    orange: 'Voltrix orange',
    blue: 'Blue',
    green: 'Green',
    teal: 'Teal',
    purple: 'Purple',
    pink: 'Pink',
    red: 'Red',
    yellow: 'Yellow',
  } as const;
  for (const [theme, themeName] of Object.entries(themes) as [keyof typeof themes, string][]) {
    for (const [accent, accentName] of Object.entries(accents) as [keyof typeof accents, string][]) {
      assert.equal(t('coach.settings.rows.appearance.subtitle', { theme, accent }), `${themeName} · ${accentName}`);
    }
  }
  for (const [accent, accentName] of Object.entries(accents) as [keyof typeof accents, string][]) {
    assert.equal(t(`coach.settings.accent.${accent}`), accentName);
    assert.equal(t('coach.settings.accent.note', { accent }), `${accentName}, for the main button on each screen.`);
  }
});

test('the stories likes: the pill as today, the spoken count grouped', () => {
  assert.equal(t('coach.social.stories.likes', { count: 1 }), '1 like');
  assert.equal(t('coach.social.stories.likes', { count: 2 }), '2 likes');
  assert.equal(t('coach.social.stories.likes', { count: 999 }), '999 likes');
  assert.equal(t('coach.social.stories.likes', { count: 1234 }), '1.2K likes');
  assert.equal(t('coach.social.stories.noLikes'), 'No likes yet');
  assert.equal(t('coach.social.stories.likesSpoken', { count: 0 }), 'See who liked your story, 0 likes');
  assert.equal(t('coach.social.stories.likesSpoken', { count: 1 }), 'See who liked your story, 1 like');
  assert.equal(t('coach.social.stories.likesSpoken', { count: 12 }), 'See who liked your story, 12 likes');
  // A large count is grouped as the region writes it (listed in docs/worldwide/english-changes/c7.json).
  assert.equal(
    t('coach.social.stories.likesSpoken', { count: 1234 }),
    `See who liked your story, ${(1234).toLocaleString('en-ZA')} likes`,
  );
  // A person with no name is a whole sentence of its own.
  assert.equal(t('coach.social.stories.spoken', { who: 'unnamed', name: '' }), 'Story from Voltrix member');
  assert.equal(
    t('coach.social.stories.spoken', { who: 'named', name: 'Musa Dube' }),
    `Story from ${isolated('Musa Dube')}`,
  );
  assert.equal(t('coach.social.stories.header', { who: 'mine' }), 'Your story');
  assert.equal(t('coach.social.stories.header', { who: 'unnamed' }), 'Voltrix member');
});

test('findMe’s time limit is a code, never words', () => {
  assert.equal(TIMEOUT, 'timeout');
  const source = read('apps/coach/src/lib/location.ts');
  assert.ok(!source.includes('Timed out'), 'no English in the error');
  assert.match(source, /Object\.assign\(new Error\(\), \{ code: TIMEOUT \}\)/);
});

test('the web’s unlock: none in a real build, and the harness’s kind, never confirmed, in a test build', async () => {
  type Web = { biometricKind(): Promise<string | null>; confirmIdentity(reason: string): Promise<boolean> };
  const file = new URL('../src/lib/biometrics.web.ts', import.meta.url);
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const pseudo = process.env.EXPO_PUBLIC_I18N_PSEUDO;
  let starts = 0;
  // A fresh start of the web file, which reads the key once, when it loads.
  const start = async (build: string | undefined, kept: string | null): Promise<Web> => {
    if (build === undefined) delete process.env.EXPO_PUBLIC_I18N_PSEUDO;
    else process.env.EXPO_PUBLIC_I18N_PSEUDO = build;
    const getItem = (key: string) => (key === 'voltrix.lock.harness' ? kept : null);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem } });
    starts += 1;
    return import(`${file.href}?start=${starts}`);
  };
  const answers = async (web: Web) => [await web.biometricKind(), await web.confirmIdentity('Unlock')];
  try {
    assert.deepEqual(await answers(await start(undefined, 'faceId')), [null, true], 'a real build ignores the key');
    assert.deepEqual(await answers(await start('1', null)), [null, true], 'a test build with no key');
    assert.deepEqual(await answers(await start('1', 'a secret handshake')), [null, true], 'a kind the app does not know');
    const locked = await start('1', 'faceId');
    assert.deepEqual(await answers(locked), ['faceId', false]);
    await start('1', null);
    assert.deepEqual(await answers(locked), ['faceId', false], 'read once');
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (pseudo === undefined) delete process.env.EXPO_PUBLIC_I18N_PSEUDO;
    else process.env.EXPO_PUBLIC_I18N_PSEUDO = pseudo;
  }
});
