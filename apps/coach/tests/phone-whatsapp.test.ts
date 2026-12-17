/// <reference types="node" />
// lib/phone.ts's whatsappNumber against waNumber (lib/whatsapp.ts, design-worldwide 4.6) for South African numbers of
// every first two digits and every length from 7 to 11 national digits, in every way people type them: the same digits,
// or the same refusal. The one difference is the national prefix written after the country code ("+27 082…"), which
// libphonenumber drops.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { whatsappNumber } from '@/lib/phone';
import { waNumber } from '@/lib/whatsapp';

applyFormats({ ...KEPT });

function* southAfrican(): Generator<string> {
  for (let first = 1; first <= 9; first += 1) {
    for (let second = 0; second <= 9; second += 1) {
      for (let length = 7; length <= 11; length += 1) {
        const national = `${first}${second}${'5550101234'.slice(0, length - 2)}`;
        yield `0${national}`;
        yield `+27${national}`;
        yield `+27 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
        yield `27${national}`;
        yield `0027${national}`;
        yield `(0${national.slice(0, 2)}) ${national.slice(2, 5)}-${national.slice(5)}`;
        if (length <= 10) yield national;
      }
    }
  }
}

test('whatsappNumber gives waNumber’s digits for South African numbers', () => {
  let compared = 0;
  for (const typed of southAfrican()) {
    assert.equal(whatsappNumber(typed, 'ZA'), waNumber(typed, 'ZA'), JSON.stringify(typed));
    compared += 1;
  }
  assert.ok(compared > 3000);
});

test('the national prefix after the country code is dropped now, by waNumber too (it reads with lib/phone.ts)', () => {
  for (const typed of ['+27 (0)82 555 0101', '+27 0825550101', '+27 (0)21 555 0101']) {
    const digits = `27${typed.replace(/\D/g, '').slice(3)}`;
    assert.equal(whatsappNumber(typed, 'ZA'), digits);
    assert.equal(waNumber(typed, 'ZA'), digits);
  }
});
