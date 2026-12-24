#!/usr/bin/env node
// Lists the harness steps that would fall back to English words (PLAN M4b).
//
//   node e2e/tools/presses.mjs [--app coach|client] [--check] [--verbose]
//
// A step such as press(page, 'sessions-past', 'Past sessions') finds its element by the test id, or else by the
// English words, so the same step works on a base build from before the element had an id. When no file of the app
// gives an element that id, the step always goes by the words: it passes in English and finds nothing in en-XA and
// ar-XB once the words come from a catalogue (Train 3's `sessions-past`). Run it before a gate.
//
// What is read, from the TypeScript syntax trees of e2e/{screens,fixtures,suites}/**/*.mjs and apps/*/src:
//   - the step functions: any function there with a parameter `testId` and another named `english` or `label` (press,
//     type, fill, expectShown, typeInField, pressToast ...), each known by the name a file calls it by (its own, or
//     what it imports);
//   - every call of one that passes the English words (a call without them has nothing to fall back to: it fails in
//     English too), with each test id it can pass: a string, a template (a hole stands for any text), either side of a
//     condition or `??`, a constant of the file, or an array's item in a loop over literals. A call inside a step
//     function that passes its own `testId` on is that function's callers' to answer for;
//   - the app's test ids: every string in apps/<app>/src with the shape of an id; every template that gives a test id
//     (a `testID` attribute, property, default or variable), such as `session-row-${id}` or `${testID}-clear`, and
//     every testIDPrefix. Any other template (a React key `p${i}`, a URL, a storage key) is no id: it would answer for
//     every id that starts alike. A template that starts with a hole matches only when what the hole would hold is
//     itself an id of the app, and one of holes only (`${testID}-${value}`) only for the ids given to the component it
//     stands in.
//
// A step belongs to the apps whose screens/<app>/*.mjs import its file, directly or through other files. A step that
// both apps reach is listed only when neither app has the id (a shared step may serve a state of one app only);
// --verbose also lists those that one app lacks, those whose id the app has only as a string that gives no test id
// where it stands ("loose": it may be some other word), and each step function. Steps whose id cannot be read are
// listed as "unread", for a look by hand. What follows a prefix or fills a hole is not checked: `plan-when-gone`
// passes where an element has testIDPrefix="plan-when-".
//
// Exit 0, whatever is listed; with --check, exit 1 when a step falls back or cannot be read. Exit 2: wrong arguments.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APPS = ['coach', 'client'];
const HARNESS = ['screens', 'fixtures', 'suites'];
const WORDS = ['english', 'label'];
// A hole of a template: any text.
const HOLE = '\u0000';

function typescript() {
  for (const app of APPS) {
    try {
      return createRequire(join(REPO, 'apps', app, 'package.json'))('typescript');
    } catch {
      // try the other app
    }
  }
  throw new Error('e2e/tools/presses.mjs needs TypeScript from an app’s node_modules: run npm ci in apps/coach');
}

function filesUnder(dir, re) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => {
      const path = join(dir, e.name);
      if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'generated' ? [] : filesUnder(path, re);
      return re.test(e.name) ? [path] : [];
    });
}

// ---------- The app's test ids ----------

const ID = /^[a-z0-9][A-Za-z0-9]*(?:[-.:_][A-Za-z0-9]+)*$/;
const PREFIX = /^[a-z0-9][A-Za-z0-9.:_-]*[-.:_]$/;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matcher = (text) => new RegExp(`^${text.split(HOLE).map(escape).join('.+')}$`);

// Where a string or template gives a test id: { tag } for `testID=`, `testIDPrefix=` of a JSX element (its name), for a
// `testID:` property, a parameter's default or a variable ({ tag: null }); null anywhere else.
function testIdPlace(ts, node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isJsxAttribute(n)) return /test_?id/i.test(n.name.getText()) ? { tag: n.parent.parent.tagName.getText() } : null;
    if (ts.isPropertyAssignment(n) || ts.isBindingElement(n) || ts.isParameter(n) || ts.isVariableDeclaration(n)) return /test_?id/i.test(n.name.getText()) ? { tag: null } : null;
    if (ts.isStatement(n) || ts.isJsxElement(n) || ts.isCallExpression(n)) return null;
  }
  return null;
}

// The component a node stands in: the nearest function around it with a capital name.
function componentOf(ts, node) {
  for (let n = node.parent; n; n = n.parent) {
    const name = ts.isFunctionDeclaration(n) ? n.name?.text : isFunction(ts, n) && ts.isVariableDeclaration(n.parent) ? n.parent.name.getText() : null;
    if (name && /^[A-Z]/.test(name)) return name;
  }
  return null;
}

