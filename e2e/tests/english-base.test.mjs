// The English diff against a base (lib/english.mjs --base) on small pages in place of two app builds: a screen blank
// on both builds fails unless it is listed, a build that shows nothing at all stops the run, a recording that is not
// ready is opened once more; a browser that closes mid-run stops the run, which names the screens still to run; an english-changes entry whose text is not a string stops the run; and the base worktree
// a killed run left behind is removed, one a run still going holds is not.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { browserGone, claim, compareEnglish, CRASHED_AFTER, crashWatch, english, freshWorktree, openTwice, readChanges, stillToRun } from '../lib/english.mjs';
import { serveDir } from '../lib/serve.mjs';

const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'e2e-english-')));
after(() => rmSync(tmp, { recursive: true, force: true }));

const page = (body) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0">${body}</body></html>`;
const shown = page('<div id="root"><p>Home</p></div>');
// What a crashed app shows: an empty root, and the error on the console.
const crashed = page('<div id="root"></div><script>throw new Error("Invalid hook call")</script>');

let builds = 0;
function build(files) {
  builds += 1;
  const dir = join(tmp, `build-${builds}`);
  mkdirSync(dir);
  for (const [name, html] of Object.entries({ 'index.html': files.index ?? shown, ...files })) if (name !== 'index') writeFileSync(join(dir, name), html);
  return dir;
}

// english --base over these states, `mine` as this checkout's build and `theirs` as the base's.
async function run(names, mine, theirs, { workers = 2, act = async () => {}, ...more } = {}) {
  const lines = [];
  const opened = [];
  const out = join(tmp, `out-${builds}`);
  const r = await english(
    { apps: ['coach'], base: 'HEAD', id: 'no-such-package', widths: [360], workers, log: (s) => lines.push(s), ...more },
    {
      out,
      statesOf: async () =>
        names.map((name) => ({ app: 'coach', name, route: 'x.tsx', path: `/${name}.html`, fixtures: [], act: (page) => (opened.push(name), act(page, name, opened)) })),
      checkout: () => ({ dir: theirs, modules() {}, remove() {} }),
      serve: async (app, { repo } = {}) => ({ ...(await serveDir(repo ?? mine)), hash: repo ? 'basehash' : 'headhash' }),
    },
  );
  return { ...r, lines, opened };
}
const checks = (r) => r.failures.map((f) => [f.screen ?? null, f.check]);

test('a screen blank on both builds fails as english-blank, and the others are compared', async () => {
  const files = { 'home.html': shown, 'gone.html': page('<div id="root"><span></span></div>') };
  const r = await run(['home', 'gone'], build(files), build(files));
  assert.equal(r.ok, false);
  assert.deepEqual(checks(r), [['gone', 'english-blank']]);
  assert.ok(r.lines.some((l) => /same coach home 360/.test(l)), r.lines.join('\n'));
  assert.ok(r.lines.some((l) => /DIFF coach gone 360: english-blank no text and no dialog on either build/.test(l)), r.lines.join('\n'));
});

test('a screen listed `blank` passes blank on both, and a dialog is something shown', () => {
  const none = { app: 'coach', name: 'gone', text: ' \n', dialogs: [], aria: '' };
  assert.deepEqual(compareEnglish(none, none, []).map((f) => f.check), ['english-blank']);
  assert.deepEqual(compareEnglish(none, none, [{ app: 'coach', screen: 'gone', kind: 'blank' }]), []);
  assert.deepEqual(compareEnglish(none, none, [{ app: 'client', screen: 'gone', kind: 'blank' }]).map((f) => f.check), ['english-blank']);
  const asked = { ...none, dialogs: [{ type: 'confirm', message: 'Leave?' }] };
  assert.deepEqual(compareEnglish(asked, asked, []), []);
});

