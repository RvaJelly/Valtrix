// The export's lock (lib/export.mjs, lib/lock.mjs): two runs that need the same build with nothing cached, as the two
// shards of `english --base` started together do. One makes it, the other waits and takes it; before the lock each
// removed the folder the other was writing (FX-c's report 4: ENOENT ... index.html).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

import { withLock } from '../lib/lock.mjs';

const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'e2e-export-lock-')));
after(() => rmSync(tmp, { recursive: true, force: true }));

// A stand-in for `expo export`: it writes the build in two steps with a pause between them, as Metro takes its time, and
// fails as Metro did when the first is gone by the second. Each build adds a line to $BUILDS.
const EXPO = `#!/usr/bin/env node
const { appendFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const dir = process.argv[process.argv.indexOf('--output-dir') + 1];
appendFileSync(process.env.BUILDS, process.pid + '\\n');
mkdirSync(dir, { recursive: true });
setTimeout(() => {
  writeFileSync(dir + '/index.html', 'half');
  setTimeout(() => writeFileSync(dir + '/index.html', readFileSync(dir + '/index.html', 'utf8') + ' whole'), 600);
}, 300);
`;

// A checkout with an app; two of them hold the same files, as two base worktrees of one commit do.
function checkout(name) {
  const repo = join(tmp, name);
  const put = (file, text) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
  };
  put('apps/coach/.gitignore', 'node_modules\n');
  put('apps/coach/package.json', '{ "name": "coach", "version": "1.0.0" }\n');
  put('i18n/en/common.json', '{}\n');
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0);
  return repo;
}

// Runs exportApp in a process of its own; `node_modules` comes with `prepare`, as the base checkout's does.
function exporter(repo, cache, builds, n) {
  const source = `
    import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
    import { exportApp } from ${JSON.stringify(new URL('../lib/export.mjs', import.meta.url).href)};
    const said = [];
    let prepared = 0;
    process.once('message', async () => {
      try {
        const r = await exportApp('coach', {
          repo: ${JSON.stringify(repo)},
          cache: ${JSON.stringify(cache)},
          say: (s) => said.push(s),
          prepare: () => {
            prepared += 1;
            const bin = ${JSON.stringify(join(repo, 'apps/coach/node_modules/.bin'))};
            mkdirSync(bin, { recursive: true });
            writeFileSync(bin + '/expo', ${JSON.stringify(EXPO)});
            chmodSync(bin + '/expo', 0o755);
          },
        });
        process.send({ ...r, said, prepared });
      } catch (e) {
        process.send({ error: e.message });
      }
    });
    process.send('ready');`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, BUILDS: builds },
  });
  const next = () => new Promise((done, fail) => child.once('message', done).once('exit', (code) => fail(new Error(`exporter ${n} exit ${code}`))));
  return { child, next };
}

test('two base exports started together with an empty cache make one build, and both are handed it', async () => {
  const cache = join(tmp, 'cache');
  const builds = join(tmp, 'builds.txt');
  const runs = [exporter(checkout('one'), cache, builds, 1), exporter(checkout('two'), cache, builds, 2)];
  try {
    await Promise.all(runs.map((r) => r.next()));
    const answers = Promise.all(runs.map((r) => r.next()));
    for (const r of runs) r.child.send('go');
    const got = await answers;
    assert.deepEqual(got.map((r) => r.error), [undefined, undefined]);
    assert.equal(got[0].dir, got[1].dir);
    assert.deepEqual(got.map((r) => r.cached).sort(), [false, true]);
    assert.deepEqual(got.map((r) => r.prepared).sort(), [0, 1], 'only the one that builds needs its node_modules');
    assert.equal(readFileSync(builds, 'utf8').trim().split('\n').length, 1);
    assert.equal(readFileSync(join(got[0].dir, 'index.html'), 'utf8'), 'half whole');
    const maker = got[0].cached ? 1 : 0;
    assert.deepEqual(got[1 - maker].said, [`coach: another run (process ${runs[maker].child.pid}) is building the app; this one waits for it`]);
    assert.deepEqual(readdirSync(join(cache, 'export')), ['coach'], 'no lock is left');
  } finally {
    for (const r of runs) r.child.kill();
  }
});

test('the lock of a run that was killed is taken over, and one that fails lets the next in', async () => {
  const name = join(tmp, 'left');
  writeFileSync(`${name}.pid`, `${spawnSync(process.execPath, ['-e', '']).pid}\n`);
  const waited = [];
  const waiting = (pid) => waited.push(pid);
  await assert.rejects(withLock(name, async () => assert.fail('the build broke'), { waiting }), /the build broke/);
  assert.equal(await withLock(name, async () => 'built', { waiting }), 'built');
  assert.deepEqual(waited, []);
  assert.ok(!existsSync(`${name}.pid`));
});

test('two calls in one process take turns too', async () => {
  const name = join(tmp, 'turns');
  const order = [];
  const one = (n) =>
    withLock(name, async () => {
      order.push(`in ${n}`);
      await new Promise((r) => setTimeout(r, 30));
      order.push(`out ${n}`);
    });
  await Promise.all([one(1), one(2)]);
  assert.deepEqual(order, ['in 1', 'out 1', 'in 2', 'out 2']);
});
