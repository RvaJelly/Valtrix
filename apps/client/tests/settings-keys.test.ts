/// <reference types="node" />
// Settings, the Chats tab, reels and stories by key (PLAN K5), in English:
//   - timeAgo() gives today's "now", "5m", "3h", "2d" from the formats and its own two messages, the same as Voltrix
//     Coach's (X4's shared sheets call it in both apps);
//   - lib/days.ts gives today's "9 Oct", "Thu 9 Oct", "Today", "Yesterday", "M" and "17:05" from the formats;
//   - the whole sentences that replace English put together in code give today's English: the face or fingerprint
//     sentences for each kind, the Units and Appearance rows and the colour line, the reel and video limits, the
//     stories likes, the invites on the Chats tab, the health form's row and the reminder line;
//   - a person or trainer with no name gets the sentence's own no-name branch, never "Voltrix member" or "Your
//     trainer" put inside it (design-worldwide 1.9, 7.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyFormats, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

// lib/posts.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { timeAgo } = await import('@/lib/posts');
const days = await import('@/lib/days');
const { dayMonthShort, weekdayShort } = await import('@/lib/format');
const { REEL_LIMITS } = await import('@/lib/media');

// Today's look: English, region ZA (design-worldwide 2.8).
applyFormats({ ...KEPT });

const NBSP = '\u00a0';
// A text argument sits between isolation marks (FSI ... PDI), so a name in another script keeps its own direction.
const isolated = (text: string) => `\u2068${text}\u2069`;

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
  assert.equal(ago(3 * 60 * MINUTE), '3h');
  assert.equal(ago(23 * 60 * MINUTE), '23h');
  assert.equal(ago(24 * 60 * MINUTE), '1d');
  assert.equal(ago(2 * 24 * 60 * MINUTE), '2d');
  assert.equal(ago(400 * 24 * 60 * MINUTE), '400d');
});

