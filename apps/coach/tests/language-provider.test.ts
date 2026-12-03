/// <reference types="node" />
// src/i18n/provider.tsx (design-worldwide §2.5, §2.8): what Home offers, through the provider's own code. Node cannot
// load a .tsx file or React Native, so the test compiles provider.tsx with the app's TypeScript into a temporary
// module whose imports are stand-ins; the rules it calls (storage.ts) are the real ones. One app, one language: the
// provider keeps its state in the module, so each test loads a copy of its own. The same file in both apps.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ts from 'typescript';

import { LANGUAGE_KEY, readRecord, writeRecord, type AccountLanguage, type LanguageRecord } from '@/i18n/storage';

const I18N = fileURLToPath(new URL('../src/i18n/', import.meta.url));

type Language = { code: string; own: string; english: string; dir: 'ltr' | 'rtl'; pseudo: boolean };

// What the stand-ins read and record, on globalThis.__provider.
type Harness = {
  device: string[];
  languages: Language[];
  storage: Map<string, string>;
  auth: {
    loading: boolean;
    session: object | null;
    profile: (AccountLanguage & { id: string }) | null;
    profileStatus: 'fresh' | 'stale';
  };
  rpcs: { fn: string; args: unknown }[];
  hook: number;
  deps: (readonly unknown[] | undefined)[];
  slots: unknown[];
};

type Value = { locale: string; offer: string | null; ready: boolean; chosen: boolean };
type Provider = { LanguageProvider: (props: { app: string; children: null }) => { props: { value: Value } } };

// The stand-ins written by hand, by the name provider.tsx imports: what the offer rules depend on (React's hooks and
// elements, AsyncStorage, the device's languages, the platform, the account, set_my_language, the start's direction
// check and the runtime's languages), and expo-font, whose fonts all load at once. useEffect runs an effect during
// the render when its dependencies changed, as React would after it; the test renders again until nothing changes.
// Any other import, and any name a stand-in here lacks, gets NOOP (loadProvider): a change of the provider's other
// calls (the toast, the offline page, assets, navigation, F7's applyScript and font loading) needs nothing here.
const STUBS: Record<string, string> = {
  react: `
const h = globalThis.__provider;
const slot = (make) => {
  const i = h.hook++;
  if (!(i in h.slots)) h.slots[i] = make();
  return h.slots[i];
};
export const createContext = (value) => ({ value });
export const useSyncExternalStore = (subscribe, get) => get();
export function useEffect(effect, deps) {
  const i = h.hook++;
  const before = h.deps[i];
  if (before && deps && before.length === deps.length && deps.every((d, k) => Object.is(d, before[k]))) return;
  h.deps[i] = deps;
  effect();
}
export function useState(initial) {
  const cell = slot(() => ({ value: typeof initial === 'function' ? initial() : initial }));
  return [cell.value, (next) => void (cell.value = typeof next === 'function' ? next(cell.value) : next)];
}
export const useRef = (current) => slot(() => ({ current }));
export const useMemo = (make) => make();
export const useCallback = (callback) => callback;`,
  'react/jsx-runtime': `
export const jsx = (type, props) => ({ type, props });
export const jsxs = jsx;`,
  '@react-native-async-storage/async-storage': `
const h = globalThis.__provider;
export default {
  getItem: async (key) => (h.storage.has(key) ? h.storage.get(key) : null),
  setItem: async (key, value) => void h.storage.set(key, String(value)),
};`,
  'expo-localization': `
const h = globalThis.__provider;
export const getLocales = () => h.device.map((languageTag) => ({ languageTag, regionCode: null }));
export const getCalendars = () => [];`,
  'react-native': `export const Platform = { OS: 'ios' };`,
  '@/lib/auth': `
const h = globalThis.__provider;
export const useAuth = () => h.auth;`,
  '@/lib/supabase': `
const h = globalThis.__provider;
export const supabase = {
  rpc(fn, args) {
    h.rpcs.push({ fn, args });
    return Promise.resolve({ data: { locale: args.p_locale, locale_chosen_at: args.p_chosen_at, formats: args.p_formats }, error: null });
  },
};`,
  './direction': `
export const needsReload = () => false;
export const startCheck = async () => 'ok';
export const urlSwitches = () => ({ locale: null, keys: false });`,
  './runtime': `
const h = globalThis.__provider;
const prefs = { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' };
export const formatPrefs = () => prefs;
export const languageOf = (code) => h.languages.find((l) => l.code === code);
export const listed = () => h.languages;
export const listedCodes = () => h.languages.map(({ code, dir, pseudo }) => ({ code, dir, pseudo }));
export const loadLanguage = async (code) => (languageOf(code) ? { locale: code, dir: languageOf(code).dir } : null);`,
  'expo-font': `
export const loadAsync = async () => {};
export const isLoaded = () => true;
export const isLoading = () => false;
export const useFonts = () => [true, null];`,
};

