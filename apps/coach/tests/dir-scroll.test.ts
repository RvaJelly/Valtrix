/// <reference types="node" />
// src/components/dir.tsx (design-worldwide §5.5): logicalScroll(), scrollToStart() and logicalStart() on Android,
// on the web and left to right, and mirrorIcon() for DirIcon (forward and back, undo and redo). Node cannot load a
// .tsx file, so this test first registers one more load hook that compiles .tsx with the app's TypeScript
// (tests/loader.mjs still resolves `@/` and stands in for React Native and Expo). The same file in both apps.
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { en } from '@/i18n/generated/en';
import { activate, isRTL } from '@/i18n/runtime';

const typescript = pathToFileURL(createRequire(import.meta.url).resolve('typescript')).href;
const HOOK = `
import ts from ${JSON.stringify(typescript)};
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function load(url, context, nextLoad) {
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

const { logicalScroll, logicalStart, mirrorIcon, scrollToStart } = await import('@/components/dir');

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
const ANDROID = { os: 'android', rtl: true };
const WEB = { os: 'web', rtl: true };

// A row 1000 wide in a view 360 wide: 640 to scroll.
const CONTENT = 1000;
const VIEW = 360;
const metrics = (x: number) => ({ contentOffset: { x }, contentSize: { width: CONTENT }, layoutMeasurement: { width: VIEW } });

test('left to right: the offset is the distance from the start, on every platform', () => {
  for (const os of ['android', 'ios', 'web']) {
    const way = { os, rtl: false };
    for (const x of [0, 1, 120.5, 640]) {
      assert.equal(logicalScroll(x, CONTENT, VIEW, way), x);
      assert.equal(logicalScroll(metrics(x), way), x);
      assert.equal(scrollToStart(x, CONTENT, VIEW, way), x);
    }
    // Left to right nothing is clamped: scrollTo gets what it got before.
    assert.equal(scrollToStart(900, CONTENT, VIEW, way), 900);
    assert.equal(logicalStart(30, 80, CONTENT, way), 30);
  }
});

test('Android right to left: the start is at the largest offset', () => {
  assert.equal(logicalScroll(640, CONTENT, VIEW, ANDROID), 0);
  assert.equal(logicalScroll(0, CONTENT, VIEW, ANDROID), 640);
  assert.equal(logicalScroll(140, CONTENT, VIEW, ANDROID), 500);
  assert.equal(logicalScroll(metrics(140), ANDROID), 500);
  assert.equal(scrollToStart(0, CONTENT, VIEW, ANDROID), 640);
  assert.equal(scrollToStart(500, CONTENT, VIEW, ANDROID), 140);
  assert.equal(scrollToStart(640, CONTENT, VIEW, ANDROID), 0);
  // Kept inside what the view can scroll.
  assert.equal(scrollToStart(900, CONTENT, VIEW, ANDROID), 0);
  assert.equal(scrollToStart(-20, CONTENT, VIEW, ANDROID), 640);
  // A row that fits does not scroll: 0 both ways.
  assert.equal(logicalScroll(0, 300, VIEW, ANDROID), 0);
  assert.equal(scrollToStart(40, 300, VIEW, ANDROID), 0);
  // iOS is counted as Android until the phone check (Appendix B item 5).
  assert.equal(logicalScroll(140, CONTENT, VIEW, { os: 'ios', rtl: true }), 500);
});

test('the web right to left: 0 at the start, negative after it', () => {
  assert.equal(logicalScroll(0, CONTENT, VIEW, WEB), 0);
  assert.ok(Object.is(logicalScroll(0, CONTENT, VIEW, WEB), 0));
  assert.equal(logicalScroll(-140, CONTENT, VIEW, WEB), 140);
  assert.equal(logicalScroll(-640, CONTENT, VIEW, WEB), 640);
  assert.equal(logicalScroll(metrics(-140), WEB), 140);
  assert.equal(scrollToStart(140, CONTENT, VIEW, WEB), -140);
  assert.ok(Object.is(scrollToStart(0, CONTENT, VIEW, WEB), 0));
  assert.equal(scrollToStart(900, CONTENT, VIEW, WEB), -640);
});

test('scrollToStart undoes logicalScroll', () => {
  for (const way of [ANDROID, WEB, { os: 'web', rtl: false }, { os: 'android', rtl: false }]) {
    for (const n of [0, 1, 250, 639, 640]) {
      assert.equal(logicalScroll(scrollToStart(n, CONTENT, VIEW, way), CONTENT, VIEW, way), n);
    }
  }
});

test('a child placed from the left starts from the right in right to left', () => {
  // A chip 80 wide whose left edge is 900 from the content's left: 20 from its right.
  assert.equal(logicalStart(900, 80, CONTENT, ANDROID), 20);
  assert.equal(logicalStart(900, 80, CONTENT, WEB), 20);
  assert.equal(logicalStart(0, 80, CONTENT, WEB), 920);
});

test('without a way given, the running platform and the app language decide', () => {
  // The test loader's React Native says web.
  assert.equal(isRTL(), false);
  assert.equal(logicalScroll(140, CONTENT, VIEW), 140);
  assert.equal(scrollToStart(140, CONTENT, VIEW), 140);
  activate('ar-XB', { ...en, locale: 'ar-XB', dir: 'rtl' }, { formats: null, device: NO_DEVICE });
  try {
    assert.equal(isRTL(), true);
    assert.equal(logicalScroll(-140, CONTENT, VIEW), 140);
    assert.equal(scrollToStart(140, CONTENT, VIEW), -140);
    assert.equal(logicalStart(900, 80, CONTENT), 20);
    assert.equal(logicalScroll(-140, CONTENT, VIEW, { rtl: false }), -140);
  } finally {
    activate('en', en, { formats: null, device: NO_DEVICE });
  }
});

test('DirIcon: forward and back change places in right to left, other icons stay', () => {
  assert.equal(mirrorIcon('chevron-forward', true), 'chevron-back');
  assert.equal(mirrorIcon('chevron-back', true), 'chevron-forward');
  assert.equal(mirrorIcon('arrow-back', true), 'arrow-forward');
  assert.equal(mirrorIcon('arrow-forward-circle-outline', true), 'arrow-back-circle-outline');
  assert.equal(mirrorIcon('caret-back-sharp', true), 'caret-forward-sharp');
  assert.equal(mirrorIcon('chevron-forward', false), 'chevron-forward');
  assert.equal(mirrorIcon('arrow-back', false), 'arrow-back');
  for (const name of ['play', 'play-forward', 'arrow-up', 'chevron-down', 'close', 'refresh'] as const) {
    assert.equal(mirrorIcon(name, true), name);
  }
});

test('DirIcon: undo and redo change places in right to left, in every form', () => {
  assert.equal(mirrorIcon('arrow-undo', true), 'arrow-redo');
  assert.equal(mirrorIcon('arrow-redo', true), 'arrow-undo');
  assert.equal(mirrorIcon('arrow-undo-outline', true), 'arrow-redo-outline');
  assert.equal(mirrorIcon('arrow-redo-sharp', true), 'arrow-undo-sharp');
  assert.equal(mirrorIcon('arrow-undo-circle', true), 'arrow-redo-circle');
  assert.equal(mirrorIcon('arrow-redo-circle-outline', true), 'arrow-undo-circle-outline');
  assert.equal(mirrorIcon('arrow-undo-circle-sharp', true), 'arrow-redo-circle-sharp');
  assert.equal(mirrorIcon('arrow-undo', false), 'arrow-undo');
  assert.equal(mirrorIcon('arrow-redo-outline', false), 'arrow-redo-outline');
});
