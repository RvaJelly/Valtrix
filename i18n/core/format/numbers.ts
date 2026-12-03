// Numbers, percentages, compact numbers and amounts from CLDR patterns (DESIGN 4.4, 4.5), without Intl.

import type { Sign } from '../types.ts';
import type { View } from './pack.ts';

// ---------- Decimal strings ----------

// x ≥ 0 as plain decimal digits from its shortest form (String(x)), with no exponent: 1e-7 → "0.0000001".
export function plain(x: number): string {
  const s = String(x);
  if (!s.includes('e')) return s;
  const [mant, expText] = s.split('e');
  const exp = Number(expText);
  const [a, b = ''] = mant.split('.');
  const digits = a + b;
  const point = a.length + exp;
  if (point <= 0) return `0.${'0'.repeat(-point)}${digits}`;
  if (point >= digits.length) return digits + '0'.repeat(point - digits.length);
  return `${digits.slice(0, point)}.${digits.slice(point)}`;
}

function increment(digits: string): string {
  const arr = digits.split('');
  let i = arr.length - 1;
  while (i >= 0) {
    if (arr[i] === '9') {
      arr[i] = '0';
      i--;
    } else {
      arr[i] = String.fromCharCode(arr[i].charCodeAt(0) + 1);
      return arr.join('');
    }
  }
  return `1${arr.join('')}`;
}

export type Rounding = 'halfExpand' | 'trunc';

// A non-negative decimal string rounded to fraction digits between min and max: integer and fraction digits.
// Rounding works on the shortest decimal form, as ICU does for a double: 1.005 to two digits is 1.01.
export function fixed(dec: string, min: number, max: number, mode: Rounding = 'halfExpand'): { int: string; frac: string } {
  const [int0, frac0 = ''] = dec.split('.');
  let int = int0 || '0';
  let frac = frac0;
  if (frac.length > max) {
    const up = mode === 'halfExpand' && frac.charCodeAt(max) >= 53;
    const kept = int + frac.slice(0, max);
    const next = up ? increment(kept) : kept;
    int = next.slice(0, next.length - max) || '0';
    frac = next.slice(next.length - max);
  }
  frac = frac.replace(/0+$/, '');
  if (frac.length < min) frac = frac + '0'.repeat(min - frac.length);
  int = int.replace(/^0+(?=\d)/, '');
  return { int, frac };
}

// A non-negative decimal string below 10 rounded to `sig` significant digits (toward zero or half away from zero).
function significant(dec: string, sig: number, mode: Rounding): string {
  const [int, frac = ''] = dec.split('.');
  const intSig = int.replace(/^0+/, '').length;
  const lead = intSig ? 0 : (/^0*/.exec(frac)?.[0].length ?? 0);
  const { int: i, frac: f } = fixed(dec, 0, Math.max(0, sig - intSig + lead), mode);
  return f ? `${i}.${f}` : i;
}

// ---------- Patterns ----------

type Affixes = { prefix: string; suffix: string };
export type NumberPattern = {
  pos: Affixes;
  neg: Affixes | null; // null: the minus sign before the positive form
  minFrac: number;
  maxFrac: number;
  primary: number; // grouping size, 0 for none
  secondary: number;
  minInt: number;
};

const patternCache = new Map<string, NumberPattern>();

