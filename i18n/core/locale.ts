// Matching the phone's or browser's languages to the languages Voltrix offers (DESIGN 2.2).
//
// Order: the exact tag; then language plus script; then the rules for languages that come in variants (Chinese by
// script, Portuguese and Spanish by region) and the old or merged codes (`no` and `nn` to `nb`, `tl` to `fil`,
// `iw` to `he`, `in` to `id`, `ku` in Arabic script to `ckb`); then the language alone. A language that comes in
// variants never falls back to another variant: `es-AR` is Latin American Spanish or nothing, never Spain's, because
// a near variant shown silently is worse than English shown honestly (DESIGN 1.11).

export type Tag = { language: string; script: string; region: string };

// Old codes that devices still report (Android's Locale has said `iw`, `in` and `ji`), and codes Voltrix merges.
const LANGUAGE_ALIASES: Record<string, string> = {
  iw: 'he', in: 'id', ji: 'yi', jw: 'jv', mo: 'ro', tl: 'fil', no: 'nb', nn: 'nb',
};

// CLDR's parent locales for Portuguese (pt-PT's children) and Spanish (es-419's children).
const PT_PT = ['PT', 'AO', 'CH', 'CV', 'FR', 'GQ', 'GW', 'LU', 'MO', 'MZ', 'ST', 'TL'];
const ES_419 = [
  '419', 'AR', 'BO', 'BR', 'BZ', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'GT', 'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY',
  'SV', 'US', 'UY', 'VE',
];
const ZH_HANT = ['TW', 'HK', 'MO'];

// Languages that come in variants: the variant a tag means, or null when it means none Voltrix has.
function variant(t: Tag): string | null | undefined {
  if (t.language === 'zh') {
    if (t.script === 'Hans') return 'zh-Hans';
    if (t.script === 'Hant') return 'zh-Hant';
    if (t.script !== '') return null;
    return ZH_HANT.indexOf(t.region) >= 0 ? 'zh-Hant' : 'zh-Hans';
  }
  if (t.language === 'pt') return PT_PT.indexOf(t.region) >= 0 ? 'pt-PT' : 'pt-BR';
  if (t.language === 'es') return ES_419.indexOf(t.region) >= 0 ? 'es-419' : 'es';
  if (t.language === 'ku') return t.script === 'Arab' ? 'ckb' : null;
  return undefined;
}

// Parses a BCP 47 tag, a POSIX locale (`en_ZA.UTF-8@euro`) or an Android tag (`en-rZA`) into its first parts.
export function parseTag(input: string): Tag | null {
  if (typeof input !== 'string') return null;
  let s = input.trim();
  const dot = s.search(/[.@]/);
  if (dot >= 0) s = s.slice(0, dot);
  s = s.replace(/_/g, '-');
  if (s === '' || s === 'C' || s === 'POSIX' || s === 'und' || s === '*') return null;
  const parts = s.split('-');
  const language = parts[0].toLowerCase();
  if (!/^[a-z]{2,3}$/.test(language)) return null;
  let script = '';
  let region = '';
  for (let i = 1; i < parts.length; i++) {
    let p = parts[i];
    if (p.length === 1) break; // an extension (-u-, -x-) ends the part we use
    if (/^r[A-Za-z]{2}$/.test(p) && i === 1) p = p.slice(1); // Android resource form
    if (script === '' && region === '' && /^[A-Za-z]{4}$/.test(p)) script = p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
    else if (region === '' && /^(?:[A-Za-z]{2}|[0-9]{3})$/.test(p)) region = p.toUpperCase();
  }
  return { language, script, region };
}

export function formatTag(t: Tag): string {
  return [t.language, t.script, t.region].filter((x) => x !== '').join('-');
}

// The codes to try for a tag, best first.
export function candidates(input: string): string[] {
  const t = parseTag(input);
  if (!t) return [];
  const out: string[] = [];
  const add = (c: string) => {
    if (out.indexOf(c) < 0) out.push(c);
  };
  add(formatTag(t)); // exact
  if (t.script !== '') add(t.language + '-' + t.script);
  const lang = LANGUAGE_ALIASES[t.language] || t.language;
  const aliased: Tag = { language: lang, script: t.script, region: t.region };
  if (lang !== t.language) {
    add(formatTag(aliased));
    if (t.script !== '') add(lang + '-' + t.script);
  }
  const v = variant(aliased);
  if (v === null) return out; // a variant Voltrix does not have: no language-alone fallback
  if (v !== undefined) {
    add(v);
    return out;
  }
  add(lang);
  return out;
}

// The offered language a device tag means, or null.
export function matchLocale(input: string, supported: readonly string[]): string | null {
  for (const c of candidates(input)) {
    if (supported.indexOf(c) >= 0) return c;
  }
  return null;
}

// Up to `limit` distinct offered languages from the device's list, in its order (the picker's Suggested).
export function matchLocales(inputs: readonly string[], supported: readonly string[], limit = 3): string[] {
  const out: string[] = [];
  for (const input of inputs) {
    const m = matchLocale(input, supported);
    if (m !== null && out.indexOf(m) < 0) out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

// The variant and alias rules as a table from a tag to the code it means, for pages that have no matcher of
// their own (the invite page's index.json, DESIGN Appendix C).
export function aliasTable(): Record<string, string> {
  const t: Record<string, string> = {};
  for (const r of ZH_HANT) t['zh-' + r] = 'zh-Hant';
  for (const r of ['CN', 'SG', 'MY']) t['zh-' + r] = 'zh-Hans';
  t.zh = 'zh-Hans';
  for (const r of PT_PT) t['pt-' + r] = 'pt-PT';
  t.pt = 'pt-BR';
  for (const r of ES_419) if (r !== '419') t['es-' + r] = 'es-419';
  t['ku-Arab'] = 'ckb';
  for (const k of Object.keys(LANGUAGE_ALIASES)) t[k] = LANGUAGE_ALIASES[k];
  return t;
}
