/// <reference types="node" />
// The rules of src/i18n/storage.ts (design-worldwide §2.4, §2.5, §2.7, §2.8, §4.1).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import regions from '@/i18n/generated/data/regions.json';
import {
  EPOCH,
  KEPT,
  chooseFormats,
  chooseLanguage,
  deviceFormatsOf,
  inviteLanguage,
  isChosen,
  keepLanguage,
  offerFor,
  readRecord,
  reconcile,
  resolvePrefs,
  shownLanguage,
  startRecord,
  suggestions,
  writeRecord,
  type LanguageRecord,
  type Listed,
} from '@/i18n/storage';

// A build that lists English, Afrikaans, isiZulu, Arabic and the two pseudo-locales; Hebrew is hidden.
const LISTED: Listed[] = [
  { code: 'en', dir: 'ltr', pseudo: false },
  { code: 'af', dir: 'ltr', pseudo: false },
  { code: 'zu', dir: 'ltr', pseudo: false },
  { code: 'ar', dir: 'rtl', pseudo: false },
  { code: 'en-XA', dir: 'ltr', pseudo: true },
  { code: 'ar-XB', dir: 'rtl', pseudo: true },
];

const T1 = '2026-12-01T10:00:00.000Z';
const T2 = '2026-12-02T10:00:00.000Z';

function rec(over: Partial<LanguageRecord> = {}): LanguageRecord {
  return { v: 1, locale: 'en', chosenAt: T1, formats: null, systemLocale: 'en-ZA', offered: null, ...over };
}

// A store build: no pseudo-locales.
const STORE: Listed[] = LISTED.filter((l) => !l.pseudo);

describe('the record on the phone', () => {
  test('reads what it wrote', () => {
    const r = rec({ locale: 'zu', formats: { region: 'ZA', hourCycle: null, firstDay: 1, digits: null } });
    assert.deepEqual(readRecord(writeRecord(r)), r);
  });

  test('nothing saved, or something unreadable, is no record', () => {
    assert.equal(readRecord(null), null);
    assert.equal(readRecord('{'), null);
    assert.equal(readRecord('{"v":2,"locale":"zu"}'), null);
  });

  test('a language this build does not list shows as English, and the record keeps it', () => {
    const r = readRecord(writeRecord(rec({ locale: 'he', chosenAt: T2 })))!;
    assert.equal(r.locale, 'he');
    assert.equal(shownLanguage(r, LISTED), 'en');
    assert.equal(r.chosenAt, T2);
    assert.equal(isChosen(r), true);
    // Listed again, it comes back.
    assert.equal(shownLanguage(r, [...LISTED, { code: 'he', dir: 'rtl', pseudo: false }]), 'he');
  });

  test('a pseudo-locale saved by a test build is kept in a store build, which shows English', () => {
    const r = readRecord(writeRecord(rec({ locale: 'ar-XB', chosenAt: T2 })))!;
    assert.equal(r.locale, 'ar-XB');
    assert.equal(shownLanguage(r, STORE), 'en');
    assert.equal(shownLanguage(r, LISTED), 'ar-XB');
  });

  test('a saved language that is not a tag reads as English', () => {
    assert.equal(readRecord(JSON.stringify({ ...rec(), locale: '<b>' }))!.locale, 'en');
  });

  test('bad formats fields read as automatic', () => {
    const raw = JSON.stringify({ ...rec(), formats: { region: 'south africa', hourCycle: 'h24', firstDay: 9, digits: 'x' } });
    assert.deepEqual(readRecord(raw)!.formats, { region: null, hourCycle: null, firstDay: null, digits: null });
  });
});

