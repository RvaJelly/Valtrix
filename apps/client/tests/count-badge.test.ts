/// <reference types="node" />
// components/count-badge.tsx (PLAN M1b; decision 19): with `english`, the owner centre's badge writes its count as
// English does, Latin digits and "99+" above 99, whatever the app language; without it, the badge is in the app
// language. The owner centre's Home passes it, and writes its four numbers with String() as before Release C. Node
// cannot load a .tsx file, so this test registers one more hook, as tests/dir-ltr.test.ts does: it compiles
// count-badge.tsx with the app's TypeScript and answers its imports with stand-ins (a View and a Text that draw their
// children, a theme with no styles, and the runtime's own t and inEnglish for '@/i18n'), so the badge renders as its
// text with react-dom/server. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { createElement, type ReactNode } from 'react';

import { en } from '@/i18n/generated/en';
import { activate, locale } from '@/i18n/runtime';
import type { Formats } from '@/i18n/storage';

const require = createRequire(import.meta.url);
// The apps have no types for react-dom, so it is required with the one function this test uses.
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (node: ReactNode) => string };
const typescript = pathToFileURL(require.resolve('typescript')).href;
const HOOK = `
import ts from ${JSON.stringify(typescript)};
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const STAND_IN = 'voltrix-badge-test:';
const FILE = '/src/components/count-badge.tsx';
const SOURCES = {
  'react-native': 'export const View = ({ children }) => children ?? null;',
  '@/components/ui': 'export const Text = ({ children }) => children ?? null;',
  '@/constants/theme': 'export const Colors = {}; export const Tabular = {}; export const fontOf = () => ({}); export const themed = (make) => make();',
  '@/i18n': "export { inEnglish, t } from '@/i18n/runtime';",
};
export async function resolve(specifier, context, nextResolve) {
  if (specifier in SOURCES && context.parentURL?.endsWith(FILE)) {
    return { url: STAND_IN + specifier, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url.startsWith(STAND_IN)) {
    return { format: 'module', source: SOURCES[url.slice(STAND_IN.length)], shortCircuit: true };
  }
  if (!url.startsWith('file:') || !url.endsWith(FILE)) return nextLoad(url, context);
  const fileName = fileURLToPath(url);
  const out = ts.transpileModule(readFileSync(fileName, 'utf8'), {
    fileName,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  return { format: 'module', source: out.outputText, shortCircuit: true };
}
`;
register(`data:text/javascript,${encodeURIComponent(HOOK)}`);

const { CountBadge } = await import('@/components/count-badge');

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const ARABIC_DIGITS: Formats = { region: null, hourCycle: null, firstDay: null, digits: 'arab' };

// Arabic, written with its own digits: its CLDR pack (i18n/data/cldr) and the English messages, as a translation
// would give them (the badge's message is a number and "+").
const pack = JSON.parse(readFileSync(new URL('../../../i18n/data/cldr/ar.json', import.meta.url), 'utf8'));
const AR = { ...en, locale: 'ar', dir: 'rtl', format: pack } as unknown as typeof en;

const badge = (count: number, english?: boolean) => renderToStaticMarkup(createElement(CountBadge, { count, english }));

function inArabic(run: () => void) {
  activate('ar', AR, { formats: ARABIC_DIGITS, device: NO_DEVICE });
  try {
    assert.equal(locale(), 'ar');
    run();
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
}

test('english: Latin digits, and 99+ above 99, in a language with other digits', () => {
  inArabic(() => {
    assert.equal(badge(1, true), '1');
    assert.equal(badge(7, true), '7');
    assert.equal(badge(42, true), '42');
    assert.equal(badge(99, true), '99');
    assert.equal(badge(100, true), '99+');
    assert.equal(badge(12345, true), '99+');
    // Nothing to count: no badge.
    assert.equal(badge(0, true), '');
    assert.equal(badge(-3, true), '');
    // The language is still the page's after each English badge.
    assert.equal(locale(), 'ar');
  });
});

test('without english: the app language’s digits', () => {
  inArabic(() => {
    assert.equal(badge(7), '٧');
    assert.equal(badge(42), '٤٢');
    assert.equal(badge(100), '٩٩+');
    assert.equal(badge(0), '');
  });
});

test('in English the badge reads the same either way', () => {
  for (const count of [1, 9, 10, 99, 100, 1000]) assert.equal(badge(count, true), badge(count), String(count));
  assert.equal(badge(5), '5');
  assert.equal(badge(250), '99+');
});

test('the owner centre’s Home: an English badge, and its four numbers written with String() as before', () => {
  const source = readFileSync(new URL('../src/components/owner/home.tsx', import.meta.url), 'utf8');
  assert.match(source, /<CountBadge count=\{row\.badge\} english \/>/);
  for (const value of ['String(people)', 'String(n.active_7d)', 'String(n.paying)', 'String(n.open_reports)']) {
    assert.ok(source.includes(`value: ${value},`), `the Home strip writes ${value}`);
  }
});
