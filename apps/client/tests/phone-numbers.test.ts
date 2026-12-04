/// <reference types="node" />
// lib/phone.ts (design-worldwide 4.6): numbers from ZA, NG, GB, US, IN and EG read with their default country and
// shown in the national format to a viewer in the same region, in the international format to anyone else; the digits
// of a wa.me link for South African numbers as Voltrix Coach's waNumber gave them before Release C. The same file in
// both apps.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import * as phone from '@/lib/phone';

applyFormats({ ...KEPT });

// South African numbers as people type them, and what waNumber(typed, 'ZA') returned before Release C (coach
// lib/whatsapp.ts; client lib/trainers.ts isPhoneNumber accepted exactly the numbers it did not return null for).
const TODAY: [typed: string, digits: string | null][] = [
  ['082 555 0101', '27825550101'],
  ['0825550101', '27825550101'],
  ['+27 82 555 0101', '27825550101'],
  ['+27825550101', '27825550101'],
  ['27825550101', '27825550101'],
  ['27 82 555 0101', '27825550101'],
  ['0027825550101', '27825550101'],
  ['0027 21 555 0101', '27215550101'],
  ['825550101', '27825550101'],
  ['(082) 555-0101', '27825550101'],
  ['082-555-0101', '27825550101'],
  ['082.555.0101', '27825550101'],
  ['+27-82-555-0101', '27825550101'],
  ['+27.82.555.0101', '27825550101'],
  ['tel:+27825550101', '27825550101'],
  ['021 555 0101', '27215550101'],
  ['011 555 0101', '27115550101'],
  ['012 555 0101', '27125550101'],
  ['0315550101', '27315550101'],
  ['0415550101', '27415550101'],
  ['0515550101', '27515550101'],
  ['0605550101', '27605550101'],
  ['0615550101', '27615550101'],
  ['0715550101', '27715550101'],
  ['0725550101', '27725550101'],
  ['0735550101', '27735550101'],
  ['0745550101', '27745550101'],
  ['0765550101', '27765550101'],
  ['0795550101', '27795550101'],
  ['0815550101', '27815550101'],
  ['0835550101', '27835550101'],
  ['0845550101', '27845550101'],
  ['087 555 0101', '27875550101'],
  ['0800 555 010', '27800555010'],
  ['0861 555 010', '27861555010'],
  ['0123456789', '27123456789'],
  ['+27 10 123 4567', '27101234567'],
  ['+27 80 012 3456', '27800123456'],
  ['082 555 010', null],
  ['082 555 01011', null],
  ['+27 82 555 010', null],
  ['+2782555010111', null],
  ['0005550101', null],
  ['8255501', null],
  ['1234567', null],
  ['12345678', null],
  ['082 555 0101 ext 12', null],
  ['', null],
  ['   ', null],
  ['abc', null],
  ['0', null],
  ['00', null],
  ['+', null],
  ['+0', null],
  // International numbers, with and without their "+".
  ['+1 415 555 0101', '14155550101'],
  ['+44 20 7946 0958', '442079460958'],
  ['+234 802 123 4567', '2348021234567'],
  ['+91 98765 43210', '919876543210'],
  ['+20 10 1234 5678', '201012345678'],
  ['+264 81 123 4567', '264811234567'],
  ['+267 71 123 456', '26771123456'],
  ['+254 712 345678', '254712345678'],
  ['+971 50 123 4567', '971501234567'],
  ['447911123456', '447911123456'],
  ['2348021234567', '2348021234567'],
  ['14155550101', '14155550101'],
];

// What reads differently now, and why.
const CHANGED: [typed: string, digits: string, why: string][] = [
  ['+27 (0)82 555 0101', '27825550101', 'The "(0)" people write after the country code is the national prefix, which libphonenumber drops.'],
  ['٠٨٢ ٥٥٥ ٠١٠١', '27825550101', "Every script's digits are read (design-worldwide 4.4)."],
  ['０８２５５５０１０１', '27825550101', 'Full-width digits are read (design-worldwide 4.4).'],
];

test('South African numbers give the digits waNumber gave', () => {
  for (const [typed, digits] of TODAY) {
    assert.equal(phone.whatsappNumber(typed, 'ZA'), digits, JSON.stringify(typed));
    assert.equal(phone.isPhone(typed, 'ZA'), digits !== null, JSON.stringify(typed));
  }
  for (const [typed, digits, why] of CHANGED) assert.equal(phone.whatsappNumber(typed, 'ZA'), digits, `${typed}: ${why}`);
});

test('a missing or unknown default country is ZA, as before', () => {
  assert.equal(phone.whatsappNumber('082 555 0101', null), '27825550101');
  assert.equal(phone.whatsappNumber('082 555 0101', undefined), '27825550101');
  assert.equal(phone.whatsappNumber('082 555 0101', 'XX'), '27825550101');
  assert.equal(phone.whatsappNumber('082 555 0101', 'za'), '27825550101');
  assert.equal(phone.whatsappNumber(null, 'ZA'), null);
});

