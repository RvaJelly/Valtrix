// CLDR 48 cardinal plural rules (DESIGN 1.8): the category of a number in a language.
// The rules themselves are generated into data/plurals.ts by tools/cldr.mjs; this file makes their operands.

import type { Category, PluralFn } from './types.ts';
import { CATEGORIES, RULES } from '../data/plurals.ts';
import type { Operands, Rule } from '../data/plurals.ts';

const OTHER: Rule = () => 'other';
const resolved = new Map<string, Rule>();

// The rule of a locale: the code itself, then without its last subtag ("pt-PT", then "pt"). Codes are matched as
// BCP 47 tags; "pt_BR" and "PT-br" work too. A language CLDR has no rules for gets "other" for every number, as
// CLDR's root does.
function ruleOf(locale: string): Rule {
  const hit = resolved.get(locale);
  if (hit) return hit;
  const parts = locale.replace(/_/g, '-').split('-').filter(Boolean);
  let rule: Rule = OTHER;
  for (let n = parts.length; n > 0; n--) {
    const code = parts
      .slice(0, n)
      .map((p, i) => (i === 0 ? p.toLowerCase() : p.length === 4 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p.length === 2 ? p.toUpperCase() : p))
      .join('-');
    const found = RULES[code];
    if (found) {
      rule = found;
      break;
    }
  }
  resolved.set(locale, rule);
  return rule;
}

// A whole number of any size as plain decimal digits (no exponent).
function plainDigits(x: number): string {
  if (x < 1e21) return x.toFixed(0);
  return BigInt(x).toString();
}

// The operands of UTS #35 5.1 for a number as shown. A JavaScript number is shown the way Intl.PluralRules shows it
// by default: rounded half away from zero to at most three fraction digits, trailing zeros dropped. A string is the
// number exactly as shown, ASCII digits with its visible fraction digits ("1.0", "2.50"), and for a compact number
// CLDR's compact exponent after "c" ("1.2c3" is 1200 shown as "1.2K"); a leading sign is ignored.
export function operands(n: number | string): Operands | null {
  let s: string;
  let e = 0;
  if (typeof n === 'number') {
    if (!Number.isFinite(n)) return null;
    const abs = Math.abs(n);
    s = abs >= 1e21 ? plainDigits(abs) : roundHalfExpand(abs, 3);
  } else {
    s = n.trim().replace(/^[-+−]/, '');
    const exp = /^(\d*\.?\d*)[ce](\d+)$/.exec(s);
    if (exp) {
      e = Number(exp[2]);
      const [int, frac = ''] = exp[1].split('.');
      const digits = int + frac;
      const point = int.length + e;
      s = point >= digits.length ? digits + '0'.repeat(point - digits.length) : `${digits.slice(0, point)}.${digits.slice(point)}`;
      s = s.replace(/^0+(?=\d)/, '');
    }
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  }
  const [int, frac = ''] = s.split('.');
  const trimmed = frac.replace(/0+$/, '');
  return {
    n: Number(s),
    i: Number(int || '0'),
    v: frac.length,
    w: trimmed.length,
    f: Number(frac || '0'),
    t: Number(trimmed || '0'),
    e,
  };
}

// x ≥ 0 rounded half away from zero to at most `max` fraction digits, from its shortest decimal form (as ICU rounds
// a double), with trailing fraction zeros dropped: 1.005 → "1.01", 2.5 → "2.5", 1e-7 → "0".
function roundHalfExpand(x: number, max: number): string {
  let s = String(x);
  if (s.includes('e')) {
    const [mant, expText] = s.split('e');
    const exp = Number(expText);
    const [a, b = ''] = mant.split('.');
    const digits = a + b;
    const point = a.length + exp;
    s = point <= 0 ? `0.${'0'.repeat(-point)}${digits}` : point >= digits.length ? digits + '0'.repeat(point - digits.length) : `${digits.slice(0, point)}.${digits.slice(point)}`;
  }
  const [int, frac = ''] = s.split('.');
  if (frac.length <= max) return frac.replace(/0+$/, '') ? `${int}.${frac.replace(/0+$/, '')}` : int;
  const kept = int + frac.slice(0, max);
  const up = frac.charCodeAt(max) >= 53; // '5'
  let digits = kept;
  if (up) {
    const arr = kept.split('');
    let i = arr.length - 1;
    while (i >= 0) {
      if (arr[i] === '9') {
        arr[i] = '0';
        i--;
      } else {
        arr[i] = String.fromCharCode(arr[i].charCodeAt(0) + 1);
        break;
      }
    }
    digits = (i < 0 ? '1' : '') + arr.join('');
  }
  const intLen = digits.length - max;
  const whole = digits.slice(0, intLen).replace(/^0+(?=\d)/, '') || '0';
  const fraction = digits.slice(intLen).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

export const pluralCategory: PluralFn = (locale, n) => {
  const o = operands(n);
  if (!o) return 'other';
  return ruleOf(locale)(o);
};

// The categories a locale's messages may use, in CLDR order ("zero", "one", "two", "few", "many", "other").
export function pluralCategories(locale: string): Category[] {
  return [...(CATEGORIES.get(ruleOf(locale)) ?? ['other'])];
}
