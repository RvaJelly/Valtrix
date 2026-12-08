#!/usr/bin/env node
// Builds the legal text from scripts/legal/content (the Terms, the Health and Safety Notice, the Community Rules,
// the Privacy Policy and the acceptance screen): both apps' legal-content.ts (the same bytes in each) and the
// attorney's copy in scripts/legal/out. Needs Node 22.18 or newer, and npx (or LEGAL_PRETTIER) for prettier.
// Beside them, the short texts as an English catalogue for translators, i18n/en/legal/short.json (lib/short.mjs),
// reported on its own line.
//
//   node scripts/legal/build.mjs            write every file
//   node scripts/legal/build.mjs --check    change nothing; exit 1 if any file differs from a fresh build
//
// --root <folder> works on another copy of the repository (the default is the one this script is in).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { APP_FILES, generate, readExisting, REPO_ROOT } from './lib/generate.mjs';
import { buildShort, SHORT_FILE } from './lib/short.mjs';

const USAGE = 'usage: node scripts/legal/build.mjs [--check] [--root <folder>]';

function parseArgs(argv) {
  const opts = { check: false, root: REPO_ROOT };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if (a === '--root') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) return { error: '--root needs a folder' };
      opts.root = resolve(argv[++i]);
    } else if (a === '--help' || a === '-h') opts.help = true;
    else return { error: `unknown option ${a}` };
  }
  return opts;
}

// Where two texts first differ: the line, and the stretch of it around the first character that differs (a
// paragraph is one long line, and the change may be near its end).
function describeDifference(path, actual, expected) {
  if (actual === null) return [`  ${path}: missing`];
  const a = actual.split('\n');
  const b = expected.split('\n');
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  const [x, y] = [a[i] ?? '', b[i] ?? ''];
  let col = 0;
  while (col < x.length && col < y.length && x[col] === y[col]) col += 1;
  const from = Math.max(0, col - 40);
  const cut = (s) => {
    if (s === undefined) return '(end of file)';
    const part = s.slice(from, from + 100);
    return JSON.stringify(`${from > 0 ? '...' : ''}${part}${from + 100 < s.length ? '...' : ''}`);
  };
  return [
    `  ${path}: first difference at line ${i + 1}, character ${col + 1} ` +
      `(the file has ${a.length} lines, a fresh build ${b.length})`,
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
  const short = buildShort(model.json);
  const shortCount = Object.keys(JSON.parse(short)).length;

  if (opts.check) {
    const differ = [];
    for (const [path, text] of files) {
      const existing = readExisting(opts.root, path);
      if (existing !== text) differ.push(...describeDifference(path, existing, text));
    }
    const count = differ.filter((l) => !l.startsWith('    ')).length;
    const shortExisting = readExisting(opts.root, SHORT_FILE);
    const shortFresh = shortExisting === short;
    if (shortFresh) console.log(`Short legal texts: ${SHORT_FILE} matches a fresh build (${shortCount} texts).`);
    else {
      console.log(`Short legal texts: ${SHORT_FILE} differs from a fresh build:`);
      console.log(describeDifference(SHORT_FILE, shortExisting, short).join('\n'));
      console.log(
        `To fix: run node scripts/legal/build.mjs and commit ${SHORT_FILE}. It is written from scripts/legal/content ` +
          '(lib/short.mjs), never by hand.',
      );
    }
    if (!count) {
      console.log(`Legal text: all ${files.size} files match a fresh build (version ${TERMS_VERSION}).`);
      return shortFresh ? 0 : 1;
    }
    console.log(`Legal text: ${count} of ${files.size} files differ from a fresh build of scripts/legal/content:`);
    console.log(differ.join('\n'));
    console.log(
      'To fix: if you changed scripts/legal/content, run node scripts/legal/build.mjs and commit what it writes. ' +
        'If one of these files was changed on purpose (by hand, or in a merge), first make the same change in ' +
        'scripts/legal/content, because building puts back whatever the content says. Never edit these files by hand.',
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
    // A file that wasn't there before (a build into an empty folder) is not a change to what the apps show.
    if (APP_FILES.includes(path) && existing !== null) {
      appTextChanged = true;
      if (!existing.includes(`export const TERMS_VERSION: string = '${TERMS_VERSION}';`)) {
        sameVersion = false;
      }
    }
    mkdirSync(dirname(join(opts.root, path)), { recursive: true });
    writeFileSync(join(opts.root, path), text);
    console.log(`  ${existing === null ? 'written' : 'updated'}    ${path}`);
  }
  const shortExisting = readExisting(opts.root, SHORT_FILE);
  if (shortExisting !== short) {
    mkdirSync(dirname(join(opts.root, SHORT_FILE)), { recursive: true });
    writeFileSync(join(opts.root, SHORT_FILE), short);
  }
  console.log(
    `Short legal texts: ${shortExisting === short ? 'unchanged' : shortExisting === null ? 'written' : 'updated'} ` +
      `${SHORT_FILE} (${shortCount} texts).`,
  );
  const s = model.stats;
  const doc = (id, name) => {
    const d = s.docs.find((x) => x.id === id);
    return `${name} ${d.blocks} blocks, ${d.words} words`;
  };
  console.log(
    `${doc('terms', 'Terms')}; ${doc('health', 'Health and Safety')}; ${doc('community', 'Community Rules')}; ` +
      `Privacy Policy ${s.privacy.sections} sections, ${s.privacy.words} words; acceptance screen ${s.gateWords} words.`,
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
