// serverPrefs, the server's format rule (DESIGN 4.1 "On the server"), branch by branch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pack, regions, requireCldr48 } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { serverPrefs, TODAY } = await import('../core/format/server.ts');

const JOBURG = 'Africa/Johannesburg';

test('TODAY is today\'s look: English, ZA, 24-hour, Monday, ASCII digits, Johannesburg', () => {
  assert.deepEqual({ ...TODAY }, { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: JOBURG });
  assert.ok(Object.isFrozen(TODAY));
});

test('a null locale gets today\'s look whatever the phone and the account say, in the person\'s zone', () => {
  const device = { region: 'US', hourCycle: 'h12', firstDay: 7, digits: 'arab' };
  assert.deepEqual(serverPrefs({ locale: null, device, account: device, country: 'US', zone: 'America/New_York' }, regions), {
    ...TODAY,
    timeZone: 'America/New_York',
  });
  assert.deepEqual(serverPrefs({ locale: null }, regions), { ...TODAY });
  assert.deepEqual(serverPrefs({ locale: '' }, regions), { ...TODAY });
});

test('the zone: the one given, else Johannesburg', () => {
  assert.equal(serverPrefs({ locale: 'de', zone: 'Europe/Berlin' }, regions).timeZone, 'Europe/Berlin');
  assert.equal(serverPrefs({ locale: 'de', zone: '' }, regions).timeZone, JOBURG);
  assert.equal(serverPrefs({ locale: 'de', zone: null }, regions).timeZone, JOBURG);
  assert.equal(serverPrefs({ locale: 'de' }, regions).timeZone, JOBURG);
});

test('with a locale and nothing else: region ZA, 24-hour, Monday, the language\'s digits', () => {
  assert.deepEqual(serverPrefs({ locale: 'en' }, regions, pack('en')), { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: JOBURG });
  // Never likely subtags: "en" alone does not become the US.
  assert.equal(serverPrefs({ locale: 'en', country: null }, regions).region, 'ZA');
  assert.equal(serverPrefs({ locale: 'zu' }, regions, pack('zu')).region, 'ZA');
});

test('every field comes from what the phone resolved and sent first', () => {
  const device = { region: 'US', hourCycle: 'h12', firstDay: 7, digits: 'latn' };
  const account = { region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'arab' };
  assert.deepEqual(serverPrefs({ locale: 'en', device, account, country: 'ZA', zone: 'America/Chicago' }, regions, pack('en')), {
    locale: 'en',
    region: 'US',
    hourCycle: 'h12',
    firstDay: 7,
    digits: 'latn',
    timeZone: 'America/Chicago',
  });
});

test('a field the phone did not send, or sent broken, comes from the account', () => {
  const account = { region: 'DE', hourCycle: 'h12', firstDay: 3, digits: 'arab' };
  assert.deepEqual(serverPrefs({ locale: 'de', device: null, account }, regions, pack('de')), {
    locale: 'de',
    region: 'DE',
    hourCycle: 'h12',
    firstDay: 3,
    digits: 'arab',
    timeZone: JOBURG,
  });
  const broken = { region: 'de', hourCycle: 'h24', firstDay: 0, digits: 'Arab!', kept: true };
  assert.deepEqual(serverPrefs({ locale: 'de', device: broken, account }, regions, pack('de')), serverPrefs({ locale: 'de', account }, regions, pack('de')));
  const partial = { hourCycle: 'h23', region: null, firstDay: null };
  const out = serverPrefs({ locale: 'de', device: partial, account }, regions, pack('de'));
  assert.deepEqual([out.region, out.hourCycle, out.firstDay, out.digits], ['DE', 'h23', 3, 'arab']);
});

