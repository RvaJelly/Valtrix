// Money in Voltrix Coach: whole cents everywhere, shown in the viewer's format locale with CLDR's currency patterns,
// symbols and names (design-worldwide 4.5): in English with region ZA "R400", "R1 250" or "R1 250.50" as before (a
// space that never breaks between thousands, cents only when they aren't whole). Clients never see prices.

import { textOps, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';
import { fmt, t } from '@/i18n/runtime';
import { numberMarks } from '@/lib/format';

export type Currency = { code: string; name: string; symbol: string };

// South African rand first, then the currencies trainers near and far use most. All twelve have two minor digits in
// CLDR, and NGN keeps two (decision 22).
const CODES = ['ZAR', 'NAD', 'BWP', 'USD', 'GBP', 'EUR', 'AUD', 'NZD', 'CAD', 'KES', 'NGN', 'AED'];

export const MAX_PRICE_CENTS = 10_000_000;

const text = textOps(tables as unknown as TextTables);
const BIDI_MARKS = /[‎‏؜⁦-⁩]/g;

// A currency's name and symbol are read when shown, so they follow the language and region on screen.
function currency(code: string): Currency {
  return {
    code,
    // The name for one of it, as a sentence names it ("Owed in South African rand"): CLDR's, else the code.
    get name() {
      return fmt().currencyName(code, 1);
    },
    // The symbol as amounts show it, with the space that separates it from the number ("R", "KSh ").
    get symbol() {
      const f = fmt();
      const zero = f.number(0);
      return f.money(0, code).replace(BIDI_MARKS, '').replace(zero, '').replace(/[  ]/g, ' ');
    },
  };
}

export const CURRENCIES: Currency[] = CODES.map(currency);

export function currencyOf(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? currency(code);
}

export function currencySymbol(code: string): string {
  return currencyOf(code).symbol.trim();
}

// The amount without a symbol, as a field or a screen reader takes it: "1 250", "1 250.50".
function amount(cents: number): string {
  const whole = Math.round(cents);
  const digits = whole % 100 === 0 ? 0 : 2;
  return fmt().number(whole / 100, 'decimal', { min: digits, max: digits });
}

// "R400", "R1 250", "R1 250.50", "$80"; an unknown code goes first: "XYZ 5".
export function formatMoney(cents: number, currency: string): string {
  return fmt().money(cents, currency);
}

// What a screen reader says: "1 250 South African rand", "80 US dollars", else "5 XYZ".
export function spokenMoney(cents: number, currency: string): string {
  return t.plain('format.app.money.spoken', {
    amount: amount(cents),
    currency: fmt().currencyName(currency, Math.round(cents) / 100),
  });
}

// A typed price: "400", "400.5", "400,50", "1 250", "R1 250", "1,250.00". Empty is no price (null).
// `currency` names the symbol in the "too much" message. Digits and marks of any script are read first (Arabic
// "٤٠٠٫٥٠", full-width "４００"), as parseNumber reads them (design-worldwide 4.4, 4.5).
export function parseMoney(typed: string, currency = 'ZAR'): { cents: number | null; error: string | null } {
  let s = text.plain(typed).replace(BIDI_MARKS, '').trim().replace(/\s/g, '');
  if (!s) return { cents: null, error: null };
  // A symbol or code before or after the amount ("R", "$", "ZAR", "KSh", "400 €").
  const leads = [currency, currencySymbol(currency), ...CURRENCIES.map((c) => c.symbol.trim())]
    .map((x) => x.replace(/\s/g, ''))
    .filter((x) => x && !/\d/.test(x));
  for (const lead of leads) {
    if (s.toUpperCase().startsWith(lead.toUpperCase())) {
      s = s.slice(lead.length);
      break;
    }
    if (s.toUpperCase().endsWith(lead.toUpperCase())) {
      s = s.slice(0, -lead.length);
      break;
    }
  }
  const tooMuch = { cents: null, error: t('format.app.money.tooMuch', { max: formatMoney(MAX_PRICE_CENTS, currency) }) };
  const unclear = { cents: null, error: t('format.app.money.unclear', { whole: moneyInput(40000), cents: moneyInput(45050) }) };
  // The locale's own marks: the Arabic decimal mark and any decimal or group mark that is not "." or ",".
  const { decimal, group } = numberMarks();
  s = s.replace(/٫/g, '.').replace(/٬/g, '');
  if (decimal && decimal !== '.' && decimal !== ',') s = s.split(decimal).join('.');
  if (group && group !== '.' && group !== ',') s = s.split(group).join('');
  if (!/^[0-9.,]+$/.test(s)) return unclear;
  const marks = s.replace(/[0-9]/g, '');
  let normal = s;
  if (marks.includes('.') && marks.includes(',')) {
    // Both: the last one is the decimal mark, the other separates thousands.
    const last = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const other = last === '.' ? ',' : '.';
    normal = s.split(other).join('');
    if (last === ',') normal = normal.replace(',', '.');
  } else if (marks.length) {
    const mark = marks[0];
    if (marks.length > 1) {
      // "1,250,000": thousands only when every group after the first has three digits.
      const parts = s.split(mark);
      if (parts.slice(1).every((p) => p.length === 3)) normal = parts.join('');
      else return unclear;
    } else {
      const [whole, part] = s.split(mark);
      // "1,250" is a thousand and more, and so is "1.250" where "." groups thousands (German); "400,50" and "400.5"
      // are cents.
      if ((mark === ',' || mark === group) && part.length === 3 && whole.length > 0) normal = whole + part;
      else normal = `${whole}.${part}`;
    }
  }
  const match = /^(\d*)(?:\.(\d*))?$/.exec(normal);
  if (!match || (!match[1] && !match[2])) return unclear;
  if ((match[2] ?? '').length > 2) return unclear;
  const value = Number(`${match[1] || '0'}.${match[2] || '0'}`);
  if (!Number.isFinite(value)) return unclear;
  const cents = Math.round(value * 100);
  if (cents > MAX_PRICE_CENTS) return tooMuch;
  return { cents, error: null };
}

// What goes back into a price field: "400", "1 250.50", in the format locale's marks and digits. Thousands are
// grouped as amounts read everywhere else ("2 000"), with a plain space in a field; parseMoney ignores it.
export function moneyInput(cents: number | null): string {
  if (cents == null) return '';
  return amount(cents).replace(/[  ]/g, ' ');
}

// The price a new booking gets: the client's own, else the usual one.
export function priceFor(
  clientCents: number | null,
  usualCents: number | null,
): { cents: number | null; own: boolean } {
  if (clientCents != null) return { cents: clientCents, own: true };
  return { cents: usualCents, own: false };
}

// "R400", or "Free" for 0, in rows; totals show R0 through formatMoney.
export function priceLabel(cents: number | null, currency: string): string | null {
  if (cents == null) return null;
  return cents === 0 ? t('format.app.money.free') : formatMoney(cents, currency);
}
