// The English diff (DESIGN 12.1). Every screen in English must read, show and say what it did before, unless the
// package's own docs/worldwide/english-changes/<id>.json lists the change:
//   [{ "app", "screen", "key", "before", "after", "why", "kind": "change" | "pixels" | "assembled" | "blank" }]
//
// An entry's `before` is replaced by its `after` wherever it stands in a screen's text, dialogs and accessibility tree.
// With `"lines": true` it is replaced only where it is a whole line, or whole lines (from the start of a line to the end
// of one): an entry for a short line ("+15 s") then leaves a longer line that holds the same words (the accessibility
// tree's `- button "+15 s"`) as it is.
//
// A `blank` entry names a screen that is blank on the base (the base build crashes there, so it shows no text and no
// dialog): with the base's recording blank, whatever the screen shows now is taken as it is (before and after are "";
// a change entry cannot turn "" into a screen), and an act step the blank base could not do (english-error below) is
// not held against it either. Once the base shows the screen, the entry explains nothing.
//
// An entry whose `before` or `after` is not a string (a `pixels` or `blank` entry may leave them out) stops the run,
// naming the file and the entry's index; `node i18n/tools/check.mjs` checks the whole shape of every file.
//
// A screen blank on both builds and not listed `blank` fails as english-blank: two builds that crash at the start
// would otherwise compare the same on every screen. When the first recordings of one build are all blank
// (CRASHED_AFTER of them, screens listed `blank` left out), that build crashed, and the run stops and says so.
//
// A recording that was not ready (a loading placeholder, or a reel's spinner in view each time the screen was recorded,
// suites/sweep.mjs RECORD_TRIES) is opened once more, as one that ran out of time is, with a line in the log; the
// second recording counts.
//
// Every screen has a time limit (suites/sweep.mjs SCREEN_TIMEOUT_MS): one that runs out on a build is opened once more
// there (a loaded machine: K2's `legal-signup-read-again` on the base build), and one that runs out again fails as
// english-timeout; one that throws there (an act step that could not be done) fails as english-error, and the run goes
// on. A screen whose only difference is its pixels is recorded once more on both builds: when a recording of one build
// matches a recording of the other, the difference was the machine's, not the build's (C5's money-sell sheets on
// byte-identical builds), and the screen passes as `flaky`, named in the log and the result. On a DIFF (--base), the base's screenshot and an image of the differing pixels
// are kept beside this checkout's: out/english-base/<app>/en/<width>/<screen>.png, .base.png and .diff.png.
//
// The run stops at the first screen that fails because the browser is gone ("Target page, context or browser has been
// closed": Chromium can die on a loaded machine), where every screen after it would fail the same way. It fails as
// english-stopped, names the screens still to run, each app's, and gives the command that runs them; the screens
// compared before stand.
//
//   --base <commit>   exports the base commit (a git worktree in e2e/.cache/base; node_modules hard-linked from this
//                     checkout when the app's package-lock.json is the same, `npm ci` otherwise), sweeps the same
//                     screens (this checkout's states and fixtures) in en on both builds, and compares the visible
//                     text, dialogs, accessibility tree and screenshots. A base worktree left by a run that was
//                     killed is removed first, with a line in the log. Shards may start together: a build is made by
//                     one of them, and the others wait for it (export.mjs). Reads the english-changes file of --id (from
//                     the branch name worldwide-<id> when left out; a detached checkout needs --id).
//   --train [ids]     sweeps this checkout and compares text, dialogs and accessibility tree with snapshots/en, with
//                     the english-changes files of those packages; with no ids, the packages whose english-changes
//                     file changed since snapshots/en was last committed (the train's, on a merge branch). An app
//                     with no snapshots yet is skipped with one line; a screen state with no snapshot yet (new in
//                     this train) is reported as new, and `--write` adds it.
//   --write           writes snapshots/en/<app>/<screen>.json from this checkout (the conductor only). A run that stops
//                     early leaves the file of a screen it has not recorded at every width as it was.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { changeTextProblems } from '../../i18n/tools/lib/checks.mjs';
import { launch } from './browser.mjs';
import { loadStates, pool, serveApp, shard } from './harness.mjs';
import { CACHE, E2E, OUT, REPO, appDir } from './paths.mjs';
import { claim, heldBy, release, sweepMarker } from './lock.mjs';
import { comparePng } from './record.mjs';
import { writeReport } from './report.mjs';
import { sweepOne, WIDTHS } from '../suites/sweep.mjs';

