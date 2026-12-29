/// <reference types="node" />
// The WhatsApp invite written from another language's peek (lib/whatsapp.ts, src/i18n/runtime.ts; PLAN M2c,
// design-worldwide 1.7, 1.12, 9.2): the peek formats its numbers in its own language, not the app's, and its plain()
// is t.plain's text that leaves the app (no isolation marks; LRM around left-to-right values right to left), which
// inviteMessage() writes with. Test languages made from the English messages, with a real CLDR pack each. A peek reads
// its peek bundle and its format pack, never the language's full bundle (PLAN M5c).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { PEEK_HASH, PEEK_KEYS } from '@/i18n/generated/keys';
import { activate, configure, fmt, peek, type Peek } from '@/i18n/runtime';
import { inviteMessage, invitePreview, type InviteMessage } from '@/lib/whatsapp';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const keys = en.keys as readonly string[];

function packOf(lang: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
}
// A language with English's messages, its own direction and its own CLDR pack: the full bundle, the peek bundle and the
// format pack beside it.
function language(code: string, dir: 'ltr' | 'rtl', pack: string) {
  const full = { v: 1, locale: code, dir, hash: en.hash, messages: en.messages, format: packOf(pack) };
  const peekBundle = { v: 1, locale: code, dir, hash: PEEK_HASH, keys: PEEK_KEYS, messages: PEEK_KEYS.map((k) => en.messages[keys.indexOf(k)]) };
  return { full, peek: peekBundle, format: { v: 1, locale: code, format: full.format } };
}
const fa = language('fa', 'rtl', 'fa');
const de = language('de', 'ltr', 'de');
const files: Record<string, string> = {
  'peek:fa': JSON.stringify(fa.peek),
  'format:fa': JSON.stringify(fa.format),
  'peek:de': JSON.stringify(de.peek),
  'format:de': JSON.stringify(de.format),
  // A peek bundle whose format pack can't be read.
  'peek:zu': JSON.stringify({ ...fa.peek, locale: 'zu', dir: 'ltr' }),
};
const reads: string[] = [];
configure({
  read: async (asset) => {
    reads.push(String(asset));
    const text = files[String(asset)];
    if (text === undefined) throw new Error('no such asset');
    return text;
  },
  assets: {
    bundles: { fa: 'bundle:fa', de: 'bundle:de', zu: 'bundle:zu' },
    peeks: { fa: 'peek:fa', de: 'peek:de', zu: 'peek:zu' },
    formatPacks: { fa: 'format:fa', de: 'format:de', zu: 'format:zu' },
  },
});
activate('en', en, { formats: null, device: NO_DEVICE });

// A new client with no invite link: the message that says how big the app is (80 MB) and how long the code works.
const NEW: InviteMessage = { first: 'Pieter', trainerFirst: 'Thandi', business: null, code: 'K7QM2XJ9', email: 'p@example.com', status: 'not_on_app' };

test('a peek formats its values in its own language, not the app language', async () => {
  const words = (await peek('fa')) as Peek;
  assert.equal(words.dir, 'rtl');
  const message = inviteMessage(words, NEW);
  // Persian writes Extended Arabic-Indic digits: "۸۰" MB, "۳۰" days; the app's English writes 80 and 30.
  assert.ok(message.includes('about ۸۰ MB'), message);
  assert.ok(message.includes('It works for ۳۰ days.'), message);
  assert.equal(fmt().number(80), '80');
  assert.deepEqual(reads, ['peek:fa', 'format:fa'], 'each read once, and not the full bundle');
  const english = inviteMessage((await peek('en')) as Peek, NEW);
  assert.ok(english.includes('about 80 MB') && english.includes('It works for 30 days.'), english);
});

test('the app language’s own peek has the app’s formatters; English’s peek has English’s in another app language', async () => {
  activate('de', de.full as unknown as typeof en, { formats: null, device: NO_DEVICE });
  try {
    const own = (await peek('de')) as Peek;
    assert.equal(own.t('coach.clients.invite.message.download', {
      from: 'unknown', first: 'P', trainer: '', business: '', size: 1234.5, apk: 'a', iphone: 'none', iphoneLink: '',
      connect: 'none', email: '', code: 'c', days: 30,
    }).includes('about 1.234,5 MB'), true);
    const english = (await peek('en')) as Peek;
    assert.ok(english.t('coach.clients.invite.message.download', {
      from: 'unknown', first: 'P', trainer: '', business: '', size: 1234.5, apk: 'a', iphone: 'none', iphoneLink: '',
      connect: 'none', email: '', code: 'c', days: 30,
    }).includes('about 1,234.5 MB'));
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});

test('a peek follows a change of the app’s formats', async () => {
  const before = (await peek('fa')) as Peek;
  assert.equal(await peek('fa'), before, 'kept while nothing changes');
  activate('en', en, { formats: { region: null, hourCycle: null, firstDay: null, digits: 'latn' }, device: NO_DEVICE });
  try {
    const after = (await peek('fa')) as Peek;
    assert.notEqual(after, before);
    assert.ok(inviteMessage(after, NEW).includes('about 80 MB'), 'digits chosen on this device');
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});

test('a peek whose format pack can’t be read keeps the app’s formatters', async () => {
  const zu = (await peek('zu')) as Peek;
  assert.ok(zu, 'the peek messages are still there');
  assert.ok(inviteMessage(zu, NEW).includes('about 80 MB'));
});

test('plain(): no isolation marks; right to left, links, code and email held with LRM', async () => {
  const words = (await peek('fa')) as Peek;
  const args = {
    from: 'named', first: 'Pieter', trainer: 'Thandi', business: '', again: 'no', by: 'code', link: '', code: 'K7QM-2XJ9',
  } as const;
  const shown = words.t('coach.clients.invite.message.accept', args);
  const plain = words.plain('coach.clients.invite.message.accept', args);
  assert.ok(shown.includes('\u2068Pieter\u2069') && shown.includes('\u2066K7QM-2XJ9\u2069'), shown);
  assert.doesNotMatch(plain, /[\u2066-\u2069]/);
  assert.ok(plain.includes('Hi Pieter, it’s Thandi.') && plain.includes('\u200eK7QM-2XJ9\u200e'), plain);
  const english = (await peek('en')) as Peek;
  assert.doesNotMatch(english.plain('coach.clients.invite.message.accept', args), /[\u200e\u200f\u2066-\u2069]/);
  // The message as it leaves the app is the preview's words written plain (the invite sheet sends inviteMessage()).
  for (const input of [NEW, { ...NEW, status: 'declined' as const }]) {
    const plainOf = (s: string) => s.replace(/[\u200e\u200f\u2066-\u2069]/g, '');
    assert.doesNotMatch(inviteMessage(words, input), /[\u2066-\u2069]/);
    assert.equal(plainOf(inviteMessage(words, input)), plainOf(invitePreview(words, input)));
    assert.doesNotMatch(inviteMessage(english, input), /[\u200e\u200f\u2066-\u2069]/);
    assert.equal(inviteMessage(english, input), plainOf(invitePreview(english, input)));
  }
});
