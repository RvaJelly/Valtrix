// build.mjs --memory [--locale <code>]: translation memory (DESIGN 13.4). A message whose English equals the English
// of a message already translated in the same language, and that has no usable translation itself (missing or
// stale), takes that translation with `by: "memory"`. Reviewers still read it.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BuildError } from './app.mjs';
import { catalogText, textHash } from './util.mjs';

const RANK = { native: 3, review: 2, mt: 1, memory: 0 };

export function fillMemory(ctx) {
  const { i18nDir, writer, log } = ctx;
  const { locales, en, tr } = ctx.catalog;
  const compiler = ctx.compiler;
  const targets = ctx.locale ? [ctx.locale] : [...tr.keys()];
  const englishOrder = new Map();
  for (const e of en.values()) {
    const list = englishOrder.get(e.file) || [];
    list.push(e.rel);
    englishOrder.set(e.file, list);
  }
  let total = 0;
  for (const locale of targets) {
    const l = locales.find((x) => x.code === locale);
    if (!l || l.pseudo || locale === 'en') throw new BuildError(`--memory: "${locale}" is not a language that takes translations`);
    const have = tr.get(locale) || new Map();
    // English text -> best usable translation.
    const memory = new Map();
    for (const [key, t] of have) {
      if (compiler.source(locale, key).state !== 'ok') continue;
      const text = en.get(key).text;
      const best = memory.get(text);
      if (!best || RANK[t.by] > RANK[best.by]) memory.set(text, t);
    }
    const changes = new Map(); // file -> { relKey: entry }
    for (const [key, e] of en) {
      if (e.translate === false) continue;
      const state = compiler.source(locale, key).state;
      if (state !== 'missing' && state !== 'stale') continue;
      const m = memory.get(e.text);
      if (!m || m.key === key) continue;
      const file = `i18n/tr/${locale}/${e.ns}/${e.area}.json`;
      const c = changes.get(file) || {};
      c[e.rel] = { t: m.t, h: textHash(e.text), by: 'memory' };
      changes.set(file, c);
      total++;
    }
    for (const [file, add] of changes) {
      const path = join(i18nDir, file.slice('i18n/'.length));
      const current = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
      const target = ctx.outRoot ? join(ctx.outRoot, file) : path;
      const merged = { ...current, ...add };
      const order = englishOrder.get(`i18n/en/${file.split('/').slice(3).join('/')}`) || [];
      const sorted = {};
      for (const k of order) if (k in merged) sorted[k] = merged[k];
      for (const k of Object.keys(merged)) if (!(k in sorted)) sorted[k] = merged[k];
      writer.write(target, catalogText(sorted), file);
      log(`${locale}: ${Object.keys(add).length} from memory in ${file}`);
    }
  }
  log(`memory: ${total} message${total === 1 ? '' : 's'} filled`);
  return total;
}
