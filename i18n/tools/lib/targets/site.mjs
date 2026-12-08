// The invite page's language files (DESIGN 9.2, Appendix C), written by `node i18n/tools/build.mjs --site`:
//
// - site/src/i/l/<code>.json for English and every language visible on the web: a flat object of the messages
//   `site.invite.<name>` (one segment after the area), each with its {@key} references resolved in that language.
//   Longer keys (`site.invite.quote.*`) are only there to be referred to. The page has no message runtime, so a site
//   message with arguments stops the build.
// - site/src/i/l/index.json: `languages` (English first, then by their own names), `rtl` (every right-to-left
//   language of i18n/locales.json) and `aliases` (the matching rules of i18n/core/locale.ts as a table, which
//   site/src/invite.js reads).
//
// The hand-made Afrikaans and Arabic files the page has had since before Release C are kept as they are, and listed,
// until those languages are visible (DESIGN 9.2); then this target writes them from their translations, which were
// seeded from them. Any other file in the folder is removed.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { aliasTable } from '../../../core/locale.ts';

export const DIR = 'site/src/i/l';
export const KEPT = ['af', 'ar'];
const PREFIX = 'site.invite.';

// The codes of languages that come in variants (core/locale.ts): a tag naming one of them means it or nothing, never
// the language alone (`es-419` is never `es`), so the table lists each as itself.
const VARIANTS = ['zh-Hans', 'zh-Hant', 'pt-BR', 'pt-PT', 'es-419'];

// The page's keys, in the English catalogue's order.
export function siteKeys(en) {
  const out = [];
  for (const key of en.keys()) {
    if (!key.startsWith(PREFIX)) continue;
    if (key.slice(PREFIX.length).includes('.')) continue;
    out.push(key);
  }
  return out;
}

// The alias table of index.json: core/locale.ts's rules, and each variant code as itself.
export function aliases() {
  const table = { ...aliasTable() };
  for (const code of VARIANTS) table[code] = code;
  const out = {};
  for (const k of Object.keys(table).sort()) out[k] = table[k];
  return out;
}

// One language's file as an object, or a message saying why it cannot be made.
export function strings(ctx, locale, keys) {
  const out = {};
  for (const key of keys) {
    const e = ctx.catalog.en.get(key);
    if (e.args && Object.keys(e.args).length) return { error: `${key} declares arguments; the invite page has no message runtime, so site messages take none (DESIGN Appendix C)` };
    const r = ctx.compiler.compiled(locale, key);
    if (r.error && r.from === 'en') return { error: `${key}: ${r.error.message}` };
    if (typeof r.compiled !== 'string') return { error: `${key} has arguments or tags; the invite page has no message runtime, so site messages take none (DESIGN Appendix C)` };
    if (r.compiled.trim() === '') return { error: `${key} is empty in ${locale}` };
    out[key.slice(PREFIX.length)] = r.compiled;
  }
  return { strings: out };
}

const json = (v) => `${JSON.stringify(v, null, 2)}\n`;

export default async function site(ctx) {
  const keys = siteKeys(ctx.catalog.en);
  if (keys.length === 0) ctx.fail('i18n/en/site/invite.json has no site.invite.<name> messages');
  const names = keys.map((k) => k.slice(PREFIX.length));
  const byCode = new Map(ctx.catalog.locales.map((l) => [l.code, l]));
  const visible = ctx.visible('web');

  const written = [];
  for (const code of visible) {
    const r = strings(ctx, code, keys);
    if (r.error) ctx.fail(`site: ${r.error}`);
    ctx.write(`${DIR}/${code}.json`, json(r.strings));
    written.push(code);
  }

  // The kept files are sources: read where the sources are, and they must have the English keys.
  const kept = [];
  for (const code of KEPT) {
    if (visible.includes(code)) continue;
    const file = join(ctx.root, DIR, `${code}.json`);
    if (!existsSync(file)) continue;
    let data;
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      ctx.fail(`site: ${DIR}/${code}.json is not valid JSON: ${e.message}`);
    }
    const have = Object.keys(data).sort().join();
    if (have !== [...names].sort().join()) {
      const lacks = names.filter((n) => !(n in data));
      const extra = Object.keys(data).filter((n) => !names.includes(n));
      ctx.fail(
        `site: ${DIR}/${code}.json is kept by hand until ${code} is visible (DESIGN 9.2) and must have exactly the English keys` +
          `${lacks.length ? `; it lacks ${lacks.join(', ')}` : ''}${extra.length ? `; it has ${extra.join(', ')} too` : ''}` +
          ` (its translations are in i18n/tr/${code}/site/invite.json)`,
      );
    }
    kept.push(code);
  }

  const others = [...written.filter((c) => c !== 'en'), ...kept].map((code) => ({ code, name: byCode.get(code)?.own || code }));
  const collator = new Intl.Collator('und');
  others.sort((a, b) => collator.compare(a.name, b.name) || (a.code < b.code ? -1 : 1));
  const index = {
    languages: [{ code: 'en', name: byCode.get('en')?.own || 'English' }, ...others],
    rtl: ctx.catalog.locales.filter((l) => !l.pseudo && l.dir === 'rtl').map((l) => l.code).sort(),
    aliases: aliases(),
  };
  ctx.write(`${DIR}/index.json`, json(index));

  // Anything else in the folder is a language that is no longer listed.
  const keep = new Set(['index.json', ...written.map((c) => `${c}.json`), ...kept.map((c) => `${c}.json`)]);
  const dir = ctx.path(DIR);
  if (existsSync(dir)) for (const name of readdirSync(dir)) if (!keep.has(name)) ctx.remove(`${DIR}/${name}`);
  ctx.log(`site: ${index.languages.map((l) => l.code).join(' ')}${kept.length ? ` (kept by hand: ${kept.join(' ')})` : ''}`);
}