test('a field neither gives comes from the region: the account\'s, else profiles.country, else ZA', () => {
  const us = serverPrefs({ locale: 'en', account: { region: 'US' }, country: 'GB' }, regions, pack('en'));
  assert.deepEqual([us.region, us.hourCycle, us.firstDay], ['US', 'h12', 7]);
  const gb = serverPrefs({ locale: 'en', account: { hourCycle: null }, country: 'GB' }, regions, pack('en'));
  assert.deepEqual([gb.region, gb.hourCycle, gb.firstDay], ['GB', 'h23', 1]);
  const eg = serverPrefs({ locale: 'ar', country: 'EG' }, regions, pack('ar'));
  assert.deepEqual([eg.region, eg.hourCycle, eg.firstDay], ['EG', 'h12', 6]);
  const ir = serverPrefs({ locale: 'fa', country: 'IR' }, regions, pack('fa'));
  assert.deepEqual([ir.region, ir.hourCycle, ir.firstDay], ['IR', 'h23', 6]);
  for (const country of ['za', 'ZAF', '', 42, null, undefined]) {
    assert.equal(serverPrefs({ locale: 'en', country }, regions).region, 'ZA', String(country));
  }
  assert.equal(serverPrefs({ locale: 'es-419', country: '419' }, regions).region, '419');
});

test('ZA is Monday and 24-hour whatever the region table says', () => {
  const table = { regions: { ZA: { firstDay: 7, hourCycle: 'h12' }, US: { firstDay: 7, hourCycle: 'h12' } } };
  const za = serverPrefs({ locale: 'af', country: 'ZA' }, table);
  assert.deepEqual([za.hourCycle, za.firstDay], ['h23', 1]);
  const us = serverPrefs({ locale: 'af', country: 'US' }, table);
  assert.deepEqual([us.hourCycle, us.firstDay], ['h12', 7]);
  // The phone's and the account's choices still come first in ZA.
  const chosen = serverPrefs({ locale: 'af', country: 'ZA', account: { hourCycle: 'h12', firstDay: 7 } }, table);
  assert.deepEqual([chosen.hourCycle, chosen.firstDay], ['h12', 7]);
});

test('a region the table lacks, or a table that is not one, gives 24-hour and Monday', () => {
  for (const table of [{ regions: {} }, {}, null, 'x', { regions: { XK: 'broken' } }, { regions: { XK: { firstDay: 9, hourCycle: 'h11' } } }]) {
    const out = serverPrefs({ locale: 'en', country: 'XK' }, table);
    assert.deepEqual([out.region, out.hourCycle, out.firstDay], ['XK', 'h23', 1], JSON.stringify(table));
  }
});

test('digits: the phone\'s, else the account\'s, else the language\'s default in the region, else ASCII', () => {
  assert.equal(serverPrefs({ locale: 'ar', country: 'EG' }, regions, pack('ar')).digits, 'arab');
  assert.equal(serverPrefs({ locale: 'ar', country: 'MA' }, regions, pack('ar')).digits, 'latn');
  assert.equal(serverPrefs({ locale: 'ar', country: 'ZA' }, regions, pack('ar')).digits, 'latn'); // no overlay: the pack's own
  assert.equal(serverPrefs({ locale: 'fa', country: 'IR' }, regions, pack('fa')).digits, 'arabext');
  assert.equal(serverPrefs({ locale: 'bn', country: 'BD' }, regions, pack('bn')).digits, 'beng');
  assert.equal(serverPrefs({ locale: 'ar', country: 'EG' }, regions).digits, 'latn'); // no pack given
  assert.equal(serverPrefs({ locale: 'ar', country: 'EG', account: { digits: 'latn' } }, regions, pack('ar')).digits, 'latn');
  assert.equal(serverPrefs({ locale: 'ar', country: 'EG', device: { digits: 'latn' }, account: { digits: 'arab' } }, regions, pack('ar')).digits, 'latn');
  // The defaults are the ones Node's ICU resolves for the same tags.
  for (const [tag, lang, region] of [['ar-EG', 'ar', 'EG'], ['ar-MA', 'ar', 'MA'], ['fa-IR', 'fa', 'IR'], ['bn-BD', 'bn', 'BD']]) {
    assert.equal(serverPrefs({ locale: lang, country: region }, regions, pack(lang)).digits, new Intl.NumberFormat(tag).resolvedOptions().numberingSystem, tag);
  }
});

test('the result has exactly the fields of FormatPrefs and keeps the locale as given', () => {
  const out = serverPrefs({ locale: 'pt-BR', device: { kept: true, extra: 1 } }, regions, pack('pt-BR'));
  assert.deepEqual(Object.keys(out).sort(), ['digits', 'firstDay', 'hourCycle', 'locale', 'region', 'timeZone']);
  assert.equal(out.locale, 'pt-BR');
});
