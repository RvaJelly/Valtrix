// Shared helpers for the engine tests (i18n/tests/*.test.mjs): stub formatters and plural rules, and temporary
// repositories built from small catalogue specs.

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogText, textHash } from '../../../tools/lib/util.mjs';

export const ENGINE = dirname(fileURLToPath(import.meta.url));
export const REPO = join(ENGINE, 'repo');

const iso = (d) => (d instanceof Date ? d.toISOString() : String(d));

// Formatters that show what they were asked: N(...) for numbers, D(...) for dates and so on. The operand is the
// number as shown, "1.2c3" for a compact 1200 (DESIGN 1.8).
export function stubFormatters(calls = []) {
  return {
    number(n, style = 'decimal') {
      calls.push(['number', n, style]);
      if (style === 'compact') return n >= 1000 ? `${Math.trunc(n / 100) / 10}K` : String(n);
      if (style === 'percent') return `${Math.round(n * 100)}%`;
      return String(n);
    },
    operand(n, style = 'decimal') {
      calls.push(['operand', n, style]);
      if (style === 'compact' && n >= 1000) return `${Math.trunc(n / 100) / 10}c3`;
      return String(n);
    },
    date(d, style) {
      calls.push(['date', iso(d), style]);
      return `D(${iso(d).slice(0, 10)},${style})`;
    },
    time(d) {
      calls.push(['time', iso(d)]);
      return `T(${iso(d).slice(11, 16)})`;
    },
    relative(d, now, context) {
      calls.push(['relative', iso(d), context]);
      return context === 'start' ? 'Yesterday' : 'yesterday';
    },
  };
}

// A PluralFn that takes the operand string (DESIGN 1.8): CLDR rules through Intl.PluralRules on the shown number,
// with a compact exponent applied.
export function stubPlural(seen = []) {
  return (locale, n) => {
    seen.push([locale, n]);
    let x = n;
    if (typeof n === 'string') {
      const m = /^(-?[0-9.]+)(?:c([0-9]+))?$/.exec(n);
      x = m ? Number(m[1]) * 10 ** Number(m[2] || 0) : Number(n);
    }
    const opts = typeof n === 'string' && /\.\d/.test(n) ? { minimumFractionDigits: n.split('.')[1].replace(/c.*$/, '').length } : {};
    return new Intl.PluralRules(locale, opts).select(x);
  };
}

export function env(locale = 'en', rtl = false, extra = {}) {
  return { locale, rtl, plural: stubPlural(), formatters: stubFormatters(), now: () => new Date('2026-11-16T07:00:00Z'), ...extra };
}

// A temporary repository: the fixture's language list and plural categories, plus the given catalogues.
// spec: { en: { 'coach/settings.json': { relKey: entry } }, tr: { zu: { 'coach/settings.json': { relKey: tr } } },
//         files: { 'i18n/...': text or object } }
// A translation is { t, by } (its hash is the English text's), { t, by, stale: true } (a wrong hash) or { t, h, by }.
export function tmpRepo(spec = {}) {
  const root = mkdtempSync(join(tmpdir(), 'i18n-test-'));
  mkdirSync(join(root, 'i18n', 'data'), { recursive: true });
  cpSync(join(REPO, 'i18n', 'locales.json'), join(root, 'i18n', 'locales.json'));
  if (spec.plurals !== false) cpSync(join(REPO, 'i18n', 'data', 'plural-categories.json'), join(root, 'i18n', 'data', 'plural-categories.json'));
  const en = spec.en || {};
  for (const [file, entries] of Object.entries(en)) put(root, `i18n/en/${file}`, catalogText(entries));
  for (const [locale, files] of Object.entries(spec.tr || {})) {
    for (const [file, entries] of Object.entries(files)) {
      const out = {};
      for (const [k, t] of Object.entries(entries)) {
        const src = en[file]?.[k];
        const h = t.h ?? (t.stale ? textHash('an older English text') : textHash(src ? src.text : ''));
        out[k] = { t: t.t, h, by: t.by || 'mt' };
      }
      put(root, `i18n/tr/${locale}/${file}`, catalogText(out));
    }
  }
  for (const [file, content] of Object.entries(spec.files || {})) put(root, file, typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n');
  return { root, i18n: join(root, 'i18n'), done: () => rmSync(root, { recursive: true, force: true }) };
}

export function put(root, rel, content) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

export function read(root, rel) {
  return readFileSync(join(root, rel), 'utf8');
}

// Captures a tool's log and error output.
export function output() {
  const out = { log: [], error: [] };
  return { out, log: (s) => out.log.push(s), error: (s) => out.error.push(s) };
}