test('two builds that crash at the start stop the run with a clear message', async () => {
  const names = Array.from({ length: 40 }, (_, i) => `s${i}`);
  // An app that crashes with nothing in its root is never ready; the root here holds an empty box, to keep it short.
  const dead = page('<div id="root"><span></span></div><script>throw new Error("Invalid hook call")</script>');
  const r = await run(names, build({ index: dead, 'index.html': dead }), build({ index: dead, 'index.html': dead }));
  assert.equal(r.ok, false);
  const stop = r.failures.find((f) => f.check === 'english-crashed');
  assert.ok(stop, JSON.stringify(checks(r)));
  assert.match(stop.detail, /the first 5 screens of coach show nothing on this checkout \(build headhash\)/);
  assert.match(stop.detail, /pageerror: Error: Invalid hook call/);
  assert.ok(r.lines.some((l) => l.startsWith('english: stopped: ')));
  assert.ok(new Set(r.opened).size <= CRASHED_AFTER + 2, `${new Set(r.opened).size} screens opened`);
});

test('a base that crashes alone stops the run too, and says it is the base', async () => {
  const names = Array.from({ length: 12 }, (_, i) => `s${i}`);
  const dead = page('<div id="root"><span></span></div>');
  const r = await run(names, build({}), build({ 'index.html': dead }), { workers: 1 });
  const stop = r.failures.find((f) => f.check === 'english-crashed');
  assert.match(stop.detail, /show nothing on the base \(build basehash\)/);
  assert.equal(new Set(r.opened).size, CRASHED_AFTER);
});

test('a browser that closes mid-run stops the run at that screen, and says which screens to run again', async () => {
  const names = Array.from({ length: 12 }, (_, i) => `s${i}`);
  // Chromium dies while the third screen is open on the base.
  const act = async (page, name, opened) => {
    if (name === 's2' && opened.filter((n) => n === 's2').length === 2) await page.context().browser().close();
    await page.evaluate(() => 1);
  };
  const r = await run(names, build({}), build({}), { workers: 1, act, apps: ['coach', 'client'] });
  assert.equal(r.ok, false);
  // One failure, not one for each screen after it, and nothing more was opened.
  assert.deepEqual(checks(r), [['s2', 'english-stopped']]);
  assert.match(r.failures[0].detail, /has been closed.*so the run stopped with 22 screen\(s\) still to run/);
  assert.deepEqual(r.opened, ['s0', 's0', 's1', 's1', 's2', 's2']);
  const said = r.lines.join('\n');
  assert.match(said, /english: stopped: the browser closed on coach s2 360 \(.*has been closed.*\); 2 screen\(s\) were compared, 22 are still to run:/);
  assert.ok(r.lines.includes(`  still to run: coach: ${names.slice(2).map((n) => `${n} 360`).join('; ')}`), said);
  assert.ok(r.lines.includes(`  still to run: client: ${names.map((n) => `${n} 360`).join('; ')}`), said);
  assert.ok(r.lines.includes(`  run them with: node e2e/run.mjs english --base HEAD --id no-such-package --app coach --width 360 --workers 1 --screens '${names.slice(2).join(',')}'`), said);
  assert.equal(r.lines.filter((l) => /DIFF|english-error/.test(l)).length, 0, said);
});

test('with two workers, a closed browser leaves every screen either compared or still to run', async () => {
  const names = Array.from({ length: 12 }, (_, i) => `s${i}`);
  const act = async (page, name) => {
    if (name === 's5') await page.context().browser().close();
    await page.evaluate(() => 1);
  };
  const r = await run(names, build({}), build({}), { act });
  assert.deepEqual(r.failures.map((f) => f.check), ['english-stopped']);
  const same = r.lines.map((l) => /^ {2}same coach (\S+) 360$/.exec(l)?.[1]).filter(Boolean);
  const left = r.lines.find((l) => l.startsWith('  still to run: coach: ')).slice('  still to run: coach: '.length).split('; ').map((x) => x.split(' ')[0]);
  assert.ok(left.includes('s5'));
  assert.deepEqual([...same, ...left].sort(), [...names].sort());
});