export { claim };

const SNAPSHOTS = join(E2E, 'snapshots', 'en');
const CHANGES = join(REPO, 'docs', 'worldwide', 'english-changes');

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', ...opts });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
  return r.stdout.trim();
}

// The package of this checkout: --id, or the branch worldwide-<id> (ids such as f2a, fz-a or rel-1).
export function packageId(id, branch = null) {
  if (id) return id;
  const name = branch ?? git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const m = /^worldwide-([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(name);
  if (m) return m[1];
  if (name === 'HEAD') throw new Error('english: this checkout is detached; pass --id <package> (for example --id f2a)');
  throw new Error(`english: pass --id <package>; the branch ${name} does not name one`);
}

// The packages of the train when --train names none: those whose english-changes file changed (committed or not)
// since snapshots/en was last committed, which on a merge branch is the previous merge's regenerate commit.
export function trainIds() {
  const rel = 'docs/worldwide/english-changes';
  const since = git(['log', '-1', '--format=%H', '--', 'e2e/snapshots/en']);
  const listed = since ? git(['diff', '--name-only', since, '--', rel]) : git(['ls-files', '--', rel]);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '--', rel]);
  const ids = new Set();
  for (const f of `${listed}\n${untracked}`.split('\n')) {
    const m = /^docs\/worldwide\/english-changes\/([^/]+)\.json$/.exec(f.trim());
    if (m && existsSync(join(REPO, f.trim()))) ids.add(m[1]);
  }
  return { ids: [...ids].sort(), since };
}

export function readChanges(ids, dir = CHANGES) {
  const out = [];
  for (const id of ids) {
    const file = join(dir, `${id}.json`);
    if (!existsSync(file)) continue;
    const list = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(list)) throw new Error(`${file} is not a list`);
    list.forEach((c, i) => {
      const wrong = changeTextProblems(c);
      if (wrong.length) throw new Error(`${file}[${i}]: ${wrong.join('; ')} (DESIGN 12.1)`);
      out.push({ ...c, from: id });
    });
  }
  return out;
}

// `before` with the listed changes made: each change's `before` replaced by its `after`, anywhere or (`lines: true`)
// only as whole lines (a `pixels` or `blank` entry changes no text).
export function applied(before, changes) {
  let text = before;
  for (const c of changes) {
    if (c.kind === 'pixels' || c.kind === 'blank' || !c.before) continue;
    text = c.lines === true ? replaceLines(text, c.before, c.after) : text.split(c.before).join(c.after);
  }
  return text;
}

// `text` with every run of whole lines that reads `from` (one line, or several joined by line breaks) replaced by `to`.
export function replaceLines(text, from, to) {
  const lines = text.split('\n');
  const want = from.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; ) {
    if (i + want.length <= lines.length && want.every((line, k) => lines[i + k] === line)) {
      out.push(to);
      i += want.length;
    } else {
      out.push(lines[i]);
      i += 1;
    }
  }
  return out.join('\n');
}

