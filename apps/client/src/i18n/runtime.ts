// The i18n runtime (design-worldwide §1.6, §1.11, §1.12, §4.1, §5.1): the active language's messages and
// formatters, and the functions every screen calls: t, fmt(), peek(), onLanguageChange(), isRTL() and dirSign(); and
// inEnglish(), which runs the format helpers in English for the owner centre (decision 19, §5.4).
//
// It imports nothing from React, React Native or Expo, so Node tests load it (tests/language-runtime.test.ts). The
// provider (provider.tsx) gives it the platform's way to read an asset (configure) and activates each language once
// its bundle is read. English is compiled into the JavaScript bundle and active from the first frame. The same file
// in both apps.
//
// t is a plain function over the active language, not a hook: a language change remounts every screen
// (lib/settings.tsx), so each draws again with the new language. Never call t at module top level: a module constant
// made with t would keep English. Module constants hold keys (`const TITLE: Key = '...'`).
import {
  collator,
  createI18n,
  dirOf,
  matches,
  readBundle,
  textOps,
  type BundleData,
  type Dir,
  type I18n,
  type RichPart,
  type TextTables,
  type Values,
} from './generated/core/index';
import { createFormatters } from './generated/core/format/index';
import { pluralCategory } from './generated/core/plural';
import type { FormatPack, FormatPrefs, Formatters } from './generated/core/types';
import regions from './generated/data/regions.json';
import tables from './generated/data/text-tables.json';
import { en } from './generated/en';
import { KEY_HASH, PEEK_HASH, type Args, type Key } from './generated/keys';
import { LANGUAGES, type Language } from './generated/languages';
import { bundles, formatPacks, peeks } from './generated/loaders';
import { resolvePrefs, type DeviceFormats, type Formats, type Listed } from './storage';

export type { Args, Key, TagFns, Tags } from './generated/keys';
export type { Language } from './generated/languages';
export type { Dir, RichPart } from './generated/core/index';
export type { FormatPrefs, Formatters } from './generated/core/types';

// The arguments t takes for a key: none for a key without arguments, else exactly the message's arguments.
export type ArgList<K extends Key> = K extends keyof Args ? [args: Args[K]] : [args?: undefined];

// How this platform reads an asset (an asset module id from generated/loaders, or a URL) as text.
export type AssetReader = (asset: number | string) => Promise<string>;

type AssetMap = Readonly<Record<string, number | string>>;
type Assets = { bundles: AssetMap; peeks: AssetMap; formatPacks: AssetMap };

const textTables = tables as unknown as TextTables;
const text = textOps(textTables);
const NO_DEVICE: DeviceFormats = { region: null, hourCycle: null, firstDay: null };

let reader: AssetReader | null = null;
let assets: Assets = { bundles, peeks, formatPacks };

type Active = {
  i18n: I18n;
  formatters: Formatters;
  prefs: FormatPrefs;
  pack: FormatPack;
  formats: Formats | null;
  device: DeviceFormats;
  keyMap: boolean;
};

function packOf(bundle: BundleData): FormatPack {
  return (bundle.format ?? en.format) as FormatPack;
}

function make(locale: string, bundle: BundleData, formats: Formats | null, device: DeviceFormats, keyMap: boolean): Active {
  const pack = packOf(bundle);
  const prefs = resolvePrefs(locale, formats, device, pack as Record<string, unknown>, regions);
  const formatters = createFormatters(pack, regions, prefs, text);
  const i18n = createI18n({
    locale,
    dir: bundle.dir ?? dirOf(locale),
    bundle,
    keys: en.keys,
    plural: pluralCategory,
    formatters,
    keyMap,
  });
  return { i18n, formatters, prefs, pack, formats, device, keyMap };
}

let active: Active = make('en', en, null, NO_DEVICE, false);
let activeBundle: BundleData = en;

// English, region ZA, with nothing chosen: 24-hour, weeks from Monday, Latin digits, the phone's clock (§4.1), as every
// date and time was before Release C. Made at the first inEnglish() and kept: nothing it is made from changes.
const ENGLISH_ZA: Readonly<Formats> = Object.freeze({ region: 'ZA', hourCycle: null, firstDay: null, digits: null });
let english: Active | null = null;
// English while inEnglish() runs, else null.
let scope: Active | null = null;

