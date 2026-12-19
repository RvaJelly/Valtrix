/// <reference types="node" />
// The WhatsApp invite (lib/whatsapp.ts; PLAN C1, design-worldwide 9.2): written from a language's peek messages, the
// English message is word for word what the app sent before the message became translatable, for every kind of client
// (invited with their account's email, declined or left, new with or without an email, with or without an invite link,
// a trainer with a business, a first name only, or no name). Text that leaves the app has no isolation marks, and in a
// right-to-left language its links, code and email are held left to right with LRM. The invite link names the
// message's language for the invite page and the client app (`?l=`), never a pseudo-language. waNumber reads numbers
// with lib/phone.ts and the trainer's country.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en as english } from '@/i18n/generated/en';
import { PEEK_HASH, PEEK_KEYS } from '@/i18n/generated/keys';
import { applyFormats, configure, peek, type Peek } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import type { AppStatus } from '@/lib/clients';
import { CALLING_CODES, countryOf, inviteLink, inviteMessage, invitePreview, waNumber, type InviteMessage } from '@/lib/whatsapp';

applyFormats({ ...KEPT });

// A right-to-left test language with English's messages and formats ('ar' here), so the message's left-to-right
// values are held with LRM by its plain().
const rtlKeys = english.keys as readonly string[];
const rtlPeek = { v: 1, locale: 'ar', dir: 'rtl', hash: PEEK_HASH, keys: PEEK_KEYS, messages: PEEK_KEYS.map((k) => english.messages[rtlKeys.indexOf(k)]) };
const rtlFiles: Record<string, string> = {
  'bundle:ar': JSON.stringify({ ...english, locale: 'ar', dir: 'rtl' }),
  'peek:ar': JSON.stringify(rtlPeek),
};
configure({
  read: async (asset) => rtlFiles[String(asset)] ?? Promise.reject(new Error('no such asset')),
  assets: { bundles: { ar: 'bundle:ar' }, peeks: { ar: 'peek:ar' } },
});

