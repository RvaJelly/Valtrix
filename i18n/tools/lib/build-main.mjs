// The build driver behind i18n/tools/build.mjs (DESIGN 1.5, 7.1, 9, 13.4, Appendix C).

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BuildError, appOutDir, buildApp } from './app.mjs';
import { APP_NAMESPACES, loadAll } from './catalog.mjs';
import { Compiler } from './compile.mjs';
import { buildFunctions, functionsOutDir } from './functions.mjs';
import { fillMemory } from './memory.mjs';
import { envFlag, loaderLists, visibleLanguages } from './sources.mjs';
import { computeTextTables } from './text-tables.mjs';
import { I18N_DIR, ROOT, TOOLS_DIR, UsageError, parseArgs, rel } from './util.mjs';
import { Writer } from './writer.mjs';

export const TARGETS = ['site', 'store', 'native'];

const USAGE = `usage: node i18n/tools/build.mjs <target>... [--check] [--out <dir>]
targets:
  --app coach|client   apps/<app>/src/i18n/generated/ (reads EXPO_PUBLIC_I18N_ALL and EXPO_PUBLIC_I18N_PSEUDO)
  --functions          supabase/functions/_shared/i18n/
  --site --store --native   the committed outputs of i18n/tools/lib/targets/*.mjs (skipped until they exist)
  --memory [--locale <code>]   fill missing and stale translations from identical English already translated
options:
  --check              compare with what is on disk instead of writing; exit 1 on any difference
  --out <dir>          write under <dir> instead of the repository root (tests)`;

export async function main(argv, { log = console.log, error = console.error, env = process.env } = {}) {
  let a;
  try {
    a = parseArgs(argv, {
      flags: ['functions', 'site', 'store', 'native', 'memory', 'check', 'help'],
      options: ['out', 'root', 'locale'],
      many: ['app'],
    });
  } catch (e) {
    if (e instanceof UsageError) {
      error(`${e.message}\n${USAGE}`);
      return 2;
    }
    throw e;
  }
  if (a.help) {
    log(USAGE);
    return 0;
  }
  for (const app of a.app) {
    if (!APP_NAMESPACES[app]) {
      error(`unknown app "${app}"\n${USAGE}`);
      return 2;
    }
  }
  const wanted = a.app.length + (a.functions ? 1 : 0) + TARGETS.filter((t) => a[t]).length + (a.memory ? 1 : 0);
  if (wanted === 0) {
    error(USAGE);
    return 2;
  }
  if (a.locale && !a.memory) {
    error(`--locale goes with --memory\n${USAGE}`);
    return 2;
  }
  const root = a.root ? resolve(a.root) : ROOT;
  const sourceRoot = a.root ? root : ROOT;
  const i18nDir = a.root ? join(root, 'i18n') : I18N_DIR;
  const outRoot = a.out ? resolve(a.out) : root;
  const writer = new Writer({ check: !!a.check, log });

  let catalog;
  try {
    catalog = loadAll(i18nDir);
  } catch (e) {
    error(`cannot read the catalogues: ${e.message}`);
    return 1;
  }
  const englishErrors = catalog.problems.errors.filter((p) => p.file && p.file.startsWith('i18n/en/'));
  if (englishErrors.length) {
    error('The English catalogues have errors (run node i18n/tools/check.mjs):');
    for (const p of englishErrors) error(`  ${p.file}${p.key ? ` ${p.key}` : ''}: ${p.message}`);
    return 1;
  }
  const trProblems = catalog.problems.errors.length - englishErrors.length;
  if (trProblems) log(`note: ${trProblems} translation entr${trProblems === 1 ? 'y has' : 'ies have'} errors and show English (run node i18n/tools/check.mjs)`);
  const compiler = new Compiler(catalog.en, catalog.tr);
  const needTables = a.app.length > 0 || a.functions;
  const tables = needTables ? computeTextTables() : null;
  const base = { root: sourceRoot, i18nDir, writer, log, catalog, compiler, tables, env };

  try {
    if (a.memory) {
      fillMemory({ ...base, locale: a.locale, outRoot });
    }
    for (const app of a.app) {
      buildApp({ ...base, app, out: a.out ? appOutDir(outRoot, app) : null });
    }
    if (a.functions) {
      await buildFunctions({ ...base, out: a.out ? functionsOutDir(outRoot) : null });
    }
    for (const t of TARGETS) {
      if (!a[t]) continue;
      const path = join(TOOLS_DIR, 'lib', 'targets', `${t}.mjs`);
      if (!existsSync(path)) {
        log(`skipped: ${t}`);
        continue;
      }
      const m = await import(pathToFileURL(path).href);
      const run = m.default || m.build;
      if (typeof run !== 'function') throw new BuildError(`i18n/tools/lib/targets/${t}.mjs exports no build function`);
      await run(targetContext({ ...base, outRoot, target: t }));
    }
  } catch (e) {
    if (e instanceof BuildError) {
      error(e.message);
      return 1;
    }
    throw e;
  }
  if (writer.differences.length) {
    error(`${writer.differences.length} generated file${writer.differences.length === 1 ? '' : 's'} differ from a fresh build:`);
    for (const d of writer.differences) error(`  ${d}`);
    return 1;
  }
  if (a.check) log('check: generated files match');
  return 0;
}

// What a target module of i18n/tools/lib/targets/ receives (W1 writes them; i18n/README.md describes this object).
export function targetContext({ root, i18nDir, outRoot, writer, log, catalog, compiler, env, target }) {
  return {
    target,
    root, // the repository root the sources are read from
    i18nDir,
    check: writer.check,
    catalog, // { locales, en, tr, problems }
    compiler, // compiler.compiled(locale, key) -> { compiled, from, state }; compiler.language(locale, keys)
    env,
    log,
    // Visible languages (DESIGN 13.6): 'web' for the site and store, 'phones' for the native config.
    visible(platform) {
      if (platform === 'web') return ['en', ...visibleLanguages({ locales: catalog.locales, i18nDir })];
      const lists = loaderLists({ locales: catalog.locales, tr: new Map(), i18nDir, all: false, pseudo: false });
      return ['en', ...lists.phones];
    },
    // Writes (or with --check compares) a file given by its path from the repository root.
    write(relPath, content) {
      writer.write(join(outRoot, relPath), content, relPath);
    },
    remove(relPath) {
      writer.remove(join(outRoot, relPath), relPath);
    },
    path(relPath) {
      return join(outRoot, relPath);
    },
    rel,
    fail(message) {
      throw new BuildError(message);
    },
  };
}

export { envFlag };
