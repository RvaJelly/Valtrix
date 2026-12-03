#!/usr/bin/env node
// The catalogue checks (DESIGN 13.3, 13.6, 14). `node i18n/tools/check.mjs --help` lists the modes; i18n/README.md
// says what each checks and the files each reads.
//
// This file only checks the Node version, in syntax every Node can read, and then loads the checks: they import
// TypeScript (i18n/core), which Node strips by default only from 22.18 on.

const MIN = [22, 18];
const have = process.versions.node.split('.').map(Number);
if (have[0] < MIN[0] || (have[0] === MIN[0] && have[1] < MIN[1])) {
  console.error(
    'The i18n checks need Node 22.18 or newer, which runs TypeScript without a build step; this is Node ' +
      process.versions.node + '. The repository pins 22.23.4 (.nvmrc).',
  );
  process.exit(1);
}

const { main } = await import('./lib/check-main.mjs');
process.exitCode = await main(process.argv.slice(2));
