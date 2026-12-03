'use strict';
// The `voltrix` ESLint plugin (docs/worldwide/DESIGN.md 10.2): a local plugin, no package. apps/*/eslint.config.js
// load it as `voltrix` and turn its six rules on for the files of scope.cjs.
//
// Every rule reads the findings of one walk of the file (walk.cjs), the same walk the counting scanner
// (i18n/tools/literals.mjs) makes, so ESLint and the scanner report the same places. The walk runs on TypeScript's own
// tree of the file's text, parsed with the TypeScript the linted app has installed; one walk serves all six rules.
//
// A file that scope.cjs leaves out (the owner centre, src/i18n/**, the generated legal text) gets no report, also when
// a config or an editor lints it anyway.

const path = require('node:path');
const { createRequire } = require('node:module');
const { RULES, DESCRIPTIONS, parse, walk } = require('./walk.cjs');
const scope = require('./scope.cjs');

// TypeScript as the linted file resolves it (apps/<app>/node_modules/typescript), else the apps' copies.
const tsByDir = new Map();
function typescriptFor(filename) {
  const dir = filename && path.isAbsolute(filename) ? path.dirname(filename) : process.cwd();
  if (tsByDir.has(dir)) return tsByDir.get(dir);
  const tries = [
    path.join(dir, '_.js'),
    path.join(process.cwd(), '_.js'),
    path.join(scope.REPO_ROOT, 'apps', 'coach', 'package.json'),
    path.join(scope.REPO_ROOT, 'apps', 'client', 'package.json'),
  ];
  let ts = null;
  for (const from of tries) {
    try {
      ts = createRequire(from)('typescript');
      break;
    } catch {
      // try the next place
    }
  }
  if (!ts) throw new Error('voltrix: TypeScript not found; install the app (npm ci in apps/coach or apps/client).');
  tsByDir.set(dir, ts);
  return ts;
}

// One walk per file text: the six rules of one lint run share it.
let last = { filename: null, text: null, result: null };
function findingsFor(context) {
  const sourceCode = context.sourceCode || context.getSourceCode();
  const filename = context.physicalFilename || context.filename || (context.getFilename && context.getFilename()) || '';
  const text = sourceCode.text;
  if (last.filename === filename && last.text === text) return last.result;
  const ts = typescriptFor(filename);
  const sf = parse(ts, /\.(?:[cm]?[jt]sx?)$/i.test(filename) ? filename : `${filename || 'file'}.tsx`, text);
  const result = walk(ts, sf);
  last = { filename, text, result };
  return result;
}

// Left out by scope.cjs: a path under apps/<app>/ that the scope excludes. Other paths (a RuleTester case, a file
// outside the apps) are linted.
function excluded(filename) {
  const where = filename ? scope.locate(path.resolve(filename)) : null;
  return !!where && scope.isExcludedAppPath(where.appPath);
}

function makeRule(name) {
  return {
    meta: {
      type: name === 'no-physical-sides' || name === 'no-static-fonts' ? 'problem' : 'suggestion',
      docs: {
        description: DESCRIPTIONS[name],
        url: 'https://github.com/RvaJelly/Valtrix/blob/worldwide/docs/worldwide/DESIGN.md#102-the-eslint-plugin',
      },
      schema: [],
      // walk.cjs words each finding for its place (which key to use instead, which DESIGN section to read).
      messages: { found: '{{message}}' },
    },
    create(context) {
      const filename = context.physicalFilename || context.filename || '';
      if (excluded(filename)) return {};
      return {
        Program() {
          const sourceCode = context.sourceCode || context.getSourceCode();
          for (const f of findingsFor(context).findings) {
            if (f.rule !== name) continue;
            context.report({
              loc: { start: sourceCode.getLocFromIndex(f.start), end: sourceCode.getLocFromIndex(f.end) },
              messageId: 'found',
              data: { message: f.message },
            });
          }
        },
      };
    },
  };
}

const rules = Object.fromEntries(RULES.map((name) => [name, makeRule(name)]));

// ESLint's cache (expo lint keeps one in .expo/cache) keys on the plugin's name and version: a version that changes
// with the rules' code makes a changed rule re-lint every file.
const version = `1.0.0+${require('node:crypto')
  .createHash('sha256')
  .update(['index.cjs', 'walk.cjs', 'scope.cjs'].map((f) => require('node:fs').readFileSync(path.join(__dirname, f), 'utf8')).join('\0'))
  .digest('hex')
  .slice(0, 12)}`;

module.exports = {
  meta: { name: 'voltrix', version },
  rules,
};
