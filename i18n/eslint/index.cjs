'use strict';
// The `voltrix` ESLint plugin (docs/worldwide/DESIGN.md 10.2): a local plugin, no package. apps/*/eslint.config.js
// load it as `voltrix` and turn its seven rules on for the files of scope.cjs.
//
// The six rules of DESIGN 10.2 read the findings of one walk of the file (walk.cjs), the same walk the counting scanner
// (i18n/tools/literals.mjs) makes, so ESLint and the scanner report the same places. The walk runs on TypeScript's own
// tree of the file's text, parsed with the TypeScript the linted app has installed; one walk serves all six rules.
// This file adds the fonts' two checks below (fontFindings, PLAN M03b): the rule `font-with-weight`, and fontOf()
// inside StyleSheet.create for `no-static-fonts`. Both are errors from the start, so the scanner does not count them.
//
// A file that scope.cjs leaves out (the owner centre, src/i18n/**, the generated legal text) gets no report, also when
// a config or an editor lints it anyway; the owner centre gets the reports of scope.OWNER_CENTRE_RULES.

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

// ---------------------------------------------------------------------------------------------------------------
// Fonts (DESIGN 6.2, PLAN M03b). `Fonts` (constants/theme.ts) holds family names only. Where a language draws in the
// system font, a family name has no weight, so a style that sets `fontFamily: Fonts.textSemi` and nothing else draws at
// 400 on iOS and the web; `fontOf(role)` gives the family with its weight, which a style spreads instead.

const FONT_MESSAGES = {
  weight: (roles) =>
    `${roles.map((r) => `Fonts.${r}`).join(' or ')} is a family name without its weight where the language draws in the system font: spread ${
      roles.length === 1 ? `fontOf('${roles[0]}')` : 'fontOf() with the role chosen inside it'
    } instead (DESIGN 6.2).`,
  staticFontOf: 'fontOf() inside StyleSheet.create keeps the fonts of the first script: build this sheet with themed() (DESIGN 6.2).',
};

// The fonts' findings of one file, as walk.cjs words its own ({ rule, start, end, message }):
// - font-with-weight: `fontFamily` set from Fonts.<role>, directly or through a conditional (`a ? Fonts.x : Fonts.y`,
//   `a && Fonts.x`, `a || Fonts.x`, `a ?? Fonts.x`), as an object key, a JSX attribute or an assignment. One finding for
//   each place a family is set, over the whole `fontFamily: ...`.
// - no-static-fonts: a call of fontOf() inside StyleSheet.create (under any local name of StyleSheet, or as
//   RN.StyleSheet.create), which keeps the fonts of the moment the sheet is made, as Fonts.* does there.
function fontFindings(ts, sf) {
  const K = ts.SyntaxKind;
  const out = [];
  const unwrap = (e) => {
    while (
      e &&
      (e.kind === K.ParenthesizedExpression ||
        e.kind === K.NonNullExpression ||
        e.kind === K.AsExpression ||
        e.kind === K.SatisfiesExpression ||
        e.kind === K.TypeAssertionExpression)
    ) {
      e = e.expression;
    }
    return e;
  };
  const nameText = (name) => {
    if (!name) return null;
    if (name.kind === K.Identifier || name.kind === K.StringLiteral || name.kind === K.NoSubstitutionTemplateLiteral) return name.text;
    if (name.kind === K.ComputedPropertyName) return nameText(unwrap(name.expression));
    return null;
  };
  // Fonts.<role> or Fonts['<role>']: the role ('' when it is not written out), else null.
  const fontsRole = (e) => {
    e = unwrap(e);
    if (!e || !e.expression || e.expression.kind !== K.Identifier || e.expression.text !== 'Fonts') return null;
    if (e.kind === K.PropertyAccessExpression) return e.name.text;
    if (e.kind !== K.ElementAccessExpression) return null;
    const key = unwrap(e.argumentExpression);
    return key && (key.kind === K.StringLiteral || key.kind === K.NoSubstitutionTemplateLiteral) ? key.text : '';
  };
  // The roles of Fonts a value takes: itself, or the branches of a conditional, &&, || and ??.
  const LOGICAL = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
  const rolesIn = (e, found = []) => {
    e = unwrap(e);
    if (!e) return found;
    const role = fontsRole(e);
    if (role !== null) found.push(role);
    else if (e.kind === K.ConditionalExpression) {
      rolesIn(e.whenTrue, found);
      rolesIn(e.whenFalse, found);
    } else if (e.kind === K.BinaryExpression && LOGICAL.has(e.operatorToken.kind)) {
      rolesIn(e.left, found);
      rolesIn(e.right, found);
    }
    return found;
  };
  const weight = (node, value) => {
    const roles = [...new Set(rolesIn(value))];
    if (!roles.length) return;
    out.push({
      rule: 'font-with-weight',
      start: node.getStart(sf),
      end: node.getEnd(),
      message: FONT_MESSAGES.weight(roles.map((r) => r || '<role>')),
    });
  };

  // The local names StyleSheet goes by: `import { StyleSheet as SS }`, `const { StyleSheet: SS } = require(...)`.
  const requires = (e) => {
    e = unwrap(e);
    return !!e && e.kind === K.CallExpression && e.expression.kind === K.Identifier && e.expression.text === 'require';
  };
  const styleSheetNames = new Set(['StyleSheet']);
  (function names(node) {
    if (node.kind === K.ImportSpecifier && (node.propertyName || node.name).text === 'StyleSheet') styleSheetNames.add(node.name.text);
    if (node.kind === K.BindingElement && node.name.kind === K.Identifier && nameText(node.propertyName || node.name) === 'StyleSheet' &&
      node.parent.parent.kind === K.VariableDeclaration && requires(node.parent.parent.initializer)) {
      styleSheetNames.add(node.name.text);
    }
    ts.forEachChild(node, names);
  })(sf);
  const isCreate = (call) => {
    const callee = unwrap(call.expression);
    if (!callee || callee.kind !== K.PropertyAccessExpression || callee.name.text !== 'create') return false;
    const object = unwrap(callee.expression);
    return (object.kind === K.Identifier && styleSheetNames.has(object.text)) ||
      (object.kind === K.PropertyAccessExpression && object.name.text === 'StyleSheet');
  };
  const isFontOf = (call) => {
    const callee = unwrap(call.expression);
    return !!callee && ((callee.kind === K.Identifier && callee.text === 'fontOf') ||
      (callee.kind === K.PropertyAccessExpression && callee.name.text === 'fontOf'));
  };

  (function visit(node) {
    if (node.kind === K.PropertyAssignment && nameText(node.name) === 'fontFamily') weight(node, node.initializer);
    if (node.kind === K.JsxAttribute && node.name.kind === K.Identifier && node.name.text === 'fontFamily' && node.initializer &&
      node.initializer.kind === K.JsxExpression) {
      weight(node, node.initializer.expression);
    }
    if (node.kind === K.BinaryExpression && node.operatorToken.kind === K.EqualsToken) {
      const left = unwrap(node.left);
      const key = left && (left.kind === K.PropertyAccessExpression ? left.name.text : left.kind === K.ElementAccessExpression ? nameText(unwrap(left.argumentExpression)) : null);
      if (key === 'fontFamily') weight(node, node.right);
    }
    if (node.kind === K.CallExpression && isCreate(node)) {
      for (const arg of node.arguments) {
        (function find(n) {
          if (n.kind === K.CallExpression && isFontOf(n)) {
            out.push({ rule: 'no-static-fonts', start: n.getStart(sf), end: n.getEnd(), message: FONT_MESSAGES.staticFontOf });
          }
          ts.forEachChild(n, find);
        })(arg);
      }
    }
    ts.forEachChild(node, visit);
  })(sf);
  return out;
}