// Whether `after` is `before` with the listed changes made.
export function explained(before, after, changes) {
  return before === after || applied(before, changes) === after;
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

// Bidi marks, which change no word: LRM, RLM, ALM (U+200E, U+200F, U+061C), the embeddings and overrides (U+202A to
// U+202E) and the isolates (U+2066 to U+2069).
const BIDI_MARKS = /[‎‏؜‪-‮⁦-⁩]/g;
const withoutMarks = (s) => (s ?? '').replace(BIDI_MARKS, '');

// Compares one screen's English with what it was; returns failures. The text, the dialogs and the accessibility tree
// each fail on a difference the package's listed changes do not explain (english-text, english-dialogs,
// english-accessibility). The pixels are compared, and a difference fails as english-pixels, unless the screen's
// words changed (its text, dialogs or accessibility tree differ from before once bidi marks are left out: a listed
// change of visible words, or an unlisted one that fails above) or an entry of kind `pixels` names the screen. So a
// listed change that keeps the words, an `assembled` sentence or marks only, cannot hide a pixel change: a change that
// moves pixels lists a `pixels` entry for the screen too. `pixels: false` (--train, whose snapshots hold no
// screenshots) compares no pixels.
export function compareEnglish(was, now, changes, { pixels = true } = {}) {
  const mine = changes.filter((c) => c.app === now.app && c.screen === now.name);
  const out = [];
  // A screen listed as blank on the base, and blank there: nothing to compare with.
  if (mine.some((c) => c.kind === 'blank') && isBlank(was)) return out;
  // Blank on both and not listed: nothing was compared (two builds that crash alike).
  if (isBlank(was) && isBlank(now)) return [{ check: 'english-blank', element: now.name, detail: 'no text and no dialog on either build, and no `blank` entry names it' }];
  const parts = [
    ['text', was.text, now.text],
    ['dialogs', dialogsText(was.dialogs ?? []), dialogsText(now.dialogs ?? [])],
    ['accessibility', was.aria, now.aria],
  ];
  for (const [what, a, b] of parts) {
    // The detail names the first line the listed changes do not explain: `before` with them made, against now.
    if (!explained(a ?? '', b ?? '', mine)) out.push({ check: `english-${what}`, element: now.name, detail: firstDifference(applied(a ?? '', mine), b ?? '') });
  }
  const words = parts.some(([, a, b]) => withoutMarks(a) !== withoutMarks(b));
  const listed = mine.some((c) => c.kind === 'pixels');
  if (pixels && was.png && now.png && !words && !listed) {
    const cmp = comparePng(was.png, now.png);
    if (!cmp.same) out.push({ check: 'english-pixels', element: now.name, detail: cmp.detail });
  }
  return out;
}

// A recording with no visible text and no dialog: what a build shows where it crashes.
export function isBlank(rec) {
  return !(rec.text ?? '').trim() && !(rec.dialogs ?? []).length;
}

// How many recordings of one build, from the first, must all be blank before the run takes it that the build crashed.
export const CRASHED_AFTER = 5;

// Watches a build's first recordings: call it with each; it answers true once the first `after` were all blank (a
// screen that ran out of time or threw shows nothing either). One that shows something ends the watch.
export function crashWatch(after = CRASHED_AFTER) {
  let blank = 0;
  let alive = false;
  return (rec) => {
    if (alive) return false;
    if (!isBlank(rec)) alive = true;
    else blank += 1;
    return !alive && blank >= after;
  };
}

// Opens a recording with `record`, and once more when it ran out of time or was not ready; the second one counts. One
// that threw (an act step that could not be done) is not opened again.
export async function openTwice(record, { again = () => {} } = {}) {
  const first = await record();
  if (first.error || (!first.timedOut && first.ready?.ready !== false)) return first;
  const why = first.timedOut ? 'ran out of time' : `not ready after ${first.ready.ms} ms`;
  const second = await record();
  again(`${why}, opened once more: ${second.timedOut ? 'ran out of time again' : second.error ? 'it threw' : second.ready?.ready === false ? 'still not ready' : 'ready'}`);
  return second;
}

// Whether a recording failed because the browser is gone, not because of the screen: the harness closes a page itself
// only after a screen ran out of time, so any other call that finds its page closed lost the browser under it.
export function browserGone(rec, browser) {
  if (!rec?.error && !rec?.timedOut) return false;
  if (browser?.isConnected() === false) return true;
  return Boolean(rec.error) && rec.failures.some((f) => /(page|context|browser|target)( or browser)? has been closed|target closed/i.test(f.detail));
}

// The screens `jobs` still to run after a run stopped, as one line: "home 360, 390; calendar 1280".
export function stillToRun(jobs) {
  const widths = new Map();
  for (const { state, width } of jobs) widths.set(state.name, [...(widths.get(state.name) ?? []), width]);
  return [...widths].map(([name, w]) => `${name} ${w.join(', ')}`).join('; ');
}

// The failure of a screen that ran out of time on either build (sweep.mjs `timedOut`), or threw there (`error`, an
// act step that could not be done), or none.
export function timeoutFailures(name, recordings) {
  return recordings
    .filter(([, r]) => r?.timedOut || r?.error)
    .map(([which, r]) => ({
      check: r.timedOut ? 'english-timeout' : 'english-error',
      element: name,
      detail: `${which}: ${r.failures.map((f) => f.detail).join('; ')}`,
    }));
}

// What a DIFF keeps beside this checkout's screenshot: the base's, and an image of the pixels that differ (none
// when the sizes differ or the pixels are the same). { base, diff }, each a PNG or null.
export function diffEvidence(was, now) {
  if (!was?.png) return { base: null, diff: null };
  const cmp = now?.png ? comparePng(was.png, now.png) : null;
  return { base: was.png, diff: cmp?.diff ?? null };
}

// The worktree folders git has registered for `repo`, whether or not the folders are still there.
const registered = (repo) =>
  git(['worktree', 'list', '--porcelain'], { cwd: repo })
    .split('\n')
    .filter((l) => l.startsWith('worktree '))
    .map((l) => l.slice('worktree '.length));

// Takes the worktree at `dir` away: its registration, its folder and its process id.
function dropWorktree(dir, repo) {
  spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: repo });
  rmSync(dir, { recursive: true, force: true });
  spawnSync('git', ['worktree', 'prune'], { cwd: repo });
  release(dir);
}

