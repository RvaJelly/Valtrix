// Isolation marks and the direction of a locale (DESIGN 1.7, 11).
//
// Runtime code: no Intl, no imports outside core/ and data/, erasable TypeScript only, so the same file runs in
// Node, Hermes and Deno.

export const LRM = '‎'; // LEFT-TO-RIGHT MARK
export const RLM = '‏'; // RIGHT-TO-LEFT MARK
export const LRI = '⁦'; // LEFT-TO-RIGHT ISOLATE
export const RLI = '⁧'; // RIGHT-TO-LEFT ISOLATE
export const FSI = '⁨'; // FIRST STRONG ISOLATE
export const PDI = '⁩'; // POP DIRECTIONAL ISOLATE
export const RLO = '‮'; // RIGHT-TO-LEFT OVERRIDE
export const PDF = '‬'; // POP DIRECTIONAL FORMATTING

export type Dir = 'ltr' | 'rtl';

// Languages written right to left in their default script, and scripts that are right to left whatever the
// language. A script subtag decides first: `az-Arab` is right to left, `ku-Latn` left to right.
const RTL_LANGUAGES = new Set([
  'ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ks', 'lrc', 'mzn', 'nqo', 'ps', 'sd', 'syr', 'ug', 'ur', 'yi',
]);
const RTL_SCRIPTS = new Set([
  'Adlm', 'Arab', 'Aran', 'Hebr', 'Mand', 'Mend', 'Nkoo', 'Rohg', 'Samr', 'Syrc', 'Thaa', 'Yezi',
]);

// `ar-XB` is the right-to-left pseudo-locale (DESIGN 11); `en-XA` stays left to right.
export function dirOf(locale: string): Dir {
  const parts = locale.replace(/_/g, '-').split('-');
  const lang = (parts[0] || '').toLowerCase();
  if (locale === 'ar-XB') return 'rtl';
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (p.length === 4 && /^[A-Za-z]{4}$/.test(p)) {
      const script = p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      return RTL_SCRIPTS.has(script) ? 'rtl' : 'ltr';
    }
    if (p.length === 1) break; // an extension starts: no script subtag after it
  }
  return RTL_LANGUAGES.has(lang) ? 'rtl' : 'ltr';
}

export function isRtl(locale: string): boolean {
  return dirOf(locale) === 'rtl';
}

// `text` and `name` arguments: FSI ... PDI, so text in either direction cannot reorder the sentence around it.
export function isolate(text: string): string {
  return text === '' ? '' : FSI + text + PDI;
}

// `ltr` arguments (phone numbers, codes, addresses, links): LRI ... PDI.
export function isolateLtr(text: string): string {
  return text === '' ? '' : LRI + text + PDI;
}

// Text that leaves the app (t.plain): no isolates. In a right-to-left language an `ltr` value is held in place
// with LRM on both sides (DESIGN 1.7).
export function plainLtr(text: string, rtl: boolean): string {
  return rtl && text !== '' ? LRM + text + LRM : text;
}

// Every directional formatting character: the marks above and the embeddings and overrides.
const MARKS = /[؜‎‏‪-‮⁦-⁩]/g;

export function stripMarks(text: string): string {
  return text.replace(MARKS, '');
}

export function hasMarks(text: string): boolean {
  return /[؜‎‏‪-‮⁦-⁩]/.test(text);
}
