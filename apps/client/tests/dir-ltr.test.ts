/// <reference types="node" />
// src/components/dir.tsx (design-worldwide §5.4, §5.5): useInsideLtr() and useRTL() inside and outside <LtrOnly>, in
// a right-to-left language, and DirIcon's mirror on the whole Ionicons set: every icon it draws instead exists, and
// mirroring twice gives the icon back. Node cannot load a .tsx file, so this test registers one more hook: it compiles
// .tsx with the app's TypeScript, and for dir.tsx alone answers React Native's View and expo-router's LocaleProvider
// with components that draw their children (tests/loader.mjs's stand-ins draw nothing), so <LtrOnly> renders what it
// holds with react-dom/server. The same file in both apps.
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { createElement, type ReactNode } from 'react';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';

const require = createRequire(import.meta.url);
// The apps have no types for react-dom, so it is required with the one function this test uses.
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (node: ReactNode) => string };
const typescript = pathToFileURL(require.resolve('typescript')).href;
const HOOK = `
import ts from ${JSON.stringify(typescript)};
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const STAND_IN = 'voltrix-dir-test:';
const SOURCES = {
  'react-native': "export const Platform = { OS: 'web' }; export const View = ({ children }) => children ?? null;",
  'expo-router': 'export const LocaleProvider = ({ children }) => children ?? null;',
};
export async function resolve(specifier, context, nextResolve) {
  if (specifier in SOURCES && context.parentURL?.endsWith('/src/components/dir.tsx')) {
    return { url: STAND_IN + specifier, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url.startsWith(STAND_IN)) {
    return { format: 'module', source: SOURCES[url.slice(STAND_IN.length)], shortCircuit: true };
  }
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

const { LtrOnly, mirrorIcon, useDirSign, useInsideLtr, useRTL } = await import('@/components/dir');

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

// What a component drawn at that place would read.
function Probe() {
  return `inside=${useInsideLtr()} rtl=${useRTL()} sign=${useDirSign()};`;
}

const draw = (node: ReactNode) => renderToStaticMarkup(node);
const probe = () => createElement(Probe);
const ltrOnly = (...children: ReactNode[]) => createElement(LtrOnly, null, ...children);

function inLanguage(locale: 'en' | 'ar-XB', run: () => void) {
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  activate(locale, { ...en, locale, dir }, { formats: null, device: NO_DEVICE });
  try {
    run();
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
}

test('useInsideLtr: false on the page, true inside <LtrOnly> and in anything it holds', () => {
  inLanguage('en', () => {
    assert.equal(draw(probe()), 'inside=false rtl=false sign=1;');
    assert.equal(draw(ltrOnly(probe())), 'inside=true rtl=false sign=1;');
  });
  inLanguage('ar-XB', () => {
    assert.equal(draw(probe()), 'inside=false rtl=true sign=-1;');
    assert.equal(draw(ltrOnly(probe())), 'inside=true rtl=false sign=1;');
    // A sheet opened inside the owner centre wraps its content in <LtrOnly> again: it stays left to right.
    assert.equal(draw(ltrOnly(ltrOnly(probe()))), 'inside=true rtl=false sign=1;');
    // Beside an <LtrOnly>, not in it, the page's own direction holds.
    assert.equal(draw([ltrOnly(probe()), probe()]), 'inside=true rtl=false sign=1;inside=false rtl=true sign=-1;');
  });
});

// Ionicons' own list of names (@expo/vector-icons' glyph map).
const GLYPHS = Object.keys(
  require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json') as Record<string, number>,
);
type IconName = Parameters<typeof mirrorIcon>[0];

test('DirIcon on every Ionicons icon: the mirror exists and mirrors back', () => {
  const names = new Set(GLYPHS);
  let mirrored = 0;
  for (const name of GLYPHS as IconName[]) {
    assert.equal(mirrorIcon(name, false), name);
    const other = mirrorIcon(name, true);
    assert.ok(names.has(other), `${name} draws ${other}, which Ionicons does not have`);
    assert.equal(mirrorIcon(other, true), name, `${name} does not come back`);
    if (other !== name) mirrored += 1;
  }
  // Undo and redo in all six forms Ionicons has, each way.
  const undo = GLYPHS.filter((n) => n.startsWith('arrow-undo'));
  assert.deepEqual(undo.sort(), [
    'arrow-undo',
    'arrow-undo-circle',
    'arrow-undo-circle-outline',
    'arrow-undo-circle-sharp',
    'arrow-undo-outline',
    'arrow-undo-sharp',
  ]);
  for (const name of undo as IconName[]) {
    assert.equal(mirrorIcon(name, true), name.replace('arrow-undo', 'arrow-redo'));
  }
  assert.ok(mirrored > 12, `only ${mirrored} icons mirror`);
});