// The language the reads below answer for: English inside inEnglish(), else the active language.
function current(): Active {
  return scope ?? active;
}

// Runs `run` with the reads of the language below (t, t.plain, parts, fmt(), formatPrefs(), locale(), dir(), isRTL(),
// dirSign(), languageName(), searchMatches()) answering English, region ZA, with nothing chosen, and returns what `run`
// returns: the lib/format.ts helpers, which keep their names and signatures, give English and today's look whatever
// the person's language and Units and formats (`inEnglish(() => shortDate(d))`). The owner centre stays English and
// as before Release C (decision 19, §5.4).
//
// Nothing else changes: the active language stays active, no listener is told, and what keeps state (activate(),
// applyFormats(), chosenFormats(), accountLocale(), peek()) reads the active language. The scope ends when `run`
// returns or throws, and a scope inside a scope ends in the outer one; only what `run` does before it returns is in
// English (an async function's steps after its first await are not). A language change in progress (the provider
// reading a bundle and fonts) has not touched the active language yet, and inEnglish() never reads it: inside the scope
// the helpers give English before, during and after the change, and outside it the language that is active at that
// moment. A change made inside `run` (activate(), applyFormats()) makes its language active for the app, tells the
// listeners outside the scope, and shows once the scope ends.
export function inEnglish<T>(run: () => T): T {
  english ??= make('en', en, ENGLISH_ZA, NO_DEVICE, false);
  const outer = scope;
  scope = english;
  try {
    return run();
  } finally {
    scope = outer;
  }
}

export type LanguageChange = { locale: string; dir: Dir; prefs: FormatPrefs };
const listeners = new Set<(change: LanguageChange) => void>();

// The platform's asset reader (provider.tsx), and in tests other assets.
export function configure(options: { read?: AssetReader; assets?: Partial<Assets> }): void {
  if (options.read) reader = options.read;
  if (options.assets) assets = { ...assets, ...options.assets };
}

// The message for a key in the active language. Arguments are isolated (§1.7).
function t<K extends Key>(key: K, ...args: ArgList<K>): string {
  return current().i18n.t(key, args[0] as Values | undefined);
}
// No isolation marks: for text that leaves the app (share text, the clipboard, links, text input values).
t.plain = function plain<K extends Key>(key: K, ...args: ArgList<K>): string {
  return current().i18n.plain(key, args[0] as Values | undefined);
};
export { t };

// Strings and tag nodes, for <T>.
export function parts(key: Key, args?: Values): RichPart[] {
  return current().i18n.parts(key, args);
}

// Formatters at a clock of their own (fmt(now)), made from a language's pack and prefs: per active language (and the
// English of inEnglish()), one for each year a `now` was in.
const clocked = new WeakMap<Active, Map<string, Formatters>>();

// The active formatters: dates, times, numbers, units, money and names in the format locale (§4.1). With `now`, the
// same formatters at that clock: date() leaves out `now`'s year instead of the phone clock's (lib/format.ts longDate
// and shortDate, which take a now).
export function fmt(now?: Date): Formatters {
  const of = current();
  if (!now || Number.isNaN(now.getTime())) return of.formatters;
  let byYear = clocked.get(of);
  if (!byYear) {
    byYear = new Map();
    clocked.set(of, byYear);
  }
  // The clock says only which year is this year (createFormatters): the year of `now` on the phone's clock, or in the
  // prefs' zone when they name one, where `now` itself is the key.
  const key = of.prefs.timeZone ? String(now.getTime()) : String(now.getFullYear());
  let at = byYear.get(key);
  if (!at) {
    const clock = new Date(now.getTime());
    at = createFormatters(of.pack, regions, of.prefs, text, () => clock);
    if (byYear.size >= 8) byYear.clear();
    byYear.set(key, at);
  }
  return at;
}

// The format locale as resolved on this device (§4.1); the phone sends it with its push device (§7.2).
export function formatPrefs(): FormatPrefs {
  return current().prefs;
}