function affixes(part: string): { prefix: string; body: string; suffix: string } {
  const m = /^([^#0,.@]*)([#0,.@]+(?:E0+)?)(.*)$/.exec(part);
  if (!m) return { prefix: part, body: '0', suffix: '' };
  return { prefix: m[1], body: m[2], suffix: m[3] };
}

// "#,##0.###", "¤#,##0.00;¤-#,##0.00", "#,##,##0%" (CLDR number patterns).
export function parsePattern(pattern: string): NumberPattern {
  const hit = patternCache.get(pattern);
  if (hit) return hit;
  const [posText, negText] = splitUnquoted(pattern, ';');
  const pos = affixes(posText);
  const neg = negText !== undefined ? affixes(negText) : null;
  const [intPart, fracPart = ''] = pos.body.split('.');
  const groups = intPart.split(',');
  const primary = groups.length > 1 ? groups[groups.length - 1].length : 0;
  const secondary = groups.length > 2 ? groups[groups.length - 2].length : primary;
  const out: NumberPattern = {
    pos: { prefix: unquote(pos.prefix), suffix: unquote(pos.suffix) },
    neg: neg ? { prefix: unquote(neg.prefix), suffix: unquote(neg.suffix) } : null,
    minFrac: (fracPart.match(/0/g) ?? []).length,
    maxFrac: fracPart.length,
    primary,
    secondary,
    minInt: Math.max(1, (intPart.match(/0/g) ?? []).length),
  };
  patternCache.set(pattern, out);
  return out;
}

function splitUnquoted(text: string, sep: string): string[] {
  const out: string[] = [];
  let quoted = false;
  let cur = '';
  for (const ch of text) {
    if (ch === "'") quoted = !quoted;
    if (ch === sep && !quoted) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

// Pattern affix text with quotes removed; the special characters (%, ¤, -, +) are kept as markers in a private form:
// each becomes itself unless it was quoted, in which case it is escaped as \u0000 + char.
function unquote(text: string): string {
  let out = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") {
      if (text[i + 1] === "'") {
        out += "'";
        i++;
      } else quoted = !quoted;
      continue;
    }
    out += quoted && '%¤-+‰'.includes(ch) ? `\u0000${ch}` : ch;
  }
  return out;
}

// ---------- Symbols ----------

export type Symbols = {
  system: string;
  digits: string[]; // ten digit strings
  decimal: string;
  group: string;
  minus: string;
  plus: string;
  percent: string;
  time: string; // CLDR's timeSeparator, between hours, minutes and seconds in a timer
  minGroup: number;
};

export function symbolsOf(view: View, system: string): Symbols {
  const chars = view.digitsOf(system);
  const sys = chars ? system : 'latn';
  const has = sys === 'latn' || view.read(`numbers.${sys}.decimal`) !== null;
  const p = `numbers.${has ? sys : 'latn'}`;
  const text = (key: string, fallback: string) => view.text(`${p}.${key}`) ?? fallback;
  const minGroup = view.read('numbers.minGroup');
  return {
    system: sys,
    digits: [...(chars ?? '0123456789')],
    decimal: text('decimal', '.'),
    group: text('group', ','),
    minus: text('minus', '-'),
    plus: text('plus', '+'),
    percent: text('percent', '%'),
    time: text('time', ':'),
    minGroup: typeof minGroup === 'number' ? minGroup : 1,
  };
}

export function patternOf(view: View, symbols: Symbols, key: string, fallback: string): string {
  return view.text(`numbers.${symbols.system}.${key}`) ?? view.text(`numbers.latn.${key}`) ?? fallback;
}

export function localDigits(text: string, digits: string[]): string {
  if (digits[0] === '0') return text;
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    out += c >= 48 && c <= 57 ? digits[c - 48] : ch;
  }
  return out;
}

// ---------- Formatting ----------

function group(int: string, p: NumberPattern, symbols: Symbols, minGroup: number): string {
  if (!p.primary || int.length < p.primary + minGroup) return int;
  const parts: string[] = [];
  let rest = int;
  parts.unshift(rest.slice(-p.primary));
  rest = rest.slice(0, -p.primary);
  while (rest.length > p.secondary) {
    parts.unshift(rest.slice(-p.secondary));
    rest = rest.slice(0, -p.secondary);
  }
  if (rest) parts.unshift(rest);
  return parts.join(symbols.group);
}

// The digits of a number in the pattern's grouping, the locale's marks and digits.
export function body(int: string, frac: string, p: NumberPattern, symbols: Symbols, minGroup = symbols.minGroup): string {
  const padded = int.length < p.minInt ? '0'.repeat(p.minInt - int.length) + int : int;
  const text = group(padded, p, symbols, minGroup) + (frac ? symbols.decimal + frac : '');
  // Grouping and decimal marks are symbols, not digits: map only ASCII digits.
  return mapDigits(text, symbols);
}

function mapDigits(text: string, symbols: Symbols): string {
  if (symbols.digits[0] === '0') return text;
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    out += c >= 48 && c <= 57 ? symbols.digits[c - 48] : ch;
  }
  return out;
}

