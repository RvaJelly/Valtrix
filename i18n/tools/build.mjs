#!/usr/bin/env node
// The i18n build (DESIGN 1.5, 7.1, 9.2 to 9.4, 13.4, Appendix C). Each app's `npm run i18n` (also run by
// `postinstall`) calls `--app <app>`; the gate and the deploy call the others. `node i18n/tools/build.mjs --help`
// lists the targets; i18n/README.md says what each writes.
//
// This file only checks the Node version, in syntax every Node can read, and then loads the build: the build
// imports TypeScript (i18n/core), which Node strips by default only from 22.18 on.

const MIN = [22, 18];
const have = process.versions.node.split('.').map(Number);
if (have[0] < MIN[0] || (have[0] === MIN[0] && have[1] < MIN[1])) {
  console.error(
    'The i18n build needs Node 22.18 or newer, which runs TypeScript without a build step; this is Node ' +
      process.versions.node + '. The repository pins 22.23.4 (.nvmrc), and so do the apps\' eas.json.',
  );
  process.exit(1);
}

const { main } = await import('./lib/build-main.mjs');
process.exitCode = await main(process.argv.slice(2));