describe('the start', () => {
  test('signed out with nothing saved: the gate, showing the first suggestion', () => {
    const { record, save } = startRecord({ saved: null, signedIn: false, device: ['zu-ZA', 'en-ZA'], listed: LISTED });
    assert.equal(record.locale, 'zu');
    assert.equal(isChosen(record), false);
    assert.equal(save, false);
  });

  test('signed out with a device language nobody offers: English', () => {
    const { record } = startRecord({ saved: null, signedIn: false, device: ['he-IL'], listed: LISTED });
    assert.equal(record.locale, 'en');
  });

  test('the epoch and today’s look kept for a person who used Voltrix before', () => {
    const { record, save } = startRecord({ saved: null, signedIn: true, device: ['en-US'], listed: LISTED });
    assert.equal(record.locale, 'en');
    assert.equal(record.chosenAt, EPOCH);
    assert.deepEqual(record.formats, { region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: null, kept: true });
    assert.equal(isChosen(record), true);
    assert.equal(save, true);
  });

  test('a changed phone language is never adopted, only offered', () => {
    const saved = rec({ locale: 'en', systemLocale: 'en-ZA' });
    const { record, save } = startRecord({ saved, signedIn: true, device: ['zu-ZA'], listed: LISTED });
    assert.equal(record.locale, 'en');
    assert.equal(record.systemLocale, 'zu-ZA');
    assert.equal(save, true);
    assert.equal(offerFor(record, ['zu-ZA'], LISTED, 'en', false), 'zu');
  });

  test('a changed phone language never loses a hidden language’s choice', () => {
    const saved = readRecord(writeRecord(rec({ locale: 'he', chosenAt: T2, systemLocale: 'he-IL' })))!;
    const { record, save } = startRecord({ saved, signedIn: true, device: ['en-ZA'], listed: LISTED });
    assert.equal(save, true);
    assert.equal(record.locale, 'he');
    assert.equal(record.chosenAt, T2);
    assert.equal(readRecord(writeRecord(record))!.locale, 'he');
  });

  test('a region-only change does nothing', () => {
    const saved = rec({ locale: 'en', systemLocale: 'en-ZA', formats: { ...KEPT } });
    const { record } = startRecord({ saved, signedIn: true, device: ['en-GB'], listed: LISTED });
    assert.equal(record.locale, 'en');
    assert.deepEqual(record.formats, saved.formats);
    assert.equal(record.chosenAt, saved.chosenAt);
    assert.equal(offerFor(record, ['en-GB'], LISTED, 'en', false), null);
  });
});

describe('the picker’s suggestions', () => {
  test('up to three from the device, in order, then nothing else', () => {
    assert.deepEqual(suggestions(['zu-ZA', 'af-ZA', 'en-GB', 'ar-EG'], LISTED), ['zu', 'af', 'en']);
  });

  test('the invite’s language comes first', () => {
    assert.deepEqual(suggestions(['en-ZA'], LISTED, 'af'), ['af', 'en']);
  });

  test('the invite’s language only when this build lists it, never the device’s in its place', () => {
    assert.equal(inviteLanguage('af', LISTED), 'af');
    assert.equal(inviteLanguage('af-ZA', LISTED), 'af');
    for (const lang of ['he', 'xx', '', null, undefined]) {
      assert.equal(inviteLanguage(lang, LISTED), null, String(lang));
    }
    // Never a pseudo-locale: its tag reads as its language.
    assert.equal(inviteLanguage('en-XA', LISTED), 'en');
    assert.equal(inviteLanguage('ar-XB', LISTED), 'ar');
    assert.deepEqual(suggestions(['zu-ZA'], LISTED, 'he'), ['zu']);
  });

  test('hidden languages are not matched; a pseudo-locale only by its exact tag, in its place', () => {
    assert.deepEqual(suggestions(['he-IL', 'en-ZA'], LISTED), ['en']);
    assert.deepEqual(suggestions(['en-XA'], LISTED), ['en-XA']);
    assert.deepEqual(suggestions(['en-ZA', 'ar-XB'], LISTED), ['en', 'ar-XB']);
    assert.deepEqual(suggestions(['ar-EG'], LISTED), ['ar']);
  });
});

describe('choosing', () => {
  test('a row on the gate shows the language but chooses nothing', () => {
    const r = chooseLanguage(rec({ chosenAt: null }), 'af', 'gate', new Date(T2), 'zu');
    assert.equal(r.locale, 'af');
    assert.equal(r.chosenAt, null);
  });

  test('a choice is timed and counts the phone’s language as offered', () => {
    const r = chooseLanguage(rec({ chosenAt: null }), 'en', 'choose', new Date(T2), 'zu');
    assert.equal(r.chosenAt, T2);
    assert.equal(r.offered, 'zu');
    assert.equal(offerFor(r, ['zu-ZA'], LISTED, 'en', false), null);
  });

  test('a formats change is a choice and drops the kept mark', () => {
    const r = chooseFormats(rec({ chosenAt: EPOCH, formats: { ...KEPT } }), { hourCycle: 'h12' }, new Date(T2));
    assert.deepEqual(r.formats, { region: 'ZA', hourCycle: 'h12', firstDay: 1, digits: null });
    assert.equal(r.chosenAt, T2);
  });
});

