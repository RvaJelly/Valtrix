#!/usr/bin/env node
// The web app harness (DESIGN 12.1):
//
//   node e2e/run.mjs export                 build the apps for the harness (cached by the hash of their inputs)
//   node e2e/run.mjs smoke                  start, sign in, every tab, languages; both apps
//   node e2e/run.mjs sweep                  every screen x locales x widths, checked and recorded
//   node e2e/run.mjs english --base <sha>   the English of every screen against the base commit's: text, dialogs and
//                                           accessibility tree, and pixels unless the screen's words changed (bidi
//                                           marks left out) or a `pixels` entry names the screen
//   node e2e/run.mjs english --train [ids]  the English of every screen against snapshots/en, with those packages' changes
//                                           (no ids: those whose english-changes file changed since snapshots/en was committed)
//   node e2e/run.mjs english --write        writes snapshots/en (the conductor)
//   node e2e/run.mjs suite <name>           one suites/<name>.mjs
//   node e2e/run.mjs coverage               every route file has a screen state
//
// Options: --app coach|client (both when left out), --locale <l> (repeatable; en when left out), --width <px>
// (repeatable; 360, 390 and 1280 when left out), --screens <glob>, --shard <i>/<n>, --workers <n> (2 when left
// out), --twice (sweep: open every screen twice and compare), --id <package> (english: whose english-changes file;
// from the branch name worldwide-<id> when left out, and needed on a detached checkout), --verbose.
//
// Playwright's Chromium draws with fonts/fonts.conf only (FONTCONFIG_FILE). When e2e/tools/schema.mjs exists and a
// migration is newer than fake/schema.json, it runs first.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { coverage } from './lib/coverage.mjs';
import { english } from './lib/english.mjs';
import { exportApp } from './lib/export.mjs';
import { loadKnown } from './lib/harness.mjs';
import { APPS, E2E, OUT, REPO } from './lib/paths.mjs';

const COMMANDS = ['export', 'smoke', 'sweep', 'english', 'suite', 'coverage'];

export function parseArgs(argv) {
  const opts = { _: [], app: [], locale: [], width: [], workers: 2 };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const value = () => {
      const v = a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    const key = a.replace(/^--/, '').split('=')[0];
    if (!a.startsWith('--')) opts._.push(a);
    else if (key === 'app') opts.app.push(...value().split(','));
    else if (key === 'locale') opts.locale.push(...value().split(','));
    else if (key === 'width') opts.width.push(...value().split(',').map(Number));
    else if (key === 'workers') opts.workers = Number(value());
    else if (['screens', 'shard', 'base', 'id'].includes(key)) opts[key] = value();
    else if (key === 'train') {
      opts.train = [];
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) opts.train.push(...argv[++i].split(','));
    } else if (['twice', 'write', 'verbose', 'force'].includes(key)) opts[key] = true;
    else throw new Error(`Unknown option ${a}`);
  }
  for (const app of opts.app) if (!APPS.includes(app)) throw new Error(`--app is coach or client, not ${app}`);
  if (!Number.isInteger(opts.workers) || opts.workers < 1) throw new Error('--workers takes a whole number from 1');
  return opts;
}

// F2c's schema.json writer, when it exists and a migration is newer than the file it wrote.
function refreshSchema(log) {
  const tool = join(E2E, 'tools', 'schema.mjs');
  if (!existsSync(tool)) return;
  const schema = join(E2E, 'fake', 'schema.json');
  const dir = join(REPO, 'supabase', 'migrations');
  const newest = Math.max(0, ...readdirSync(dir).map((f) => statSync(join(dir, f)).mtimeMs));
  if (existsSync(schema) && statSync(schema).mtimeMs >= newest) return;
  log('fake/schema.json is older than the migrations: running e2e/tools/schema.mjs');
  const r = spawnSync(process.execPath, [tool], { stdio: 'inherit', cwd: REPO });
  if (r.status !== 0) throw new Error('e2e/tools/schema.mjs failed');
}

async function runSuite(file, h) {
  const mod = await import(pathToFileURL(file).href);
  const fn = mod.run ?? mod.default?.run ?? mod.default;
  if (typeof fn !== 'function') throw new Error(`${file} exports no run(h)`);
  return fn(h);
}

function summary(result, log) {
  for (const f of result.known ?? []) log(`  known: ${f.app} ${f.screen ?? ''} ${f.locale ?? ''} ${f.width ?? ''} ${f.check} ${f.element}`);
  for (const f of result.failures ?? []) {
    log(`  FAILED: ${[f.app, f.screen, f.locale, f.width].filter(Boolean).join(' ')} ${f.check} ${f.element}: ${f.detail}`);
  }
  if (result.out) log(`Report: ${join(result.out, 'report.html')}`);
  log(result.ok ? 'Passed.' : `Failed: ${(result.failures ?? []).length} failure(s).`);
}

export async function main(argv = process.argv.slice(2), log = (s) => console.log(s)) {
  const opts = parseArgs(argv);
  const [command, ...rest] = opts._;
  if (!COMMANDS.includes(command)) {
    throw new Error(`Usage: node e2e/run.mjs ${COMMANDS.join('|')} [options] (see the top of e2e/run.mjs)`);
  }
  const apps = opts.app.length ? opts.app : APPS;
  const h = {
    apps,
    locales: opts.locale.length ? opts.locale : ['en'],
    widths: opts.width.length ? opts.width : undefined,
    screens: opts.screens ?? null,
    shard: opts.shard ?? null,
    workers: opts.workers,
    twice: Boolean(opts.twice),
    verbose: Boolean(opts.verbose),
    out: OUT,
    known: loadKnown(),
    log,
  };
  if (command === 'coverage') {
    const r = coverage(apps);
    for (const line of r.lines) log(line);
    return r.ok;
  }
  if (command === 'export') {
    for (const app of apps) {
      const r = await exportApp(app, { force: Boolean(opts.force), log: opts.verbose ? (s) => process.stdout.write(s) : null });
      log(`${app}: ${r.dir}${r.cached ? ' (cached)' : ''}`);
    }
    return true;
  }
  refreshSchema(log);
  let result;
  if (command === 'smoke') result = await runSuite(join(E2E, 'suites', 'smoke.mjs'), h);
  else if (command === 'sweep') result = await runSuite(join(E2E, 'suites', 'sweep.mjs'), h);
  else if (command === 'suite') {
    const name = rest[0];
    if (!name || !/^[a-z0-9-]+$/.test(name)) throw new Error('Usage: node e2e/run.mjs suite <name>');
    const file = join(E2E, 'suites', `${name}.mjs`);
    if (!existsSync(file)) throw new Error(`No suite e2e/suites/${name}.mjs`);
    result = await runSuite(file, h);
  } else if (command === 'english') {
    result = await english({ ...h, base: opts.base, train: opts.train, write: Boolean(opts.write), id: opts.id });
  }
  summary(result, log);
  return result.ok;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main()
    .then((ok) => process.exit(ok ? 0 : 1))
    .catch((e) => {
      console.error(e.stack ?? e.message);
      process.exit(2);
    });
}
