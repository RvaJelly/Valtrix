#!/usr/bin/env node
// Native checking kits (DESIGN 13.5): `node i18n/tools/kit.mjs` writes i18n/kits/<locale>/kit-<n>.html and .csv;
// `--import i18n/kits/<locale>/returned-<date>.csv` applies a returned CSV with `by: "native"`. `--help` lists the
// options; i18n/README.md describes the files.
//
// This file only checks the Node version, in syntax every Node can read, and then loads the tool: it imports
// TypeScript (i18n/core), which Node strips by default only from 22.18 on.

const MIN = [22, 18];
const have = process.versions.node.split('.').map(Number);
if (have[0] < MIN[0] || (have[0] === MIN[0] && have[1] < MIN[1])) {
  console.error(
    'The i18n kit tool needs Node 22.18 or newer, which runs TypeScript without a build step; this is Node ' +
      process.versions.node + '. The repository pins 22.23.4 (.nvmrc).',
  );
  process.exit(1);
}

const { main } = await import('./lib/kit-main.mjs');
process.exitCode = await main(process.argv.slice(2));
