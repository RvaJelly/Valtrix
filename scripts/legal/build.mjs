#!/usr/bin/env node
// Builds the legal text from scripts/legal/content: both apps' legal-content.ts (the same bytes in each) and
// the attorney's copy in scripts/legal/out. Needs Node 22.18 or newer, and npx (or LEGAL_PRETTIER) for prettier.
//
//   node scripts/legal/build.mjs            write every file
//   node scripts/legal/build.mjs --check    change nothing; exit 1 if any file differs from a fresh build
//
// --root <folder> works on another copy of the repository (the default is the one this script is in).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { APP_FILES, generate, readExisting, REPO_ROOT } from './lib/generate.mjs';

const USAGE = 'usage: node scripts/legal/build.mjs [--check] [--root <folder>]';

function parseArgs(argv) {
  const opts = { check: false, root: REPO_ROOT };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if (a === '--root' && argv[i + 1]) opts.root = resolve(argv[++i]);
    else if (a === '--help' || a === '-h') opts.help = true;
    else return { error: `unknown option ${a}` };
  }
  return opts;
}

// Where two texts first differ, in a few short lines.
function describeDifference(path, actual, expected) {
  if (actual === null) return [`  ${path}: missing`];
  const a = actual.split('\n');
  const b = expected.split('\n');
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  const cut = (s) => (s === undefined ? '(end of file)' : JSON.stringify(s.length > 110 ? s.slice(0, 107) + '...' : s));
  return [
    `  ${path}: first difference at line ${i + 1} (the file has ${a.length} lines, a fresh build ${b.length})`,
    `    file:  ${cut(a[i])}`,
    `    build: ${cut(b[i])}`,
  ];
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.error || opts.help) {
    console.log(opts.error ? `${opts.error}\n${USAGE}` : USAGE);
    return opts.error ? 2 : 0;
  }
  const { files, model } = await generate();
  const { TERMS_VERSION, TERMS_UPDATED } = model.json;

  if (opts.check) {
    const differ = [];
    for (const [path, text] of files) {
      const existing = readExisting(opts.root, path);
      if (existing !== text) differ.push(...describeDifference(path, existing, text));
    }
    const count = differ.filter((l) => !l.startsWith('    ')).length;
    if (!count) {
      console.log(`Legal text: all ${files.size} files match a fresh build (version ${TERMS_VERSION}).`);
      return 0;
    }
    console.log(`Legal text: ${count} of ${files.size} files differ from a fresh build of scripts/legal/content:`);
    console.log(differ.join('\n'));
    console.log(
      'To fix: run node scripts/legal/build.mjs and commit what it writes. Never edit these files by hand; ' +
        'change scripts/legal/content and build again.',
    );
    return 1;
  }

  let appTextChanged = false;
  let sameVersion = true;
  console.log(`Legal text, version ${TERMS_VERSION} (${TERMS_UPDATED}):`);
  for (const [path, text] of files) {
    const existing = readExisting(opts.root, path);
    if (existing === text) {
      console.log(`  unchanged  ${path}`);
      continue;
    }
    if (APP_FILES.includes(path)) {
      appTextChanged = true;
      if (existing !== null && !existing.includes(`export const TERMS_VERSION: string = '${TERMS_VERSION}';`)) {
        sameVersion = false;
      }
    }
    mkdirSync(dirname(join(opts.root, path)), { recursive: true });
    writeFileSync(join(opts.root, path), text);
    console.log(`  ${existing === null ? 'written' : 'updated'}    ${path}`);
  }
  const s = model.stats;
  const doc = (id, name) => {
    const d = s.docs.find((x) => x.id === id);
    return `${name} ${d.blocks} blocks, ${d.words} words`;
  };
  console.log(
    `${doc('terms', 'Terms')}; ${doc('health', 'Health and Safety')}; ${doc('community', 'Community Rules')}; ` +
      `acceptance screen ${s.gateWords} words.`,
  );
  if (appTextChanged && sameVersion) {
    console.log(
      `Note: what the apps show has changed and TERMS_VERSION is still ${TERMS_VERSION}. That is right only for ` +
        'a change that is not material; otherwise set a new version (scripts/legal/README.md).',
    );
  }
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(error.message.startsWith('legal text:') ? error.message : error.stack);
    process.exitCode = 1;
  },
);