test('lib/days.ts keeps its English and its signatures on the formats', () => {
  // Friday 9 October 2026.
  assert.equal(days.dayMonth('2026-10-09'), `9${NBSP}Oct`);
  assert.equal(days.weekdayDayMonth('2026-10-09'), `Fri 9${NBSP}Oct`);
  // Every day of two years, as the base wrote it: the short weekday, a space, then the short day and month.
  for (let i = 0; i < 730; i += 1) {
    const day = new Date(2026, 0, 1 + i);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    assert.equal(days.weekdayDayMonth(key), `${weekdayShort(day)} ${dayMonthShort(day)}`, key);
    assert.equal(days.weekdayLetter(key), weekdayShort(day).slice(0, 1), key);
  }
  const today = new Date(2026, 9, 9, 15, 0);
  assert.equal(days.relativeDay('2026-10-09', today), 'Today');
  assert.equal(days.relativeDay('2026-10-08', today), 'Yesterday');
  assert.equal(days.relativeDay('2026-10-06', today), days.weekdayDayMonth('2026-10-06'));
  // One letter for each day of a week, Monday 5 to Sunday 11 October.
  const letters = ['05', '06', '07', '08', '09', '10', '11'].map((d) => days.weekdayLetter(`2026-10-${d}`));
  assert.deepEqual(letters, ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  assert.equal(days.clockTime(new Date(2026, 9, 9, 17, 5).toISOString()), '17:05');
});

test('the app lock’s sentences give today’s English for each kind of unlock', () => {
  const names = { faceId: 'Face ID', touchId: 'Touch ID', face: 'face unlock', fingerprint: 'fingerprint' } as const;
  for (const [kind, name] of Object.entries(names) as [keyof typeof names, string][]) {
    assert.equal(t('client.settings.biometric.title', { kind }), `Unlock with ${name}`);
    assert.equal(t('client.settings.biometric.reason', { kind }), `Turn on ${name} for Voltrix`);
    // The name starts this sentence, so it has a capital here.
    const first = name.charAt(0).toUpperCase() + name.slice(1);
    assert.equal(t('client.settings.biometric.failed', { kind }), `${first} didn’t work, so it is still off.`);
  }
  // The phone's `other` (lib/biometrics.ts) takes the messages' other branch, "biometrics".
  const other = 'other' as unknown as 'face';
  assert.equal(t('client.settings.biometric.title', { kind: other }), 'Unlock with biometrics');
  assert.equal(t('client.settings.biometric.failed', { kind: other }), 'Biometrics didn’t work, so it is still off.');
});

test('the Settings rows and the colour line give today’s English', () => {
  assert.equal(t('client.settings.rows.units.subtitle', { weights: 'kg', lengths: 'cm' }), 'Kilograms · Centimetres');
  assert.equal(t('client.settings.rows.units.subtitle', { weights: 'lb', lengths: 'in' }), 'Pounds · Inches');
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
  const themes = { light: 'Light', dark: 'Dark', system: 'Auto' } as const;
  for (const [accent, name] of Object.entries(accents) as [keyof typeof accents, string][]) {
    assert.equal(t(`client.settings.accent.${accent}`), name);
    assert.equal(t('client.settings.accent.note', { accent }), `${name}, for the main button on each screen.`);
    for (const [theme, look] of Object.entries(themes) as [keyof typeof themes, string][]) {
      assert.equal(t('client.settings.rows.appearance.subtitle', { theme, accent }), `${look} · ${name}`);
    }
  }
  assert.equal(t('client.settings.rows.messages.unseen', { count: 1 }), '1 new');
  assert.equal(t('client.settings.rows.messages.unseen', { count: 12 }), '12 new');
  assert.equal(t('client.settings.rows.notifications'), 'Notifications');
  assert.equal(t('client.settings.rows.health.signed', { date: new Date(2026, 10, 10, 18, 0) }), `Signed 10${NBSP}November`);
  assert.equal(t('client.settings.password.short', { min: 8 }), 'Use at least 8 characters.');
  assert.equal(
    t('client.settings.reminder.onWeb', { lead: '30 min' }),
    `A notification ${isolated('30 min')} before every booked session. On a computer, only while Voltrix is open.`,
  );
  assert.equal(t('client.settings.version', { version: '1.4.0' }), 'Voltrix \u20661.4.0\u2069');
});

test('a person with no name has a whole sentence of their own', () => {
  assert.equal(t('client.settings.profile.spoken', { who: 'named', name: 'Sipho' }), `Profile: ${isolated('Sipho')}`);
  assert.equal(t('client.settings.profile.spoken', { who: 'unnamed', name: '' }), 'Profile: Your profile');
  assert.equal(t('client.settings.blocked.unblockSpoken', { who: 'unnamed', name: '' }), 'Unblock Voltrix member');
  assert.equal(t('client.settings.blocked.unblocked', { who: 'unnamed', name: '' }), 'Voltrix member unblocked');
  assert.equal(t('client.social.stories.spoken', { who: 'unnamed', name: '' }), 'Story from Voltrix member');
  assert.equal(t('client.social.stories.profile', { who: 'named', name: 'Thandi' }), `See ${isolated('Thandi')}’s profile`);
  assert.equal(
    t('client.settings.trainers.archivedSpoken', { who: 'named', name: 'Thandi Mokoena' }),
    `${isolated('Thandi Mokoena')}, archived you for now`,
  );
  assert.equal(t('client.social.join.spoken', { who: 'named', name: 'Thandi' }), `Join video call with ${isolated('Thandi')}`);
  assert.equal(t('client.social.join.spoken', { who: 'unnamed', name: '' }), 'Join video call with your trainer');
});

test('the Chats tab counts invites with a plural', () => {
  const tail = ' invited you to train with them. Accept on Home to message and call them here.';
  assert.equal(
    t('client.social.chats.empty.invites', { count: 1, who: 'named', name: 'Thandi Mokoena' }),
    `${isolated('Thandi Mokoena')} has${tail}`,
  );
  assert.equal(t('client.social.chats.empty.invites', { count: 2, who: 'named', name: 'Thandi' }), `Trainers have${tail}`);
  assert.equal(t('client.social.chats.empty.invites', { count: 1, who: 'unnamed', name: '' }), `A trainer has${tail}`);
  assert.equal(t('client.social.chats.empty.seeInvites', { count: 1 }), 'See invite');
  assert.equal(t('client.social.chats.empty.seeInvites', { count: 2 }), 'See invites');
  assert.equal(t('client.social.chats.empty.message', { who: 'named', name: 'Thandi' }), `Message ${isolated('Thandi')}`);
});

test('the reel and video limits keep each number with its unit', () => {
  assert.deepEqual(REEL_LIMITS, { seconds: 30, max: 60, mb: 50 });
  const tail = ' Everyone on Voltrix can watch them.';
  assert.equal(
    t('client.social.post.reelIntro', { device: 'android', ...REEL_LIMITS }),
    `Reels are short videos, about 30${NBSP}seconds.${tail}`,
  );
  assert.equal(t('client.social.post.reelIntro', { device: 'ios', ...REEL_LIMITS }), `Reels are videos up to 60${NBSP}seconds.${tail}`);
  assert.equal(
    t('client.social.post.reelIntro', { device: 'web', ...REEL_LIMITS }),
    `Reels are videos up to 60${NBSP}seconds and 50${NBSP}MB.${tail}`,
  );
  assert.equal(t('client.social.post.storyIntro', { hours: 24 }), 'Your story shows on everyone’s Home for 24 hours, then disappears.');
  assert.equal(t('client.social.media.tooLong', { max: 60, seconds: 75 }), `Videos can be up to 60${NBSP}seconds. This one is 75.`);
  assert.equal(
    t('client.social.media.tooBig', { device: 'android', mb: 50, seconds: 30 }),
    `This video is too big to share (over 50${NBSP}MB). Try a shorter clip, about 30${NBSP}seconds.`,
  );
  assert.equal(
    t('client.social.media.tooBig', { device: 'web', mb: 50, seconds: 30 }),
    `This video is too big to share (over 50${NBSP}MB). Try a shorter clip.`,
  );
});

test('the stories likes keep today’s English, compact on the pill', () => {
  assert.equal(t('client.social.stories.likes', { count: 1 }), '1 like');
  assert.equal(t('client.social.stories.likes', { count: 2 }), '2 likes');
  assert.equal(t('client.social.stories.likes', { count: 1234 }), '1.2K likes');
  assert.equal(t('client.social.stories.likes', { count: 12_999 }), '12K likes');
  assert.equal(t('client.social.stories.likesSpoken', { count: 1 }), 'See who liked your story, 1 like');
  assert.equal(t('client.social.stories.likesSpoken', { count: 5 }), 'See who liked your story, 5 likes');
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