// lib/whatsapp.ts's message at the train base (780abc4), as it was, to compare with.
type Before = Omit<InviteMessage, 'trainerFirst'> & { trainerFirst: string };
const ANDROID_APK = 'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix.apk';
const ANDROID_APK_SIZE = 'about 80 MB';
const IPHONE_LINK: string | null = null;
function shown(code: string) {
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4, 8)}` : clean;
}
function beforeMessage({
  first,
  trainerFirst,
  business,
  code,
  email,
  status,
  inviteBase,
}: Before): string {
  const from = business && business.trim() && business.trim().toLowerCase() !== trainerFirst.trim().toLowerCase();
  const who = `Hi ${first}, it’s ${trainerFirst}${from ? ` from ${business!.trim()}` : ''}.`;
  const formatted = shown(code);
  const link = inviteLink(inviteBase, code, null);
  // Someone who has Voltrix already (invited with their account's email, or who declined or left before)
  // only needs to open it: no download or sign-up steps.
  const again = status === 'declined' || status === 'left';
  if ((status === 'invited' && email) || again) {
    return [
      `${who} I’ve invited you ${again ? 'again ' : ''}to connect in Voltrix.`,
      link
        ? `Open Voltrix and accept my invite on Home, or tap ${link}`
        : `Open Voltrix and accept my invite on Home. If it isn’t there, tap “I have an invite code” and enter ${formatted}.`,
    ].join('\n\n');
  }
  if (link) {
    return [
      `${who} I’ll be planning your training in Voltrix, the app I use with my clients.`,
      `Tap to get the app and connect with me: ${link}`,
      `If it asks for a code, enter ${formatted} under “I have an invite code” on Home. It works for 30 days.`,
    ].join('\n\n');
  }
  const iphone = IPHONE_LINK
    ? `On an iPhone, get the app here: ${IPHONE_LINK}`
    : 'On an iPhone? The app isn’t on the App Store yet. I’ll let you know as soon as it is.';
  // An email with no Voltrix account yet can also take the invite by signing up with it.
  // Without an email on the client, the message says signing up takes one (a client known by phone may not expect it).
  const connect =
    email && status === 'not_on_app'
      ? `Sign up with ${email} and you’ll see my invite on Home. Or tap “I have an invite code” and enter ${formatted}. It works for 30 days.`
      : email
        ? `Once you’ve signed up and confirmed your email, tap “I have an invite code” on Home and enter ${formatted}. It works for 30 days.`
        : `Sign up with your email address and confirm it, then tap “I have an invite code” on Home and enter ${formatted}. It works for 30 days.`;
  return [
    `${who} I’ll be planning your training in Voltrix, the app I use with my clients.`,
    `On an Android phone, get the app here (${ANDROID_APK_SIZE}, best on Wi-Fi): ${ANDROID_APK}\nVoltrix isn’t on the Play Store yet, so your phone may ask you to allow the install. If it warns you about the app, tap More details, then Install anyway.`,
    iphone,
    connect,
  ].join('\n\n');
}


const en = (await peek('en')) as Peek;
const BASE = 'https://getvoltrix.app/i/';
const STATUSES: AppStatus[] = ['not_on_app', 'invited', 'declined', 'left', 'joined', 'gone'];

test('the English message is the one the app sent before, for every kind of client', () => {
  let compared = 0;
  for (const status of STATUSES) {
    for (const email of [null, 'pieter@example.com']) {
      for (const inviteBase of [null, BASE]) {
        for (const [trainerFirst, business] of [
          ['Thandi', 'Thandi Fitness'],
          ['Thandi', 'thandi'],
          ['Thandi', null],
          ['Strong Start', 'Strong Start'],
        ] as const) {
          const input = { first: 'Pieter', trainerFirst, business, code: 'K7QM2XJ9', email, status, inviteBase };
          // The link now names the message's language; the message before had none.
          const now = inviteMessage(en, input).replace('K7QM2XJ9?l=en', 'K7QM2XJ9');
          assert.equal(now, beforeMessage(input), JSON.stringify(input));
          compared += 1;
        }
      }
    }
  }
  assert.equal(compared, 96);
});

test('a trainer with no name: the greeting has its own words, not a stand-in inside a sentence', () => {
  const message = inviteMessage(en, {
    first: 'Pieter',
    trainerFirst: null,
    business: null,
    code: 'K7QM2XJ9',
    email: null,
    status: 'not_on_app',
  });
  assert.ok(message.startsWith('Hi Pieter, it’s your trainer. I’ll be planning'), message);
});

test('the message has no isolation marks; right to left, its links and code are held with LRM', async () => {
  const input = { first: 'Pieter', trainerFirst: 'Thandi', business: 'Thandi Fitness', code: 'K7QM2XJ9', email: 'p@example.com', status: 'not_on_app' as const };
  assert.doesNotMatch(inviteMessage(en, input), /[\u2066-\u2069\u200e\u200f]/);
  const rtl = (await peek('ar')) as Peek;
  const message = inviteMessage(rtl, input);
  assert.doesNotMatch(message, /[\u2066-\u2069]/);
  assert.ok(message.includes('\u200eK7QM-2XJ9\u200e'), message);
  assert.ok(message.includes('\u200ep@example.com\u200e'), message);
});

test('the sheet shows the message with its names isolated, and sends that message as plain text', async () => {
  const input = { first: 'Pieter', trainerFirst: 'Thandi', business: 'Thandi Fitness', code: 'K7QM2XJ9', email: null, status: 'declined' as const };
  for (const words of [en, (await peek('ar')) as Peek]) {
    const preview = invitePreview(words, input);
    // A right-to-left screen (or ar-XB's overrides) can't turn a name around inside an isolate.
    for (const name of ['Pieter', 'Thandi', 'Thandi Fitness']) assert.ok(preview.includes(`\u2068${name}\u2069`), preview);
    // The message as it leaves the app: the same words, written plain (no isolates; a right-to-left language holds
    // the code and the address with marks instead, lib/whatsapp.ts inviteMessage).
    const message = inviteMessage(words, input);
    assert.doesNotMatch(message, /[\u2066-\u2069]/);
    for (const name of ['Pieter', 'Thandi', 'Thandi Fitness']) assert.ok(message.includes(name), message);
    const plainOf = (s: string) => s.replace(/[\u200e\u200f\u2066-\u2069]/g, '');
    assert.equal(plainOf(message), plainOf(preview));
  }
});

test('the invite link names the message’s language, never a pseudo-language', () => {
  assert.equal(inviteLink(BASE, 'K7QM-2XJ9', 'zu'), `${BASE}K7QM2XJ9?l=zu`);
  assert.equal(inviteLink(BASE, 'K7QM2XJ9'), `${BASE}K7QM2XJ9`);
  assert.equal(inviteLink('http://getvoltrix.app/i/', 'K7QM2XJ9', 'zu'), null);
  const input = { first: 'Pieter', trainerFirst: 'Thandi', business: null, code: 'K7QM2XJ9', email: null, status: 'not_on_app' as const, inviteBase: BASE };
  assert.ok(inviteMessage({ ...en, t: en.t, locale: 'zu' }, input).includes(`${BASE}K7QM2XJ9?l=zu`));
  assert.ok(inviteMessage({ ...en, t: en.t, locale: 'en-XA' }, input).includes(`${BASE}K7QM2XJ9\n`));
});

test('waNumber reads a number with the trainer’s country', () => {
  assert.equal(waNumber('082 555 0101', 'ZA'), '27825550101');
  assert.equal(waNumber('07911 123456', 'GB'), '447911123456');
  assert.equal(waNumber('+234 802 123 4567', 'ZA'), '2348021234567');
  assert.equal(waNumber('12345', 'ZA'), null);
  assert.equal(waNumber(null, 'ZA'), null);
});

test('the calling codes name each country in the app language, South Africa first', () => {
  assert.equal(CALLING_CODES[0].country, 'ZA');
  assert.equal(countryOf('ZA').name, 'South Africa');
  assert.equal(countryOf('GB').name, 'United Kingdom');
  assert.equal(countryOf('XX').country, 'ZA');
});