test('a screen that throws for a reason of its own does not stop the run', async () => {
  const names = ['s0', 's1', 's2'];
  const r = await run(names, build({}), build({}), {
    act: async (_page, name) => {
      if (name === 's1') throw new Error('no such button');
    },
  });
  assert.deepEqual(checks(r), [['s1', 'english-error'], ['s1', 'english-error']], 'on this checkout and on the base');
  assert.equal(r.lines.filter((l) => l.startsWith('  same ')).length, 2);
  const threw = { error: true, failures: [{ detail: 'no such button, while opening' }] };
  assert.equal(browserGone(threw, { isConnected: () => true }), false);
  assert.equal(browserGone(threw, { isConnected: () => false }), true);
  assert.equal(browserGone({ text: 'Home', failures: [] }, { isConnected: () => false }), false, 'a recording that was made counts');
  assert.equal(stillToRun([{ state: { name: 'home' }, width: 360 }, { state: { name: 'day' }, width: 390 }, { state: { name: 'home' }, width: 390 }]), 'home 360, 390; day 390');
});

test('the crash watch counts from the first recording, and one that shows something ends it', () => {
  const none = { text: '', dialogs: [] };
  const some = { text: 'Home', dialogs: [] };
  const dead = crashWatch(3);
  assert.deepEqual([none, none, none].map((r) => dead(r)), [false, false, true]);
  const live = crashWatch(3);
  assert.deepEqual([none, none, some, none, none, none, none].map((r) => live(r)), Array(7).fill(false));
});

test('a recording that is not ready, or ran out of time, is opened once more, and one that threw is not', async () => {
  const ready = { ready: { ready: true, ms: 10 }, n: 'ready' };
  const spinner = { ready: { ready: false, ms: 25000 }, n: 'spinner' };
  const hung = { ready: { ready: false, ms: 180000 }, timedOut: true, n: 'hung' };
  const threw = { ready: { ready: false, ms: 900 }, error: true, n: 'threw' };
  const play = async (...list) => {
    const said = [];
    let opened = 0;
    const r = await openTwice(async () => list[opened++], { again: (s) => said.push(s) });
    return [r.n, opened, said];
  };
  assert.deepEqual(await play(ready), ['ready', 1, []]);
  assert.deepEqual(await play(spinner, ready), ['ready', 2, ['not ready after 25000 ms, opened once more: ready']]);
  assert.deepEqual(await play(spinner, spinner), ['spinner', 2, ['not ready after 25000 ms, opened once more: still not ready']]);
  assert.deepEqual(await play(hung, ready), ['ready', 2, ['ran out of time, opened once more: ready']]);
  assert.deepEqual(await play(threw, ready), ['threw', 1, []]);
});

test('english: a spinner recorded once is opened again on that build, and the log says so', async () => {
  // The first load keeps a loading placeholder in view; the ones after it show the words.
  const files = { 'reel.html': page('<div id="root"><p>Turn sound on</p></div>') };
  const mine = build(files);
  const flaky = await serveDir(mine);
  let loads = 0;
  flaky.server.prependListener('request', (req) => {
    if (!req.url.startsWith('/reel.html')) return;
    loads += 1;
    const body = loads === 1 ? '<div id="root"><p data-testid="loading">Loading</p></div>' : '<div id="root"><p>Turn sound on</p></div>';
    writeFileSync(join(mine, 'reel.html'), page(body));
  });
  const lines = [];
  const r = await english(
    { apps: ['coach'], base: 'HEAD', id: 'no-such-package', widths: [360], workers: 1, log: (s) => lines.push(s) },
    {
      out: join(tmp, 'out-reel'),
      statesOf: async () => [{ app: 'coach', name: 'reel', route: 'x.tsx', path: '/reel.html', fixtures: [] }],
      checkout: () => ({ dir: build(files), modules() {}, remove() {} }),
      serve: async (app, { repo } = {}) => ({ ...(repo ? await serveDir(repo) : flaky), hash: 'h' }),
    },
  );
  assert.deepEqual(r.failures, []);
  assert.equal(loads, 2);
  assert.ok(lines.some((l) => /again coach reel 360, this checkout: not ready after \d+ ms, opened once more: ready/.test(l)), lines.join('\n'));
});