// A fresh worktree of `sha` in `root`. A run that is killed leaves its worktree behind, folder and registration, and
// `git worktree add` then refuses the path: everything in `root` that no run still going holds is removed first, each
// with a line in the log. A path that a run still going holds (the other app's, beside this one) is left alone, and
// this run takes a path of its own beside it.
export function freshWorktree(sha, { repo = REPO, root = join(CACHE, 'base'), log = () => {} } = {}) {
  mkdirSync(root, { recursive: true });
  const top = realpathSync(root);
  // What a run killed while it took a folder leaves beside it (lock.mjs).
  for (const name of readdirSync(top).filter((n) => n.endsWith('.gone'))) {
    if (sweepMarker(join(top, name), (what) => log(`english: ${what}`))) log(`english: removed ${join(top, name)} (left by a run that was stopped)`);
  }
  const left = new Set([
    ...readdirSync(top, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(top, e.name)),
    ...registered(repo).filter((d) => dirname(d) === top),
  ]);
  for (const old of left) {
    if (!claim(old, { log: (what) => log(`english: ${what}`) })) continue;
    log(`english: removed the stale base worktree ${old} (left by a run that was stopped)`);
    dropWorktree(old, repo);
  }
  let dir = join(top, sha.slice(0, 12));
  if (!claim(dir)) {
    const pid = heldBy(dir);
    log(`english: another run (${pid === null ? `see ${dir}.pid` : `process ${pid}`}) uses the base worktree ${dir}; this one makes its own`);
    dir = `${dir}-${process.pid}`;
    claim(dir);
  }
  git(['worktree', 'add', '--detach', dir, sha], { cwd: repo });
  return { dir, remove: () => dropWorktree(dir, repo) };
}