// What any other import answers: one value that does nothing and survives what the provider may do with what it
// gives. It can be called and constructed (giving itself again), and every property read gives itself, so
// scriptInfo(code).fonts.heading and new FontSet(...) work. Awaited, it gives undefined: await, .then, .catch and
// .finally behave as on Promise.resolve(). It iterates as empty (so [a, b] = ... gives undefined), and as text it is
// '' (0 as a number).
const NOOP = `
const target = function () {};
const settled = Promise.resolve();
export const $noop = new Proxy(target, {
  get(_, key) {
    if (key === 'then' || key === 'catch' || key === 'finally') return (...args) => settled[key](...args);
    if (key === Symbol.toPrimitive) return (hint) => (hint === 'number' ? 0 : '');
    if (key === Symbol.iterator) return function* () {};
    if (key === Symbol.asyncIterator) return async function* () {};
    return $noop;
  },
  apply: () => $noop,
  construct: () => $noop,
});`;

// The real modules: the rules.
const REAL: Record<string, string> = { './storage': pathToFileURL(join(I18N, 'storage.ts')).href };

// What the compiled provider imports: for each module, the names it takes ('default' for a default import) and where
// its name is written. A namespace (import * as Font, or a variable an import() is awaited into) takes the names read
// from it (Font.loadAsync); an import() taken apart takes those names.
function importsOf(code: string) {
  const file = ts.createSourceFile('provider.mjs', code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const wants = new Map<string, Set<string>>();
  const written: { start: number; end: number; spec: string }[] = [];
  const namespaces = new Map<string, Set<string>>();
  const want = (literal: ts.StringLiteral) => {
    written.push({ start: literal.getStart(file), end: literal.getEnd(), spec: literal.text });
    const names = wants.get(literal.text) ?? new Set<string>();
    wants.set(literal.text, names);
    return names;
  };
  const visit = (node: ts.Node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const names = want(node.moduleSpecifier);
      const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
      if (clause?.name) names.add('default');
      const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : node.exportClause;
      if (bindings && ts.isNamespaceImport(bindings)) namespaces.set(bindings.name.text, names);
      else if (bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))) {
        for (const e of bindings.elements) names.add((e.propertyName ?? e.name).text);
      }
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] !== undefined &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const names = want(node.arguments[0]).add('default');
      let user = node.parent;
      while (ts.isAwaitExpression(user) || ts.isParenthesizedExpression(user)) user = user.parent;
      if (ts.isVariableDeclaration(user) && ts.isIdentifier(user.name)) namespaces.set(user.name.text, names);
      else if (ts.isVariableDeclaration(user) && ts.isObjectBindingPattern(user.name)) {
        for (const e of user.name.elements) {
          const key = e.propertyName ?? e.name;
          if (ts.isIdentifier(key)) names.add(key.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  const read = (node: ts.Node) => {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      namespaces.get(node.expression.text)?.add(node.name.text);
    }
    ts.forEachChild(node, read);
  };
  read(file);
  return { wants, written };
}

const made: string[] = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

// Compiles provider.tsx (after `edit`, for the test of the stand-ins) and loads it. Each module it imports becomes a
// stand-in that exports each name the provider takes: the hand-written one's, else NOOP. An asset's require()
// answers its path.
async function loadProvider(h: Harness, edit: (source: string) => string = (source) => source): Promise<Provider> {
  (globalThis as Record<string, unknown>).__provider = h;
  const dir = mkdtempSync(join(tmpdir(), 'voltrix-provider-'));
  made.push(dir);
  const { outputText } = ts.transpileModule(edit(readFileSync(join(I18N, 'provider.tsx'), 'utf8')), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const { wants, written } = importsOf(outputText);
  writeFileSync(join(dir, 'noop.mjs'), `${NOOP}\n`);
  const to = new Map<string, string>();
  for (const [spec, names] of wants) {
    if (REAL[spec]) {
      to.set(spec, REAL[spec]);
      continue;
    }
    const n = to.size;
    const lines = [`import { $noop } from './noop.mjs';`];
    if (spec in STUBS) {
      writeFileSync(join(dir, `hand-${n}.mjs`), STUBS[spec]);
      lines.push(`import * as $hand from './hand-${n}.mjs';`);
    } else lines.push('const $hand = {};');
    for (const name of names) {
      const value = `(${JSON.stringify(name)} in $hand ? $hand[${JSON.stringify(name)}] : $noop)`;
      if (name === 'default') lines.push(`export default ${value};`);
      else if (/^[A-Za-z_$][\w$]*$/.test(name)) lines.push(`export const ${name} = ${value};`);
      else throw new Error(`provider.tsx imports ${JSON.stringify(name)} from ${spec}: give it a stand-in`);
    }
    writeFileSync(join(dir, `stand-in-${n}.mjs`), `${lines.join('\n')}\n`);
    to.set(spec, `./stand-in-${n}.mjs`);
  }
  let code = outputText;
  for (const { start, end, spec } of written.sort((a, b) => b.start - a.start)) {
    code = `${code.slice(0, start)}${JSON.stringify(to.get(spec))}${code.slice(end)}`;
  }
  writeFileSync(join(dir, 'provider.mjs'), `const require = (path) => path;\n${code}`);
  return (await import(pathToFileURL(join(dir, 'provider.mjs')).href)) as Provider;
}

// Renders the provider until what it gives has not changed for ten renders (each render runs the effects whose
// dependencies changed; the promises they start settle between renders, and some change nothing it gives).
async function settle(provider: Provider, h: Harness): Promise<Value> {
  let last = '';
  let same = 0;
  for (let i = 0; i < 200; i += 1) {
    h.hook = 0;
    const value = provider.LanguageProvider({ app: 'coach', children: null }).props.value;
    const now = JSON.stringify(value);
    same = now === last ? same + 1 : 0;
    if (same === 10) return value;
    last = now;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error('the provider did not settle');
}

const PERSON = 'c11e0000-0000-4000-8000-000000000001';
const language = (code: string, own: string, english: string): Language => ({ code, own, english, dir: 'ltr', pseudo: false });

// A person signed in on a phone whose first language is isiZulu, with English chosen on this phone on 1 November;
// the account holds `account`, chosen on another phone on 1 December.
function harness(account: string): Harness {
  const record: LanguageRecord = {
    v: 1,
    locale: 'en',
    chosenAt: '2026-11-01T08:00:00.000Z',
    formats: null,
    systemLocale: 'zu-ZA',
    offered: null,
  };
  return {
    device: ['zu-ZA'],
    languages: [language('en', 'English', 'English'), language('zu', 'isiZulu', 'Zulu'), language('xh', 'isiXhosa', 'Xhosa')],
    storage: new Map([[LANGUAGE_KEY, writeRecord(record)]]),
    auth: {
      loading: false,
      session: { user: { id: PERSON } },
      profile: { id: PERSON, locale: account, locale_chosen_at: '2026-12-01T08:00:00.000Z', formats: null },
      profileStatus: 'stale',
    },
    rpcs: [],
    hook: 0,
    deps: [],
    slots: [],
  };
}

test('Home offers the phone’s language while the app shows another', async () => {
  const h = harness('zu');
  const provider = await loadProvider(h);
  const value = await settle(provider, h);
  assert.equal(value.ready, true);
  assert.equal(value.locale, 'en');
  assert.equal(value.offer, 'zu');
});

test('after the app adopts the account’s newer language, Home does not offer that language', async () => {
  const h = harness('zu');
  const provider = await loadProvider(h);
  assert.equal((await settle(provider, h)).offer, 'zu');
  // The profile arrives: the account's choice is newer, and the app takes it.
  h.auth = { ...h.auth, profileStatus: 'fresh' };
  const value = await settle(provider, h);
  assert.equal(value.locale, 'zu');
  assert.equal(value.offer, null);
  assert.equal(readRecord(h.storage.get(LANGUAGE_KEY) ?? null)?.locale, 'zu');
  assert.deepEqual(h.rpcs, [], 'nothing to send: the account already holds it');
});

test('the same when the profile is there before the start', async () => {
  const h = harness('zu');
  h.auth.profileStatus = 'fresh';
  const provider = await loadProvider(h);
  const value = await settle(provider, h);
  assert.equal(value.locale, 'zu');
  assert.equal(value.offer, null);
});

test('an offer of another language stays when the app adopts the account’s', async () => {
  const h = harness('xh');
  const provider = await loadProvider(h);
  assert.equal((await settle(provider, h)).offer, 'zu');
  h.auth = { ...h.auth, profileStatus: 'fresh' };
  const value = await settle(provider, h);
  assert.equal(value.locale, 'xh');
  assert.equal(value.offer, 'zu');
});

test('signed out, Home offers nothing', async () => {
  const h = harness('zu');
  h.auth = { loading: false, session: null, profile: null, profileStatus: 'stale' };
  const provider = await loadProvider(h);
  const value = await settle(provider, h);
  assert.equal(value.locale, 'en');
  assert.equal(value.offer, null);
});

// The provider's other calls change without this file (wave 0.3's F7 adds applyScript and font loading): a module the
// test has no stand-in for, a name a stand-in lacks, a namespace, a default import, an import() and an asset's
// require() all load; what their calls give can be awaited, chained with .then, .catch and .finally, raced, read,
// taken apart, iterated and written as text; and the offer is as before.
test('imports with no stand-in here get one that does nothing', async () => {
  const h = harness('zu');
  const provider = (await loadProvider(
    h,
    (source) => `${source}
import { applyScript, scriptInfo } from '@/constants/theme';
import * as Font from 'expo-font';
import * as Fonts from '@/constants/fonts';
import FontSet, { SCRIPT_FONTS } from '@/constants/fonts';
import { scriptOf } from './runtime';
import { useState } from 'react';
import './fonts-web';

applyScript('en');
await Font.loadAsync({ ...SCRIPT_FONTS, kufi: require('@/assets/fonts/NotoKufiArabic-Bold.ttf') }).catch(() => {});
await Fonts.loadScript(scriptOf('en')).catch(() => {});
void new FontSet(scriptOf('en'), scriptInfo('en'));
export async function loadFonts(code) {
  const { unloadAllAsync } = await import('expo-font');
  const theme = await import('@/constants/theme');
  const info = theme.scriptInfo(code);
  const { files, heading } = scriptInfo(code);
  const [weight] = info.weights;
  if (info.fonts) await Fonts.loadScript(info.fonts.heading).catch(() => {});
  return {
    applied: await theme.applyScript(code),
    unloaded: await unloadAllAsync(),
    then: await Fonts.loadScript(code).then(() => 'loaded'),
    caught: await Fonts.loadScript(code).then(() => { throw new Error('no'); }).catch((e) => e.message),
    finally: await Fonts.loadScript(code).finally(() => {}),
    raced: await Promise.race([Fonts.loadScript(code), new Promise(() => {})]),
    weight,
    files: [...files, ...info.fonts.list].length,
    text: \`\${heading.family}|\${String(info.fonts.heading.weight)}|\${Number(info.size)}\`,
  };
}
export function useFontsReady() {
  const [loaded, error] = Font.useFonts(SCRIPT_FONTS);
  return [loaded, error, useState(() => 'ready')[0]];
}
`,
  )) as Provider & { loadFonts: (code: string) => Promise<unknown>; useFontsReady: () => unknown[] };
  const value = await settle(provider, h);
  assert.equal(value.locale, 'en');
  assert.equal(value.offer, 'zu');
  assert.deepEqual(await provider.loadFonts('en'), {
    applied: undefined,
    unloaded: undefined,
    then: 'loaded',
    caught: 'no',
    finally: undefined,
    raced: undefined,
    weight: undefined,
    files: 0,
    text: '||0',
  });
  assert.deepEqual(provider.useFontsReady(), [true, null, 'ready']);
});