test('an english-changes entry whose before or after is not a string stops the run, naming the file and the entry', () => {
  const dir = join(tmp, 'changes');
  mkdirSync(dir);
  const good = { app: 'client', screen: 'reel', key: 'k', before: 'A', after: 'B', why: 'w', kind: 'change' };
  const put = (id, list) => writeFileSync(join(dir, `${id}.json`), JSON.stringify(list));
  put('ok', [good, { ...good, kind: 'pixels', before: undefined, after: undefined }]);
  assert.equal(readChanges(['ok', 'none'], dir).length, 2);
  put('k5', [good, { ...good, after: { text: 'B', fit: 'row' } }]);
  assert.throws(() => readChanges(['k5'], dir), /k5\.json\[1\]: "after" is an object, not a string/);
  put('k6', [{ ...good, before: undefined }]);
  assert.throws(() => readChanges(['k6'], dir), /k6\.json\[0\]: "before" is missing, not a string/);
});

// ---------- The base worktree ----------

function repository() {
  const repo = join(tmp, `repo-${Math.random().toString(36).slice(2, 8)}`);
  mkdirSync(repo);
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  git('init', '-q');
  writeFileSync(join(repo, 'a.txt'), 'a\n');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'start');
  return { repo, git, sha: git('rev-parse', 'HEAD'), root: join(repo, '.cache-base') };
}

test('the worktree a killed run left is removed before the new one, its folder there or not', () => {
  const { repo, git, sha, root } = repository();
  const lines = [];
  const log = (s) => lines.push(s);
  const first = freshWorktree(sha, { repo, root, log });
  assert.ok(existsSync(join(first.dir, 'a.txt')));
  assert.deepEqual(lines, [], 'nothing stale, nothing said');
  // Killed: nothing was removed, and its process is gone.
  const gone = spawnSync(process.execPath, ['-e', '']).pid;
  writeFileSync(`${first.dir}.pid`, `${gone}\n`);
  writeFileSync(join(first.dir, 'left.txt'), 'left\n');
  const second = freshWorktree(sha, { repo, root, log });
  assert.equal(second.dir, first.dir);
  assert.ok(!existsSync(join(second.dir, 'left.txt')), 'a fresh checkout');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /removed the stale base worktree .*\(left by a run that was stopped\)/);
  // The folder deleted by hand, the registration left: `git worktree add` alone refuses the path.
  rmSync(second.dir, { recursive: true });
  assert.notEqual(spawnSync('git', ['worktree', 'add', '--detach', second.dir, sha], { cwd: repo }).status, 0);
  const third = freshWorktree(sha, { repo, root, log });
  assert.equal(lines.length, 2);
  assert.ok(existsSync(join(third.dir, 'a.txt')));
  third.remove();
  assert.ok(!existsSync(third.dir) && !existsSync(`${third.dir}.pid`));
  assert.equal(git('worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).length, 1);
});

test('the worktree of a run still going is left alone, and this run makes its own', async () => {
  const { repo, sha, root } = repository();
  const lines = [];
  const other = freshWorktree(sha, { repo, root });
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
  try {
    writeFileSync(`${other.dir}.pid`, `${child.pid}\n`);
    const mine = freshWorktree(sha, { repo, root, log: (s) => lines.push(s) });
    assert.notEqual(mine.dir, other.dir);
    assert.match(lines.join('\n'), new RegExp(`another run \\(process ${child.pid}\\) uses the base worktree`));
    assert.equal(readFileSync(join(mine.dir, 'a.txt'), 'utf8'), 'a\n');
    mine.remove();
    assert.ok(!existsSync(mine.dir) && existsSync(join(other.dir, 'a.txt')));
  } finally {
    child.kill();
    other.remove();
  }
});

test('runs that start together over a dead run’s process id: one of them takes each folder', async () => {
  const root = join(tmp, 'claims');
  mkdirSync(root);
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  const dirs = Array.from({ length: 300 }, (_, i) => join(root, `d${i}`));
  for (const dir of dirs) writeFileSync(`${dir}.pid`, `${dead}\n`);
  // Four processes go through the folders in step, each still going until all have finished.
  const source = `
    import { claim } from ${JSON.stringify(new URL('../lib/english.mjs', import.meta.url).href)};
    // Going until it is stopped: one that ended with its last answer (nothing left to listen for) would be a dead
    // run to a slower one, which then took its folders too (the failure seen once under load, Train 4's wave 4.1).
    setInterval(() => {}, 1000);
    process.once('message', ({ dirs, at }) => {
      const won = dirs.filter((dir, i) => {
        while (Date.now() < at + i * 2);
        return claim(dir);
      });
      process.send(won);
    });
    process.send('ready');`;
  const runs = Array.from({ length: 4 }, () => spawn(process.execPath, ['--input-type=module', '-e', source], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }));
  try {
    const next = (p) => new Promise((done, fail) => p.once('message', done).once('exit', (code) => fail(new Error(`exit ${code}`))));
    await Promise.all(runs.map(next));
    const answers = Promise.all(runs.map(next));
    for (const p of runs) p.send({ dirs, at: Date.now() + 100 });
    const won = (await answers).flat();
    assert.deepEqual(won.sort(), [...dirs].sort());
    for (const dir of dirs) assert.ok(runs.some((p) => p.pid === Number.parseInt(readFileSync(`${dir}.pid`, 'utf8'), 10)));
    assert.deepEqual(readdirSync(root).sort(), dirs.map((dir) => `${dir.slice(root.length + 1)}.pid`).sort());
  } finally {
    for (const p of runs) p.kill();
  }
});

