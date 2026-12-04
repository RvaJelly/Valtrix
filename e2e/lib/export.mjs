// The apps' web builds the harness opens (DESIGN 12.1): `npx expo export --platform web` with the fake's address
// and key, kept in e2e/.cache/export/<app>/<hash> and made again only when the app's inputs change (its files, its
// package-lock, the i18n folder, the harness's build settings). The inputs are the files git tracks or would track
// there, so ignored output (node_modules, builds, `npm run i18n`'s src/i18n/generated) never changes the hash.
//
// Before the build, an app with an `i18n` script in its package.json runs `npm run i18n` with the test environment
// (E2E=1), so the bundle carries the test locales (en-XA, ar-XB); today's apps have none, so that step is skipped.
// Metro keeps its cache under os.tmpdir(); the build runs with TMPDIR in e2e/.cache, so a cache made for the real
// project's address is never used for the fake's, and the machine's other builds never share it.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { FAKE_KEY, FAKE_ORIGIN } from '../fake/server.mjs';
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
// counts as used now (pruneBuilds).
export async function exportApp(app, { repo = REPO, cache = CACHE, force = false, log = null } = {}) {
  const hash = inputHash(app, repo);
  const root = join(cache, 'export', app);
  const dir = join(root, hash);
  const done = join(dir, '.done');
  if (!force && existsSync(done)) {
    const now = new Date();
    utimesSync(done, now, now);
    return { dir, hash, cached: true };
  }
  const cwd = appDir(app, repo);
  if (!existsSync(join(cwd, 'node_modules'))) {
    throw new Error(`apps/${app}/node_modules is missing: run npm ci in apps/${app} first`);
  }
  const tmp = join(cache, 'tmp', app);
  mkdirSync(tmp, { recursive: true });
  const env = { ...process.env, ...BUILD_ENV, TMPDIR: tmp };
  const pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  if (pkg.scripts?.i18n) await run('npm', ['run', 'i18n'], { cwd, env, log });
  rmSync(dir, { recursive: true, force: true });
  await run('npx', ['expo', 'export', '--platform', 'web', '--output-dir', dir, '--clear'], { cwd, env, log });
  writeFileSync(done, `${new Date().toISOString()}\n`);
  pruneBuilds(root, hash);
  return { dir, hash, cached: false };
}
