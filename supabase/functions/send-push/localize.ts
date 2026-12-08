// Words a notification in the language of the person it is for, just before it is sent (docs/worldwide/DESIGN.md
// 4.1, 7.2). push_render() makes today's English words in `data`, which an older send-push sends as they are, and
// beside them an `i18n` object: for the title, the message and the subtitle, the catalogue key (server.push.*,
// i18n/en/server/push.json) and its arguments, null where the words need no catalogue (a person's name as the
// title); the person's language; this phone's formats, the account's and the country; and the zone the words use.
//
// localize() replaces data.title, data.message and data.subtitle with the words in that language, in the formats
// the server rule gives (serverPrefs, i18n/core/format/server.ts), and drops `i18n`, so neither Firebase nor Apple
// ever receives it. The database's own words stand, exactly, when the language is not set (the person has never
// chosen one in a Release C build), unknown, or not a visible language here, when it is English in today's look
// (region ZA, 24-hour, ASCII digits: the look those words already have), when a key is unknown to the pack (a
// newer database), or when anything fails. A chat message's own text is cut to 300 graphemes with Intl.Segmenter,
// a photo's caption to 280, where today's SQL cuts code points.
//
// The packs are the build's (node i18n/tools/build.mjs --functions writes supabase/functions/_shared/i18n/), one
// file per visible language, loaded on first use and kept while this copy of the function is warm. Logs name an
// error's kind only, never a word of a notification. No Deno globals here, so the file runs under Node for tests.
import type { Ready } from './send.ts';
import { createI18n, type I18n } from '../_shared/i18n/core/index.ts';
import { createFormatters } from '../_shared/i18n/core/format/index.ts';
import { serverPrefs, type StoredFormats } from '../_shared/i18n/core/format/server.ts';
import { pluralCategory } from '../_shared/i18n/core/plural.ts';
import { textOps } from '../_shared/i18n/core/text.ts';
import { packs as builtPacks, type Pack } from '../_shared/i18n/packs.ts';
import regions from '../_shared/i18n/data/regions.json' with { type: 'json' };
import tables from '../_shared/i18n/data/text-tables.json' with { type: 'json' };

export type Loaders = Record<string, () => Promise<{ default: Pack }>>;
type Words = [string, Record<string, unknown>];
type PushI18n = {
  title?: Words | null;
  message?: Words | null;
  subtitle?: Words | null;
  locale?: string | null;
  device?: StoredFormats | null;
  account?: StoredFormats | null;
  country?: string | null;
  zone?: string | null;
};

const PREFIX = 'server.push.';
// The chat message itself: never translated, only cut.
const CHAT_TEXT = 'server.push.chat.text';
const CAPTION = 'server.push.chat.photoCaption';
export const PREVIEW_GRAPHEMES = 300;
export const CAPTION_GRAPHEMES = 280;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isWords = (v: unknown): v is Words =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && v[0].startsWith(PREFIX) && isObject(v[1]);

// Graphemes as Intl.Segmenter finds them (Deno and Node have it); code points where it is missing.
const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (s: string) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));

// As push_clip() in SQL: on one line, and at most n graphemes with "…" in the last place.
export function clip(text: string, n: number): string {
  const one = text.replace(/\s+/gu, ' ').trim();
  const g = graphemes(one);
  if (g.length <= n) return one;
  return g.slice(0, n - 1).join('').trimEnd() + '…';
}

// One pack per loader, loaded once while warm; a failed load is forgotten, so the next item tries again.
const loaded = new Map<() => Promise<{ default: Pack }>, Promise<Pack>>();
function packOf(load: () => Promise<{ default: Pack }>): Promise<Pack> {
  let p = loaded.get(load);
  if (!p) {
    p = load().then((m) => m.default);
    p.catch(() => loaded.delete(load));
    loaded.set(load, p);
  }
  return p;
}

let text: ReturnType<typeof textOps> | null = null;
// Formatters and messages per language and look; a few dozen at most while warm.
const made = new Map<string, I18n>();

function i18nFor(pack: Pack, prefs: ReturnType<typeof serverPrefs>, clock: () => Date): I18n {
  const id = `${pack.locale}|${pack.hash}|${JSON.stringify(prefs)}`;
  let i = made.get(id);
  if (!i) {
    if (!pack.format) throw new Error('no format data');
    text ??= textOps(tables as Parameters<typeof textOps>[0]);
    const formatters = createFormatters(pack.format, regions, prefs, text, clock);
    i = createI18n({ locale: pack.locale, dir: pack.dir, bundle: pack, plural: pluralCategory, formatters, now: clock });
    if (made.size >= 64) made.clear();
    made.set(id, i);
  }
  return i;
}

// The words for one field, or null to keep the database's.
function word(i: I18n, w: Words): string | null {
  const [key, args] = w;
  if (!i.has(key)) return null;
  if (key === CHAT_TEXT) return typeof args.text === 'string' ? clip(args.text, PREVIEW_GRAPHEMES) : null;
  if (key === CAPTION) return i.t(key, { ...args, caption: clip(String(args.caption ?? ''), CAPTION_GRAPHEMES) });
  return i.t(key, args);
}

// The item as it is sent: in the person's language, and without `i18n`. Never throws.
export async function localize(
  item: Ready & { i18n?: unknown },
  loaders: Loaders = builtPacks,
  clock: () => Date = () => new Date(),
): Promise<Ready> {
  const { i18n, ...sent } = item;
  if (!isObject(i18n)) return sent;
  const o = i18n as PushI18n;
  const locale = o.locale;
  // Not set, unknown or hidden: today's English, as the database wrote it.
  if (typeof locale !== 'string' || !Object.prototype.hasOwnProperty.call(loaders, locale)) return sent;
  const fields = (['title', 'message', 'subtitle'] as const).filter((f) => o[f] != null);
  if (fields.some((f) => !isWords(o[f]))) return sent;
  try {
    const pack = await packOf(loaders[locale]);
    const prefs = serverPrefs(
      { locale, device: o.device ?? null, account: o.account ?? null, country: o.country ?? null, zone: o.zone ?? null },
      regions,
      pack.format ?? undefined,
    );
    // English in today's look: the database's words are exactly that.
    if (locale === 'en' && prefs.region === 'ZA' && prefs.hourCycle === 'h23' && prefs.digits === 'latn') return sent;
    const i = i18nFor(pack, prefs, clock);
    const data = { ...sent.data };
    for (const f of fields) {
      const w = word(i, o[f] as Words);
      if (w === null) return sent; // a key this pack doesn't have: all of it stays today's English
      data[f] = w;
    }
    return { ...sent, data };
  } catch (error) {
    console.error('send-push: could not word a notification', error instanceof Error ? error.name : 'error');
    return sent;
  }
}