// A process id that no process has.
const deadPid = () => spawnSync(process.execPath, ['-e', '']).pid;

test('a marker left by a run killed while it took a dead run’s folder is removed, and the folder is taken', () => {
  const root = join(tmp, 'markers');
  mkdirSync(root);
  const dir = join(root, 'base');
  const [dead, killed, killedToo] = [deadPid(), deadPid(), deadPid()];
  const lines = [];
  writeFileSync(`${dir}.pid`, `${dead}\n`);
  writeFileSync(`${dir}.pid.${dead}.gone`, `${killed}\n`);
  assert.equal(claim(dir, { log: (s) => lines.push(s) }), true);
  assert.equal(Number.parseInt(readFileSync(`${dir}.pid`, 'utf8'), 10), process.pid);
  assert.deepEqual(readdirSync(root), ['base.pid']);
  assert.deepEqual(lines, [`removed ${dir}.pid.${dead}.gone (left by a run that was stopped)`]);
  // One killed while it removed such a marker leaves a marker of that marker.
  writeFileSync(`${dir}.pid`, `${dead}\n`);
  writeFileSync(`${dir}.pid.${dead}.gone`, `${killed}\n`);
  writeFileSync(`${dir}.pid.${dead}.gone.${killed}.gone`, `${killedToo}\n`);
  assert.equal(claim(dir), true);
  assert.deepEqual(readdirSync(root), ['base.pid']);
});

test('a marker whose process is still going is left to it', async () => {
  const root = join(tmp, 'markers-live');
  mkdirSync(root);
  const dir = join(root, 'base');
  const dead = deadPid();
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
  try {
    writeFileSync(`${dir}.pid`, `${dead}\n`);
    writeFileSync(`${dir}.pid.${dead}.gone`, `${child.pid}\n`);
    assert.equal(claim(dir), false);
    assert.deepEqual(readdirSync(root).sort(), ['base.pid', `base.pid.${dead}.gone`]);
  } finally {
    child.kill();
  }
});

test('a new base worktree clears the markers killed runs left, with a line in the log', () => {
  const { repo, sha, root } = repository();
  mkdirSync(root);
  const marker = join(root, `${sha.slice(0, 12)}.pid.${deadPid()}.gone`);
  writeFileSync(marker, `${deadPid()}\n`);
  const lines = [];
  const mine = freshWorktree(sha, { repo, root, log: (s) => lines.push(s) });
  assert.deepEqual(lines, [`english: removed ${marker} (left by a run that was stopped)`]);
  mine.remove();
  assert.deepEqual(readdirSync(root), []);
});

test('a process id used again by another process does not keep a dead run’s folder', { skip: !existsSync('/proc/self/stat') }, () => {
  const dir = join(tmp, 'reused');
  // The test runner's parent is going, and did not start when this file says.
  writeFileSync(`${dir}.pid`, `${process.ppid}\n`);
  assert.equal(claim(dir), false, 'the id alone: it is going');
  writeFileSync(`${dir}.pid`, `${process.ppid} an-older-boot:1\n`);
  assert.equal(claim(dir), true);
});
