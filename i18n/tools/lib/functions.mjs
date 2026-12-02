// build.mjs --functions: supabase/functions/_shared/i18n/ (DESIGN 7.1).
//
//   core/          a copy of i18n/core, `.ts` specifiers kept (Deno needs them; Node 22 strips the types)
//   data/          plurals.ts, regions.json, zones.json, plural-categories.json (when F1b's data exists) and
//                  text-tables.json
//   <locale>.json  per visible language: its compiled server messages with their key list, and only the format
//                  data those messages use; over 40 KB fails
//   packs.ts       locale -> () => import('./<locale>.json', { with: { type: 'json' } }), one literal specifier each

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dirOf } from '../../core/bidi.ts';
import { argType, describe } from '../../core/message.ts';
import { textOps } from '../../core/text.ts';
import { BuildError } from './app.mjs';
import { SERVER_NAMESPACES, keysOf } from './catalog.mjs';
import { coreFiles } from './codegen.mjs';
import { prunePack } from './prune.mjs';
import { fillGaps, readData, readPack, visibleLanguages } from './sources.mjs';
import { I18N_DIR, keyListHash } from './util.mjs';

export const PACK_MAX = 40 * 1024;

export function functionsOutDir(root) {
  return join(root, 'supabase', 'functions', '_shared', 'i18n');
}

// A function F1b exports from i18n/core/format/<file>, or null before it exists.
async function formatExport(file, name) {
  const path = join(I18N_DIR, 'core', 'format', file);
  if (!existsSync(path)) return null;
  try {
    const m = await import(pathToFileURL(path).href);
    return typeof m[name] === 'function' ? m[name] : null;
  } catch {
    return null;
  }
}

async function pluralFn() {
  const path = join(I18N_DIR, 'core', 'plural.ts');
  if (existsSync(path)) {
    try {
      const m = await import(pathToFileURL(path).href);
      if (typeof m.pluralCategory === 'function') return m.pluralCategory;
    } catch {
      // fall through
    }
  }
  const cache = new Map();
  return (locale, n) => {
    let pr = cache.get(locale);
    if (!pr) {
      try {
        pr = new Intl.PluralRules(locale);
      } catch {
        pr = new Intl.PluralRules('en');
      }
      cache.set(locale, pr);
    }
    return pr.select(Number(String(n).replace(/c\d+$/, '')));
  };
}

export async function buildFunctions(ctx) {
  const { i18nDir, writer, log } = ctx;
  const { locales, en } = ctx.catalog;
  const compiler = ctx.compiler;
  const dir = ctx.out || functionsOutDir(ctx.root);
  const keys = keysOf(en, SERVER_NAMESPACES);
  const hash = keyListHash(keys);
  const files = new Map();
  const problems = [];
  const english = compiler.language('en', keys);
  if (english.errors.length) {
    throw new BuildError(`English server messages that do not compile:\n${english.errors.map((e) => `  ${e.key}: ${e.error.message}`).join('\n')}`);
  }
  const args = keys.map((k) => {
    const p = compiler.englishNodes(k);
    const m = new Map();
    const decl = en.get(k).args || {};
    for (const [name, uses] of describe(p.nodes).args) {
      const t = argType(uses);
      const cases = uses.filter((u) => u.kind === 'select').flatMap((u) => u.cases);
      const d = decl[name];
      m.set(name, { type: t === 'mixed' ? 'text' : t, cases: d && typeof d === 'object' ? d.code : cases });
    }
    for (const [name, d] of Object.entries(decl)) {
      if (!m.has(name) && typeof d === 'object') m.set(name, { type: 'select', cases: d.code });
    }
    return m;
  });
  const createFormatters = await formatExport('index.ts', 'createFormatters');
  // The server's format rule reads the pack too (its default digits), so pruning runs it as well.
  const serverPrefs = await formatExport('server.ts', 'serverPrefs');
  const plural = await pluralFn();
  const regionsBuf = readData(i18nDir, 'regions.json');
  const regions = regionsBuf ? JSON.parse(regionsBuf.toString('utf8')) : {};
  const text = textOps(ctx.tables);
  const codes = ['en', ...visibleLanguages({ locales, i18nDir })];
  const notes = [];
  for (const code of codes) {
    const r = code === 'en' ? english : compiler.language(code, keys);
    const p = readPack(i18nDir, code, locales);
    const full = p ? fillGaps(p.pack, code, compiler, problems) : null;
    const dirn = locales.find((l) => l.code === code)?.dir || dirOf(code);
    const pr = prunePack({ pack: full, locale: code, dir: dirn, messages: r.messages, args, regions, text, createFormatters, plural, serverPrefs });
    notes.push(`${code}: format ${pr.pruned ? 'pruned: ' + pr.reason : 'kept whole (' + pr.reason + ')'}`);
    const json = JSON.stringify({ v: 1, locale: code, dir: dirn, hash, keys, messages: r.messages, format: pr.pack, missing: r.missing.length + r.broken.length, stale: r.stale.length });
    const size = Buffer.byteLength(json);
    if (size > PACK_MAX) problems.push(`functions pack ${code} is ${Math.round(size / 1024)} KB, over the 40 KB budget (DESIGN 7.1)`);
    files.set(`${code}.json`, json);
  }
  const q = (s) => `'${s}'`;
  files.set(
    'packs.ts',
    [
      '// Generated by i18n/tools/build.mjs --functions. Do not edit.',
      "import type { BundleData } from './core/index.ts';",
      '',
      'export type Pack = BundleData;',
      '',
      '// One literal specifier per language, so the deploy bundles each file and a cold start parses only one.',
      'export const packs: Record<string, () => Promise<{ default: Pack }>> = {',
      ...codes.map((c) => `  ${q(c)}: () => import(${q(`./${c}.json`)}, { with: { type: 'json' } }) as Promise<{ default: Pack }>,`),
      '};',
      '',
      `export const locales: readonly string[] = [${codes.map(q).join(', ')}];`,
      '',
    ].join('\n'),
  );
  for (const [rel, content] of coreFiles({ strip: false })) files.set(rel, content);
  for (const name of ['plurals.ts', 'regions.json', 'zones.json', 'plural-categories.json']) {
    const buf = readData(i18nDir, name);
    if (buf) files.set(`data/${name}`, buf);
  }
  files.set('data/text-tables.json', JSON.stringify(ctx.tables));
  if (problems.length) throw new BuildError(problems.join('\n'));
  writer.folder(dir, files, { label: ctx.label || 'supabase/functions/_shared/i18n' });
  log(`functions: ${keys.length} server keys; packs: ${codes.join(' ')}`);
  for (const n of notes) log(`  ${n}`);
  return { keys, codes, files };
}
