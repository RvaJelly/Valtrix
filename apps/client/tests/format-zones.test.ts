/// <reference types="node" />
// lib/zones.ts (design-worldwide 4.7): zone names from CLDR in the person's language, every zone of zones.json in the
// list, and zoneWorks() and zonedParts() saying when this phone cannot give another zone's clock. The same file in
// both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';

import zoneData from '@/i18n/generated/data/zones.json';
import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import * as zones from '@/lib/zones';

process.env.TZ = 'Africa/Johannesburg';

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

function inLocale(lang: string, region: string) {
  if (lang === 'en') {
    activate('en', en, { formats: { ...KEPT, region }, device: NO_DEVICE });
    return;
  }
  const pack = JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
  const bundle = { v: 1, locale: lang, dir: 'ltr', hash: en.hash, messages: en.messages, format: pack };
  activate(lang, bundle as unknown as typeof en, { formats: { region, hourCycle: null, firstDay: null, digits: null }, device: NO_DEVICE });
}

test('zoneWorks: Node gives the right wall clock in Johannesburg and New York', () => {
  assert.equal(zones.zoneWorks(), true);
  assert.deepEqual(
    zones.zoneChecks().map((c) => [c.zone, c.at, c.expected, c.got, c.pass]),
    [
      ['Africa/Johannesburg', '2026-01-15T12:00:00.000Z', '2026-01-15 14:00', '2026-01-15 14:00', true],
      ['Africa/Johannesburg', '2026-07-15T12:00:00.000Z', '2026-07-15 14:00', '2026-07-15 14:00', true],
      ['America/New_York', '2026-01-15T12:00:00.000Z', '2026-01-15 07:00', '2026-01-15 07:00', true],
      ['America/New_York', '2026-07-15T12:00:00.000Z', '2026-07-15 08:00', '2026-07-15 08:00', true],
    ],
  );
});

test('a phone whose Intl has no time zones fails the checks, and zonedParts says its clock is the phone’s', () => {
  const at = new Date(Date.UTC(2026, 6, 15, 12));
  mock.method(Intl, 'DateTimeFormat', function broken() {
    throw new RangeError('Unsupported time zone');
  });
  try {
    assert.ok(zones.zoneChecks().every((c) => !c.pass && c.got === null));
    assert.deepEqual(zones.zonedParts(at, 'America/New_York'), { day: '2026-07-15', time: '14:00', weekday: 3, exact: false });
  } finally {
    mock.restoreAll();
  }
  assert.deepEqual(zones.zonedParts(at, 'America/New_York'), { day: '2026-07-15', time: '08:00', weekday: 3, exact: true });
});

test('a phone whose Intl ignores the zone fails the checks', () => {
  const Real = Intl.DateTimeFormat;
  mock.method(Intl, 'DateTimeFormat', function utcOnly(locale: string, options: Intl.DateTimeFormatOptions = {}) {
    return new Real(locale, { ...options, timeZone: 'UTC' });
  });
  try {
    const checks = zones.zoneChecks();
    assert.deepEqual(checks.map((c) => c.got), ['2026-01-15 12:00', '2026-07-15 12:00', '2026-01-15 12:00', '2026-07-15 12:00']);
    assert.ok(checks.every((c) => !c.pass));
  } finally {
    mock.restoreAll();
  }
});

test('the list is every zone of zones.json, the suggested ones among them', () => {
  const all = zones.allZones();
  assert.equal(all.length, Object.keys((zoneData as { zones: Record<string, unknown> }).zones).length);
  assert.ok(all.length > 300);
  for (const zone of [...zones.COMMON_ZONES, zones.HOME_ZONE]) assert.ok(all.includes(zone), zone);
});

test('zone names are CLDR’s cities in the language on screen, else the city of the id', () => {
  inLocale('en', 'ZA');
  assert.equal(zones.zoneCity('Africa/Johannesburg'), 'Johannesburg');
  assert.equal(zones.zoneCity('America/New_York'), 'New York');
  assert.equal(zones.zoneCity('America/Argentina/Buenos_Aires'), 'Buenos Aires');
  assert.equal(zones.zoneCity('Asia/Kolkata'), 'Kolkata');
  assert.equal(zones.zoneCity('Asia/Calcutta'), 'Kolkata');
  assert.equal(zones.zoneCity('Not/A_Zone'), 'A Zone');
  inLocale('de', 'DE');
  assert.equal(zones.zoneCity('Europe/Vienna'), 'Wien');
  assert.equal(zones.zoneCity('Europe/Moscow'), 'Moskau');
  assert.equal(zones.zoneCity('Africa/Johannesburg'), 'Johannesburg');
  inLocale('ja', 'JP');
  assert.equal(zones.zoneCity('America/New_York'), 'ニューヨーク');
  assert.equal(zones.zoneCity('Not/A_Zone'), 'A Zone');
});
