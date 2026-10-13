// The committed files are exactly what the build makes from the content, byte for byte.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { APP_FILES, generate, OUT_DIR, REPO_ROOT } from '../lib/generate.mjs';
import { CONTENT, TOP_KEYS } from '../lib/model.mjs';
import { checkReadsBack, PRETTIER_VERSION, renderTypeScript } from '../lib/typescript.mjs';

const { files, model } = await generate();
const committed = (path) => readFileSync(join(REPO_ROOT, path));

test("a fresh build equals both apps' committed legal-content.ts, byte for byte", () => {
  for (const path of APP_FILES) {
    assert.ok(Buffer.from(files.get(path), 'utf8').equals(committed(path)), `${path} differs from a fresh build`);
  }
});

test('the two apps have the same legal-content.ts', () => {
  assert.ok(committed(APP_FILES[0]).equals(committed(APP_FILES[1])));
});

test("the attorney's copy in scripts/legal/out is up to date", () => {
  const out = [...files.keys()].filter((p) => p.startsWith(`${OUT_DIR}/`));
  assert.deepEqual(out.sort(), [
    `${OUT_DIR}/acceptance-screen.md`,
    `${OUT_DIR}/community-rules.md`,
    `${OUT_DIR}/health-and-safety.md`,
    `${OUT_DIR}/legal-content.json`,
    `${OUT_DIR}/privacy-policy.md`,
    `${OUT_DIR}/terms-of-service.md`,
  ]);
  for (const path of out) assert.ok(Buffer.from(files.get(path), 'utf8').equals(committed(path)), path);
});

test('legal-content.ts exports exactly the model, and the JSON copy matches it', async () => {
  const app = await import(pathToFileURL(join(REPO_ROOT, APP_FILES[0])).href);
  for (const k of TOP_KEYS) assert.deepEqual(app[k], model.json[k], k);
  assert.deepEqual(
    app.SUBSCRIPTION_SUMMARY,
    model.json.SUBSCRIPTION_LINES.map((l) => l.text),
  );
  assert.deepEqual(JSON.parse(files.get(`${OUT_DIR}/legal-content.json`)), model.json);
});

test("the only @ that may appear in legal-content.ts are the business email and the Information Regulator's", async () => {
  const json = structuredClone(model.json);
  json.BUSINESS.email = 'hello@getvoltrix.app';
  const text = renderTypeScript(json);
  assert.ok(text.includes("'POPIAComplaints@inforegulator.org.za'"));
  await checkReadsBack(text, json);
  await assert.rejects(checkReadsBack(text.replace('// Rules for the text:', '// Rules @ the text:'), json), /an @/);
});

test('the formatter is pinned to the prettier version the files were made with', () => {
  assert.equal(PRETTIER_VERSION, '3.8.1');
  assert.equal(CONTENT.TERMS_VERSION, model.json.TERMS_VERSION);
});
