// Shared by the site's tests: a fresh build in a temporary folder, the page text the way a reader sees it, and
// the apps' own TypeScript modules loaded with the TypeScript the build uses.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

import { REPO, SITE, build } from '../build.mjs';
import { loadTypeScript } from '../lib/legal.mjs';

export { REPO, SITE };

export const ts = loadTypeScript(SITE, REPO);

const folders = [];
process.on('exit', () => {
  for (const f of folders) rmSync(f, { recursive: true, force: true });
});

export function tempDir(name = 'voltrix-site-') {
  const dir = mkdtempSync(join(tmpdir(), name));
  folders.push(dir);
  return dir;
}

// The config the site ships with, changed by `edit` (a function that changes the parsed JSON).
export function configWith(edit) {
  const raw = JSON.parse(readFileSync(join(SITE, 'config.json'), 'utf8'));
  edit?.(raw);
  const file = join(tempDir('voltrix-config-'), 'config.json');
  writeFileSync(file, JSON.stringify(raw));
  return file;
}

// Build into a new temporary folder. Returns build()'s result plus read(path) for a built file.
export function buildTo(options = {}) {
  const out = join(tempDir(), 'dist');
  const result = build({ ...options, out });
  return { ...result, read: (path) => readFileSync(join(out, path), 'utf8') };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

// The words in an HTML page in reading order, one space between everything.
export function textOf(page) {
  return page
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (m, name) => ENTITIES[name] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

// A TypeScript module from the repo with no runtime imports (like lib/invite-code.ts).
export function loadTsModule(path) {
  const out = ts.transpileModule(readFileSync(join(REPO, path), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  vm.runInNewContext(out.outputText, { module, exports: module.exports, require: () => ({}) });
  return module.exports;
}

// src/invite.js's pure functions (it exports them when `module` exists).
export function loadInviteCore() {
  const module = { exports: {} };
  vm.runInNewContext(readFileSync(join(SITE, 'src/invite.js'), 'utf8'), { module });
  return module.exports;
}

// `needles` appear in `haystack` one after another, in this order. Returns the first one that doesn't.
export function missingInOrder(haystack, needles) {
  let from = 0;
  for (const needle of needles) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) return needle;
    from = at + needle.length;
  }
  return null;
}