function fill(affix: string, symbols: Symbols, currency: string): string {
  let out = '';
  for (let i = 0; i < affix.length; i++) {
    const ch = affix[i];
    if (ch === '\u0000') {
      out += affix[++i];
      continue;
    }
    if (ch === '-') out += symbols.minus;
    else if (ch === '+') out += symbols.plus;
    else if (ch === '%') out += symbols.percent;
    else if (ch === '¤') out += currency;
    else out += ch;
  }
  return out;
}

// Whether a number shows as negative and whether it gets a plus sign, by the sign display (DESIGN 4.4). A number that
// rounds to zero never shows a minus sign.
export function signOf(negative: boolean, zero: boolean, sign: Sign): 'minus' | 'plus' | 'none' {
  if (zero) return sign === 'always' ? 'plus' : 'none';
  if (negative) return 'minus';
  return sign === 'auto' ? 'none' : 'plus';
}

// The whole number in its pattern: affixes, sign and digits.
export function assemble(
  digits: string,
  p: NumberPattern,
  symbols: Symbols,
  sign: 'minus' | 'plus' | 'none',
  currency = '',
): string {
  if (sign === 'minus') {
    if (p.neg) return fill(p.neg.prefix, symbols, currency) + digits + fill(p.neg.suffix, symbols, currency);
    return fill(`-${p.pos.prefix}`, symbols, currency) + digits + fill(p.pos.suffix, symbols, currency);
  }
  if (sign === 'plus') {
    // ICU puts the plus sign where the negative pattern has the minus sign.
    if (p.neg) {
      // The plus sign takes the minus sign's place, literal or not ("¤−#,##0.00" gives "R+1 250").
      const swap = (a: string) => a.replace(/(^|[^\u0000])[-\u2212]/, (_m, pre: string) => `${pre}+`);
      return fill(swap(p.neg.prefix), symbols, currency) + digits + fill(swap(p.neg.suffix), symbols, currency);
    }
    return fill(`+${p.pos.prefix}`, symbols, currency) + digits + fill(p.pos.suffix, symbols, currency);
  }
  return fill(p.pos.prefix, symbols, currency) + digits + fill(p.pos.suffix, symbols, currency);
}

export type Shown = { text: string; operand: string };

// A plain or percent number: the text, and the plural operand of what it shows (ASCII digits, visible fraction).
export function decimal(
  n: number,
  pattern: string,
  symbols: Symbols,
  opts: { min?: number; max?: number; sign?: Sign; scale?: number },
): Shown {
  const p = parsePattern(pattern);
  const min = opts.min ?? p.minFrac;
  const max = Math.max(min, opts.max ?? p.maxFrac);
  if (!Number.isFinite(n)) return { text: Number.isNaN(n) ? 'NaN' : `${n < 0 ? symbols.minus : ''}∞`, operand: '0' };
  const scaled = opts.scale ? shift(plain(Math.abs(n)), opts.scale) : plain(Math.abs(n));
  const { int, frac } = fixed(scaled, min, max);
  const zero = /^0*$/.test(int + frac);
  const text = assemble(body(int, frac, p, symbols), p, symbols, signOf(n < 0, zero, opts.sign ?? 'auto'));
  return { text, operand: frac ? `${int}.${frac}` : int };
}

// A decimal string times 10^k (k ≥ 0).
function shift(dec: string, k: number): string {
  const [a, b = ''] = dec.split('.');
  const frac = b + '0'.repeat(Math.max(0, k - b.length));
  const int = (a + frac.slice(0, k)).replace(/^0+(?=\d)/, '');
  const rest = frac.slice(k);
  return rest ? `${int}.${rest}` : int;
}

