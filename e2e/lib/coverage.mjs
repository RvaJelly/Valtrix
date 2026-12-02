// `run.mjs coverage` (DESIGN 12.1): every route file under apps/<app>/src/app (not a layout, not the owner centre,
// not +native-intent, not +html) has a screen state in e2e/screens/<app>/*.mjs, and every state names a route file
// that exists.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { E2E, REPO } from './paths.mjs';

const ROUTE = /\.(tsx|ts|jsx|js)$/;

export function routeFiles(app, repo = REPO) {
  const root = join(repo, 'apps', app, 'src', 'app');
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (name === 'owner') continue;
        walk(full);
      } else if (ROUTE.test(name) && !/^_layout\./.test(name) && !/^\+(native-intent|html|middleware)\./.test(name) && !/\.(test|d)\./.test(name)) {
        out.push(relative(root, full).split(sep).join('/'));
      }
    }
  };
  if (existsSync(root)) walk(root);
  return out;
}

// The `route` of every state in screens/<app>/*.mjs, read as text so a state file with an error still counts what
// it can (the sweep imports them for real).
export function stateRoutes(app, dir = join(E2E, 'screens', app)) {
  const routes = new Map();
  if (!existsSync(dir)) return routes;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()) {
    const text = readFileSync(join(dir, file), 'utf8');
    for (const m of text.matchAll(/\broute:\s*(['"`])([^'"`]+)\1/g)) {
      if (!routes.has(m[2])) routes.set(m[2], []);
      routes.get(m[2]).push(file);
    }
  }
  return routes;
}

export function coverage(apps, { repo = REPO } = {}) {
  const lines = [];
  let ok = true;
  for (const app of apps) {
    const files = routeFiles(app, repo);
    const states = stateRoutes(app);
    const missing = files.filter((f) => !states.has(f));
    const stale = [...states.keys()].filter((r) => !files.includes(r));
    lines.push(`${app}: ${files.length - missing.length} of ${files.length} routes have a screen state`);
    for (const f of files) {
      lines.push(states.has(f) ? `  covered: apps/${app}/src/app/${f} (${[...new Set(states.get(f))].join(', ')})` : `  no screen state: apps/${app}/src/app/${f}`);
    }
    for (const r of stale) lines.push(`  state for a route that is not there: ${r} (${states.get(r).join(', ')})`);
    if (missing.length || stale.length) ok = false;
  }
  lines.push(ok ? 'Covered.' : 'Not covered.');
  return { ok, lines };
}
