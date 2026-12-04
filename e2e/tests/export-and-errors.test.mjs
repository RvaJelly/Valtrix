// Two harness defects wave 0.3 hit (M03a):
// - The build cache of lib/export.mjs: a build exportApp hands out again counts as used now, so `english --base`,
//   which takes this checkout's build and then builds the base, never loses this checkout's build to the base build's
//   clean-up when a build of other inputs was made in between (F6a's and F6b's reports). No build runs here: the
//   builds are folders with a `.done`, and this checkout's is the one exportApp finds for its own inputs.
// - The page errors lib/browser.mjs records: its stack when it has one, else its name and message. A thrown string or
//   object, or an error whose stack was cleared, reaches Playwright with an empty stack, and was recorded as an empty
//   line, so a screen failed on "pageerror: " with nothing to say why.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, test } from 'node:test';

import { exportApp, inputHash, pruneBuilds } from '../lib/export.mjs';
import { pages } from './helpers.mjs';

describe('the build cache of lib/export.mjs', () => {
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
});

describe('the page errors of lib/browser.mjs', () => {
  test('a page error without a stack is named by its name and message', async () => {
    const p = await pages({
      'errors.html': [
        "<script>throw 'a plain string';</script>",
        "<script>const e = new TypeError('stackless'); e.stack = ''; throw e;</script>",
        "<script>Promise.reject(new RangeError('in a promise'));</script>",
      ].join(''),
    });
    try {
      const s = await p.open('errors.html');
      await s.page.waitForTimeout(200);
      const errors = s.seen.errors;
      await s.context.close();
      assert.equal(errors.length, 3, JSON.stringify(errors));
      for (const e of errors) assert.ok(e.trim(), `an empty page error in ${JSON.stringify(errors)}`);
      assert.ok(errors.includes('a plain string'), JSON.stringify(errors));
      assert.ok(errors.includes('TypeError: stackless'), JSON.stringify(errors));
      // An error with a stack keeps it: where it was thrown.
      assert.ok(errors.some((e) => /^RangeError: in a promise\n\s+at /.test(e)), JSON.stringify(errors));
    } finally {
      await p.close();
    }
  });
});
