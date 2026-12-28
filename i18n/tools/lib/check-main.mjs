// The driver behind i18n/tools/check.mjs (DESIGN 13.3, 13.6, 14; PLAN F1a "Check modes").

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  checkAll, checkContext, checkEnglish, checkGlossaryRun, checkLocale, checkStyleRun, computeStatus,
} from './checks.mjs';
import { groupId, makeGroups } from './groups.mjs';
import { nextTwins, checkTwins, twinsText } from './twins.mjs';
import { I18N_DIR, ROOT, UsageError, catalogText, parseArgs, prettyJson, textHash } from './util.mjs';

const USAGE = `usage: node i18n/tools/check.mjs [--group <n>]       every catalogue (DESIGN 1.2 to 1.4; DESIGN 14 once locked)
       node i18n/tools/check.mjs --locale <code> [--group <n>]   one language (DESIGN 13.3); "en" for English
       node i18n/tools/check.mjs --twins [--write [--allow <path>]...]
       node i18n/tools/check.mjs --glossary <code>            the glossary and, but for "en", the style guide (DESIGN 13.2)
       node i18n/tools/check.mjs --status <code> [--write]
       node i18n/tools/check.mjs --lock
options:
  --all-warnings   also list warnings a reviewer recorded a reason for
  --root <dir>     check another repository root (tests)`;

function print(P, { log, error, showRecorded = false }) {
  const rank = (p) => (p.level === 'error' ? 0 : 1);
  const list = [...P.list].sort((a, b) => rank(a) - rank(b) || String(a.file).localeCompare(String(b.file)) || String(a.key ?? '').localeCompare(String(b.key ?? '')));
  for (const p of list) {
    if (p.recorded && !showRecorded) continue;
    const line = `${p.level === 'error' ? 'error  ' : 'warning'} [${p.code}] ${p.file ?? ''}${p.key ? ` ${p.key}` : ''}: ${p.message}${p.recorded ? ' (recorded)' : ''}`;
    if (p.level === 'error') error(line);
    else log(line);
  }
}

function summary(P) {
  const e = P.errors.length;
  const w = P.warnings.filter((x) => !x.recorded).length;
  const r = P.warnings.length - w;
  return `${e} error${e === 1 ? '' : 's'}, ${w} warning${w === 1 ? '' : 's'}${r ? ` (and ${r} recorded)` : ''}`;
}

