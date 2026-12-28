// provenance.mjs and `{@key}` references (PLAN M5b): a text that only gained, lost or swapped a reference reads the same
// as at the base commit, so it is found; any other change is still reported.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import * as provenance from '../tools/provenance.mjs';

const CATALOGUE = 'i18n/en/coach/screen.json';
const BASE = {
  settings: 'Settings',
  page: 'Settings',
  tab: 'Food',
  open: 'Open Settings',
  unblock: '{who, select, named {{name} is blocked. Unblock them in Settings.} other {Unblock them in Settings.}}',
  when: 'In Settings on {day, date, dayMonth}',
  quoted: 'Tap “{@coach.screen.settings}”',
  chain: '{@coach.screen.settings}',
};

let dir;
let base;
const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' }).trim();
const put = (rel, value) => {
  const p = path.join(dir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');
};
const texts = (map) => Object.fromEntries(Object.entries(map).map(([k, text]) => [k, { text, fit: 'body' }]));
// The check after these keys change, looking in no catalogue file, so that nothing else can find a text.
const change = (map, options = {}) => {
  put(CATALOGUE, texts({ ...BASE, ...map }));
  const r = provenance.check({ root: dir, base, files: ['no/such/file.ts'], ...options });
  return { added: r.added, found: r.found, listed: r.listed, missing: r.missing.map((m) => m.key.replace('coach.screen.', '')) };
};

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voltrix-references-'));
  git('init', '-q', '-b', 'main');
  put(CATALOGUE, texts(BASE));
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  base = git('rev-parse', 'HEAD');
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('a text that only gained a reference is found, in branches and through another reference too', () => {
  const r = change({
    open: 'Open {@coach.screen.settings}',
    unblock: '{who, select, named {{name} is blocked. Unblock them in {@coach.screen.settings}.} other {Unblock them in {@coach.screen.chain}.}}',
    when: 'In {@coach.screen.page} on {day, date, dayMonth}',
  });
  assert.deepEqual(r, { added: 3, found: 3, listed: 0, missing: [] });
});

test('a reference that went, or names another key with the same words, is found', () => {
  assert.deepEqual(change({ quoted: 'Tap “Settings”' }), { added: 1, found: 1, listed: 0, missing: [] });
  assert.deepEqual(change({ quoted: 'Tap “{@coach.screen.page}”' }), { added: 1, found: 1, listed: 0, missing: [] });
});

test('a reference that changes the English is reported', () => {
  assert.deepEqual(change({ open: 'Open {@coach.screen.tab}' }).missing, ['open']);
  assert.deepEqual(change({ open: 'Go to {@coach.screen.settings}' }).missing, ['open']);
  assert.deepEqual(change({ when: 'In {@coach.screen.page} on {day, date, full}' }).missing, ['when'], 'another date style');
  assert.deepEqual(change({ open: 'Open <b>{@coach.screen.settings}</b>' }).missing, ['open'], 'a new tag');
  assert.deepEqual(change({ open: 'Open\u00a0{@coach.screen.settings}' }).missing, ['open'], 'another space');
});

test('the base reads its own words: a label that changed with the sentence is reported', () => {
  assert.deepEqual(change({ settings: 'Options', open: 'Open {@coach.screen.settings}' }).missing, ['open', 'settings']);
  // The label's words moved, and the sentence kept its own.
  assert.deepEqual(change({ tab: 'Settings', open: 'Open {@coach.screen.tab}' }).missing, ['tab']);
});

test('a reference that cannot be resolved does not count as the same English', () => {
  assert.deepEqual(change({ open: 'Open {@coach.screen.nowhere}' }).missing, ['open']);
  assert.deepEqual(change({ open: 'Open {@coach.screen.when}' }).missing, ['open'], 'a message with arguments');
  assert.equal(provenance.resolvedEnglish({ a: '{@b}', b: '{@a}' }, 'a'), null, 'a cycle');
});

test('a new key that is only a reference is not found by this rule, and a listed text stays listed', () => {
  assert.deepEqual(change({ fresh: 'Try {@coach.screen.settings}' }).missing, ['fresh']);
  put('changes.json', [{ app: 'coach', screen: 's', key: 'coach.screen.open', before: 'a', after: 'b', why: 'w', kind: 'change' }]);
  assert.deepEqual(change({ open: 'Open {@coach.screen.settings}' }, { changes: ['changes.json'] }), { added: 1, found: 0, listed: 1, missing: [] });
});
