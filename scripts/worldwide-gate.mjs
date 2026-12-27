#!/usr/bin/env node
// The Release C gate (docs/worldwide/DESIGN.md 12.4, PLAN.md F2d): every check of the repository, in order,
// stopping at the first failure. A package's handover commit passes it (PLAN rules 10 to 12); every train merge
// passes it with --train. .github/workflows/worldwide-checks.yml runs the same script.
//
//   node scripts/worldwide-gate.mjs [--train] [--strict] [options]
//
//   1. Catalogues, data and the legal pin: node --test 'i18n/tests/**/*.test.*'; the i18n type check
//      (i18n/tsconfig.json); i18n/tools/check.mjs and --twins; literals.mjs --check; raises.mjs --check and
//      --check-map; build.mjs --site --store --native --check; cldr.mjs --check when i18n/node_modules exists;
//      the binding legal files against the commit in i18n/legal-pin.json (DESIGN 8.1).
//   2. Per app: npm run i18n, npx tsc --noEmit, npx expo lint, npm test, and the generated core compiled with the
//      app's hermesc (DESIGN 4.2). --train: npx expo export --platform android (the whole bundle through Hermes).
//   3. node --test scripts/tests; the legal tests and node scripts/legal/build.mjs --check with LEGAL_PRETTIER;
//      npm test --prefix site (--train: node site/tests/e2e.mjs); build.mjs --functions and the function tests;
//      node store/check.mjs.
//   4. node supabase/tests/run.mjs; node e2e/tools/schema.mjs (writes e2e/fake/schema.json); node --test
//      'e2e/tests/**/*.test.mjs'; node e2e/tools/contract.mjs; node e2e/tools/presses.mjs --check (every press in
//      e2e/screens/** by test id).
//   5. node e2e/run.mjs smoke for both apps in en, en-XA and ar-XB; every e2e/suites/*.mjs other than smoke and
//      sweep through run.mjs suite; node e2e/run.mjs coverage. --train: node e2e/run.mjs english --train, and the
//      sweep of every screen in en, en-XA and ar-XB at three widths, in shards.
//
// A check whose tool has not landed yet (its package is in a later wave) is skipped and printed as
// "skipped: <check> (<why>)"; --strict fails on any such skip before running anything. A check the design runs
// only when something is installed (cldr.mjs --check without i18n/node_modules) is "not run", which --strict
// accepts.
//
// Options:
//   --train            add the train checks (Android exports, the site's browser suite, english --train, the sweep)
//   --strict           fail when any check is skipped because its package has not landed
//   --workers <n>      test files run at once by node --test, and screens at once in the e2e runs
//   --shards <n>       the train sweep in n shards, one after another (4 when left out)
//   --shard <i>/<n>    only shard i of n of the train sweep (to split it across machines)
//   --ids <a,b,...>    packages whose docs/worldwide/english-changes files english --train reads
//   --only <check>     only these checks (repeatable): a check's name as --list prints it, an app (coach, client)
//                      or a step number (1 to 5)
//   --list             print every check with what would run or be skipped, and stop
//
// The legal step needs the pinned commit in this clone (a shallow clone lacks it; the workflow fetches every
// commit). LEGAL_PRETTIER is taken from the environment, else e2e/node_modules, else a prettier 3.8.1 on the PATH;
// without one, the legal tests fetch prettier 3.8.1 with npx. Exit code: 0 passed, 1 failed, 2 wrong usage.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const APPS = ['coach', 'client'];
export const PSEUDO = ['en-XA', 'ar-XB'];
// The binding legal files (DESIGN 8.1). They live here, not in i18n/legal-pin.json, so moving the pin can never
// narrow what it holds.
export const LEGAL_PATHS = [
  'apps/*/src/components/legal/legal-content.ts',
  'scripts/legal/content',
  'scripts/legal/history',
  'scripts/legal/out',
];
const LEGAL_PIN = 'i18n/legal-pin.json';
const PRETTIER_VERSION = '3.8.1'; // scripts/legal/lib/typescript.mjs PRETTIER_VERSION
const MIN_NODE = [22, 18]; // type stripping on by default (DESIGN 1.1)
const WIN = process.platform === 'win32';
const GITHUB = process.env.GITHUB_ACTIONS === 'true';

// ---------------------------------------------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------------------------------------------

export class UsageError extends Error {}

export function parseArgs(argv) {
  const opts = { train: false, strict: false, list: false, help: false, workers: null, shards: 4, shard: null, ids: [], only: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const [key, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v === '') throw new UsageError(`${key} needs a value`);
      return v;
    };
    const whole = (v, name) => {
      if (!/^[1-9]\d*$/.test(v)) throw new UsageError(`${name} takes a whole number from 1, not ${v}`);
      return Number(v);
    };
    if (key === '--train') opts.train = true;
    else if (key === '--strict') opts.strict = true;
    else if (key === '--list') opts.list = true;
    else if (key === '--help' || key === '-h') opts.help = true;
    else if (key === '--workers') opts.workers = whole(value(), '--workers');
    else if (key === '--shards') opts.shards = whole(value(), '--shards');
    else if (key === '--shard') {
      const v = value();
      const m = /^([1-9]\d*)\/([1-9]\d*)$/.exec(v);
      if (!m || Number(m[1]) > Number(m[2])) throw new UsageError(`--shard takes i/n with i from 1 to n, as 1/4, not ${v}`);
      opts.shard = { i: Number(m[1]), n: Number(m[2]) };
    } else if (key === '--ids') {
      const ids = value().split(',').map((s) => s.trim()).filter(Boolean);
      for (const id of ids) if (!/^[a-z0-9][a-z0-9.-]*$/.test(id)) throw new UsageError(`--ids takes package ids such as f1a,x2, not ${id}`);
      opts.ids.push(...ids);
    } else if (key === '--only') opts.only.push(...value().split(',').map((s) => s.trim()).filter(Boolean));
    else throw new UsageError(`Unknown option ${arg} (node scripts/worldwide-gate.mjs --help)`);
  }
  if (opts.shard && !opts.train) throw new UsageError('--shard splits the train sweep: use it with --train');
  if (opts.ids.length && !opts.train) throw new UsageError('--ids is for english --train: use it with --train');
  return opts;
}

