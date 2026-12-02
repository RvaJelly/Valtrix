// The driver behind i18n/tools/kit.mjs (DESIGN 13.5; PLAN KIT-A, NI-<l>).

import { join, resolve } from 'node:path';
import { loadAll } from './catalog.mjs';
import { Compiler } from './compile.mjs';
import { importReturned, kitCsv, kitHtml, kitLocales, kitPaths, kitRows } from './kits.mjs';
import { neededKeys } from './sources.mjs';
import { I18N_DIR, ROOT, UsageError, parseArgs } from './util.mjs';
import { Writer } from './writer.mjs';

const USAGE = `usage: node i18n/tools/kit.mjs [--kit 1|2] [--locale <code>]... [--check]
         kit 1: wave A's ten languages (short legal texts, health questions, messages naming a person)
         kit 2: zu, af and xh (everything else); with neither option, both kits for their languages
       node i18n/tools/kit.mjs --import i18n/kits/<code>/returned-<YYYY-MM-DD>.csv
options:
  --check        compare the kits with what is on disk instead of writing
  --root <dir>   another repository root (tests); --out <dir> writes the kits under <dir> instead`;

export async function main(argv, { log = console.log, error = console.error } = {}) {
  let a;
  try {
    a = parseArgs(argv, { flags: ['check', 'help'], options: ['kit', 'import', 'root', 'out'], many: ['locale'] });
    if (a._.length) throw new UsageError(`unexpected argument ${a._[0]}`);
    if (a.kit !== undefined && a.kit !== '1' && a.kit !== '2') throw new UsageError('--kit is 1 or 2');
    if (a.import !== undefined && (a.kit || a.locale.length || a.check)) throw new UsageError('--import is a run of its own');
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
  const root = a.root ? resolve(a.root) : ROOT;
  const i18nDir = a.root ? join(root, 'i18n') : I18N_DIR;
  const outRoot = a.out ? resolve(a.out) : root;
  let catalog;
  try {
    catalog = loadAll(i18nDir);
  } catch (e) {
    error(`cannot read the catalogues: ${e.message}`);
    return 1;
  }
  const writer = new Writer({ check: !!a.check, log });

  if (a.import !== undefined) {
    const r = importReturned({ i18nDir, catalog, csvPath: resolve(a.import), write: (p, c) => writer.write(p, c) });
    for (const p of r.problems) error(`  ${p}`);
    if (r.locale) log(`${r.locale}: ${r.applied} translation${r.applied === 1 ? '' : 's'} marked "by": "native" in ${r.files.length} file${r.files.length === 1 ? '' : 's'}${r.problems.length ? `; ${r.problems.length} row${r.problems.length === 1 ? '' : 's'} not applied` : ''}`);
    return r.problems.length ? 1 : 0;
  }

  const english = catalog.problems.errors.filter((p) => p.file && p.file.startsWith('i18n/en/'));
  if (english.length) {
    error('The English catalogues have errors (run node i18n/tools/check.mjs)');
    return 1;
  }
  const compiler = new Compiler(catalog.en, catalog.tr);
  const kits = a.kit ? [Number(a.kit)] : [1, 2];
  let made = 0;
  for (const kit of kits) {
    let codes = kitLocales(catalog.locales, kit);
    if (a.locale.length) {
      for (const c of a.locale) {
        const l = catalog.locales.find((x) => x.code === c);
        if (!l || l.pseudo || c === 'en') {
          error(`"${c}" is not a language that takes translations`);
          return 1;
        }
      }
      codes = a.kit ? a.locale : codes.filter((c) => a.locale.includes(c));
    }
    for (const code of codes) {
      const l = catalog.locales.find((x) => x.code === code);
      const rows = kitRows(catalog, compiler, code, kit, neededKeys(i18nDir, code, catalog.locales));
      const paths = kitPaths(code, kit);
      writer.write(join(outRoot, paths.csv), kitCsv(rows), paths.csv);
      writer.write(join(outRoot, paths.html), kitHtml(rows, { locale: code, own: l.own, english: l.english, dir: l.dir, kit }), paths.html);
      const empty = rows.filter((r) => !r.translation).length;
      log(`kit ${kit} ${code}: ${rows.length} message${rows.length === 1 ? '' : 's'}${empty ? `, ${empty} not translated` : ''}`);
      made++;
    }
  }
  if (made === 0) log('no kit made: no language is in the chosen kits');
  if (writer.differences.length) {
    for (const d of writer.differences) error(`  ${d}`);
    return 1;
  }
  return 0;
}