// One walk per file text: the seven rules of one lint run share it.
let last = { filename: null, text: null, result: null };
function findingsFor(context) {
  const sourceCode = context.sourceCode || context.getSourceCode();
  const filename = context.physicalFilename || context.filename || (context.getFilename && context.getFilename()) || '';
  const text = sourceCode.text;
  if (last.filename === filename && last.text === text) return last.result;
  const ts = typescriptFor(filename);
  const sf = parse(ts, /\.(?:[cm]?[jt]sx?)$/i.test(filename) ? filename : `${filename || 'file'}.tsx`, text);
  const walked = walk(ts, sf);
  const findings = [...walked.findings, ...fontFindings(ts, sf)].sort((a, b) => a.start - b.start || a.end - b.end);
  const result = { ...walked, findings };
  last = { filename, text, result };
  return result;
}

// Left out by scope.cjs for a rule: a path under apps/<app>/ that the scope excludes from it. Other paths (a RuleTester
// case, a file outside the apps) are linted.
function excluded(filename, rule) {
  const where = filename ? scope.locate(path.resolve(filename)) : null;
  return !!where && scope.isExcludedAppPath(where.appPath, rule);
}

// The rule this file adds to walk.cjs's six, with its description.
const FONT_RULES = {
  'font-with-weight': 'fontFamily from Fonts.<role> loses the weight where a language draws in the system font: spread fontOf(role) (DESIGN 6.2).',
};
// Where a rule does not look: font-with-weight in each app's file that defines Fonts and fontOf.
const NOT_IN = { 'font-with-weight': 'src/constants/theme.ts' };

function makeRule(name) {
  return {
    meta: {
      type: ['no-physical-sides', 'no-static-fonts', 'font-with-weight'].includes(name) ? 'problem' : 'suggestion',
      docs: {
        description: DESCRIPTIONS[name] ?? FONT_RULES[name],
        url: 'https://github.com/RvaJelly/Valtrix/blob/worldwide/docs/worldwide/DESIGN.md#102-the-eslint-plugin',
      },
      schema: [],
      // walk.cjs (and fontFindings) words each finding for its place (what to use instead, which DESIGN section to read).
      messages: { found: '{{message}}' },
    },
    create(context) {
      const filename = context.physicalFilename || context.filename || '';
      if (excluded(filename, name)) return {};
      if (NOT_IN[name] && filename && scope.locate(path.resolve(filename))?.appPath === NOT_IN[name]) return {};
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

const rules = Object.fromEntries([...RULES, ...Object.keys(FONT_RULES)].map((name) => [name, makeRule(name)]));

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