// The formats chosen on this device (null: all automatic).
export function chosenFormats(): Formats | null {
  return active.formats;
}

export function locale(): string {
  return current().i18n.locale;
}

export function dir(): Dir {
  return current().i18n.dir;
}

// The app's direction, from its language (never I18nManager: react-native-web's is always false, §5.2).
export function isRTL(): boolean {
  return current().i18n.dir === 'rtl';
}

// 1 left to right, -1 right to left: multiplies a translateX that must follow the reading direction (§5.5).
export function dirSign(): 1 | -1 {
  return isRTL() ? -1 : 1;
}

// Called after each change of language or formats (§2.6 step 6): the notifications code renames its Android
// channels, reschedules reminders and sends the phone's formats. Returns the function that stops listening.
export function onLanguageChange(listener: (change: LanguageChange) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function changed(before: Active, after: Active): boolean {
  const a = before.prefs;
  const b = after.prefs;
  return (
    before.i18n.locale !== after.i18n.locale ||
    a.region !== b.region ||
    a.hourCycle !== b.hourCycle ||
    a.firstDay !== b.firstDay ||
    a.digits !== b.digits
  );
}

function swap(next: Active, bundle: BundleData) {
  const before = active;
  active = next;
  activeBundle = bundle;
  if (!changed(before, next)) return;
  const change: LanguageChange = { locale: next.i18n.locale, dir: next.i18n.dir, prefs: next.prefs };
  // The listeners read the new language, even when the change was made inside inEnglish().
  const outer = scope;
  scope = null;
  try {
    for (const listener of [...listeners]) {
      try {
        listener(change);
      } catch (error) {
        console.warn('A language listener failed', error);
      }
    }
  } finally {
    scope = outer;
  }
}

// Makes a language active with its bundle (from loadLanguage), the formats chosen on this device and what the device
// says. keyMap: test builds' ?i18n=keys (§11).
export function activate(
  code: string,
  bundle: BundleData,
  options: { formats: Formats | null; device: DeviceFormats; keyMap?: boolean },
): void {
  swap(make(code, bundle, options.formats, options.device, options.keyMap ?? active.keyMap), bundle);
}

// New formats for the active language (Units and formats, or the device's own changing).
export function applyFormats(formats: Formats | null, device: DeviceFormats = active.device): void {
  swap(make(active.i18n.locale, activeBundle, formats, device, active.keyMap), activeBundle);
}

// The languages this build lists on this platform: English and every language in the platform's loader (§1.5).
export function listed(): Language[] {
  return LANGUAGES.filter((l) => l.code === 'en' || Object.prototype.hasOwnProperty.call(assets.bundles, l.code));
}

export function listedCodes(): Listed[] {
  return listed().map((l) => ({ code: l.code, dir: l.dir, pseudo: l.pseudo }));
}

export function languageOf(code: string): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

// The app language as the account may hold it (sign-up metadata, set_my_language): never a pseudo-locale (§2.5).
export function accountLocale(): string | undefined {
  const code = active.i18n.locale;
  return languageOf(code)?.pseudo ? undefined : code;
}

// Whether a search query matches a text: every word of the query, folded for case, accents, width and digits with
// the app language's rules (§4.9).
export function searchMatches(query: string, text: string): boolean {
  return matches(query, text, locale(), textTables);
}

// The root collation: the order of the picker's languages by their own names (§2.2).
export function compareRoot(a: string, b: string): number {
  return collator('root', undefined, textTables).compare(a, b);
}

// A language's name in the active language (CLDR), or its English name when CLDR has none (§2.2).
export function languageName(code: string): string {
  const name = current().formatters.languageName(code);
  if (name && name !== code) return name;
  return languageOf(code)?.english ?? code;
}

async function readAsset(asset: number | string): Promise<string> {
  if (!reader) throw new Error('i18n: no asset reader');
  return reader(asset);
}

// A language's full bundle: English at once, any other read from its asset (§1.12). null when this build does not
// list it, or the asset cannot be read or was built for another key list (§1.11).
export async function loadLanguage(code: string): Promise<BundleData | null> {
  if (code === 'en') return en;
  const asset = assets.bundles[code];
  if (asset === undefined) return null;
  try {
    return readBundle(await readAsset(asset), KEY_HASH);
  } catch {
    return null;
  }
}

// Another language's peek messages (§1.12): a few messages marked `peek`, so a card can ask a question in a language
// the app is not in, and the WhatsApp invite can be written in the language its client reads. Their numbers, dates and
// plurals are in that language too: each peek has the formatters of its own language, with the formats chosen on this
// device and what the device says, as the app would show them in that language. t isolates arguments as the app's t
// does; plain is t.plain's text that leaves the app (§1.7): no isolation marks, and LRM around left-to-right values in
// a right-to-left language.
export type Peek = {
  readonly locale: string;
  readonly dir: Dir;
  t<K extends Key>(key: K, ...args: ArgList<K>): string;
  plain<K extends Key>(key: K, ...args: ArgList<K>): string;
};

// A language's peek bundle and its format pack (null when it could not be read), read once and kept.
type Peeked = { bundle: BundleData; pack: FormatPack | null };
const peeked = new Map<string, Promise<Peeked | null>>();
// The peeks made for one active language and its formats, by language code.
const peeksMade = new WeakMap<Active, Map<string, Peek>>();

// The format pack of a peeked language. A peek bundle holds messages only, so the pack is an asset of its own beside it
// (bundles/format/<code>.i18n, about 20 KB: the `format` of the language's full bundle, which is never read for a
// peek); English's is in the JavaScript bundle and the active language's is in memory. A language with no pack yet has
// English's, as packOf gives the app. null when the asset cannot be read.
async function peekPack(code: string): Promise<FormatPack | null> {
  if (code === 'en') return packOf(en);
  if (code === active.i18n.locale) return active.pack;
  const asset = assets.formatPacks[code];
  if (asset === undefined) return null;
  try {
    const data = JSON.parse(await readAsset(asset)) as { v?: unknown; locale?: unknown; format?: FormatPack | null };
    if (data.v !== 1 || data.locale !== code) return null;
    return data.format ?? packOf(en);
  } catch {
    return null;
  }
}

async function readPeek(code: string): Promise<Peeked | null> {
  if (code === 'en') return { bundle: en, pack: packOf(en) };
  const asset = assets.peeks[code];
  if (asset === undefined) return null;
  // Both at once: neither needs the other.
  const [text, pack] = await Promise.all([readAsset(asset), peekPack(code)]);
  const bundle = readBundle(text, PEEK_HASH);
  return bundle ? { bundle, pack } : null;
}

function peekOf(code: string, { bundle, pack }: Peeked): Peek {
  // The active language's own formatters when the peek is in that language, or when its pack could not be read (as
  // before peeks had their own); else the language's, made as make() makes the active language's.
  const formatters =
    code === active.i18n.locale || !pack
      ? active.formatters
      : createFormatters(pack, regions, resolvePrefs(code, active.formats, active.device, pack as Record<string, unknown>, regions), text);
  const i18n = createI18n({
    locale: code,
    dir: bundle.dir ?? dirOf(code),
    bundle,
    plural: pluralCategory,
    formatters,
    keyMap: code === 'en' ? undefined : active.keyMap,
  });
  return {
    locale: i18n.locale,
    dir: i18n.dir,
    t: (key, ...args) => i18n.t(key, args[0] as Values | undefined),
    plain: (key, ...args) => i18n.plain(key, args[0] as Values | undefined),
  };
}

export function peek(code: string): Promise<Peek | null> {
  let task = peeked.get(code);
  if (!task) {
    task = readPeek(code).catch(() => null);
    peeked.set(code, task);
    const kept = task;
    kept.then((p) => {
      if (!p && peeked.get(code) === kept) peeked.delete(code);
    });
  }
  return task.then((data) => {
    if (!data) return null;
    // Made once for the active language and its formats: a change of either makes the next peek anew.
    const at = active;
    let made = peeksMade.get(at);
    if (!made) {
      made = new Map();
      peeksMade.set(at, made);
    }
    let p = made.get(code);
    if (!p) {
      p = peekOf(code, data);
      made.set(code, p);
    }
    return p;
  });
}
