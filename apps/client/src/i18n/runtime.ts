// The i18n runtime (design-worldwide §1.6, §1.11, §1.12, §4.1, §5.1): the active language's messages and
// formatters, and the functions every screen calls: t, fmt(), peek(), onLanguageChange(), isRTL() and dirSign().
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
import { bundles, peeks } from './generated/loaders';
import { resolvePrefs, type DeviceFormats, type Formats, type Listed } from './storage';

export type { Args, Key, TagFns, Tags } from './generated/keys';
export type { Language } from './generated/languages';
export type { Dir, RichPart } from './generated/core/index';
export type { FormatPrefs, Formatters } from './generated/core/types';

// The arguments t takes for a key: none for a key without arguments, else exactly the message's arguments.
export type ArgList<K extends Key> = K extends keyof Args ? [args: Args[K]] : [args?: undefined];

// How this platform reads an asset (an asset module id from generated/loaders, or a URL) as text.
export type AssetReader = (asset: number | string) => Promise<string>;

type Assets = { bundles: Readonly<Record<string, number | string>>; peeks: Readonly<Record<string, number | string>> };

const textTables = tables as unknown as TextTables;
const text = textOps(textTables);
const NO_DEVICE: DeviceFormats = { region: null, hourCycle: null, firstDay: null };

let reader: AssetReader | null = null;
let assets: Assets = { bundles, peeks };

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

export type LanguageChange = { locale: string; dir: Dir; prefs: FormatPrefs };
const listeners = new Set<(change: LanguageChange) => void>();

// The platform's asset reader (provider.tsx), and in tests other assets.
export function configure(options: { read?: AssetReader; assets?: Partial<Assets> }): void {
  if (options.read) reader = options.read;
  if (options.assets) assets = { ...assets, ...options.assets };
}

// The message for a key in the active language. Arguments are isolated (§1.7).
function t<K extends Key>(key: K, ...args: ArgList<K>): string {
  return active.i18n.t(key, args[0] as Values | undefined);
}
// No isolation marks: for text that leaves the app (share text, the clipboard, links, text input values).
t.plain = function plain<K extends Key>(key: K, ...args: ArgList<K>): string {
  return active.i18n.plain(key, args[0] as Values | undefined);
};
export { t };

// Strings and tag nodes, for <T>.
export function parts(key: Key, args?: Values): RichPart[] {
  return active.i18n.parts(key, args);
}

// Formatters at a clock of their own (fmt(now)), made from the active language's pack and prefs: per active language,
// one for each year a `now` was in.
let clocked: { of: Active; byYear: Map<string, Formatters> } | null = null;

// The active formatters: dates, times, numbers, units, money and names in the format locale (§4.1). With `now`, the
// same formatters at that clock: date() leaves out `now`'s year instead of the phone clock's (lib/format.ts longDate
// and shortDate, which take a now).
export function fmt(now?: Date): Formatters {
  if (!now || Number.isNaN(now.getTime())) return active.formatters;
  if (clocked?.of !== active) clocked = { of: active, byYear: new Map() };
  // The clock says only which year is this year (createFormatters): the year of `now` on the phone's clock, or in the
  // prefs' zone when they name one, where `now` itself is the key.
  const key = active.prefs.timeZone ? String(now.getTime()) : String(now.getFullYear());
  let at = clocked.byYear.get(key);
  if (!at) {
    const clock = new Date(now.getTime());
    at = createFormatters(active.pack, regions, active.prefs, text, () => clock);
    if (clocked.byYear.size >= 8) clocked.byYear.clear();
    clocked.byYear.set(key, at);
  }
  return at;
}

// The format locale as resolved on this device (§4.1); the phone sends it with its push device (§7.2).
export function formatPrefs(): FormatPrefs {
  return active.prefs;
}

// The formats chosen on this device (null: all automatic).
export function chosenFormats(): Formats | null {
  return active.formats;
}

export function locale(): string {
  return active.i18n.locale;
}

export function dir(): Dir {
  return active.i18n.dir;
}

// The app's direction, from its language (never I18nManager: react-native-web's is always false, §5.2).
export function isRTL(): boolean {
  return active.i18n.dir === 'rtl';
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
  for (const listener of [...listeners]) {
    try {
      listener(change);
    } catch (error) {
      console.warn('A language listener failed', error);
    }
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
  const code = locale();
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
  const name = active.formatters.languageName(code);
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
// the app is not in. Read once and kept.
export type Peek = {
  readonly locale: string;
  readonly dir: Dir;
  t<K extends Key>(key: K, ...args: ArgList<K>): string;
};

const peeked = new Map<string, Promise<Peek | null>>();

function peekOf(i18n: I18n): Peek {
  return {
    locale: i18n.locale,
    dir: i18n.dir,
    t: (key, ...args) => i18n.t(key, args[0] as Values | undefined),
  };
}

export function peek(code: string): Promise<Peek | null> {
  const kept = peeked.get(code);
  if (kept) return kept;
  const task = (async (): Promise<Peek | null> => {
    if (code === 'en') {
      return peekOf(createI18n({ locale: 'en', bundle: en, plural: pluralCategory, formatters: active.formatters }));
    }
    const asset = assets.peeks[code];
    if (asset === undefined) return null;
    const bundle = readBundle(await readAsset(asset), PEEK_HASH);
    if (!bundle) return null;
    return peekOf(
      createI18n({
        locale: code,
        dir: bundle.dir,
        bundle,
        plural: pluralCategory,
        formatters: active.formatters,
        keyMap: active.keyMap,
      }),
    );
  })().catch(() => null);
  peeked.set(code, task);
  task.then((p) => {
    if (!p) peeked.delete(code);
  });
  return task;
}
