/// <reference types="node" />
// src/i18n/provider.tsx (design-worldwide §2.5, §2.8): what Home offers, through the provider's own code. Node cannot
// load a .tsx file or React Native, so the test compiles provider.tsx with the app's TypeScript into a temporary
// module whose imports are small stand-ins (React's hooks, Expo, the runtime, the direction work, the account,
// AsyncStorage); the rules it calls (storage.ts) are the real ones. One app, one language: the provider keeps its state
// in the module, so each test loads a copy of its own. The same file in both apps.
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
};

type Value = { locale: string; offer: string | null; ready: boolean; chosen: boolean };
type Provider = { LanguageProvider: (props: { app: string; children: null }) => { props: { value: Value } } };

// The stand-ins, one module each. useEffect runs an effect during the render when its dependencies changed, as
// React would after it; the test renders again until nothing changes.
const STUBS: Record<string, string> = {
  react: `
const h = globalThis.__provider;
export const createContext = (value) => ({ value });
export const use = (context) => context.value;
export const useSyncExternalStore = (subscribe, get) => get();
export function useEffect(effect, deps) {
  const i = h.hook++;
  const before = h.deps[i];
  if (before && deps && before.length === deps.length && deps.every((d, k) => Object.is(d, before[k]))) return;
  h.deps[i] = deps;
  effect();
}`,
  'jsx-runtime': `
export const jsx = (type, props) => ({ type, props });
export const jsxs = jsx;
export const Fragment = 'Fragment';`,
  'async-storage': `
const h = globalThis.__provider;
export default {
  getItem: async (key) => (h.storage.has(key) ? h.storage.get(key) : null),
  setItem: async (key, value) => void h.storage.set(key, String(value)),
};`,
  'expo-asset': `export const Asset = { fromModule() { throw new Error('no assets here'); } };`,
  'expo-file-system': `export class File {}`,
  'expo-localization': `
const h = globalThis.__provider;
export const getLocales = () => h.device.map((languageTag) => ({ languageTag, regionCode: null }));
export const getCalendars = () => [];`,
  'expo-router': `export const useNavigationContainerRef = () => ({ isReady: () => false, getRootState: () => null });`,
  'react-native': `export const Platform = { OS: 'ios' };`,
  toast: `export const useToast = () => () => {};`,
  auth: `
const h = globalThis.__provider;
export const useAuth = () => h.auth;`,
  supabase: `
const h = globalThis.__provider;
export const supabase = {
  rpc(fn, args) {
    h.rpcs.push({ fn, args });
    return Promise.resolve({ data: { locale: args.p_locale, locale_chosen_at: args.p_chosen_at, formats: args.p_formats }, error: null });
  },
};`,
  direction: `
export const DirectionRoot = ({ children }) => children;
export const needsReload = () => false;
export const setDocumentLanguage = () => {};
export const startCheck = async () => 'ok';
export const switchDirection = async () => true;
export const urlSwitches = () => ({ locale: null, keys: false });`,
  offline: `export const offlinePage = () => {};`,
  runtime: `
const h = globalThis.__provider;
const prefs = { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn' };
export const configure = () => {};
export const activate = () => {};
export const applyFormats = () => {};
export const formatPrefs = () => prefs;
export const languageOf = (code) => h.languages.find((l) => l.code === code);
export const listed = () => h.languages;
export const listedCodes = () => h.languages.map(({ code, dir, pseudo }) => ({ code, dir, pseudo }));
export const loadLanguage = async (code) => (languageOf(code) ? { locale: code, dir: languageOf(code).dir } : null);
export const t = (key) => key;`,
};

const SPECIFIERS: Record<string, string> = {
  react: './react.mjs',
  'react/jsx-runtime': './jsx-runtime.mjs',
  '@react-native-async-storage/async-storage': './async-storage.mjs',
  'expo-asset': './expo-asset.mjs',
  'expo-file-system': './expo-file-system.mjs',
  'expo-localization': './expo-localization.mjs',
  'expo-router': './expo-router.mjs',
  'react-native': './react-native.mjs',
  '@/components/toast': './toast.mjs',
  '@/lib/auth': './auth.mjs',
  '@/lib/supabase': './supabase.mjs',
  './direction': './direction.mjs',
  './offline': './offline.mjs',
  './runtime': './runtime.mjs',
  './storage': pathToFileURL(join(I18N, 'storage.ts')).href,
};

const made: string[] = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

async function loadProvider(h: Harness): Promise<Provider> {
  (globalThis as Record<string, unknown>).__provider = h;
  const dir = mkdtempSync(join(tmpdir(), 'voltrix-provider-'));
  made.push(dir);
  for (const [name, text] of Object.entries(STUBS)) writeFileSync(join(dir, `${name}.mjs`), text);
  const { outputText } = ts.transpileModule(readFileSync(join(I18N, 'provider.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const code = outputText.replace(/from (['"])([^'"]+)\1/g, (_, quote: string, spec: string) => {
    const to = SPECIFIERS[spec];
    if (!to) throw new Error(`provider.tsx imports ${spec}: give it a stand-in`);
    return `from ${quote}${to}${quote}`;
  });
  writeFileSync(join(dir, 'provider.mjs'), code);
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
