// The files both apps share byte for byte (i18n/twins.json; coach-texts.md "Files shared byte-for-byte"). The list
// holds paths from each app's folder (`src/lib/format.ts`), sorted.
//
// `check.mjs --twins` fails when a listed file differs between apps/coach and apps/client or is missing from one;
// `--twins --write` adds every file under src/ that is identical in both apps, and drops a listed file that no longer
// is only when `--allow <path>` names it.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { posix } from './util.mjs';

export const APPS = ['coach', 'client'];

// Files under apps/<app>/src that git would see (tracked, or untracked and not ignored), from the app's folder.
export function appFiles(root, app) {
  const base = join(root, 'apps', app);
  if (!existsSync(join(base, 'src'))) return [];
  try {
    const out = execFileSync('git', ['ls-files', '-z', '-c', '-o', '--exclude-standard', '--', 'src'], {
      cwd: base,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    });
    // Tracked files that were deleted in the worktree still list; keep those that exist.
    return [...new Set(out.split('\0').filter(Boolean))].filter((p) => existsSync(join(base, p))).sort();
  } catch {
    return walk(base, 'src');
  }
}

// Without git (test fixtures outside a repository): every file, skipping node_modules, dot folders and folders
// whose .gitignore ignores everything (the generated folders).
function walk(base, start) {
  const out = [];
  const go = (relDir) => {
    const dir = join(base, relDir);
    const gi = join(dir, '.gitignore');
    if (existsSync(gi) && readFileSync(gi, 'utf8').trim() === '*') return;
    for (const name of readdirSync(dir).sort()) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      const rel = relDir ? `${relDir}/${name}` : name;
      const st = statSync(join(base, rel));
      if (st.isDirectory()) go(rel);
      else out.push(posix(rel));
    }
  };
  go(start);
  return out.sort();
}

export function same(root, path) {
  const a = join(root, 'apps', APPS[0], path);
  const b = join(root, 'apps', APPS[1], path);
  if (!existsSync(a) || !existsSync(b)) return false;
  return readFileSync(a).equals(readFileSync(b));
}

// Every path under src/ present and identical in both apps.
export function identicalFiles(root) {
  const b = new Set(appFiles(root, APPS[1]));
  return appFiles(root, APPS[0]).filter((p) => b.has(p) && same(root, p));
}

export function readTwins(i18nDir) {
  const path = join(i18nDir, 'twins.json');
  if (!existsSync(path)) return null;
  const v = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(v) || !v.every((p) => typeof p === 'string')) throw new Error('i18n/twins.json is a list of paths from each app\'s folder');
  return v;
}

export function twinsText(list) {
  return '[\n' + list.map((p) => '  ' + JSON.stringify(p)).join(',\n') + '\n]\n';
}

// { listed, differ: [{ path, why }], unlisted: [paths identical but not listed] }
export function checkTwins(root, i18nDir) {
  const listed = readTwins(i18nDir) || [];
  const differ = [];
  for (const p of listed) {
    const inA = existsSync(join(root, 'apps', APPS[0], p));
    const inB = existsSync(join(root, 'apps', APPS[1], p));
    if (!inA || !inB) differ.push({ path: p, why: `missing from apps/${!inA ? APPS[0] : APPS[1]}` });
    else if (!same(root, p)) differ.push({ path: p, why: 'differs between the apps' });
  }
  const set = new Set(listed);
  const unlisted = identicalFiles(root).filter((p) => !set.has(p));
  return { listed, differ, unlisted };
}

// The new list for --twins --write, or { refused } naming listed files that differ and are not allowed to go.
export function nextTwins(root, i18nDir, allow = []) {
  const r = checkTwins(root, i18nDir);
  const allowed = new Set(allow);
  const refused = r.differ.filter((d) => !allowed.has(d.path));
  if (refused.length) return { refused, ...r };
  const gone = new Set(r.differ.map((d) => d.path));
  const list = [...new Set([...r.listed.filter((p) => !gone.has(p)), ...r.unlisted])].sort();
  return { list, added: r.unlisted, removed: [...gone], refused: [], ...r };
}
