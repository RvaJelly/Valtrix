// The build cache of lib/export.mjs: a build exportApp hands out again counts as used now, so `english --base`, which
// takes this checkout's build and then builds the base, never loses this checkout's build to the base build's
// clean-up when a build of other inputs was made in between (F6a's and F6b's reports). No build runs here: the
// builds are folders with a `.done`, and this checkout's is the one exportApp finds for its own inputs.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { exportApp, inputHash, pruneBuilds } from '../lib/export.mjs';

const APP = 'coach';
const DAY = 24 * 60 * 60 * 1000;

let cache;
let root;
beforeEach(() => {
  cache = mkdtempSync(join(tmpdir(), 'e2e-export-cache-'));
  root = join(cache, 'export', APP);
  mkdirSync(root, { recursive: true });
});
afterEach(() => rmSync(cache, { recursive: true, force: true }));

// A finished build in the cache, its `.done` dated `at` (ms).
function build(name, at) {
  mkdirSync(join(root, name), { recursive: true });
  const done = join(root, name, '.done');
  writeFileSync(done, `${new Date(at).toISOString()}\n`);
  utimesSync(done, new Date(at), new Date(at));
}
const doneAt = (name) => statSync(join(root, name, '.done')).mtimeMs;
const kept = () => readdirSync(root).sort();

test('a build found in the cache is handed out and counts as used now', async () => {
  const hash = inputHash(APP);
  const long = Date.now() - 30 * DAY;
  build(hash, long);
  const before = Date.now();
  const got = await exportApp(APP, { cache });
  assert.deepEqual(got, { dir: join(root, hash), hash, cached: true });
  assert.ok(doneAt(hash) >= before - 1000, `.done still dated ${new Date(doneAt(hash)).toISOString()}`);
});

test('english --base: the base build does not remove the build just taken for this checkout', async () => {
  const hash = inputHash(APP);
  const now = Date.now();
  // This checkout's build, made two days ago; then a build of other inputs (a run with temporary changes), yesterday.
  build(hash, now - 2 * DAY);
  build('0000000000000000', now - DAY);
  // english --base takes this checkout's build from the cache ...
  const ours = await exportApp(APP, { cache });
  assert.equal(ours.cached, true);
  // ... then makes the base build, and the cache keeps two.
  build('base000000000000', Date.now());
  pruneBuilds(root, 'base000000000000');
  assert.deepEqual(kept(), [hash, 'base000000000000'].sort());
});

test('pruneBuilds keeps the two used last and the build just made; a build never finished goes first', () => {
  const now = Date.now();
  build('a', now - 4 * DAY);
  build('b', now - 3 * DAY);
  build('c', now - 2 * DAY);
  build('d', now - DAY);
  mkdirSync(join(root, 'unfinished'));
  pruneBuilds(root, 'a');
  assert.deepEqual(kept(), ['a', 'c', 'd']);
  pruneBuilds(root, 'd');
  assert.deepEqual(kept(), ['c', 'd']);
});
