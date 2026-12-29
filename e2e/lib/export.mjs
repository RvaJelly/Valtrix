// The apps' web builds the harness opens (DESIGN 12.1): `npx expo export --platform web` with the fake's address
// and key, kept in e2e/.cache/export/<app>/<hash> and made again only when the app's inputs change (its files, its
// package-lock, the i18n folder, the harness's build settings). The inputs are the files git tracks or would track
// there, so ignored output (node_modules, builds, `npm run i18n`'s src/i18n/generated) never changes the hash.
//
// Before the build, an app with an `i18n` script in its package.json runs `npm run i18n` with the test environment
// (E2E=1), so the bundle carries the test locales (en-XA, ar-XB); today's apps have none, so that step is skipped.
// Metro keeps its cache under os.tmpdir(); the build runs with TMPDIR in e2e/.cache, so a cache made for the real
// project's address is never used for the fake's, and the machine's other builds never share it.
//
// An `npm run i18n` of the same app run by hand while Metro builds rewrites the bundles under it and breaks the build
// (K3's first English run). So the export does not start while one is running (i18nBuildRunning), and a build whose
// src/i18n/generated changed while Metro read it is dropped with a message saying so (generatedPrint).
//
// Two runs that need the same build at the same time (the shards of one `english --base`, started together with an empty
// cache) used to remove each other's files (FX-c's report 4). A build is made under a lock for its app and cache
// (`<cache>/export/<app>.pid`, lock.mjs): the second run says which process it waits for, then finds the build made.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { FAKE_KEY, FAKE_ORIGIN } from '../fake/server.mjs';
import { withLock } from './lock.mjs';
import { CACHE, REPO, appDir } from './paths.mjs';

const SKIP = new Set(['node_modules', '.expo', 'dist', 'web-build', '.git', '.claude', '.vscode', 'android', 'ios', 'coverage']);

export const BUILD_ENV = {
  EXPO_PUBLIC_SUPABASE_URL: FAKE_ORIGIN,
  EXPO_PUBLIC_SUPABASE_KEY: FAKE_KEY,
  // The pseudo-locales and every language, in harness builds only (DESIGN 11, 12.1); ?locale=en-XA selects one.
  EXPO_PUBLIC_I18N_PSEUDO: '1',
  EXPO_PUBLIC_I18N_ALL: '1',
  // The machine's .env (the real project's address) never reaches a harness build.
  EXPO_NO_DOTENV: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_OFFLINE: '1',
  CI: '1',
  NODE_ENV: 'production',
  E2E: '1',
};

// The output of `npm run i18n` (DESIGN Appendix A: untracked, made from i18n/ and the build settings, both hashed).
const GENERATED = /^apps\/[^/]+\/src\/i18n\/generated\//;

// The files a build reads, relative to the checkout: what git tracks under apps/<app> and i18n/ plus the untracked
// files it does not ignore (a new file not yet committed counts), without generated output, folders such as
// node_modules (a symlinked node_modules is not matched by `node_modules/`, which a base commit's .gitignore may still
// list) and .env files
// (EXPO_NO_DOTENV keeps them out of a harness build). Tracked files deleted from the checkout are left out.
export function inputFiles(app, repo = REPO) {
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate', '--', `apps/${app}`, 'i18n'], {
    cwd: repo,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`git ls-files failed in ${repo}: ${r.stderr}`);
  return [...new Set(r.stdout.split('\0').filter(Boolean))]
    .filter((f) => !GENERATED.test(f))
    .filter((f) => !f.split('/').some((part) => SKIP.has(part) || part === '.env' || part.startsWith('.env.')))
    .filter((f) => existsSync(join(repo, f)))
    .sort();
}

// The hash of everything a build depends on: the build settings and the input files' paths and contents.
export function inputHash(app, repo = REPO) {
  const h = createHash('sha256');
  h.update(JSON.stringify(BUILD_ENV));
  for (const file of inputFiles(app, repo)) {
    const full = join(repo, file);
    const st = lstatSync(full);
    if (!st.isFile() && !st.isSymbolicLink()) continue;
    h.update(file);
    h.update('\0');
    h.update(st.isSymbolicLink() ? `link:${readlinkSync(full)}` : readFileSync(full));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 16);
}

// A print of the app's generated catalogue (src/i18n/generated): each file's path, size and time of change.
export function generatedPrint(cwd) {
  const root = join(cwd, 'src', 'i18n', 'generated');
  const h = createHash('sha256');
  const walk = (dir, rel) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full, `${rel}${name}/`);
      else h.update(`${rel}${name}\0${st.size}\0${st.mtimeMs}\0`);
    }
  };
  walk(root, '');
  return h.digest('hex');
}

