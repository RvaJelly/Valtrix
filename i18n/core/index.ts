// createI18n(): one language's messages, ready to render (DESIGN 1.5, 1.6, 1.11).
//
// The apps (F4) make one instance per active language: they pass the bundle (English from generated/en.ts, any
// other language read from its .i18n asset), the plural rules and the formatters made by F1b's createFormatters.
// Nothing here imports F1b's files: they are passed in.

import type { Compiled, FormatPack, PluralFn } from './types.ts';
import { renderRich, renderText, type MessageFormatters, type RenderEnv, type RichPart, type Values } from './render.ts';
import { dirOf, type Dir } from './bidi.ts';

export type { Dir } from './bidi.ts';
export type { MessageFormatters, RichPart, Values } from './render.ts';
export { dirOf, isRtl, isolate, isolateLtr, stripMarks, FSI, LRI, PDI, LRM, RLM } from './bidi.ts';
export { textOps, type Text, type TextTables } from './text.ts';
export { fold, collator, matches, type Sorter, type CollatorOptions } from './fold.ts';
export { matchLocale, matchLocales, parseTag, aliasTable } from './locale.ts';

export const BUNDLE_VERSION = 1;

// The word for 00:00 on an English 12-hour clock (DESIGN 4.3): the message of this key, as the apps' time24() writes
// it. The functions' packs hold server messages only, so the word stands here too (i18n/tests/midnight.test.mjs keeps
// the two the same); it is English only and never translated.
export const MIDNIGHT_KEY = 'format.app.time.midnight';
export const MIDNIGHT = 'midnight';

// A compiled bundle as the build writes it: messages in key order, with the hash of the key list. English
// (generated/en.ts), peek bundles and the functions' packs carry their key list; a language's .i18n asset does not,
// and is read with the English key list.
export type BundleData = {
  v: number;
  locale: string;
  dir: Dir;
  hash: string;
  keys?: readonly string[];
  messages: readonly Compiled[];
  format?: FormatPack | null;
  missing?: number; // keys filled with English because no translation exists
  stale?: number; // keys filled with English because the translation's English has changed
};

export type I18nOptions = {
  locale: string;
  dir?: Dir;
  bundle: BundleData;
  keys?: readonly string[]; // the key list, when the bundle has none
  plural: PluralFn;
  formatters: MessageFormatters;
  now?: () => Date; // for relative times; the clock by default
  keyMap?: boolean; // test builds' ?i18n=keys: every message is its key's number, ⟦n⟧ (DESIGN 11)
};

export interface I18n {
  readonly locale: string;
  readonly dir: Dir;
  readonly hash: string;
  t(key: string, args?: Values): string;
  plain(key: string, args?: Values): string; // no isolation marks: text that leaves the app (DESIGN 1.7)
  parts(key: string, args?: Values): RichPart[]; // for <T>: strings and tag nodes
  has(key: string): boolean;
  index(key: string): number; // the key's number in the key list, -1 when unknown
}

export function createI18n(o: I18nOptions): I18n {
  const keys = o.bundle.keys || o.keys;
  if (!keys) throw new Error('createI18n: the bundle has no key list and none was given');
  if (keys.length !== o.bundle.messages.length) {
    throw new Error(`createI18n: ${keys.length} keys but ${o.bundle.messages.length} messages`);
  }
  const at = new Map<string, number>();
  for (let i = 0; i < keys.length; i++) at.set(keys[i], i);
  const dir = o.dir || dirOf(o.locale);
  const messages = o.bundle.messages;
  const midnightAt = at.get(MIDNIGHT_KEY);
  const midnight = midnightAt === undefined ? MIDNIGHT : messages[midnightAt];
  const env: RenderEnv = {
    locale: o.locale,
    rtl: dir === 'rtl',
    plural: o.plural,
    formatters: o.formatters,
    now: o.now || (() => new Date()),
    midnight: typeof midnight === 'string' ? midnight : MIDNIGHT,
  };
  const mark = (i: number) => '⟦' + i + '⟧';
  return {
    locale: o.locale,
    dir,
    hash: o.bundle.hash,
    t(key, args) {
      const i = at.get(key);
      if (i === undefined) return key;
      if (o.keyMap) return mark(i);
      return renderText(messages[i], args, env, 'isolated');
    },
    plain(key, args) {
      const i = at.get(key);
      if (i === undefined) return key;
      if (o.keyMap) return mark(i);
      return renderText(messages[i], args, env, 'plain');
    },
    parts(key, args) {
      const i = at.get(key);
      if (i === undefined) return [key];
      if (o.keyMap) return [mark(i)];
      return renderRich(messages[i], args, env);
    },
    has(key) {
      return at.has(key);
    },
    index(key) {
      const i = at.get(key);
      return i === undefined ? -1 : i;
    },
  };
}

function isCompiled(c: unknown): boolean {
  return typeof c === 'string' || Array.isArray(c);
}

// Reads a language's .i18n asset: null when it is damaged or was built for another key list, in which case the app
// stays in English and says so (DESIGN 1.11).
export function readBundle(text: string, expectHash: string): BundleData | null {
  let b: unknown;
  try {
    b = JSON.parse(text);
  } catch {
    return null;
  }
  if (!b || typeof b !== 'object') return null;
  const o = b as Record<string, unknown>;
  if (o.v !== BUNDLE_VERSION || typeof o.locale !== 'string' || typeof o.hash !== 'string') return null;
  if (o.hash !== expectHash) return null;
  if (!Array.isArray(o.messages) || !o.messages.every(isCompiled)) return null;
  if (o.dir !== 'ltr' && o.dir !== 'rtl') return null;
  return b as BundleData;
}