// Compact (DESIGN 4.4): CLDR's short patterns, rounded toward zero to whole numbers of the shown unit but at least
// two significant digits (ICU's compact default), grouped only from five digits; the operand of a message's plural
// carries CLDR's compact exponent ("1.2c3").
export function compact(
  n: number,
  view: View,
  symbols: Symbols,
  plural: (operand: string) => string,
  opts: { sign?: Sign; pattern: string },
): Shown {
  const p = parsePattern(opts.pattern);
  if (!Number.isFinite(n)) return decimal(n, opts.pattern, symbols, {});
  const dec = plain(Math.abs(n));
  const round = (value: string) => {
    if (value.split('.')[0].replace(/^0+/, '').length >= 2) return fixed(value, 0, 0, 'trunc');
    return fixed(significant(value, 2, 'trunc'), 0, 20);
  };
  const shown = (int: string, frac: string, affixes: NumberPattern, operand: string): Shown => {
    const zero = /^0*$/.test(int + frac);
    const text = assemble(body(int, frac, p, symbols, 2), affixes, symbols, signOf(n < 0, zero, opts.sign ?? 'auto'));
    return { text, operand };
  };
  const intDigits = dec.split('.')[0].replace(/^0+/, '').length;
  let key = Math.min(intDigits - 1, 14);
  let other: string | null = null;
  for (; key >= 3; key--) {
    other = view.text(`numbers.${symbols.system}.compact.${key}.other`);
    if (other) break;
  }
  // A pattern of "0" alone means no compact form at that magnitude (CLDR): the number as it is.
  const zeros = other && other !== '0' ? (/0+/.exec(other.replace(/'[^']*'/g, ''))?.[0].length ?? 0) : 0;
  if (key < 3 || !other || !zeros) {
    const { int, frac } = round(dec);
    return shown(int, frac, p, frac ? `${int}.${frac}` : int);
  }
  const divisor = key - (zeros - 1);
  const { int, frac } = round(unshift(dec, divisor));
  const value = frac ? `${int}.${frac}` : int;
  const operand = `${value}c${divisor}`;
  // The pattern goes by the plural form of the number as shown ("1 мян." for 1K in Mongolian), as ICU chooses it
  // before it sets the exponent; the operand returned for messages carries the exponent (DESIGN 1.8).
  const chosen = view.text(`numbers.${symbols.system}.compact.${key}.${plural(value)}`) ?? other;
  if (chosen === '0') return shown(int, frac, p, operand);
  const zero = /^0*$/.test(int + frac);
  const sign = signOf(n < 0, zero, opts.sign ?? 'auto');
  const digits = body(int, frac, p, symbols, 2);
  const [posPattern, negPattern] = splitUnquoted(chosen, ';');
  if (sign === 'none') return { text: fillCompact(posPattern, digits, '-'), operand };
  const mark = sign === 'minus' ? symbols.minus : symbols.plus;
  // A negative subpattern ("elfu 0;elfu -0") places the sign; else it goes first.
  if (negPattern !== undefined && /-/.test(negPattern.replace(/'[^']*'/g, ''))) return { text: fillCompact(negPattern, digits, mark), operand };
  return { text: mark + fillCompact(posPattern, digits, '-'), operand };
}

// A decimal string divided by 10^k.
function unshift(dec: string, k: number): string {
  const [a, b = ''] = dec.split('.');
  const int = a.length > k ? a.slice(0, a.length - k) : '0';
  const moved = (a.length > k ? a.slice(a.length - k) : '0'.repeat(k - a.length) + a) + b;
  const frac = moved.replace(/0+$/, '');
  return frac ? `${int}.${frac}` : int;
}

// A compact pattern ("0K", "00 тыс.", "0万", "elfu -0") with its run of zeros replaced by the digits and an unquoted
// "-" by the sign.
function fillCompact(pattern: string, digits: string, sign: string): string {
  let out = '';
  let done = false;
  let quoted = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "'") {
      if (pattern[i + 1] === "'") {
        out += "'";
        i++;
      } else quoted = !quoted;
      continue;
    }
    if (ch === '0' && !quoted) {
      if (!done) out += digits;
      done = true;
      continue;
    }
    if (ch === '-' && !quoted) {
      out += sign;
      continue;
    }
    out += ch;
  }
  return out;
}

// ---------- Money ----------

const isAsciiLetter = (ch: string) => /^[A-Za-z]$/.test(ch);

// How a currency symbol meets the number (the tool's symbolFlags): 1 and 2, a letter touches the number when the
// symbol comes before or after it; 4 and 8, the same for CLDR's currencySpacing (neither a symbol nor a space).
export function flagsOf(view: View, code: string, symbol: string): number {
  const stored = view.read(`currencies.${code}.space`);
  if (typeof stored === 'number') return stored;
  const first = symbol[0] ?? '';
  const last = symbol[symbol.length - 1] ?? '';
  return (isAsciiLetter(last) ? 5 : 0) | (isAsciiLetter(first) ? 10 : 0);
}

// An amount in its currency pattern: the alphaNextToNumber pattern when a letter of the symbol would touch the
// number, else the standard one with CLDR's currency spacing.
export function money(
  amount: number,
  fractionDigits: number,
  code: string,
  view: View,
  symbols: Symbols,
  sign: Sign,
): string {
  const symbol = view.text(`currencies.${code}.symbol`) ?? code;
  const flags = flagsOf(view, code, symbol);
  // A currency's own pattern (EUR in the en-150 family) takes the place of the locale's, as in ICU, which then looks
  // for no alphaNextToNumber variant.
  const own = view.text(`currencies.${code}.pattern`);
  const standard = own ?? patternOf(view, symbols, 'money', '¤#,##0.00');
  const alpha = own
    ? null
    : (view.text(`numbers.${symbols.system}.moneyAlpha`) ?? (symbols.system === 'latn' ? null : view.text('numbers.latn.moneyAlpha')));
  const before = (pattern: string) => {
    const pos = pattern.split(';')[0];
    return pos.indexOf('¤') < pos.search(/[#0]/);
  };
  let pattern = standard;
  let spacing = false;
  const symbolFirst = before(standard);
  const touches = (pattern: string) => {
    const pos = pattern.split(';')[0];
    const at = pos.indexOf('¤');
    if (symbolFirst) return /[#0]/.test(pos[at + 1] ?? '');
    return /[#0]/.test(pos[at - 1] ?? '');
  };
  // ICU takes the alphaNextToNumber pattern only for a symbol before the number; then, where the symbol still
  // touches the digits (en-ZA's is "¤#,##0.00" too), currency spacing ("R 1 250,50").
  if (alpha && symbolFirst && flags & 1 && touches(standard)) pattern = alpha;
  if (touches(pattern) && (symbolFirst ? flags & 4 : flags & 8)) spacing = true;
  const p = parsePattern(pattern);
  const dec = plain(Math.abs(amount));
  const { int, frac } = fixed(dec, fractionDigits, fractionDigits);
  const zero = /^0*$/.test(int + frac);
  const marks: Symbols = {
    ...symbols,
    decimal: view.text(`currencies.${code}.decimal`) ?? view.text(`numbers.${symbols.system}.moneyDecimal`) ?? symbols.decimal,
    group: view.text(`currencies.${code}.group`) ?? view.text(`numbers.${symbols.system}.moneyGroup`) ?? symbols.group,
  };
  let digits = body(int, frac, p, marks);
  if (spacing) {
    const space = view.text(`numbers.${symbols.system}.moneySpace`) ?? '\u00a0';
    digits = symbolFirst ? space + digits : digits + space;
  }
  return assemble(digits, p, symbols, signOf(amount < 0, zero, sign), symbol);
}
