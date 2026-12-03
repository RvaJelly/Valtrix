// The unit-test loader (design-worldwide §12.2): `npm test` runs
//   node --import ./tests/loader.mjs --test 'tests/**/*.test.ts'
// Node strips the types of .ts files itself, but it cannot resolve `@/`, extensionless imports or a folder's index,
// cannot import JSON without `with { type: 'json' }`, and cannot load React Native or Expo. This file registers a
// resolve and load hook (module.register) that:
//   - maps `@/assets/...` to assets/ and `@/...` to src/ (tsconfig.json's paths);
//   - adds `.ts` to an extensionless path, or `/index.ts` to a folder, as Metro and TypeScript do;
//   - loads a .json file as a module whose default export is the parsed file;
//   - answers `react-native`, `expo`, `expo-*`, `@expo/*` and AsyncStorage with small stubs, so a helper that
//     imports one of them for a type or a constant still loads. Tests load pure code (src/i18n/runtime.ts,
//     src/i18n/storage.ts and helpers that take their data as a parameter), never screens.
// Tests import without extensions, so `tsc` passes with the apps' tsconfig.json unchanged. The same file in both
// apps.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread } from 'node:worker_threads';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const STUB = 'voltrix-stub:';

// Only the main thread registers; the hooks below then run on Node's loader thread.
if (isMainThread) register(import.meta.url);

const isStubbed = (specifier) =>
  specifier === 'react-native' ||
  specifier.startsWith('react-native/') ||
  specifier === 'expo' ||
  specifier.startsWith('expo-') ||
  specifier.startsWith('@expo/') ||
  specifier === '@react-native-async-storage/async-storage';

const isFile = (path) => existsSync(path) && statSync(path).isFile();

// A path written without its extension, as the apps write them: the file, the file plus .ts, or the folder's index.
function withExtension(path) {
  if (isFile(path)) return path;
  for (const ext of ['.ts', '.tsx', '.js', '.mjs', '.json']) if (isFile(path + ext)) return path + ext;
  for (const index of ['index.ts', 'index.tsx', 'index.js']) if (isFile(join(path, index))) return join(path, index);
  return null;
}

// The names a file imports from a stubbed module, so the stub can export each one.
function importedNames(parentURL, specifier) {
  if (!parentURL || !parentURL.startsWith('file:')) return [];
  let source;
  try {
    source = readFileSync(fileURLToPath(parentURL), 'utf8');
  } catch {
    return [];
  }
  const names = new Set();
  const quoted = specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:import|export)\\s+(?:type\\s+)?([^;]*?)\\s+from\\s+['"]${quoted}['"]`, 'g');
  for (const m of source.matchAll(pattern)) {
    const braces = /\{([^}]*)\}/.exec(m[1]);
    if (!braces) continue;
    for (const part of braces[1].split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name) && name !== 'default') names.add(name);
    }
  }
  return [...names];
}

export async function resolve(specifier, context, nextResolve) {
  if (isStubbed(specifier)) {
    const names = importedNames(context.parentURL, specifier);
    return { url: `${STUB}${specifier}?${names.join(',')}`, shortCircuit: true, format: 'module' };
  }
  let path = null;
  if (specifier.startsWith('@/assets/')) path = join(APP, 'assets', specifier.slice('@/assets/'.length));
  else if (specifier.startsWith('@/')) path = join(APP, 'src', specifier.slice(2));
  else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    path = join(dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (path !== null) {
    const found = withExtension(path);
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

// What the stubs answer: enough for code that reads a constant at load time. Anything else is a function that does
// nothing.
const STUB_VALUES = `
const noop = () => {};
const memory = new Map();
const special = {
  Platform: { OS: 'web', select: (o) => ('web' in o ? o.web : o.default) },
  I18nManager: {
    isRTL: false,
    getConstants: () => ({ isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: 'en_ZA' }),
    allowRTL: noop,
    forceRTL: noop,
    swapLeftAndRightInRTL: noop,
  },
  StyleSheet: { create: (s) => s, hairlineWidth: 1, flatten: (s) => s },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: noop }) },
  getLocales: () => [{ languageTag: 'en-ZA', languageCode: 'en', regionCode: 'ZA', textDirection: 'ltr' }],
  getCalendars: () => [{ calendar: 'gregory', uses24hourClock: true, firstWeekday: 2, timeZone: 'Africa/Johannesburg' }],
};
const storage = {
  getItem: async (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: async (k, v) => void memory.set(k, String(v)),
  removeItem: async (k) => void memory.delete(k),
  clear: async () => void memory.clear(),
};
const value = (name) => (name in special ? special[name] : noop);
`;

export async function load(url, context, nextLoad) {
  if (url.startsWith(STUB)) {
    const [module, list] = url.slice(STUB.length).split('?');
    const names = list ? list.split(',') : [];
    const lines = names.map((n) => `export const ${n} = value(${JSON.stringify(n)});`);
    const fallback = module === '@react-native-async-storage/async-storage' ? 'storage' : 'special';
    return {
      format: 'module',
      shortCircuit: true,
      source: `${STUB_VALUES}\n${lines.join('\n')}\nexport default ${fallback};\n`,
    };
  }
  if (url.startsWith('file:') && url.endsWith('.json')) {
    const text = readFileSync(fileURLToPath(url), 'utf8');
    return { format: 'module', shortCircuit: true, source: `export default ${text};\n` };
  }
  if (url.startsWith('file:') && url.endsWith('.ts')) {
    return nextLoad(url, { ...context, format: 'module-typescript' });
  }
  return nextLoad(url, context);
}