// The base commit checked out in e2e/.cache/base/<sha> (freshWorktree). `modules(app)` gives an app its node_modules,
// called only when its build has to be made (the same inputs as this checkout's make the same build).
function baseCheckout(sha, log) {
  const { dir, remove } = freshWorktree(sha, { log });
  const modules = (app) => {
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
  return { dir, modules, remove };
}

function snapshotFile(app, screen) {
  return join(SNAPSHOTS, app, `${screen}.json`);
}

// `parts`: stand-ins for what the harness's own tests cannot make (an app's build, the base checkout, the states).
export async function english(h, parts = {}) {
  const { serve, checkout, statesOf } = { serve: serveApp, checkout: baseCheckout, statesOf: loadStates, ...parts };
  const widths = h.widths ?? WIDTHS;
  const modes = [h.base ? 'base' : null, h.train ? 'train' : null, h.write ? 'write' : null].filter(Boolean);
  if (modes.length !== 1) throw new Error('english takes one of --base <commit>, --train [ids] or --write');
  const mode = modes[0];
  const out = join(parts.out ?? OUT, `english-${mode}`);
  let train = h.train ?? [];
  if (mode === 'train' && !train.length) {
    const found = trainIds();
    train = found.ids;
    h.log(
      `english: no package ids given; the english-changes files changed since ${found.since ? `snapshots/en was last committed (${found.since.slice(0, 12)})` : 'the start (snapshots/en was never committed)'}: ${train.length ? train.join(', ') : 'none'}`,
    );
  }
  const changes = mode === 'base' ? readChanges([packageId(h.id)]) : mode === 'train' ? readChanges(train) : [];
  let base = null;
  if (mode === 'base') {
    const sha = git(['rev-parse', '--verify', `${h.base}^{commit}`]);
    h.log(`english: base ${sha}, changes from ${changes.length ? [...new Set(changes.map((c) => c.from))].join(', ') : 'no english-changes file'}`);
    base = checkout(sha, h.log);
  }
  const failures = [];
  const results = [];
  const flaky = [];
  // Why the run stopped early, once a build has shown nothing on its first screens.
  let crashed = null;
  // The screen the browser was lost on, and every app's screens not compared (each a job), once it was.
  let lost = null;
  const left = new Map();
  const apps = h.apps.filter((app) => {
    if (mode !== 'train' || existsSync(join(SNAPSHOTS, app))) return true;
    h.log(`${app}: no snapshots yet: run english --write (nothing to compare with)`);
    return false;
  });
  const browser = apps.length ? await launch() : null;
  try {
    for (const app of apps) {
      if (crashed) break;
      const states = await statesOf(app, { screens: h.screens });
      const jobs = shard(states.flatMap((state) => widths.map((width) => ({ state, width }))), h.shard);
      if (!jobs.length) continue;
      if (lost) {
        left.set(app, jobs);
        continue;
      }
      const head = await serve(app, { log: h.verbose ? h.log : null, say: h.log });
      const was = base ? await serve(app, { repo: base.dir, log: h.verbose ? h.log : null, say: h.log, prepare: () => base.modules(app) }) : null;
      h.log(`${app}: ${jobs.length} screens; this checkout ${head.hash}${was ? `, base ${was.hash}${was.hash === head.hash ? ' (the same inputs)' : ''}` : ''}`);
      const written = new Map();
      const fresh = [];
      const compared = new Set();
      try {
        // A screen of one build, opened once more when it runs out of time or is not ready.
        const open = (side, state, width) =>
          openTwice(() => sweepOne(browser, side.origin, state, { locale: 'en', width }), {
            again: (what) => h.log(`  again ${app} ${state.name} ${width}, ${side === was ? 'the base' : 'this checkout'}: ${what}`),
          });
        const watches = { 'this checkout': crashWatch(), 'the base': crashWatch() };
        // True once the browser is gone: this screen, and every one not compared yet, is left for another run.
        const gone = (rec, state, width) => {
          if (!browserGone(rec, browser)) return false;
          lost ??= { app, screen: state.name, width, detail: rec.failures.map((f) => f.detail).join('; ') };
          return true;
        };
        await pool(jobs, h.workers ?? 2, async (job) => {
          if (crashed || lost) return;
          const { state, width } = job;
          const now = await open(head, state, width);
          if (gone(now, state, width)) return;
          let bad = [];
          let isNew = false;
          let evidence = null;
          if (mode === 'base') {
            const listedBlank = changes.some((c) => c.app === app && c.screen === state.name && c.kind === 'blank');
            const before = await open(was, state, width);
            if (gone(before, state, width)) return;
            // A screen listed blank on the base, and blank there: the base's act step failing is what blank means.
            const blankBase = isBlank(before) && listedBlank;
            for (const [which, rec] of [['this checkout', now], ['the base', before]]) {
              if (which === 'the base' && listedBlank) continue;
              if (!watches[which](rec) || crashed) continue;
              const said = rec.failures.find((f) => /pageerror/.test(f.detail)) ?? rec.failures[0];
              crashed = { which, build: (which === 'the base' ? was : head).hash, detail: said?.detail };
            }
            bad = timeoutFailures(state.name, blankBase ? [['this checkout', now]] : [['this checkout', now], ['the base', before]]);
            if (!bad.length) bad = compareEnglish(before, now, changes);
            if (bad.length && bad.every((f) => f.check === 'english-pixels')) {
              const nowAgain = await open(head, state, width);
              const beforeAgain = await open(was, state, width);
              if (gone(nowAgain, state, width) || gone(beforeAgain, state, width)) return;
              if (matchesOnce([before, beforeAgain], [now, nowAgain], changes)) {
                h.log(`  flaky ${app} ${state.name} ${width}: ${bad[0].detail} once; a second recording matched`);
                flaky.push({ app, screen: state.name, width, detail: bad[0].detail });
                // A flaky pass keeps the first recordings' evidence beside the screenshot, for a look at the flake.
                evidence = diffEvidence(before, now);
                bad = [];
              }
            }
            if (bad.length) evidence = diffEvidence(before, now);
          } else if (now.timedOut || now.error) {
            bad = timeoutFailures(state.name, [['this checkout', now]]);
          } else if (mode === 'train') {
            const file = snapshotFile(app, state.name);
            const snap = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8'))[width] : null;
            if (snap) bad = compareEnglish({ ...snap, app, name: state.name }, now, changes, { pixels: false });
            else fresh.push(`${state.name} ${width}`);
            isNew = !snap;
          } else {
            if (!written.has(state.name)) written.set(state.name, {});
            written.get(state.name)[width] = { text: now.text, dialogs: now.dialogs, aria: now.aria };
          }
          now.failures = bad;
          const dir = join(out, app, 'en', String(width));
          mkdirSync(dir, { recursive: true });
          if (now.png) writeFileSync(join(dir, `${state.name}.png`), now.png);
          if (evidence?.base) writeFileSync(join(dir, `${state.name}.base.png`), evidence.base);
          if (evidence?.diff) writeFileSync(join(dir, `${state.name}.diff.png`), evidence.diff);
          for (const f of bad) failures.push({ ...f, app, screen: state.name, locale: 'en', width });
          h.log(`  ${bad.length ? 'DIFF' : isNew ? 'new' : 'same'} ${app} ${state.name} ${width}${bad.length ? `: ${bad.map((f) => `${f.check} ${f.detail}`).join('; ')}` : ''}`);
          results.push(now);
          compared.add(job);
        });
      } finally {
        await head.close();
        if (was) await was.close();
      }
      if (crashed) {
        const detail = `the first ${CRASHED_AFTER} screens of ${app} show nothing on ${crashed.which} (build ${crashed.build}), so that build crashes at the start and nothing was compared${crashed.detail ? `; its last screen: ${crashed.detail}` : ''}. Open the build (node e2e/lib/peek.mjs --app ${app} --dist e2e/.cache/export/${app}/${crashed.build}), and check that its node_modules were linked or installed, not copied (a second React)`;
        h.log(`english: stopped: ${detail}`);
        failures.push({ app, check: 'english-crashed', element: crashed.which, detail });
      } else if (lost) left.set(app, jobs.filter((job) => !compared.has(job)));
      if (fresh.length) h.log(`  new (no snapshot yet; english --write adds it): ${app} ${fresh.sort().join(', ')}`);
      if (mode === 'write') {
        let files = 0;
        for (const [screen, data] of written) {
          if (lost && widths.some((width) => !data[width])) continue;
          files += 1;
          mkdirSync(join(SNAPSHOTS, app), { recursive: true });
          const ordered = Object.fromEntries(Object.entries(data).sort(([a], [b]) => Number(a) - Number(b)));
          writeFileSync(snapshotFile(app, screen), `${JSON.stringify(ordered, null, 2)}\n`);
        }
        h.log(`  wrote ${files} snapshots to e2e/snapshots/en/${app}`);
      }
    }
    if (lost) {
      const count = [...left.values()].reduce((n, jobs) => n + jobs.length, 0);
      h.log(`english: stopped: the browser closed on ${lost.app} ${lost.screen} ${lost.width} (${lost.detail}); ${results.length} screen(s) were compared, ${count} are still to run:`);
      for (const [app, jobs] of left) {
        h.log(`  still to run: ${app}: ${stillToRun(jobs)}`);
        h.log(`  run them with: ${rerunCommand(h, mode, train, app, jobs)}`);
      }
      failures.push({
        app: lost.app,
        screen: lost.screen,
        locale: 'en',
        width: lost.width,
        check: 'english-stopped',
        element: 'browser',
        detail: `the browser closed (${lost.detail}), so the run stopped with ${count} screen(s) still to run (listed above)`,
      });
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (base) base.remove();
  }
  writeReport(join(out, 'report.html'), results, { title: `English (${mode})` });
  if (flaky.length) h.log(`english: ${flaky.length} screen(s) differed in pixels once and matched on a second recording: ${flaky.map((f) => `${f.app} ${f.screen} ${f.width}`).join(', ')}`);
  return { ok: failures.length === 0, failures, known: [], flaky, out };
}

// The command that runs the screens `jobs` of one app: by name, so with every width asked for, and without --shard,
// which would take a part of them.
export function rerunCommand(h, mode, train, app, jobs) {
  const options = [
    mode === 'base' ? `--base ${h.base}` : mode === 'train' ? ['--train', ...train].join(' ') : '--write',
    mode === 'base' && h.id ? `--id ${h.id}` : null,
    `--app ${app}`,
    h.widths ? `--width ${h.widths.join(',')}` : null,
    `--workers ${h.workers ?? 2}`,
    `--screens '${[...new Set(jobs.map((j) => j.state.name))].join(',')}'`,
  ];
  return `node e2e/run.mjs english ${options.filter(Boolean).join(' ')}`;
}

// Whether some recording of the base and some recording of this checkout compare alike (none timed out or threw).
export function matchesOnce(bases, heads, changes) {
  const fine = (r) => r && !r.timedOut && !r.error;
  return bases.filter(fine).some((b) => heads.filter(fine).some((n) => compareEnglish(b, n, changes).length === 0));
}