describe('the account after sign-in', () => {
  test('the newest choice wins: the account’s newer one is adopted', () => {
    const fmt = { region: 'GB', hourCycle: 'h12', firstDay: 1, digits: null };
    const out = reconcile(rec({ chosenAt: T1 }), { locale: 'zu', locale_chosen_at: T2, formats: fmt }, LISTED);
    assert.equal(out.adopted, true);
    assert.equal(out.send, null);
    assert.equal(out.record.locale, 'zu');
    assert.equal(out.record.chosenAt, T2);
    assert.deepEqual(out.record.formats, fmt);
  });

  test('the newest choice wins: the phone’s newer one is sent', () => {
    const r = rec({ locale: 'af', chosenAt: T2, formats: { ...KEPT } });
    const out = reconcile(r, { locale: 'zu', locale_chosen_at: T1, formats: null }, LISTED);
    assert.equal(out.adopted, false);
    assert.deepEqual(out.send, { p_locale: 'af', p_formats: r.formats, p_chosen_at: T2 });
  });

  test('the same choice on both sides does nothing', () => {
    const r = rec({ locale: 'af', chosenAt: T2, formats: { ...KEPT } });
    const out = reconcile(r, { locale: 'af', locale_chosen_at: T2, formats: KEPT }, LISTED);
    assert.equal(out.adopted, false);
    assert.equal(out.send, null);
    assert.equal(out.record, r);
  });

  test('a choice at the epoch is never sent, and any real choice beats it', () => {
    const existing = rec({ chosenAt: EPOCH, formats: { ...KEPT } });
    const none = reconcile(existing, { locale: null, locale_chosen_at: null, formats: null }, LISTED);
    assert.equal(none.send, null);
    assert.equal(none.adopted, false);
    const other = reconcile(existing, { locale: 'af', locale_chosen_at: T1, formats: null }, LISTED);
    assert.equal(other.adopted, true);
    assert.equal(other.record.locale, 'af');
    // The account has no formats: the phone keeps today's look.
    assert.deepEqual(other.record.formats, KEPT);
  });

  test('a phone with no formats takes the account’s', () => {
    const fmt = { region: 'ZA', hourCycle: 'h12', firstDay: 7, digits: null };
    const out = reconcile(rec({ chosenAt: T2, formats: null }), { locale: 'en', locale_chosen_at: T1, formats: fmt }, LISTED);
    assert.equal(out.adopted, false);
    assert.deepEqual(out.record.formats, fmt);
    assert.deepEqual(out.send?.p_formats, fmt);
  });

  test('an account that never chose, and a phone with no formats: both get today’s look, kept', () => {
    const out = reconcile(rec({ chosenAt: T2, formats: null }), { locale: null, locale_chosen_at: null, formats: null }, LISTED);
    assert.deepEqual(out.record.formats, KEPT);
    assert.deepEqual(out.send?.p_formats, KEPT);
  });

  test('unknown or hidden languages from the account are ignored', () => {
    for (const locale of ['he', 'xx', 'en-XA', 'ar-XB', '']) {
      const out = reconcile(rec({ chosenAt: T1 }), { locale, locale_chosen_at: T2, formats: null }, LISTED);
      assert.equal(out.adopted, false, locale);
      assert.equal(out.record.locale, 'en', locale);
    }
  });

  test('pseudo-locales are never sent', () => {
    for (const locale of ['en-XA', 'ar-XB']) {
      const out = reconcile(rec({ locale, chosenAt: T2 }), { locale: null, locale_chosen_at: null, formats: null }, LISTED);
      assert.equal(out.send, null, locale);
      // Nor from a store build, which does not list them.
      assert.equal(reconcile(rec({ locale, chosenAt: T2 }), { locale: null, locale_chosen_at: null, formats: null }, STORE).send, null, locale);
    }
  });

  test('a language this build does not list is kept on the phone, never sent', () => {
    const r = rec({ locale: 'he', chosenAt: T2, formats: { ...KEPT } });
    const out = reconcile(r, { locale: 'af', locale_chosen_at: T1, formats: null }, LISTED);
    assert.equal(out.send, null);
    assert.equal(out.adopted, false);
    assert.equal(out.record.locale, 'he');
  });

  test('without the language columns (an older database, or the phone’s copy) nothing changes', () => {
    const r = rec({ chosenAt: T2 });
    for (const account of [null, {}, { locale: 'zu' }]) {
      const out = reconcile(r, account, LISTED);
      assert.equal(out.record, r);
      assert.equal(out.send, null);
      assert.equal(out.adopted, false);
    }
  });

  test('the gate’s language, not yet chosen, takes the account’s', () => {
    const out = reconcile(rec({ locale: 'en', chosenAt: null }), { locale: 'af', locale_chosen_at: T1, formats: null }, LISTED);
    assert.equal(out.adopted, true);
    assert.equal(out.record.locale, 'af');
  });
});

