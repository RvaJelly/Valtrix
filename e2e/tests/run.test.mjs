// run.mjs's options, state selection and shards, coverage, known.json matching and the English comparison.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareEnglish, explained } from '../lib/english.mjs';
import { coverage, routeFiles } from '../lib/coverage.mjs';
import { globMatcher, isKnown, loadStates, shard, stateUrl } from '../lib/harness.mjs';
import { parseArgs } from '../run.mjs';

test('options', () => {
  const o = parseArgs(['sweep', '--app', 'coach', '--locale', 'en', '--locale=ar-XB', '--width', '360', '--screens', 'settings*', '--shard', '2/4', '--workers', '1', '--twice']);
  assert.deepEqual(o._, ['sweep']);
  assert.deepEqual(o.app, ['coach']);
  assert.deepEqual(o.locale, ['en', 'ar-XB']);
  assert.deepEqual(o.width, [360]);
  assert.equal(o.screens, 'settings*');
  assert.equal(o.shard, '2/4');
  assert.equal(o.workers, 1);
  assert.equal(o.twice, true);
  assert.deepEqual(parseArgs(['english', '--train', 'f1a', 'f2a', '--app', 'client']).train, ['f1a', 'f2a']);
  assert.throws(() => parseArgs(['sweep', '--app', 'site']), /coach or client/);
  assert.throws(() => parseArgs(['sweep', '--nope']), /Unknown option/);
});

test('screens, shards and addresses', async () => {
  const pick = globMatcher('settings*,home');
  assert.ok(pick('settings-units') && pick('home') && !pick('homes'));
  const states = await loadStates('coach', { screens: 'settings-*' });
  assert.equal(states.length, 13);
  assert.ok(states.every((s) => s.app === 'coach' && s.file === 'routes.mjs'));
  const all = [1, 2, 3, 4, 5, 6, 7];
  assert.deepEqual([...shard(all, '1/3'), ...shard(all, '2/3'), ...shard(all, '3/3')].sort(), all);
  assert.deepEqual(shard(all, '2/3'), [2, 5]);
  assert.throws(() => shard(all, '4/3'), /--shard/);
  assert.equal(stateUrl('http://127.0.0.1:9', '/calendar', 'en'), 'http://127.0.0.1:9/calendar');
  assert.equal(stateUrl('http://127.0.0.1:9', '/call?id=1', 'ar-XB'), 'http://127.0.0.1:9/call?id=1&locale=ar-XB');
});

test('coverage counts today’s routes: 62 coach and 50 client, with +not-found', () => {
  assert.equal(routeFiles('coach').length, 62);
  assert.equal(routeFiles('client').length, 50);
  assert.ok(routeFiles('coach').includes('+not-found.tsx'));
  assert.ok(!routeFiles('client').some((r) => r.startsWith('(app)/owner/') || r.endsWith('_layout.tsx')));
  assert.equal(coverage(['coach', 'client']).ok, true);
});

test('known.json matches by app, check and element', () => {
  const known = [{ app: 'coach', check: 'clipped', element: 'div "Pieter Botha"' }];
  assert.ok(isKnown(known, 'coach', { check: 'clipped', element: 'div "Pieter Botha"' }));
  assert.ok(!isKnown(known, 'client', { check: 'clipped', element: 'div "Pieter Botha"' }));
  assert.ok(!isKnown(known, 'coach', { check: 'outside', element: 'div "Pieter Botha"' }));
});

test('an English change passes only when listed', () => {
  const changes = [{ app: 'coach', screen: 'home', key: 'home.greeting', before: 'Good morning, Thandi', after: 'Morning, Thandi', kind: 'change' }];
  assert.ok(explained('Good morning, Thandi\nUp next', 'Morning, Thandi\nUp next', changes));
  assert.ok(!explained('Good morning, Thandi\nUp next', 'Morning, Thandi\nComing up', changes));
  const was = { text: 'Good morning, Thandi', dialogs: [], aria: '- heading "Good morning, Thandi"' };
  const now = { app: 'coach', name: 'home', text: 'Morning, Thandi', dialogs: [], aria: '- heading "Morning, Thandi"' };
  assert.deepEqual(compareEnglish(was, now, changes, { pixels: false }), []);
  const other = compareEnglish(was, { ...now, name: 'calendar' }, changes, { pixels: false });
  assert.deepEqual(other.map((f) => f.check), ['english-text', 'english-accessibility']);
  const dialog = compareEnglish({ ...was, dialogs: [{ type: 'confirm', message: 'Delete?' }] }, { ...now, dialogs: [{ type: 'confirm', message: 'Remove?' }] }, changes, { pixels: false });
  assert.deepEqual(dialog.map((f) => f.check), ['english-dialogs']);
});
