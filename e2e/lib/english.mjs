// The English diff (DESIGN 12.1). Every screen in English must read, show and say what it did before, unless the
// package's own docs/worldwide/english-changes/<id>.json lists the change:
//   [{ "app", "screen", "key", "before", "after", "why", "kind": "change" | "pixels" | "assembled" }]
//
//   --base <commit>   exports the base commit (a git worktree in e2e/.cache/base; node_modules hard-linked from this
//                     checkout when the app's package-lock.json is the same, `npm ci` otherwise), sweeps the same
//                     screens (this checkout's states and fixtures) in en on both builds, and compares the visible
//                     text, dialogs, accessibility tree and screenshots. Reads the english-changes file of --id (from
//                     the branch name worldwide-<id> when left out).
//   --train <ids>     sweeps this checkout and compares text, dialogs and accessibility tree with snapshots/en, with
//                     the english-changes files of those packages.
//   --write           writes snapshots/en/<app>/<screen>.json from this checkout (the conductor only).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { launch } from './browser.mjs';
import { loadStates, pool, serveApp, shard } from './harness.mjs';
import { CACHE, E2E, OUT, REPO, appDir } from './paths.mjs';
import { inputHash } from './export.mjs';
import { comparePng } from './record.mjs';
import { writeReport } from './report.mjs';
import { sweepOne, WIDTHS } from '../suites/sweep.mjs';

const SNAPSHOTS = join(E2E, 'snapshots', 'en');
const CHANGES = join(REPO, 'docs', 'worldwide', 'english-changes');

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', ...opts });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
  return r.stdout.trim();
}

export function packageId(id) {
  if (id) return id;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const m = /^worldwide-([a-z0-9]+)$/.exec(branch);
  if (!m) throw new Error(`english: pass --id <package>; the branch ${branch} does not name one`);
  return m[1];
}

export function readChanges(ids) {
  const out = [];
  for (const id of ids) {
    const file = join(CHANGES, `${id}.json`);
    if (!existsSync(file)) continue;
    const list = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(list)) throw new Error(`${file} is not a list`);
    for (const c of list) out.push({ ...c, from: id });
  }
  return out;
}

// Whether `after` is `before` with the listed changes made (each `before` replaced by its `after`).
export function explained(before, after, changes) {
  if (before === after) return true;
  let text = before;
  for (const c of changes) {
    if (c.kind === 'pixels' || typeof c.before !== 'string' || typeof c.after !== 'string' || !c.before) continue;
    text = text.split(c.before).join(c.after);
  }
  return text === after;
}

// The first lines where two texts part, for a failure's detail.
export function firstDifference(a, b) {
  const x = a.split('\n');
  const y = b.split('\n');
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i += 1;
  return `line ${i + 1}: ${JSON.stringify(x[i] ?? '(end)').slice(0, 120)} became ${JSON.stringify(y[i] ?? '(end)').slice(0, 120)}`;
}

const dialogsText = (d) => d.map((x) => `${x.type}: ${x.message}`).join('\n');

// Compares one screen's English with what it was; returns failures.
export function compareEnglish(was, now, changes, { pixels = true } = {}) {
  const mine = changes.filter((c) => c.app === now.app && c.screen === now.name);
  const out = [];
  const parts = [
    ['text', was.text, now.text],
    ['dialogs', dialogsText(was.dialogs ?? []), dialogsText(now.dialogs ?? [])],
    ['accessibility', was.aria, now.aria],
  ];
  for (const [what, a, b] of parts) {
    if (!explained(a ?? '', b ?? '', mine)) out.push({ check: `english-${what}`, element: now.name, detail: firstDifference(a ?? '', b ?? '') });
  }
  if (pixels && was.png && now.png) {
    const cmp = comparePng(was.png, now.png);
    if (!cmp.same && !mine.length) out.push({ check: 'english-pixels', element: now.name, detail: cmp.detail });
  }
  return out;
}

