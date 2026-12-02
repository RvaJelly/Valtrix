// The apps' web builds the harness opens (DESIGN 12.1): `npx expo export --platform web` with the fake's address
// and key, kept in e2e/.cache/export/<app>/<hash> and made again only when the app's inputs change (its files, its
// package-lock, the i18n folder, the harness's build settings).
//
// Before the build, an app with an `i18n` script in its package.json runs `npm run i18n` with the test environment
// (E2E=1), so the bundle carries the test locales (en-XA, ar-XB); today's apps have none, so that step is skipped.
// Metro keeps its cache under os.tmpdir(); the build runs with TMPDIR in e2e/.cache, so a cache made for the real
// project's address is never used for the fake's, and the machine's other builds never share it.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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

function walk(dir, out) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    if (SKIP.has(name) || name === '.env' || name.startsWith('.env.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (st.isFile()) out.push(full);
  }
  return out;
}

// The hash of everything a build depends on.
export function inputHash(app, repo = REPO) {
  const h = createHash('sha256');
  h.update(JSON.stringify(BUILD_ENV));
  for (const dir of [appDir(app, repo), join(repo, 'i18n')]) {
    for (const file of walk(dir, [])) {
      h.update(relative(repo, file));
      h.update('\0');
      h.update(readFileSync(file));
      h.update('\0');
    }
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

// Builds the app (or finds the build for these inputs) and returns { dir, hash, cached }.
export async function exportApp(app, { repo = REPO, cache = CACHE, force = false, log = null } = {}) {
  const hash = inputHash(app, repo);
  const root = join(cache, 'export', app);
  const dir = join(root, hash);
  if (!force && existsSync(join(dir, '.done'))) return { dir, hash, cached: true };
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
  writeFileSync(join(dir, '.done'), `${new Date().toISOString()}\n`);
  // The two newest builds of each app are kept (english --base serves a base build beside this checkout's).
  const builds = readdirSync(root)
    .map((name) => ({ name, at: existsSync(join(root, name, '.done')) ? statSync(join(root, name, '.done')).mtimeMs : 0 }))
    .sort((a, b) => b.at - a.at);
  for (const old of builds.slice(2)) if (old.name !== hash) rmSync(join(root, old.name), { recursive: true, force: true });
  return { dir, hash, cached: false };
}
