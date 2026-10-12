// Everything the legal build writes, as { path relative to the repository: text }, built fresh from the content.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderMarkdown } from './markdown.mjs';
import { buildModel, CONTENT } from './model.mjs';
import { buildTypeScript } from './typescript.mjs';

export const LEGAL_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const REPO_ROOT = join(LEGAL_DIR, '..', '..');

// The module both apps import. The two copies are always the same bytes.
export const APP_FILES = [
  'apps/coach/src/components/legal/legal-content.ts',
  'apps/client/src/components/legal/legal-content.ts',
];
// The attorney's copy (Markdown) and the same text as JSON, committed so every change shows in review.
export const OUT_DIR = 'scripts/legal/out';

export async function generate(content = CONTENT) {
  const model = buildModel(content);
  const ts = await buildTypeScript(model.json);
  const files = new Map();
  for (const path of APP_FILES) files.set(path, ts);
  files.set(`${OUT_DIR}/legal-content.json`, JSON.stringify(model.json, null, 2) + '\n');
  for (const [name, text] of Object.entries(renderMarkdown(model))) files.set(`${OUT_DIR}/${name}`, text);
  return { files, model };
}

// The text of a file under `root`, or null when there is none.
export function readExisting(root, path) {
  try {
    return readFileSync(join(root, path), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