// The ids of an app's source:
//   plain      every string with the shape of an id;
//   placed     those of them that stand where a test id is given;
//   patterns   templates and prefixes with a word at the start (`session-row-${id}`, testIDPrefix="book-length-");
//   endings    templates that start with a hole and have a word after it (`${testID}-clear`);
//   values     templates of holes only (`${testID}-${option.value}`), by the component they stand in;
//   given      the ids given to each component (`<Segmented testID="earnings-range">`): component -> ids.
// Templates count only where they give a test id.
export function appIds(ts, dir) {
  const ids = { plain: new Set(), placed: new Set(), patterns: [], endings: [], values: [], given: new Map() };
  const seen = new Set();
  const add = (list, text, more = {}) => {
    const key = `${text}|${more.component ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ re: matcher(text), ...more });
  };
  for (const file of filesUnder(dir, /\.tsx?$/)) {
    const walk = (node) => {
      if (ts.isStringLiteralLike(node)) {
        const place = testIdPlace(ts, node);
        if (ID.test(node.text)) {
          ids.plain.add(node.text);
          if (place) ids.placed.add(node.text);
        }
        if (place && PREFIX.test(node.text)) add(ids.patterns, node.text + HOLE);
        if (place?.tag) {
          if (!ids.given.has(place.tag)) ids.given.set(place.tag, new Set());
          ids.given.get(place.tag).add(node.text);
        }
      } else if (ts.isTemplateExpression(node) && testIdPlace(ts, node)) {
        for (const text of texts(ts, node) ?? []) {
          if (!/^[A-Za-z0-9\u0000.:_-]+$/.test(text)) continue;
          const lead = text.startsWith(HOLE);
          if (!text.includes(HOLE)) {
            ids.plain.add(text);
            ids.placed.add(text);
          } else if (!lead) add(ids.patterns, text);
          else if (/[A-Za-z]/.test(text)) add(ids.endings, text.slice(1));
          else if (/[-.:_]/.test(text)) add(ids.values, text.slice(1), { component: componentOf(ts, node) });
        }
      }
      ts.forEachChild(node, walk);
    };
    walk(ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
  return ids;
}

// Whether the app can give an element this id. `id` may hold holes, each standing for any text. `strings`: the strings
// that count as ids, every one with the shape of an id (ids.plain) or only those that give a test id (ids.placed).
export function hasId(ids, id, { strings = ids.plain, depth = 0 } = {}) {
  if (strings.has(id) || ids.patterns.some(({ re }) => re.test(id))) return true;
  if (id.includes(HOLE)) {
    const re = matcher(id);
    for (const one of strings) if (re.test(one)) return true;
  }
  for (let k = 1; k < id.length; k += 1) {
    const [start, rest] = [id.slice(0, k), id.slice(k)];
    // `${testID}-clear`: what comes before is an id of the app too (or any text, where the step's own id has a hole).
    if (ids.endings.some(({ re }) => re.test(rest)) && (start === HOLE || (depth < 3 && hasId(ids, start, { strings, depth: depth + 1 })))) return true;
    // `${testID}-${option.value}` in a component: what comes before is an id given to that component.
    if (ids.values.some(({ re, component }) => re.test(rest) && ids.given.get(component)?.has(start))) return true;
  }
  return false;
}

// ---------- The harness's steps ----------

const isFunction = (ts, node) => ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node);
const nameOf = (ts, p) => (ts.isIdentifier(p.name) ? p.name.text : null);

// One harness file: its functions and constants by name, its imports, its tree.
function readFile(ts, file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const steps = new Map();
  const imports = new Map();
  const reaches = new Set();
  const step = (name, fn) => {
    const params = fn.parameters.map((p) => nameOf(ts, p));
    const id = params.indexOf('testId');
    const words = params.findIndex((p) => WORDS.includes(p));
    if (id >= 0 && words >= 0) steps.set(name, { id, words, file });
  };
  const from = (spec) => (spec.startsWith('.') ? resolve(dirname(file), spec) : null);
  for (const st of source.statements) {
    if ((ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier) {
      const target = from(st.moduleSpecifier.text);
      if (!target) continue;
      reaches.add(target);
      const names = ts.isImportDeclaration(st) ? st.importClause?.namedBindings : st.exportClause;
      for (const el of names?.elements ?? []) imports.set(el.name.text, { file: target, name: (el.propertyName ?? el.name).text });
    }
    if (ts.isFunctionDeclaration(st) && st.name) step(st.name.text, st);
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && isFunction(ts, d.initializer)) step(d.name.text, d.initializer);
    }
  }
  return { file, source, steps, imports, reaches };
}

// The step function that `name` is in `file`: its own, or the one it imports (through re-exports).
function stepOf(files, file, name, seen = new Set()) {
  const f = files.get(file);
  if (!f || seen.has(`${file}|${name}`)) return null;
  seen.add(`${file}|${name}`);
  if (f.steps.has(name)) return f.steps.get(name);
  const i = f.imports.get(name);
  return i ? stepOf(files, i.file, i.name, seen) : null;
}

// Every text an expression can be, templates with holes; null when it cannot be read.
function texts(ts, node) {
  if (ts.isParenthesizedExpression(node)) return texts(ts, node.expression);
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isTemplateExpression(node)) {
    // A hole that can be read is written out; any other stays a hole.
    let out = [node.head.text];
    for (const span of node.templateSpans) {
      const inside = texts(ts, span.expression) ?? [HOLE];
      out = out.flatMap((a) => inside.map((b) => a + b + span.literal.text));
    }
    return out;
  }
  const both = (a, b) => {
    const [x, y] = [texts(ts, a), texts(ts, b)];
    return x && y ? [...x, ...y] : null;
  };
  if (ts.isConditionalExpression(node)) return both(node.whenTrue, node.whenFalse);
  if (ts.isBinaryExpression(node)) {
    if ([ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) return both(node.left, node.right);
    if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const [x, y] = [texts(ts, node.left) ?? [HOLE], texts(ts, node.right) ?? [HOLE]];
      const all = x.flatMap((a) => y.map((b) => a + b));
      return all.some((s) => s.replaceAll(HOLE, '')) ? all : null;
    }
  }
  if (ts.isIdentifier(node)) return named(ts, node);
  return null;
}

// What an identifier is where it is used: a constant with a readable value, or the variable of a loop over literals
// (`for (const id of ['a', 'b'])`, `for (const [id, words] of [['a', 'A'], ...])`).
function named(ts, id) {
  for (let scope = id.parent; scope; scope = scope.parent) {
    if (isFunction(ts, scope) && scope.parameters.some((p) => nameOf(ts, p) === id.text)) return null;
    if (ts.isForOfStatement(scope) && ts.isVariableDeclarationList(scope.initializer)) {
      const [d] = scope.initializer.declarations;
      const list = ts.isArrayLiteralExpression(scope.expression) ? scope.expression.elements : null;
      const at = ts.isArrayBindingPattern(d.name) ? d.name.elements.findIndex((e) => ts.isBindingElement(e) && ts.isIdentifier(e.name) && e.name.text === id.text) : -1;
      if ((ts.isIdentifier(d.name) && d.name.text === id.text) || at >= 0) {
        if (!list) return null;
        const all = list.map((e) => (at < 0 ? texts(ts, e) : ts.isArrayLiteralExpression(e) && e.elements[at] ? texts(ts, e.elements[at]) : null));
        return all.every(Boolean) ? all.flat() : null;
      }
    }
    for (const st of scope.statements ?? []) {
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.name.text === id.text) {
          const constant = (st.declarationList.flags & ts.NodeFlags.Const) !== 0;
          return constant && d.initializer ? texts(ts, d.initializer) : null;
        }
      }
    }
  }
  return null;
}

// Whether an identifier is the `testId` parameter of the function around it: that function's callers name the id.
function passedOn(ts, node) {
  if (!ts.isIdentifier(node) || node.text !== 'testId') return false;
  for (let f = node.parent; f; f = f.parent) if (isFunction(ts, f) && f.parameters.some((p) => nameOf(ts, p) === 'testId')) return true;
  return false;
}

// The steps of the harness under `root` that name an element by a test id and by English words, each with the apps
// that reach it: [{ file, line, step, ids: [text] | null, words, state, apps }].
export function harnessSteps(ts, root) {
  const files = new Map();
  for (const part of HARNESS) for (const file of filesUnder(join(root, 'e2e', part), /\.mjs$/)) files.set(file, readFile(ts, file));
  const apps = new Map([...files.keys()].map((f) => [f, new Set()]));
  for (const app of APPS) {
    const queue = [...files.keys()].filter((f) => f.startsWith(join(root, 'e2e', 'screens', app) + '/') || f.endsWith(`-${app}.mjs`));
    for (const f of queue) {
      if (!files.has(f) || apps.get(f).has(app)) continue;
      apps.get(f).add(app);
      queue.push(...files.get(f).reaches);
    }
  }
  const out = [];
  for (const { file, source } of files.values()) {
    // The state a step stands in: the nearest object around it with a `name`.
    const stateOf = (node) => {
      for (let n = node.parent; n; n = n.parent) {
        if (!ts.isObjectLiteralExpression(n)) continue;
        const p = n.properties.find((x) => ts.isPropertyAssignment(x) && x.name.getText(source) === 'name');
        if (p && ts.isStringLiteralLike(p.initializer)) return p.initializer.text;
      }
      return null;
    };
    const walk = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const step = stepOf(files, file, node.expression.text);
        const id = step && node.arguments[step.id];
        const words = step && node.arguments[step.words];
        const none = !words || words.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(words) && words.text === 'undefined');
        if (id && !none && !passedOn(ts, id)) {
          out.push({
            file: relative(root, file),
            line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
            step: node.expression.text,
            ids: texts(ts, id),
            source: id.getText(source),
            words: words.getText(source),
            state: stateOf(node),
            apps: [...apps.get(file)],
          });
        }
      }
      ts.forEachChild(node, walk);
    };
    walk(source);
  }
  return { steps: out, functions: [...files.values()].flatMap((f) => [...f.steps.keys()].map((name) => `${relative(root, f.file)} ${name}`)) };
}

// The report over a repository: { fallbacks, partial, loose, unread, total, functions }. A fallback has `id` and
// `lacking`, the apps that reach it and have no such id. A loose one has an id that its apps hold only as a string that
// gives no test id where it stands.
export function presses({ root = REPO, apps = APPS } = {}) {
  const ts = typescript();
  const ids = Object.fromEntries(APPS.map((app) => [app, appIds(ts, join(root, 'apps', app, 'src'))]));
  const { steps, functions } = harnessSteps(ts, root);
  const [fallbacks, partial, loose, unread] = [[], [], [], []];
  let total = 0;
  for (const s of steps) {
    // A file no app's screens reach (a suite for both) is read against both.
    const reached = s.apps.length ? s.apps : APPS;
    if (!reached.some((a) => apps.includes(a))) continue;
    total += 1;
    if (!s.ids) {
      unread.push(s);
      continue;
    }
    for (const id of new Set(s.ids)) {
      const lacking = reached.filter((app) => !hasId(ids[app], id));
      const found = { ...s, id: id.replaceAll(HOLE, '${…}'), lacking };
      if (lacking.length === reached.length) fallbacks.push(found);
      else if (lacking.length) partial.push(found);
      if (lacking.length < reached.length && !reached.some((app) => hasId(ids[app], id, { strings: ids[app].placed }))) loose.push(found);
    }
  }
  return { fallbacks, partial, loose, unread, total, functions };
}

export function main(argv = process.argv.slice(2), log = console.log, error = console.error, root = REPO) {
  const opts = { apps: [], check: false, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const [key, inline] = argv[i].split('=');
    if (key === '--check') opts.check = true;
    else if (key === '--verbose') opts.verbose = true;
    else if (key === '--app') opts.apps.push(...String(inline ?? argv[++i] ?? '').split(','));
    else opts.bad = argv[i];
  }
  if (opts.bad !== undefined || opts.apps.some((a) => !APPS.includes(a))) {
    error('usage: node e2e/tools/presses.mjs [--app coach|client] [--check] [--verbose]');
    return 2;
  }
  const r = presses({ root, apps: opts.apps.length ? opts.apps : APPS });
  const where = (s) => `${s.file}:${s.line}${s.state ? ` (${s.state})` : ''}`;
  for (const s of r.fallbacks) log(`fallback ${where(s)}: ${s.step} ${s.id}, else ${s.words}: no such test id in ${s.lacking.map((a) => `apps/${a}/src`).join(' or ')}`);
  for (const s of r.unread) log(`unread   ${where(s)}: ${s.step} ${s.source}, else ${s.words}`);
  if (opts.verbose) {
    for (const s of r.partial) log(`partial  ${where(s)}: ${s.step} ${s.id}, else ${s.words}: no such test id in ${s.lacking.map((a) => `apps/${a}/src`).join(' or ')}, which also reaches this step`);
    for (const s of r.loose) log(`loose    ${where(s)}: ${s.step} ${s.id}, else ${s.words}: only as a string that gives no test id where it stands`);
    for (const f of r.functions) log(`step     ${f}`);
  }
  log(`presses: ${r.total} steps name a test id and English words; ids no app file has: ${r.fallbacks.length}; ids not read: ${r.unread.length}${r.partial.length ? `; ids only one of the apps reaching the step has: ${r.partial.length} (--verbose)` : ''}${r.loose.length ? `; ids held only as a loose string: ${r.loose.length} (--verbose)` : ''}`);
  return opts.check && (r.fallbacks.length || r.unread.length) ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main();