describe('the offer on Home', () => {
  test('once per language', () => {
    const r = rec({ locale: 'en' });
    assert.equal(offerFor(r, ['zu-ZA'], LISTED, 'en', false), 'zu');
    const kept = keepLanguage(r, 'zu');
    assert.equal(offerFor(kept, ['zu-ZA'], LISTED, 'en', false), null);
    // Another phone language is offered again.
    assert.equal(offerFor(kept, ['af-ZA'], LISTED, 'en', false), 'af');
  });

  test('the web offers once at most', () => {
    const kept = keepLanguage(rec({ locale: 'en' }), 'zu');
    assert.equal(offerFor(kept, ['af-ZA'], LISTED, 'en', true), null);
  });

  test('nothing before a choice, for a hidden language, or while a pseudo-locale shows', () => {
    assert.equal(offerFor(rec({ chosenAt: null }), ['zu-ZA'], LISTED, 'en', false), null);
    assert.equal(offerFor(rec(), ['he-IL'], LISTED, 'en', false), null);
    assert.equal(offerFor(rec(), ['en-ZA'], LISTED, 'en-XA', false), null);
  });
});

describe('the format locale on the device', () => {
  test('automatic: the device’s region and clock; Monday for ZA even when the device says Sunday', () => {
    const device = deviceFormatsOf([{ regionCode: 'ZA' }], [{ uses24hourClock: true, firstWeekday: 1 }]);
    assert.deepEqual(device, { region: 'ZA', hourCycle: 'h23', firstDay: 7 });
    const prefs = resolvePrefs('en', null, device, { region: 'US', digits: 'latn' }, regions);
    assert.deepEqual(prefs, { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' });
  });

  test('today’s look kept, whatever the browser says', () => {
    const device = deviceFormatsOf([{ regionCode: 'US' }], [{ uses24hourClock: false, firstWeekday: 1 }]);
    const prefs = resolvePrefs('en', { ...KEPT }, device, { region: 'US', digits: 'latn' }, regions);
    assert.deepEqual(prefs, { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' });
  });

  test('no device region: the language’s likely region and its data', () => {
    const none = deviceFormatsOf([], []);
    const prefs = resolvePrefs('en', null, none, { region: 'US', digits: 'latn' }, regions);
    assert.equal(prefs.region, 'US');
    assert.equal(prefs.hourCycle, 'h12');
    assert.equal(prefs.firstDay, 7);
  });

  test('digits: the chosen ones, else the region overlay’s, else the pack’s', () => {
    const pack = { region: 'EG', digits: 'arab', overlays: { MA: { digits: 'latn' } } };
    const none = deviceFormatsOf([], []);
    assert.equal(resolvePrefs('ar', null, none, pack, regions).digits, 'arab');
    assert.equal(resolvePrefs('ar', { region: 'MA', hourCycle: null, firstDay: null, digits: null }, none, pack, regions).digits, 'latn');
    assert.equal(resolvePrefs('ar', { region: null, hourCycle: null, firstDay: null, digits: 'latn' }, none, pack, regions).digits, 'latn');
  });
});