// ---------------------------------------------------------------------------------------------------------------
// The repository as it is now
// ---------------------------------------------------------------------------------------------------------------

const has = (path, root = REPO) => existsSync(join(root, path));

function readJson(path, root = REPO) {
  return JSON.parse(readFileSync(join(root, path), 'utf8'));
}

function scripts(app, root = REPO) {
  try {
    return readJson(`apps/${app}/package.json`, root).scripts ?? {};
  } catch {
    return {};
  }
}

// Files under `dir` (relative to root) whose relative path matches `re`, not inside node_modules.
export function findFiles(dir, re, root = REPO) {
  const out = [];
  const walk = (rel) => {
    let entries;
    try {
      entries = readdirSync(join(root, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const p = posix.join(rel, e.name);
      if (e.isDirectory()) walk(p);
      else if (re.test(p)) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

// The e2e suites the gate runs through run.mjs suite: every e2e/suites/*.mjs but smoke and sweep, which have
// their own commands.
export function suites(root = REPO) {
  if (!has('e2e/suites', root)) return [];
  return readdirSync(join(root, 'e2e/suites'))
    .filter((f) => /^[a-z0-9-]+\.mjs$/.test(f))
    .map((f) => f.slice(0, -4))
    .filter((n) => n !== 'smoke' && n !== 'sweep')
    .sort();
}

// The Hermes compiler React Native ships with an app (DESIGN 4.2).
export function hermescPath(app, root = REPO) {
  const dir = { linux: 'linux64-bin', darwin: 'osx-bin', win32: 'win64-bin' }[process.platform];
  if (!dir) return null;
  return join(root, 'apps', app, 'node_modules', 'hermes-compiler', 'hermesc', dir, WIN ? 'hermesc.exe' : 'hermesc');
}

// A prettier 3.8.1 for the legal tests (tooling.md section 5): the environment's, e2e's pinned one, or one on the
// PATH. null means none was found; the legal code then fetches it with npx.
export function findPrettier(env = process.env, root = REPO) {
  if (env.LEGAL_PRETTIER) return { path: env.LEGAL_PRETTIER, from: 'LEGAL_PRETTIER' };
  const local = join(root, 'e2e', 'node_modules', '.bin', WIN ? 'prettier.cmd' : 'prettier');
  if (existsSync(local)) return { path: local, from: 'e2e/node_modules' };
  const r = spawnSync(WIN ? 'prettier.cmd' : 'prettier', ['--version'], { encoding: 'utf8', shell: WIN, env });
  if (r.status === 0 && r.stdout.trim() === PRETTIER_VERSION) {
    const which = spawnSync(WIN ? 'where' : 'which', ['prettier'], { encoding: 'utf8', env });
    const path = which.status === 0 ? which.stdout.split(/\r?\n/)[0].trim() : '';
    if (path) return { path, from: 'the PATH' };
  }
  return null;
}

// Playwright for site/tests/e2e.mjs: PLAYWRIGHT from the environment, else e2e's pinned copy, else whatever
// require('playwright') finds (NODE_PATH in this container).
function findPlaywright(env = process.env, root = REPO) {
  if (env.PLAYWRIGHT) return env.PLAYWRIGHT;
  const local = join(root, 'e2e', 'node_modules', 'playwright');
  if (existsSync(join(local, 'package.json'))) return local;
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------------------------------------------

// A check: { id, step, label, owner?, train?, apps?, state: 'run' | 'skip' | 'off', why?, requires?, cmd?, cwd?,
// env?, fn? }. `cmd` is [program, ...args]; `fn` runs in this process and throws to fail.
const node = (...args) => ({ cmd: ['node', ...args] });

const STEP_TITLES = {
  1: 'Catalogues, data and the legal pin',
  2: 'Apps: language build, types, lint, unit tests and Hermes',
  3: 'Scripts, legal texts, website, server functions and store',
  4: 'Database and the fake held to it',
  5: 'Web apps in the harness',
};

export function plan(opts, root = REPO) {
  const checks = [];
  const add = (step, check) => checks.push({ step, state: 'run', ...check });
  // A check whose tool comes from a later package: run when `present`, else skipped naming that package.
  const tool = (step, present, owner, missing, check) =>
    add(step, present ? { owner, ...check } : { owner, ...check, state: 'skip', why: `${missing} is not there yet: ${owner}` });
  const testConcurrency = opts.workers ? [`--test-concurrency=${opts.workers}`] : [];
  const e2eWorkers = opts.workers ? ['--workers', String(opts.workers)] : [];
  const languages = (app) => Boolean(scripts(app, root).i18n);
  const allLanguages = APPS.every(languages);

  // Step 1.
  tool(1, findFiles('i18n/tests', /\.test\.[^/]+$/, root).length > 0, 'F1a, F1b, F1c', 'i18n/tests/**/*.test.*', {
    id: 'i18n-tests',
    label: "node --test 'i18n/tests/**/*.test.*'",
    ...node('--test', ...testConcurrency, 'i18n/tests/**/*.test.*'),
    requires: ['apps/coach/node_modules'],
  });
  tool(1, has('i18n/tsconfig.json', root), 'P0', 'i18n/tsconfig.json', {
    id: 'i18n-types',
    label: 'node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json',
    ...node('apps/coach/node_modules/typescript/bin/tsc', '-p', 'i18n/tsconfig.json'),
    requires: ['apps/coach/node_modules'],
  });
  const check = has('i18n/tools/check.mjs', root);
  tool(1, check, 'F1a', 'i18n/tools/check.mjs', { id: 'check', label: 'node i18n/tools/check.mjs', ...node('i18n/tools/check.mjs') });
  tool(1, check, 'F1a', 'i18n/tools/check.mjs', { id: 'twins', label: 'node i18n/tools/check.mjs --twins', ...node('i18n/tools/check.mjs', '--twins') });
  tool(1, has('i18n/tools/literals.mjs', root), 'F1c', 'i18n/tools/literals.mjs', {
    id: 'literals',
    label: 'node i18n/tools/literals.mjs --check',
    ...node('i18n/tools/literals.mjs', '--check'),
    requires: ['apps/coach/node_modules'],
  });
  const raises = has('i18n/tools/raises.mjs', root);
  tool(1, raises, 'F3', 'i18n/tools/raises.mjs', { id: 'raises', label: 'node i18n/tools/raises.mjs --check', ...node('i18n/tools/raises.mjs', '--check') });
  tool(1, raises, 'F3', 'i18n/tools/raises.mjs', {
    id: 'raises-map',
    label: 'node i18n/tools/raises.mjs --check-map',
    ...node('i18n/tools/raises.mjs', '--check-map'),
  });
  const build = has('i18n/tools/build.mjs', root);
  tool(1, build, 'F1a', 'i18n/tools/build.mjs', {
    id: 'targets',
    label: 'node i18n/tools/build.mjs --site --store --native --check',
    ...node('i18n/tools/build.mjs', '--site', '--store', '--native', '--check'),
  });
  // build.mjs itself prints "skipped: <target>" for a target W1 has not written. W1 lands in Train 1, beside the
  // first packages that run --strict, so a missing target is listed as not run, which --strict accepts.
  if (build) {
    for (const target of ['site', 'store', 'native']) {
      const file = `i18n/tools/lib/targets/${target}.mjs`;
      if (!has(file, root)) {
        add(1, { id: `targets-${target}`, label: `build.mjs --${target} --check`, owner: 'W1', state: 'off', why: `build.mjs skips it until W1 writes ${file}` });
      }
    }
  }
  const cldr = has('i18n/tools/cldr.mjs', root);
  if (cldr && !has('i18n/node_modules', root)) {
    add(1, {
      id: 'cldr',
      label: 'node i18n/tools/cldr.mjs --check',
      owner: 'F1b',
      state: 'off',
      why: 'runs only when i18n/node_modules exists (npm ci --prefix i18n)',
    });
  } else {
    tool(1, cldr, 'F1b', 'i18n/tools/cldr.mjs', { id: 'cldr', label: 'node i18n/tools/cldr.mjs --check', ...node('i18n/tools/cldr.mjs', '--check') });
  }
  add(1, { id: 'legal-pin', label: `the binding legal files against ${LEGAL_PIN}`, owner: 'F2d', fn: (ctx) => legalPin(ctx, root) });

  // Step 2, per app.
  for (const app of APPS) {
    const dir = `apps/${app}`;
    const requires = [`${dir}/node_modules`];
    tool(2, languages(app), 'F4', `the "i18n" script in ${dir}/package.json`, {
      id: `${app}-i18n`,
      apps: [app],
      label: `npm run i18n in ${dir}`,
      cmd: ['npm', 'run', 'i18n'],
      cwd: dir,
      requires,
    });
    add(2, { id: `${app}-tsc`, apps: [app], label: `npx tsc --noEmit in ${dir}`, cmd: ['npx', '--no', 'tsc', '--noEmit'], cwd: dir, requires });
    add(2, { id: `${app}-lint`, apps: [app], label: `npx expo lint in ${dir}`, cmd: ['npx', '--no', 'expo', 'lint'], cwd: dir, requires });
    tool(2, Boolean(scripts(app, root).test), 'F4', `the "test" script in ${dir}/package.json`, {
      id: `${app}-test`,
      apps: [app],
      label: `npm test in ${dir}`,
      cmd: ['npm', 'test'],
      cwd: dir,
      requires,
    });
    tool(2, languages(app), 'F4', `the "i18n" script in ${dir}/package.json`, {
      id: `${app}-hermesc`,
      apps: [app],
      label: `hermesc on ${dir}/src/i18n/generated/core`,
      requires,
      fn: (ctx) => hermesCore(app, ctx, root),
    });
    if (opts.train) {
      add(2, {
        id: `${app}-android`,
        apps: [app],
        train: true,
        label: `npx expo export --platform android in ${dir}`,
        requires,
        fn: (ctx) => androidExport(app, ctx, root),
      });
    }
  }

  // Step 3.
  add(3, {
    id: 'scripts-tests',
    label: "node --test 'scripts/tests/*.test.mjs'",
    ...node('--test', ...testConcurrency, 'scripts/tests/*.test.mjs'),
    requires: ['apps/coach/node_modules', 'apps/client/node_modules'],
  });
  add(3, {
    id: 'legal-tests',
    label: "node --test 'scripts/legal/tests/*.test.mjs' (LEGAL_PRETTIER)",
    ...node('--test', ...testConcurrency, 'scripts/legal/tests/*.test.mjs'),
    prettier: true,
  });
  add(3, { id: 'legal-build', label: 'node scripts/legal/build.mjs --check (LEGAL_PRETTIER)', ...node('scripts/legal/build.mjs', '--check'), prettier: true });
  add(3, {
    id: 'site-tests',
    label: 'npm test --prefix site',
    cmd: ['npm', 'test', '--prefix', 'site'],
    requires: ['site/node_modules', 'apps/coach/node_modules', 'apps/client/node_modules'],
  });
  if (opts.train) {
    add(3, { id: 'site-e2e', train: true, label: 'node site/tests/e2e.mjs', ...node('site/tests/e2e.mjs'), requires: ['site/node_modules'], playwright: true });
  }
  tool(3, build, 'F1a', 'i18n/tools/build.mjs', {
    id: 'functions-build',
    label: 'node i18n/tools/build.mjs --functions',
    ...node('i18n/tools/build.mjs', '--functions'),
  });
  add(3, {
    id: 'functions-tests',
    label: "node --test --experimental-strip-types --no-warnings 'supabase/functions/**/*.test.ts'",
    ...node('--test', ...testConcurrency, '--experimental-strip-types', '--no-warnings', 'supabase/functions/**/*.test.ts'),
  });
  add(3, { id: 'store-check', label: 'node store/check.mjs', ...node('store/check.mjs') });

  // Step 4.
  tool(4, has('supabase/tests/run.mjs', root), 'F2b', 'supabase/tests/run.mjs', { id: 'database', label: 'node supabase/tests/run.mjs', ...node('supabase/tests/run.mjs') });
  const schema = has('e2e/tools/schema.mjs', root);
  tool(4, schema, 'F2c', 'e2e/tools/schema.mjs', { id: 'schema', label: 'node e2e/tools/schema.mjs', ...node('e2e/tools/schema.mjs') });
  tool(4, findFiles('e2e/tests', /\.test\.mjs$/, root).length > 0, 'F2a', 'e2e/tests/**/*.test.mjs', {
    id: 'e2e-tests',
    label: "node --test 'e2e/tests/**/*.test.mjs'",
    ...node('--test', ...testConcurrency, 'e2e/tests/**/*.test.mjs'),
  });
  tool(4, has('e2e/tools/contract.mjs', root), 'F2c', 'e2e/tools/contract.mjs', { id: 'contract', label: 'node e2e/tools/contract.mjs', ...node('e2e/tools/contract.mjs') });
  tool(4, has('e2e/tools/presses.mjs', root), 'F2c', 'e2e/tools/presses.mjs', { id: 'presses', label: 'node e2e/tools/presses.mjs --check', ...node('e2e/tools/presses.mjs', '--check') });

  // Step 5. The pseudo-locales need the apps' languages (F4); until then the harness runs English only.
  const harness = has('e2e/run.mjs', root);
  for (const app of APPS) {
    const locales = languages(app) ? ['en', ...PSEUDO] : ['en'];
    tool(5, harness, 'F2a', 'e2e/run.mjs', {
      id: `${app}-smoke`,
      apps: [app],
      label: `node e2e/run.mjs smoke --app ${app} ${locales.map((l) => `--locale ${l}`).join(' ')}`,
      ...node('e2e/run.mjs', 'smoke', '--app', app, ...locales.flatMap((l) => ['--locale', l]), ...e2eWorkers),
      requires: [`apps/${app}/node_modules`],
    });
    if (harness && !languages(app)) {
      add(5, {
        id: `${app}-smoke-pseudo`,
        apps: [app],
        label: `node e2e/run.mjs smoke --app ${app} in ${PSEUDO.join(' and ')}`,
        owner: 'F4',
        state: 'skip',
        why: `the pseudo-locales need the "i18n" script in apps/${app}/package.json: F4`,
      });
    }
  }
  const gateLocales = allLanguages ? ['en', ...PSEUDO] : ['en'];
  for (const name of suites(root)) {
    add(5, {
      id: `suite-${name}`,
      label: `node e2e/run.mjs suite ${name} ${gateLocales.map((l) => `--locale ${l}`).join(' ')}`,
      ...node('e2e/run.mjs', 'suite', name, ...gateLocales.flatMap((l) => ['--locale', l]), ...e2eWorkers),
      requires: APPS.map((a) => `apps/${a}/node_modules`),
    });
  }
  tool(5, harness, 'F2a', 'e2e/run.mjs', { id: 'coverage', label: 'node e2e/run.mjs coverage', ...node('e2e/run.mjs', 'coverage') });
  if (opts.train) {
    const ids = opts.ids.length ? ['--train', ...opts.ids] : ['--train'];
    const snapshots = has('e2e/snapshots/en', root) && findFiles('e2e/snapshots/en', /\.json$/, root).length > 0;
    const english = {
      id: 'english',
      train: true,
      label: `node e2e/run.mjs english ${ids.join(' ')}`,
      ...node('e2e/run.mjs', 'english', ...ids, ...e2eWorkers),
      requires: APPS.map((a) => `apps/${a}/node_modules`),
    };
    if (!harness) tool(5, false, 'F2a', 'e2e/run.mjs', english);
    else if (!snapshots) add(5, { ...english, owner: 'the conductor', state: 'skip', why: 'no e2e/snapshots/en yet: the conductor writes them with english --write' });
    else add(5, english);
    const shards = !harness ? [{ i: 1, n: 1 }] : opts.shard ? [opts.shard] : Array.from({ length: opts.shards }, (_, k) => ({ i: k + 1, n: opts.shards }));
    for (const s of shards) {
      const shard = s.n > 1 ? ['--shard', `${s.i}/${s.n}`] : [];
      const sweep = {
        id: s.n > 1 ? `sweep-${s.i}of${s.n}` : 'sweep',
        train: true,
        label: `node e2e/run.mjs sweep ${gateLocales.map((l) => `--locale ${l}`).join(' ')}${shard.length ? ` ${shard.join(' ')}` : ''}`,
        ...node('e2e/run.mjs', 'sweep', ...gateLocales.flatMap((l) => ['--locale', l]), ...shard, ...e2eWorkers),
        requires: APPS.map((a) => `apps/${a}/node_modules`),
        shard: s,
      };
      tool(5, harness, 'F2a', 'e2e/run.mjs', sweep);
    }
    if (harness && !allLanguages) {
      add(5, {
        id: 'sweep-pseudo',
        train: true,
        label: `node e2e/run.mjs sweep in ${PSEUDO.join(' and ')}`,
        owner: 'F4',
        state: 'skip',
        why: 'the pseudo-locales need the "i18n" script in both apps: F4',
      });
    }
  }
  return checks;
}

// --only: check names, apps or step numbers.
export function select(checks, only) {
  if (!only.length) return checks;
  const known = new Set([...checks.map((c) => c.id), ...APPS, '1', '2', '3', '4', '5']);
  for (const o of only) if (!known.has(o)) throw new UsageError(`--only ${o}: no such check (node scripts/worldwide-gate.mjs --list)`);
  return checks.filter((c) => only.some((o) => o === c.id || o === String(c.step) || (APPS.includes(o) && c.apps?.includes(o))));
}

// ---------------------------------------------------------------------------------------------------------------
// The legal pin (DESIGN 8.1)
// ---------------------------------------------------------------------------------------------------------------

function git(args, root = REPO) {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

export function readPin(root = REPO) {
  if (!has(LEGAL_PIN, root)) throw new Error(`${LEGAL_PIN} is missing`);
  let pin;
  try {
    pin = readJson(LEGAL_PIN, root);
  } catch (e) {
    throw new Error(`${LEGAL_PIN} is not JSON: ${e.message}`);
  }
  if (!pin || typeof pin.commit !== 'string' || !/^[0-9a-f]{40}$/.test(pin.commit)) {
    throw new Error(`${LEGAL_PIN} must name a commit as { "commit": "<40 hex digits>" }`);
  }
  return pin.commit;
}

// The binding legal files must equal the pinned commit: no change committed, staged or in the working tree, and no
// new file in their folders.
export function legalPin(ctx, root = REPO) {
  const sha = readPin(root);
  const inRepo = git(['rev-parse', '--is-inside-work-tree'], root);
  if (inRepo.status !== 0) throw new Error('the legal step compares with a commit, so it needs the git checkout');
  if (git(['cat-file', '-e', `${sha}^{commit}`], root).status !== 0) {
    throw new Error(
      `the pinned commit ${sha} is not in this clone. A shallow clone lacks it: fetch it (git fetch origin ${sha}) ` +
        'or clone with the whole history',
    );
  }
  ctx.log(`git diff --exit-code ${sha.slice(0, 12)} -- ${LEGAL_PATHS.join(' ')}`);
  const diff = git(['diff', '--exit-code', '--stat=200', sha, '--', ...LEGAL_PATHS], root);
  if (diff.status !== 0 && diff.status !== 1) throw new Error(`git diff failed: ${(diff.stderr || diff.stdout).trim()}`);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '--', ...LEGAL_PATHS], root);
  if (untracked.status !== 0) throw new Error(`git ls-files failed: ${(untracked.stderr || untracked.stdout).trim()}`);
  const added = untracked.stdout.split('\n').filter(Boolean);
  if (diff.status === 0 && added.length === 0) {
    ctx.log(`The binding legal files equal ${sha.slice(0, 12)}.`);
    return;
  }
  if (diff.stdout.trim()) ctx.log(diff.stdout.trimEnd());
  for (const f of added) ctx.log(` ${f} (new, not committed)`);
  throw new Error(
    `the binding legal files differ from the pinned commit ${sha.slice(0, 12)} (${LEGAL_PIN}). Release C changes ` +
      "them only in the conductor's reviewed legal commits (DESIGN 8.1); a legal change moves the pin, in the same " +
      'reviewed commit for a new version and in the commit after it otherwise, and only the conductor moves it',
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The generated core through hermesc (DESIGN 4.2)
// ---------------------------------------------------------------------------------------------------------------

// Every module of the app's generated core/, and the data/ files they import, as one script in which each module
// is a function, the way Metro bundles them, so hermesc (which has no module loader) sees every line as written,
// with only the TypeScript removed and import/export turned into require/exports. Imports outside generated
// core/ and data/ fail (DESIGN 1.1: the core imports nothing else).
export function coreScript(generated, ts) {
  const modules = new Map(); // id (path relative to generated/, posix) -> source
  const edges = new Map(); // `${id}\n${spec}` -> id
  const problems = [];
  const resolveSpec = (from, spec) => {
    if (!spec.startsWith('.')) return { error: `imports "${spec}", a package` };
    const base = posix.normalize(posix.join(posix.dirname(from), spec));
    if (base.startsWith('..')) return { error: `imports "${spec}", outside the generated folder` };
    const top = base.split('/')[0];
    if (top !== 'core' && top !== 'data') return { error: `imports "${spec}", outside generated core/ and data/` };
    for (const candidate of [base, `${base}.ts`, `${base}.json`, `${base}.js`, `${base}/index.ts`]) {
      const file = join(generated, candidate);
      if (existsSync(file) && statSync(file).isFile()) return { id: candidate };
    }
    return { error: `imports "${spec}", which is not there` };
  };
  const queue = findFiles('core', /\.ts$/, generated).filter((p) => !p.endsWith('.d.ts'));
  if (!queue.length) throw new Error('the generated core/ has no .ts file');
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift();
    const text = readFileSync(join(generated, id), 'utf8');
    if (id.endsWith('.json')) {
      JSON.parse(text);
      modules.set(id, `module.exports = ${text.trim()};`);
      continue;
    }
    const out = ts.transpileModule(text, {
      fileName: id,
      reportDiagnostics: true,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ESNext,
        esModuleInterop: true,
        isolatedModules: true,
        verbatimModuleSyntax: false,
        sourceMap: false,
        inlineSourceMap: false,
        removeComments: false,
      },
    });
    for (const d of out.diagnostics ?? []) {
      const message = ts.flattenDiagnosticMessageText(d.messageText, ' ');
      if (d.category === ts.DiagnosticCategory.Error) problems.push(`${id}: ${message}`);
    }
    for (const m of out.outputText.matchAll(/\brequire\(\s*(["'])([^"']+)\1\s*\)/g)) {
      const r = resolveSpec(id, m[2]);
      if (r.error) {
        problems.push(`${id} ${r.error}`);
        continue;
      }
      edges.set(`${id}\n${m[2]}`, r.id);
      if (!seen.has(r.id)) {
        seen.add(r.id);
        queue.push(r.id);
      }
    }
    if (/\bimport\.meta\b/.test(out.outputText)) problems.push(`${id} uses import.meta, which Metro and Hermes do not have`);
    modules.set(id, out.outputText);
  }
  if (problems.length) throw new Error(`the generated core does not bundle:\n  ${problems.join('\n  ')}`);
  const lines = [
    '// Made by scripts/worldwide-gate.mjs for hermesc: the generated core and the data it imports, one function per module.',
    '(function () {',
    '  var defs = Object.create(null);',
    '  var links = Object.create(null);',
    '  var cache = Object.create(null);',
    '  function load(id) {',
    '    if (cache[id]) return cache[id].exports;',
    '    var module = { exports: {} };',
    '    cache[id] = module;',
    "    defs[id](function (spec) { return load(links[id + '\\n' + spec]); }, module, module.exports);",
    '    return module.exports;',
    '  }',
  ];
  // Where each module's code sits in the script (1-based lines), to name the module in hermesc's messages.
  const where = [];
  let count = lines.length;
  for (const [id, code] of modules) {
    const body = code.replace(/\n+$/, '');
    lines.push(`  defs[${JSON.stringify(id)}] = function (require, module, exports) {`, body, '  };');
    const first = count + 2;
    count += 2 + body.split('\n').length;
    where.push({ id, first, last: count - 1 });
  }
  for (const [key, id] of edges) lines.push(`  links[${JSON.stringify(key)}] = ${JSON.stringify(id)};`);
  for (const id of modules.keys()) if (id.startsWith('core/')) lines.push(`  load(${JSON.stringify(id)});`);
  lines.push('})();', '');
  return { script: lines.join('\n'), modules: [...modules.keys()], where };
}

// "<script>:<line>:<col>" in hermesc's output, written as the module and its line in the JavaScript made from it.
export function locate(text, script, where, prefix) {
  return text.split(`${script}:`).map((part, k) => {
    if (k === 0) return part;
    const m = /^(\d+):(\d+)/.exec(part);
    if (!m) return `${script}:${part}`;
    const line = Number(m[1]);
    const w = where.find((x) => line >= x.first && line <= x.last);
    const at = w ? `${prefix}/${w.id}, line ${line - w.first + 1}:${m[2]} of its JavaScript` : `the bundled core, line ${line}:${m[2]}`;
    return `${at}${part.slice(m[0].length)}`;
  }).join('');
}

function hermesCore(app, ctx, root = REPO) {
  const generated = join(root, 'apps', app, 'src', 'i18n', 'generated');
  if (!existsSync(join(generated, 'core'))) {
    throw new Error(`apps/${app}/src/i18n/generated/core is not there after npm run i18n (i18n/tools/build.mjs --app ${app})`);
  }
  const hermesc = hermescPath(app, root);
  if (!hermesc || !existsSync(hermesc)) throw new Error(`no hermesc for this platform in apps/${app}/node_modules/hermes-compiler`);
  const ts = createRequire(join(root, 'apps', app, 'package.json'))('typescript');
  const { script, modules, where } = coreScript(generated, ts);
  const dir = mkdtempSync(join(tmpdir(), `voltrix-gate-hermes-${app}-`));
  try {
    const js = join(dir, 'core.js');
    writeFileSync(js, script);
    ctx.log(`hermesc -emit-binary over ${modules.length} modules: ${modules.join(', ')}`);
    const r = spawnSync(hermesc, ['-emit-binary', '-out', join(dir, 'core.hbc'), js], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const output = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
    if (output) ctx.log(locate(output, js, where, `apps/${app}/src/i18n/generated`));
    if (r.error) throw new Error(`hermesc did not run: ${r.error.message}`);
    if (r.status !== 0) throw new Error(`hermesc refused the generated core (exit ${r.status ?? r.signal})`);
    ctx.log(`Compiled: ${statSync(join(dir, 'core.hbc')).size} bytes of Hermes bytecode.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The Android export (--train): the whole bundle through Metro and Hermes, into a folder removed after.
// ---------------------------------------------------------------------------------------------------------------

function androidExport(app, ctx, root = REPO) {
  const dir = mkdtempSync(join(tmpdir(), `voltrix-gate-android-${app}-`));
  try {
    const status = runCommand(['npx', '--no', 'expo', 'export', '--platform', 'android', '--output-dir', dir], {
      cwd: join(root, 'apps', app),
      env: ctx.env,
    });
    if (status !== 0) throw new Error(`npx expo export --platform android failed in apps/${app}`);
    const bundles = findFiles('_expo', /\.hbc$/, dir);
    if (!bundles.length) throw new Error('the Android export made no Hermes bytecode (.hbc)');
    ctx.log(`Hermes bytecode: ${bundles.map((b) => `${b} (${statSync(join(dir, b)).size} bytes)`).join(', ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Running
// ---------------------------------------------------------------------------------------------------------------

// Runs a command with the gate's output; returns its exit status (a number, never null).
function runCommand(cmd, { cwd = REPO, env = process.env } = {}) {
  const [program, ...args] = cmd;
  const exe = program === 'node' ? process.execPath : program;
  const r = spawnSync(exe, args, { cwd, env, stdio: ['ignore', 'inherit', 'inherit'], shell: WIN && program !== 'node' });
  if (r.error) {
    console.log(`  could not start ${program}: ${r.error.message}`);
    return 127;
  }
  if (r.status === null) {
    console.log(`  ${program} stopped by ${r.signal}`);
    return 128;
  }
  return r.status;
}

export function duration(ms) {
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`;
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}

function versionAtLeast(version, [major, minor]) {
  const [a, b] = version.replace(/^v/, '').split('.').map(Number);
  return a > major || (a === major && b >= minor);
}

function head(root = REPO) {
  const sha = git(['rev-parse', 'HEAD'], root);
  if (sha.status !== 0) return 'not a git checkout';
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], root).stdout.trim();
  const dirty = git(['status', '--porcelain', '--untracked-files=no'], root).stdout.split('\n').filter(Boolean).length;
  return `${sha.stdout.trim().slice(0, 12)} on ${branch}${dirty ? `, ${dirty} tracked file(s) changed and not committed` : ''}`;
}

const say = (line = '') => console.log(line);
const ghEscape = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

function summaryTable(results, opts, total, ok) {
  const rows = results.map((r) => `| ${r.check.step} | ${r.check.label.replace(/\|/g, '\\|')} | ${r.result}${r.why ? `: ${r.why.replace(/\|/g, '\\|')}` : ''} | ${r.ms === null ? '' : duration(r.ms)} |`);
  return [
    `### Worldwide gate${opts.train ? ' --train' : ''}${opts.strict ? ' --strict' : ''}: ${ok ? 'passed' : 'failed'} in ${duration(total)}`,
    '',
    '| Step | Check | Result | Time |',
    '|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}

export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(e.message);
    return 2;
  }
  if (opts.help) {
    const text = readFileSync(fileURLToPath(import.meta.url), 'utf8');
    const top = text.split('\n').slice(1).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, ''));
    console.log(top.join('\n'));
    return 0;
  }
  let checks;
  try {
    checks = select(plan(opts), opts.only);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(e.message);
    return 2;
  }

  const nvmrc = has('.nvmrc') ? readFileSync(join(REPO, '.nvmrc'), 'utf8').trim() : null;
  say(`Worldwide gate${opts.train ? ' --train' : ''}${opts.strict ? ' --strict' : ''} (docs/worldwide/DESIGN.md 12.4)`);
  say(`Commit ${head()}`);
  say(`Node ${process.version}${nvmrc ? ` (.nvmrc: ${nvmrc})` : ''}, ICU ${process.versions.icu}, CLDR ${process.versions.cldr ?? 'unknown'}`);
  if (!versionAtLeast(process.version, MIN_NODE)) {
    say(`failed: the gate needs Node ${MIN_NODE.join('.')} or newer (it runs TypeScript with type stripping); use the Node of .nvmrc`);
    return 1;
  }
  if (nvmrc && process.version !== `v${nvmrc}`) {
    say(`note: this is not the Node of .nvmrc (${nvmrc}); the CLDR and plural tests compare with Node's ICU and expect it`);
  }

  if (opts.list) {
    const width = Math.max(...checks.map((c) => c.id.length));
    for (const step of [1, 2, 3, 4, 5]) {
      const mine = checks.filter((c) => c.step === step);
      if (!mine.length) continue;
      say('');
      say(`Step ${step}. ${STEP_TITLES[step]}`);
      for (const c of mine) {
        const state = c.state === 'run' ? 'run    ' : c.state === 'skip' ? 'skipped' : 'not run';
        say(`  ${state}  ${c.id.padEnd(width)}  ${c.label}${c.why ? ` (${c.why})` : ''}`);
      }
    }
    const skips = checks.filter((c) => c.state === 'skip').length;
    say('');
    say(`${checks.length} checks: ${checks.filter((c) => c.state === 'run').length} run, ${skips} skipped, ${checks.filter((c) => c.state === 'off').length} not run.`);
    return 0;
  }

  // --strict: every skip is a failure, found before anything runs.
  const skips = checks.filter((c) => c.state === 'skip');
  if (opts.strict && skips.length) {
    say('');
    for (const c of skips) say(`failed (--strict): skipped: ${c.label} (${c.why})`);
    say('');
    say(`Gate failed: --strict, and ${skips.length} check(s) would be skipped because their package has not landed.`);
    if (GITHUB) say(`::error title=Worldwide gate::--strict: ${skips.length} check(s) skipped because their package has not landed`);
    if (process.env.GITHUB_STEP_SUMMARY) {
      const results = skips.map((check) => ({ check, result: 'failed (--strict)', why: `skipped: ${check.why}`, ms: null }));
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryTable(results, opts, 0, false));
    }
    return 1;
  }

  // The environment every check runs with.
  const env = { ...process.env };
  if (!env.EXPO_NO_TELEMETRY) env.EXPO_NO_TELEMETRY = '1';
  const prettier = checks.some((c) => c.prettier && c.state === 'run') ? findPrettier(env) : null;
  if (prettier) env.LEGAL_PRETTIER = prettier.path;
  const playwright = checks.some((c) => c.playwright && c.state === 'run') ? findPlaywright(env) : null;
  if (playwright) env.PLAYWRIGHT = playwright;

  const results = [];
  const started = Date.now();
  let failed = null;
  for (const step of [1, 2, 3, 4, 5]) {
    const mine = checks.filter((c) => c.step === step);
    if (!mine.length) continue;
    say('');
    say(`Step ${step}. ${STEP_TITLES[step]}`);
    const stepStart = Date.now();
    for (const c of mine) {
      if (c.state !== 'run') {
        say(`${c.state === 'skip' ? 'skipped' : 'not run'}: ${c.label} (${c.why})`);
        if (GITHUB && c.state === 'skip') say(`::notice title=Gate: skipped::${ghEscape(`${c.label} (${c.why})`)}`);
        results.push({ check: c, result: c.state === 'skip' ? 'skipped' : 'not run', why: c.why, ms: null });
        continue;
      }
      say('');
      if (GITHUB) say(`::group::${c.label}`);
      say(`> ${c.label}`);
      const t0 = Date.now();
      let error = null;
      const missing = (c.requires ?? []).filter((p) => !has(p));
      if (missing.length) {
        error = `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing: run npm ci in ${missing.map((p) => dirname(p)).join(' and ')}`;
      } else if (c.prettier && c.id === 'legal-tests') {
        say(prettier ? `  LEGAL_PRETTIER=${prettier.path} (from ${prettier.from})` : `  LEGAL_PRETTIER not found: the legal code fetches prettier ${PRETTIER_VERSION} with npx`);
      } else if (c.playwright) {
        say(playwright ? `  PLAYWRIGHT=${playwright}` : "  PLAYWRIGHT not set: require('playwright') must find it (NODE_PATH)");
      }
      if (!error && c.cmd) {
        const status = runCommand(c.cmd, { cwd: join(REPO, c.cwd ?? ''), env: { ...env, ...(c.env ?? {}) } });
        if (status !== 0) error = `exit code ${status}`;
      } else if (!error && c.fn) {
        try {
          await c.fn({ env, log: (s) => say(String(s).replace(/^/gm, '  ')) });
        } catch (e) {
          error = e.message;
        }
      }
      if (!error && c.shard && c.shard.n > 1) keepShardReport(c.shard);
      const ms = Date.now() - t0;
      if (GITHUB) say('::endgroup::');
      if (error) {
        say(`failed: ${c.label} (${duration(ms)}): ${error}`);
        if (GITHUB) say(`::error title=Gate failed: ${ghEscape(c.id)}::${ghEscape(`${c.label}: ${error}`)}`);
        results.push({ check: c, result: 'failed', why: error, ms });
        failed = c;
        break;
      }
      say(`ok: ${c.label} (${duration(ms)})`);
      results.push({ check: c, result: 'ok', ms });
    }
    say(`Step ${step} ${failed ? 'failed' : 'passed'} in ${duration(Date.now() - stepStart)}.`);
    if (failed) break;
  }

  const total = Date.now() - started;
  say('');
  say('Summary');
  for (const r of results) say(`  ${r.check.step}  ${r.result.padEnd(8)} ${(r.ms === null ? '' : duration(r.ms)).padStart(11)}  ${r.check.label}`);
  const skipped = results.filter((r) => r.result === 'skipped').length;
  const notRun = checks.length - results.length;
  say('');
  if (failed) say(`Gate failed at step ${failed.step}: ${failed.label}, after ${duration(total)}.${notRun ? ` ${notRun} check(s) after it did not run.` : ''}`);
  else say(`Gate passed in ${duration(total)}${skipped ? `, ${skipped} check(s) skipped (their packages have not landed; --strict fails on them)` : ''}.`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryTable(results, opts, total, !failed));
  return failed ? 1 : 0;
}

// Each shard of the train sweep writes e2e/out/sweep/report.html over the last one's; keep each shard's report
// beside the screenshots it links to.
function keepShardReport(shard) {
  const report = join(REPO, 'e2e', 'out', 'sweep', 'report.html');
  if (!existsSync(report)) return;
  const kept = join(REPO, 'e2e', 'out', 'sweep', `report-${shard.i}-of-${shard.n}.html`);
  writeFileSync(kept, readFileSync(report));
  say(`  kept the report as ${relative(REPO, kept)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then(
    (code) => process.exit(code),
    (e) => {
      console.error(e.stack ?? e.message);
      process.exit(1);
    },
  );
}