// The base commit checked out in e2e/.cache/base/<sha>. `modules(app)` gives an app its node_modules, needed only
// when its build is not cached already (the same inputs as this checkout's make the same build).
function baseCheckout(sha, log) {
  const dir = join(CACHE, 'base', sha.slice(0, 12));
  if (!existsSync(join(dir, '.git'))) {
    rmSync(dir, { recursive: true, force: true });
    git(['worktree', 'add', '--detach', dir, sha]);
  }
  const modules = (app) => {
    if (existsSync(join(CACHE, 'export', app, inputHash(app, dir), '.done'))) return;
    const mine = appDir(app);
    const theirs = appDir(app, dir);
    if (existsSync(join(theirs, 'node_modules'))) return;
    const same =
      existsSync(join(mine, 'package-lock.json')) &&
      existsSync(join(theirs, 'package-lock.json')) &&
      readFileSync(join(mine, 'package-lock.json'), 'utf8') === readFileSync(join(theirs, 'package-lock.json'), 'utf8');
    if (same && existsSync(join(mine, 'node_modules'))) {
      // A real folder (Metro needs one) of hard links: no second copy on disk.
      log(`base ${app}: node_modules hard-linked from this checkout (same package-lock.json)`);
      const r = spawnSync('cp', ['-al', join(mine, 'node_modules'), join(theirs, 'node_modules')], { stdio: 'inherit' });
      if (r.status !== 0) throw new Error(`could not link node_modules into ${theirs}`);
    } else {
      log(`base ${app}: package-lock.json differs, running npm ci`);
      const r = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: theirs, stdio: 'inherit' });
      if (r.status !== 0) throw new Error(`npm ci failed in ${theirs}`);
    }
  };
  return {
    dir,
    modules,
    remove() {
      spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: REPO });
      rmSync(dir, { recursive: true, force: true });
      spawnSync('git', ['worktree', 'prune'], { cwd: REPO });
    },
  };
}

function snapshotFile(app, screen) {
  return join(SNAPSHOTS, app, `${screen}.json`);
}

export async function english(h) {
  const widths = h.widths ?? WIDTHS;
  const modes = [h.base ? 'base' : null, h.train ? 'train' : null, h.write ? 'write' : null].filter(Boolean);
  if (modes.length !== 1) throw new Error('english takes one of --base <commit>, --train <ids> or --write');
  const mode = modes[0];
  const out = join(OUT, `english-${mode}`);
  const changes = mode === 'base' ? readChanges([packageId(h.id)]) : mode === 'train' ? readChanges(h.train) : [];
  let base = null;
  if (mode === 'base') {
    const sha = git(['rev-parse', '--verify', `${h.base}^{commit}`]);
    h.log(`english: base ${sha}, changes from ${changes.length ? [...new Set(changes.map((c) => c.from))].join(', ') : 'no english-changes file'}`);
    base = baseCheckout(sha, h.log);
  }
  const failures = [];
  const results = [];
  const browser = await launch();
  try {
    for (const app of h.apps) {
      const states = await loadStates(app, { screens: h.screens });
      const jobs = shard(states.flatMap((state) => widths.map((width) => ({ state, width }))), h.shard);
      if (!jobs.length) continue;
      const head = await serveApp(app, { log: h.verbose ? h.log : null });
      if (base) base.modules(app);
      const was = base ? await serveApp(app, { repo: base.dir, log: h.verbose ? h.log : null }) : null;
      h.log(`${app}: ${jobs.length} screens; this checkout ${head.hash}${was ? `, base ${was.hash}${was.hash === head.hash ? ' (the same inputs)' : ''}` : ''}`);
      const written = new Map();
      try {
        await pool(jobs, h.workers ?? 2, async ({ state, width }) => {
          const now = await sweepOne(browser, head.origin, state, { locale: 'en', width });
          let bad = [];
          if (mode === 'base') {
            const before = await sweepOne(browser, was.origin, state, { locale: 'en', width });
            bad = compareEnglish(before, now, changes);
          } else if (mode === 'train') {
            const file = snapshotFile(app, state.name);
            const snap = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8'))[width] : null;
            bad = snap
              ? compareEnglish({ ...snap, app, name: state.name }, now, changes, { pixels: false })
              : [{ check: 'english-snapshot', element: state.name, detail: `no snapshots/en/${app}/${state.name}.json at ${width}` }];
          } else {
            if (!written.has(state.name)) written.set(state.name, {});
            written.get(state.name)[width] = { text: now.text, dialogs: now.dialogs, aria: now.aria };
          }
          now.failures = bad;
          const dir = join(out, app, 'en', String(width));
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, `${state.name}.png`), now.png);
          for (const f of bad) failures.push({ ...f, app, screen: state.name, locale: 'en', width });
          h.log(`  ${bad.length ? 'DIFF' : 'same'} ${app} ${state.name} ${width}${bad.length ? `: ${bad.map((f) => `${f.check} ${f.detail}`).join('; ')}` : ''}`);
          results.push(now);
        });
      } finally {
        await head.close();
        if (was) await was.close();
      }
      if (mode === 'write') {
        for (const [screen, data] of written) {
          mkdirSync(join(SNAPSHOTS, app), { recursive: true });
          const ordered = Object.fromEntries(Object.entries(data).sort(([a], [b]) => Number(a) - Number(b)));
          writeFileSync(snapshotFile(app, screen), `${JSON.stringify(ordered, null, 2)}\n`);
        }
        h.log(`  wrote ${written.size} snapshots to e2e/snapshots/en/${app}`);
      }
    }
  } finally {
    await browser.close();
    if (base) base.remove();
  }
  writeReport(join(out, 'report.html'), results, { title: `English (${mode})` });
  return { ok: failures.length === 0, failures, known: [], out };
}