// [typed, default country, E.164, national, international]
const NUMBERS: [string, string, string, string, string][] = [
  ['082 555 0101', 'ZA', '+27825550101', '082 555 0101', '+27 82 555 0101'],
  ['021 555 0101', 'ZA', '+27215550101', '021 555 0101', '+27 21 555 0101'],
  ['0802 123 4567', 'NG', '+2348021234567', '0802 123 4567', '+234 802 123 4567'],
  ['08021234567', 'NG', '+2348021234567', '0802 123 4567', '+234 802 123 4567'],
  ['0701 234 5678', 'NG', '+2347012345678', '0701 234 5678', '+234 701 234 5678'],
  ['020 7946 0958', 'GB', '+442079460958', '020 7946 0958', '+44 20 7946 0958'],
  ['0044 20 7946 0958', 'GB', '+442079460958', '020 7946 0958', '+44 20 7946 0958'],
  ['07400 123456', 'GB', '+447400123456', '07400 123456', '+44 7400 123456'],
  ['(415) 555-0101', 'US', '+14155550101', '(415) 555-0101', '+1 415 555 0101'],
  ['415-555-0101', 'US', '+14155550101', '(415) 555-0101', '+1 415 555 0101'],
  ['1 415 555 0101', 'US', '+14155550101', '(415) 555-0101', '+1 415 555 0101'],
  ['+1 (212) 555-0199', 'US', '+12125550199', '(212) 555-0199', '+1 212 555 0199'],
  ['98765 43210', 'IN', '+919876543210', '098765 43210', '+91 98765 43210'],
  ['098765 43210', 'IN', '+919876543210', '098765 43210', '+91 98765 43210'],
  ['011 2345 6789', 'IN', '+911123456789', '011 2345 6789', '+91 11 2345 6789'],
  ['010 1234 5678', 'EG', '+201012345678', '010 12345678', '+20 10 12345678'],
  ['02 2345 6789', 'EG', '+20223456789', '02 23456789', '+20 2 23456789'],
  ['٠١٠ ١٢٣٤ ٥٦٧٨', 'EG', '+201012345678', '010 12345678', '+20 10 12345678'],
];

test('numbers from ZA, NG, GB, US, IN and EG are read with their default country', () => {
  for (const [typed, country, e164, national, international] of NUMBERS) {
    const read = phone.readPhone(typed, country);
    assert.deepEqual(
      read,
      { e164, digits: e164.slice(1), country, national, international },
      `${country} ${JSON.stringify(typed)}`,
    );
    // The same number typed in full reads the same from anywhere.
    assert.equal(phone.readPhone(international, 'ZA')?.e164, e164, international);
  }
});

test('the viewer’s own numbers show in the national format, others in the international one', () => {
  for (const [typed, country, , national, international] of NUMBERS) {
    assert.equal(phone.phoneDisplay(typed, country, country), national, `${country} viewer`);
    for (const viewer of ['ZA', 'NG', 'GB', 'US', 'IN', 'EG'].filter((v) => v !== country)) {
      assert.equal(phone.phoneDisplay(typed, country, viewer), international, `${country} number, ${viewer} viewer`);
    }
  }
  // The format region by default: ZA here.
  assert.equal(phone.phoneDisplay('+27825550101', 'ZA'), '082 555 0101');
  assert.equal(phone.phoneDisplay('+2348021234567', 'ZA'), '+234 802 123 4567');
  applyFormats({ region: 'NG', hourCycle: null, firstDay: null, digits: null });
  assert.equal(phone.phoneDisplay('+2348021234567', 'ZA'), '0802 123 4567');
  assert.equal(phone.phoneDisplay('082 555 0101', 'ZA'), '+27 82 555 0101');
  applyFormats({ ...KEPT });
});

test('what is no phone number is shown as typed and gives no digits', () => {
  for (const [typed, country] of [
    ['555-0101', 'US'],
    ['12345', 'IN'],
    ['07911 12345', 'GB'],
    ['0802 123', 'NG'],
    ['010 1234', 'EG'],
    ['call me', 'ZA'],
  ]) {
    assert.equal(phone.readPhone(typed, country), null, typed);
    assert.equal(phone.isPhone(typed, country), false, typed);
    assert.equal(phone.whatsappNumber(typed, country), null, typed);
    assert.equal(phone.phoneDisplay(typed, country, country), typed, typed);
  }
});

test('calling codes come from regions.json', () => {
  assert.equal(phone.callingCode('ZA'), '27');
  assert.equal(phone.callingCode('NG'), '234');
  assert.equal(phone.callingCode('GB'), '44');
  assert.equal(phone.callingCode('US'), '1');
  assert.equal(phone.callingCode('CA'), '1');
  assert.equal(phone.callingCode('IN'), '91');
  assert.equal(phone.callingCode('EG'), '20');
  assert.equal(phone.callingCode('za'), '27');
  assert.equal(phone.callingCode('AQ'), null);
  assert.equal(phone.callingCode('ZZ'), null);
});