export async function main(argv, { log = console.log, error = console.error, today } = {}) {
  let a;
  try {
    a = parseArgs(argv, {
      flags: ['twins', 'write', 'lock', 'help', 'all-warnings'],
      options: ['locale', 'group', 'glossary', 'status', 'root'],
      many: ['allow'],
    });
    if (a._.length) throw new UsageError(`unexpected argument ${a._[0]}`);
    const modes = ['locale', 'twins', 'glossary', 'status', 'lock'].filter((m) => a[m] !== undefined);
    if (modes.length > 1) throw new UsageError(`--${modes[0]} and --${modes[1]} are separate runs`);
    if (a.write && !a.twins && a.status === undefined) throw new UsageError('--write goes with --twins or --status');
    if (a.allow.length && !(a.twins && a.write)) throw new UsageError('--allow goes with --twins --write');
    if (a.group !== undefined && (a.twins || a.glossary || a.status || a.lock)) throw new UsageError('--group goes with the catalogue checks');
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
  const rel = (p) => p.slice(root.length + 1).split('\\').join('/');

  if (a.twins) {
    let r;
    try {
      r = a.write ? nextTwins(root, i18nDir, a.allow) : checkTwins(root, i18nDir);
    } catch (e) {
      error(e.message);
      return 1;
    }
    for (const d of r.differ) (a.write && a.allow.includes(d.path) ? log : error)(`${a.write && a.allow.includes(d.path) ? 'removed' : 'error  '} ${d.path}: ${d.why}`);
    if (!a.write) {
      if (r.unlisted.length) log(`note: ${r.unlisted.length} more file${r.unlisted.length === 1 ? ' is' : 's are'} identical in both apps and not listed (--twins --write adds them)`);
      log(`twins: ${r.listed.length} listed, ${r.differ.length} differ`);
      return r.differ.length ? 1 : 0;
    }
    if (r.refused.length) {
      error(`not written: ${r.refused.length} listed file${r.refused.length === 1 ? '' : 's'} no longer identical; fix them, or drop each with --allow <path>`);
      return 1;
    }
    const path = join(i18nDir, 'twins.json');
    writeFileSync(path, twinsText(r.list));
    for (const p of r.added) log(`added   ${p}`);
    log(`twins: wrote ${rel(path)} with ${r.list.length} files (${r.added.length} added, ${r.removed.length} removed)`);
    return 0;
  }

  let ctx;
  try {
    ctx = await checkContext({ i18nDir, root });
  } catch (e) {
    error(`cannot read the catalogues: ${e.message}`);
    return 1;
  }
  let group = null;
  if (a.group !== undefined) {
    group = groupId(a.group);
    if (!group) {
      error(`--group takes a group number such as 3 or g3\n${USAGE}`);
      return 2;
    }
    if (!ctx.groups) {
      error('--group needs i18n/groups.json, which is written at the English lock (DESIGN 14)');
      return 1;
    }
    if (!ctx.groups.groups.some((g) => g.id === group)) {
      error(`i18n/groups.json has no group ${group}`);
      return 1;
    }
  }
  const pluralNote = () => {
    if (!ctx.plural.table) log('note: no i18n/data/plural-categories.json yet, so plural categories are not checked');
  };

  try {
    if (a.glossary !== undefined) {
      const P = checkGlossaryRun(ctx, a.glossary);
      P.list.push(...checkStyleRun(ctx, a.glossary).list);
      print(P, { log, error });
      log(`glossary ${a.glossary}: ${summary(P)}`);
      return P.errors.length ? 1 : 0;
    }

    if (a.status !== undefined) {
      const s = computeStatus(ctx, a.status, today ? { today } : {});
      const json = prettyJson(s);
      if (a.write) {
        const path = join(i18nDir, 'status', `${a.status}.json`);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, json);
        log(`wrote ${rel(path)}`);
      }
      log(json.trimEnd());
      return 0;
    }

    if (a.lock) {
      const lockPath = join(i18nDir, 'en.lock.json');
      if (existsSync(lockPath)) {
        error('i18n/en.lock.json exists: English is locked, and a change goes through i18n/en-changes.json (DESIGN 14)');
        return 1;
      }
      const P = checkAll(ctx, { locked: true });
      const blocking = P.errors;
      if (blocking.length) {
        print({ list: blocking, errors: blocking, warnings: [] }, { log, error });
        error(`not locked: ${blocking.length} error${blocking.length === 1 ? '' : 's'} in the locked checks (notes, digits, unused keys and the rest)`);
        return 1;
      }
      const lock = {};
      for (const key of [...ctx.catalog.en.keys()].sort()) lock[key] = textHash(ctx.catalog.en.get(key).text);
      writeFileSync(lockPath, catalogText(lock));
      log(`wrote i18n/en.lock.json (${Object.keys(lock).length} keys)`);
      const changes = join(i18nDir, 'en-changes.json');
      if (!existsSync(changes)) {
        writeFileSync(changes, '[]\n');
        log('wrote i18n/en-changes.json (empty)');
      }
      const groupsPath = join(i18nDir, 'groups.json');
      if (!existsSync(groupsPath)) {
        const groups = makeGroups(ctx.catalog.en);
        writeFileSync(groupsPath, prettyGroups(groups));
        log(`wrote i18n/groups.json (${groups.length} group${groups.length === 1 ? '' : 's'}: ${groups.map((g) => `${g.id} ${g.messages}`).join(', ')})`);
      }
      return 0;
    }

    if (a.locale === 'en') {
      pluralNote();
      const P = checkEnglish(ctx, { group });
      print(P, { log, error });
      log(`en: ${summary(P)}`);
      return P.errors.length ? 1 : 0;
    }

    if (a.locale !== undefined) {
      pluralNote();
      const P = checkLocale(ctx, a.locale, { group });
      print(P, { log, error, showRecorded: a['all-warnings'] });
      const c = P.counts;
      log(`${a.locale}${group ? ` ${group}` : ''}: ${c.ok} translated, ${c.missing} missing, ${c.stale} stale, ${c.broken} broken; ${summary(P)}`);
      return P.errors.length ? 1 : 0;
    }

    pluralNote();
    const P = checkAll(ctx, { group });
    print(P, { log, error });
    const tr = [...ctx.catalog.tr.keys()];
    log(`${ctx.catalog.en.size} English messages${tr.length ? `, translations in ${tr.join(' ')}` : ''}${ctx.lock ? ', English locked' : ''}: ${summary(P)}`);
    return P.errors.length ? 1 : 0;
  } catch (e) {
    if (e && /is not a language of|no group/.test(e.message)) {
      error(e.message);
      return 1;
    }
    throw e;
  }
}

function prettyGroups(groups) {
  const lines = groups.map((g) => `    { "id": ${JSON.stringify(g.id)}, "messages": ${g.messages}, "files": [${g.files.map((f) => JSON.stringify(f)).join(', ')}] }`);
  return `{\n  "groups": [\n${lines.join(',\n')}\n  ]\n}\n`;
}