// The process id of an `npm run i18n` of this app in this checkout running now (`repo`'s i18n/tools/build.mjs --app
// <app>), or null. Read from /proc, so only on Linux; elsewhere null.
export function i18nBuildRunning(app, { repo = REPO, procDir = '/proc' } = {}) {
  if (!existsSync(procDir)) return null;
  const want = resolve(repo, 'i18n', 'tools', 'build.mjs');
  for (const pid of readdirSync(procDir)) {
    if (!/^\d+$/.test(pid) || Number(pid) === process.pid) continue;
    let argv;
    let cwd;
    try {
      argv = readFileSync(join(procDir, pid, 'cmdline'), 'utf8').split('\0');
      cwd = readlinkSync(join(procDir, pid, 'cwd'));
    } catch {
      continue;
    }
    const tool = argv.findIndex((a) => /(^|\/)build\.mjs$/.test(a) && resolve(cwd, a) === want);
    if (tool < 0) continue;
    const rest = argv.slice(tool + 1);
    const i = rest.indexOf('--app');
    if ((i >= 0 && rest[i + 1] === app) || rest.includes(`--app=${app}`)) return Number(pid);
  }
  return null;
}

function run(cmd, args, { cwd, env, log }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    const keep = (chunk) => {
      text += chunk;
      if (log) log(String(chunk));
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(text) : reject(new Error(`${cmd} ${args.join(' ')} failed (${code}) in ${cwd}\n${text.slice(-4000)}`))));
  });
}

// The builds of one app kept in the cache (`root` is e2e/.cache/export/<app>): the two used last, by the time of their
// `.done`, which is written when a build is made and touched each time exportApp hands the build out again. So the
// build english --base has just taken for this checkout is never the one its base build removes, whatever other
// inputs were built in between (english --base serves a base build beside this checkout's). `keep` is the build just
// made, never removed.
export function pruneBuilds(root, keep) {
  const builds = readdirSync(root)
    .map((name) => ({ name, at: existsSync(join(root, name, '.done')) ? statSync(join(root, name, '.done')).mtimeMs : 0 }))
    .sort((a, b) => b.at - a.at);
  for (const old of builds.slice(2)) if (old.name !== keep) rmSync(join(root, old.name), { recursive: true, force: true });
}

// Builds the app (or finds the build for these inputs) and returns { dir, hash, cached }. A build found in the cache
// counts as used now (pruneBuilds). `prepare` runs before a build is made, under the build's lock, and not when the
// build is there already (english --base gives the base checkout its node_modules with it). `say` is told what the
// person watching should know: that this run waits for another's build.
export async function exportApp(app, { repo = REPO, cache = CACHE, force = false, log = null, prepare = null, say = (s) => console.log(s) } = {}) {
  const hash = inputHash(app, repo);
  const root = join(cache, 'export', app);
  const dir = join(root, hash);
  const done = join(dir, '.done');
  const made = () => {
    if (force || !existsSync(done)) return null;
    const now = new Date();
    utimesSync(done, now, now);
    return { dir, hash, cached: true };
  };
  const found = made();
  if (found) return found;
  mkdirSync(root, { recursive: true });
  return withLock(
    root,
    async () => {
      // Another run may have made it while this one waited.
      const theirs = made();
      if (theirs) return theirs;
      await prepare?.();
      await build(app, { repo, cache, dir, log });
      writeFileSync(done, `${new Date().toISOString()}\n`);
      pruneBuilds(root, hash);
      return { dir, hash, cached: false };
    },
    { waiting: (pid) => say(`${app}: another run (process ${pid}) is building the app; this one waits for it`), log: say },
  );
}

async function build(app, { repo, cache, dir, log }) {
  const cwd = appDir(app, repo);
  if (!existsSync(join(cwd, 'node_modules'))) {
    throw new Error(`apps/${app}/node_modules is missing: run npm ci in apps/${app} first`);
  }
  const busy = i18nBuildRunning(app, { repo });
  if (busy !== null) {
    throw new Error(`apps/${app}: npm run i18n is running (process ${busy}) and rewrites src/i18n/generated, which the build reads; export once it has finished`);
  }
  const tmp = join(cache, 'tmp', app);
  mkdirSync(tmp, { recursive: true });
  const env = { ...process.env, ...BUILD_ENV, TMPDIR: tmp };
  const pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  if (pkg.scripts?.i18n) await run('npm', ['run', 'i18n'], { cwd, env, log });
  rmSync(dir, { recursive: true, force: true });
  const before = generatedPrint(cwd);
  await run('npx', ['expo', 'export', '--platform', 'web', '--output-dir', dir, '--clear'], { cwd, env, log });
  if (generatedPrint(cwd) !== before) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(
      `apps/${app}/src/i18n/generated changed while Metro built the app (an npm run i18n ran meanwhile): the build is dropped; export again once it has finished`,
    );
  }
}
