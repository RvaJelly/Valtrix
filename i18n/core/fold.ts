// Search folding and sorting (DESIGN 4.9).
//
// fold(): compatibility forms to plain forms (full-width Latin, Arabic presentation forms), every Nd digit to ASCII,
// then Turkish and Azerbaijani dotted and dotless i, precomposed letters to base letters with the listed combining
// marks removed, then lower case (with no locale: Hermes' toLocaleLowerCase cannot be relied on), and ß and final
// sigma to their search forms.
//
// collator(): one Intl.Collator per locale and options, made once and cached; where Intl.Collator is missing or
// refuses the locale, the order is the code-point order of the folded key, then of the text itself.

import { textOps, type TextTables } from './text.ts';

function dottedI(locale: string): boolean {
  const lang = locale.replace(/_/g, '-').split('-')[0].toLowerCase();
  return lang === 'tr' || lang === 'az';
}

const LOWER_EXTRA: Record<string, string> = { 'ß': 'ss', 'ẞ': 'ss', 'ς': 'σ' };

export function fold(text: string, locale: string, tables: TextTables): string {
  const ops = textOps(tables);
  let s = ops.plain(text);
  if (dottedI(locale)) {
    // In Turkish and Azerbaijani, I is the capital of ı and İ the capital of i.
    s = s.replace(/İ/g, 'i').replace(/İ/g, 'i').replace(/I/g, 'ı');
  }
  s = ops.base(s).toLowerCase();
  s = ops.base(s);
  return s.replace(/[ßẞς]/g, (c) => LOWER_EXTRA[c]);
}

export interface Sorter {
  compare(a: string, b: string): number;
  native: boolean; // false when the fallback order is used
}

export type CollatorOptions = {
  sensitivity?: 'base' | 'accent' | 'case' | 'variant';
  numeric?: boolean;
  ignorePunctuation?: boolean;
  caseFirst?: 'upper' | 'lower' | 'false';
};

const cache = new Map<string, Sorter>();

function codePointCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// `root` (or `und`) asks for the root collation, which the picker uses to sort languages by their own names.
export function collator(locale: string, options?: CollatorOptions, tables?: TextTables): Sorter {
  const id = locale + '|' + JSON.stringify(options || {}) + (tables ? '' : '|raw');
  const hit = cache.get(id);
  if (hit) return hit;
  let sorter: Sorter | null = null;
  const I = (globalThis as { Intl?: { Collator?: unknown } }).Intl;
  if (I && typeof I.Collator === 'function') {
    try {
      const tag = locale === 'root' ? 'und' : locale;
      const c = new Intl.Collator(tag, options as Intl.CollatorOptions);
      sorter = { compare: (a: string, b: string) => c.compare(a, b), native: true };
    } catch {
      sorter = null;
    }
  }
  if (!sorter) {
    const keys = new Map<string, string>();
    const key = (s: string) => {
      let k = keys.get(s);
      if (k === undefined) {
        k = tables ? fold(s, locale, tables) : s.toLowerCase();
        if (keys.size > 5000) keys.clear();
        keys.set(s, k);
      }
      return k;
    };
    sorter = {
      compare: (a: string, b: string) => codePointCompare(key(a), key(b)) || codePointCompare(a, b),
      native: false,
    };
  }
  cache.set(id, sorter);
  return sorter;
}

// For tests: forget the cached collators.
export function clearCollators(): void {
  cache.clear();
}

// Whether a folded search query matches a folded text (every word of the query is found in the text).
export function matches(query: string, text: string, locale: string, tables: TextTables): boolean {
  const q = fold(query, locale, tables).trim();
  if (q === '') return true;
  const t = fold(text, locale, tables);
  return q.split(/\s+/).every((w) => t.indexOf(w) >= 0);
}
