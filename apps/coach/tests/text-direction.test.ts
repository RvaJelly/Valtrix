/// <reference types="node" />
// src/components/ui.tsx on the web (design-worldwide §5): the direction Text gives a paragraph, and the side its first
// line starts at. A message takes the app's direction whatever it starts with; a person's own words keep theirs and
// start at the page's start edge. Node cannot load a .tsx file, so this test registers one more hook: it compiles .tsx
// with the app's TypeScript, gives ui.tsx, dir.tsx and motion.ts a React Native whose Text is a <p> with the dir and
// textAlign it was given, and gives '@/i18n' empty names for its provider and direction parts, which <T> does not use.
// tests/loader.mjs still stands in for the rest. The same file in both apps.
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { createElement, type ComponentType, type ReactNode } from 'react';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';

const require = createRequire(import.meta.url);
// The apps have no types for react-dom, so it is required with the one function this test uses.
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (node: ReactNode) => string };
const typescript = pathToFileURL(require.resolve('typescript')).href;
const react = pathToFileURL(require.resolve('react')).href;
const HOOK = `
import ts from ${JSON.stringify(typescript)};
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const STAND_IN = 'voltrix-text-test:';
const FILES = ['/src/components/ui.tsx', '/src/components/dir.tsx', '/src/constants/motion.ts'];
const NATIVE = \`
import { createElement } from ${JSON.stringify(react)};
const flat = (s) => Array.isArray(s) ? Object.assign({}, ...s.map(flat)) : s || {};
const none = () => null;
export const Platform = { OS: 'web', select: (o) => ('web' in o ? o.web : o.default) };
export const StyleSheet = { create: (s) => s, hairlineWidth: 1, flatten: flat };
export const Text = ({ dir, style, children }) => createElement('p', { dir, align: flat(style).textAlign }, children);
export const View = ({ children }) => children ?? null;
export const LocaleProvider = View;
export const Animated = { View, Value: class {} };
export const useWindowDimensions = () => ({ width: 360, height: 800, scale: 1, fontScale: 1 });
export const Easing = { bezier: none };
export { none as AccessibilityInfo, none as ActivityIndicator, none as Pressable, none as TextInput };
\`;
const EMPTY = 'LanguageNotice LanguageProvider languageActive useI18n align DirectionRoot langProps useNavAfterReload';
export async function resolve(specifier, context, nextResolve) {
  if (/^\\.\\/(provider|direction)$/.test(specifier) && context.parentURL?.endsWith('/src/i18n/index.tsx')) {
    return { url: STAND_IN + 'empty', shortCircuit: true };
  }
  if ((specifier === 'react-native' || specifier === 'expo-router') && FILES.some((f) => context.parentURL?.endsWith(f))) {
    return { url: STAND_IN + specifier, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url === STAND_IN + 'empty') {
    const source = EMPTY.split(' ').map((name) => 'export const ' + name + ' = null;').join('');
    return { format: 'module', source, shortCircuit: true };
  }
  if (url.startsWith(STAND_IN)) return { format: 'module', source: NATIVE, shortCircuit: true };
  if (!url.startsWith('file:') || !url.endsWith('.tsx')) return nextLoad(url, context);
  const fileName = fileURLToPath(url);
  const out = ts.transpileModule(readFileSync(fileName, 'utf8'), {
    fileName,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  return { format: 'module', source: out.outputText, shortCircuit: true };
}
`;
register(`data:text/javascript,${encodeURIComponent(HOOK)}`);

const { Text } = await import('@/components/ui');
const { LtrOnly } = await import('@/components/dir');
const { T } = await import('@/i18n');

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const LAYLA = 'ليلى حسن';

function inLanguage(locale: 'en' | 'ar-XB', run: () => void) {
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  activate(locale, { ...en, locale, dir }, { formats: null, device: NO_DEVICE });
  try {
    run();
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
}

// "dir align" of the paragraph drawn, "-" for one that Text leaves to react-native-web.
function drawn(children: ReactNode, props: object = {}): string {
  const html = renderToStaticMarkup(createElement(Text as ComponentType<object>, props, children));
  const [, attributes] = /^<p([^>]*)>/.exec(html) ?? assert.fail(html);
  const value = (name: string) => new RegExp(`${name}="([^"]*)"`).exec(attributes)?.[1] ?? '-';
  return `${value('dir')} ${value('align')}`;
}

// A message both apps have, drawn by <T> with a tag of its own.
const message = () =>
  createElement(T<'language.settings.machine'>, { k: 'language.settings.machine', tags: { link: (s) => s } });

test('left to right: a message keeps the app\'s direction, whatever it starts with', () => {
  inLanguage('en', () => {
    assert.equal(drawn(`${LAYLA} booked Group class for Tuesday`), 'ltr -');
    assert.equal(drawn(`\u2068${LAYLA}\u2069 · 15 Nov`), 'ltr -');
    assert.equal(drawn([`\u2068${LAYLA}\u2069`, ': ', createElement(Text, { key: 'b' }, 'ok')]), 'ltr -');
  });
});

test('a <T> gives the app\'s direction, by itself, in another element or beside other words', () => {
  for (const [locale, dir] of [['en', 'ltr'], ['ar-XB', 'rtl']] as const) {
    inLanguage(locale, () => {
      assert.equal(drawn(message()), `${dir} -`);
      assert.equal(drawn(createElement(Text, null, message())), `${dir} -`);
      assert.equal(drawn([LAYLA, null, createElement('b', { key: 'b' }, message())]), `${dir} -`);
    });
  }
});

test('left to right: a name alone keeps its direction and starts at the page\'s start edge', () => {
  inLanguage('en', () => {
    assert.equal(drawn(LAYLA), 'auto left');
    assert.equal(drawn(LAYLA, { style: { textAlign: 'end' } }), 'auto right');
    assert.equal(drawn(LAYLA, { style: { textAlign: 'center' } }), 'auto center');
    // Mostly Arabic letters, and no marks.
    assert.equal(drawn(`${LAYLA} PT`), 'auto left');
  });
});

test('left to right: a text without a right-to-left letter is left alone', () => {
  inLanguage('en', () => {
    for (const words of ['Thandi booked', '50%', '25–30', '', null]) assert.equal(drawn(words), '- -');
  });
});

test('right to left: messages, mixed scripts and one number take the app\'s direction', () => {
  inLanguage('ar-XB', () => {
    for (const words of [`Voltrix ${LAYLA} ${LAYLA}`, '\u2068Thandi\u2069 · 15', LAYLA, '0', '8\u00A0000 /', '16:30', '50%', '']) {
      assert.equal(drawn(words), 'rtl -', words);
    }
  });
});

test('right to left: a Latin name, a number range and a signed number keep their own order', () => {
  inLanguage('ar-XB', () => {
    for (const words of ['Thandi Nkosi', '25–30', '3 × 10', '-5', '+27 82 555 0134']) {
      assert.equal(drawn(words), 'auto right', words);
    }
  });
});

test('a text that says its direction or language, and everything in <LtrOnly>, is left as it is', () => {
  inLanguage('ar-XB', () => {
    assert.equal(drawn('Thandi', { dir: 'ltr' }), 'ltr -');
    assert.equal(drawn('Thandi', { lang: 'en' }), '- -');
    const html = renderToStaticMarkup(createElement(LtrOnly, null, createElement(Text, null, LAYLA)));
    assert.match(html, /<p dir="ltr"/);
  });
});
