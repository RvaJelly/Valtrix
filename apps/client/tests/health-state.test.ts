// The Steps card's shapes (src/lib/health/state.ts, PLAN H1 decision 6) and the preference read from the phone
// (src/lib/health/prefs.ts).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { isConnected, NO_PREFS, readPrefs } from '@/lib/health/prefs';
import { ageOf, SDK_STATUS, statusFromSdk, stepsCard } from '@/lib/health/state';

const typed = { steps: 5200, steps_source: 'manual' as const };
const fromPhone = { steps: 6420, steps_source: 'health' as const };
const waterOnly = { steps: 0, steps_source: 'manual' as const };

describe('the Steps card', () => {
  test('no Health Connect possible, or not known yet: the card as it was', () => {
    for (const connected of [false, true]) {
      assert.equal(stepsCard({ status: 'unavailable', connected, problem: null, day: fromPhone }), 'none');
      assert.equal(stepsCard({ status: null, connected, problem: null, day: fromPhone }), 'none');
    }
  });

  test('not counting: the offer, or Health Connect to get first', () => {
    assert.equal(stepsCard({ status: 'available', connected: false, problem: null, day: typed }), 'offer');
    assert.equal(stepsCard({ status: 'update', connected: false, problem: null, day: undefined }), 'install');
  });

  test('counting: the phone’s count, a day with only water too', () => {
    assert.equal(stepsCard({ status: 'available', connected: true, problem: null, day: fromPhone }), 'phone');
    assert.equal(stepsCard({ status: 'available', connected: true, problem: null, day: waterOnly }), 'phone');
    assert.equal(stepsCard({ status: 'available', connected: true, problem: null, day: undefined }), 'phone');
  });

  test('counting, with the day typed: “Set by you”, even after a failed read', () => {
    assert.equal(stepsCard({ status: 'available', connected: true, problem: null, day: typed }), 'typed');
    assert.equal(stepsCard({ status: 'available', connected: true, problem: 'read', day: typed }), 'typed');
  });

  test('counting, and the last read failed: failed', () => {
    for (const problem of ['read', 'permission', 'missing', 'save'] as const) {
      assert.equal(stepsCard({ status: 'available', connected: true, problem, day: fromPhone }), 'failed');
    }
  });

  test('counting, and Health Connect is gone or too old: “Get Health Connect” in place of Try again', () => {
    assert.equal(stepsCard({ status: 'update', connected: true, problem: null, day: fromPhone }), 'gone');
    assert.equal(stepsCard({ status: 'update', connected: true, problem: 'missing', day: undefined }), 'gone');
    assert.equal(stepsCard({ status: 'update', connected: true, problem: 'missing', day: typed }), 'typed');
  });

  test('“just now” for the first minute', () => {
    const now = new Date('2026-12-17T07:00:00Z');
    assert.equal(ageOf('2026-12-17T06:59:30Z', now), 'now');
    assert.equal(ageOf('2026-12-17T06:59:00Z', now), 'earlier');
    assert.equal(ageOf(new Date('2026-12-17T04:00:00Z'), now), 'earlier');
  });
});

describe('the preference on the phone', () => {
  test('nothing stored, or anything unexpected: not connected', () => {
    for (const raw of [null, '', 'not json', '{"v":2,"consentAt":"2026-12-17T07:00:00Z"}', '[]']) {
      assert.deepEqual(readPrefs(raw), NO_PREFS);
      assert.equal(isConnected(readPrefs(raw)), false);
    }
  });

  test('consent alone is not a connection; with Health Connect’s yes it is', () => {
    const consent = readPrefs(JSON.stringify({ v: 1, consentAt: '2026-12-17T07:00:00Z' }));
    assert.equal(isConnected(consent), false);
    const both = readPrefs(JSON.stringify({ v: 1, consentAt: '2026-12-17T07:00:00Z', connectedAt: '2026-12-17T07:00:05Z' }));
    assert.equal(isConnected(both), true);
  });

  test('an unknown problem or time reads as none', () => {
    const p = readPrefs(JSON.stringify({ v: 1, consentAt: 'soon', lastError: 'exploded', lastSyncAt: 5 }));
    assert.equal(p.consentAt, null);
    assert.equal(p.lastError, null);
    assert.equal(p.lastSyncAt, null);
  });
});

describe('Health Connect’s answer', () => {
  test('the codes are react-native-health-connect 5.2.0’s SdkAvailabilityStatus', () => {
    const constants = readFileSync(
      new URL('../node_modules/react-native-health-connect/src/constants.ts', import.meta.url),
      'utf8',
    );
    assert.match(constants, new RegExp(`SDK_UNAVAILABLE: ${SDK_STATUS.unavailable},`));
    assert.match(constants, new RegExp(`SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: ${SDK_STATUS.updateRequired},`));
    assert.match(constants, new RegExp(`SDK_AVAILABLE: ${SDK_STATUS.available},`));
  });

  test('only “update required” offers Get Health Connect; unsupported or no answer shows nothing new', () => {
    assert.equal(statusFromSdk(SDK_STATUS.available), 'available');
    assert.equal(statusFromSdk(SDK_STATUS.updateRequired), 'update');
    assert.equal(statusFromSdk(SDK_STATUS.unavailable), 'unavailable');
    assert.equal(statusFromSdk(null), 'unavailable');
    assert.equal(statusFromSdk(7), 'unavailable');
  });
});
