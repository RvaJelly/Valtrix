#!/usr/bin/env node
// The contract between the apps, the fake and the real database (DESIGN 12.1 "Held to the real schema"). Two parts:
//
// 1. The apps' calls. Reads apps/*/src with the apps' own TypeScript (its type checker tells a supabase-js builder,
//    a Storage bucket, Auth and Functions from anything else) and finds every database, Auth, Storage and Edge
//    Function call: the chain of each `.from(table)` and `.rpc(fn)` (followed through variables, `let q = ...;
//    q = q.eq(...)`, functions that return a builder and parameters that take one), with the constant value of every
//    table, column list, column, function name and argument name (string constants, template strings, `+`,
//    `[...].join()`, object properties and literal types). It fails on
//      - a table, column, embed, function or bucket that is not in e2e/fake/schema.json, a function no version of
//        which takes the call's argument names, a column of a function's result that the function does not return,
//        an Edge Function with no folder in supabase/functions;
//      - a call the signed-in person (the authenticated role) may not make: reading a column, inserting, updating or
//        deleting what the role is not granted, executing a function neither anon nor authenticated may;
//      - a call form the fake does not support: every chain is replayed through the apps' own supabase-js against
//        the fake held to the schema with every privilege (fake/strict.mjs, privileges 'all'), each Storage and Auth
//        call too, and any answer that is not the database's own (no row, a row-security refusal) fails; methods
//        the fake does not model (csv, geojson, explain, rollback, setHeader, maxAffected) fail by name;
//      - a call whose table, columns or function it cannot tell (a value it cannot work out), which is listed so the
//        code can be made checkable.
//
// 2. The fixtures' functions. For every RPC handler of every fixture in e2e/fixtures, the real function runs on the
//    database harness (supabase/tests/run.mjs), seeded from the same fixture rows, as the same person with the same
//    arguments as the fake's handler, and the two answers must have the same keys and types (see `compareShapes`).
//    The calls are those of `RPC_CALLS` below and of a fixture's own `contract` export (an area fixture that adds an
//    RPC handler adds its calls there: `export const contract = { fn: [{ as: '<auth.users id>', args: {...} }] }`).
//    A handler with no call, a handler for a function the database does not have, and two answers that differ fail.
//    The fixture rows are moved in time by whole days so the fixtures' clock falls on the database's day (Postgres's
//    now() cannot be set), and the fake runs at the database's now().
//
//   node e2e/tools/contract.mjs [--app coach|client] [--only calls|functions] [--list] [--verbose]
//
//   --app       the calls of one app (both when left out)
//   --only      only part 1 (calls) or part 2 (functions)
//   --list      print every call found, with what it names
//   --verbose   print every check, not only failures
//
// It needs e2e/fake/schema.json (written first when it is missing or older than the migrations), the apps'
// node_modules (typescript and @supabase/supabase-js) and, for part 2, PostgreSQL 16 (supabase/tests/run.mjs).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createFake, FAKE_KEY, loadFixtures } from '../fake/server.mjs';
import { parseLogic, parseSelect, RestError } from '../fake/postgrest.mjs';
import {
  checkRpc,
  columnAllowed,
  holdToSchema,
  loadSchema,
  matchFunction,
  publicTable,
  resolveEmbed,
  SCHEMA_FILE,
  StaleSchema,
} from '../fake/strict.mjs';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const APPS = ['coach', 'client'];
const FAKE_URL = 'http://127.0.0.1:54321';

// ---------------------------------------------------------------------------------------------------------------
// TypeScript and supabase-js, from the apps' node_modules
// ---------------------------------------------------------------------------------------------------------------

export function appRequire(app = 'coach') {
  for (const a of [app, ...APPS.filter((x) => x !== app)]) {
    const pkg = join(REPO, 'apps', a, 'package.json');
    const req = createRequire(pkg);
    try {
      req.resolve('typescript');
      req.resolve('@supabase/supabase-js');
      return req;
    } catch {
      // try the other app
    }
  }
  throw new Error('e2e/tools/contract.mjs needs the apps’ node_modules (typescript and @supabase/supabase-js): run npm ci in apps/coach');
}

// The program of an app's source (its tsconfig.json, files under src/), or of the given files with the given
// compiler options (the tests' planted sources).
export function makeProgram(ts, { app, files, options } = {}) {
  if (files) return ts.createProgram({ rootNames: files, options: { noEmit: true, strict: true, ...options } });
  const dir = join(REPO, 'apps', app);
  const parsed = ts.getParsedCommandLineOfConfigFile(join(dir, 'tsconfig.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw new Error(`apps/${app}/tsconfig.json: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
    },
  });
  const src = join(dir, 'src') + '/';
  return ts.createProgram({ rootNames: parsed.fileNames.filter((f) => f.startsWith(src)), options: { ...parsed.options, noEmit: true } });
}

// ---------------------------------------------------------------------------------------------------------------
// Scanning: what each call is
// ---------------------------------------------------------------------------------------------------------------

// supabase-js classes by what they are to this tool.
const CLASSES = {
  SupabaseClient: 'client',
  PostgrestClient: 'client',
  PostgrestQueryBuilder: 'query',
  PostgrestFilterBuilder: 'filter',
  PostgrestTransformBuilder: 'filter',
  PostgrestBuilder: 'filter',
  StorageClient: 'storage',
  StorageFileApi: 'bucket',
  SupabaseAuthClient: 'auth',
  AuthClient: 'auth',
  GoTrueClient: 'auth',
  GoTrueAdminApi: 'auth-admin',
  GoTrueMFAApi: 'auth-mfa',
  FunctionsClient: 'functions',
  RealtimeChannel: 'channel',
  RealtimeClient: 'realtime',
};

// Builder methods: what each does to the request.
const VERBS = new Set(['select', 'insert', 'update', 'upsert', 'delete']);
const FILTERS = new Set([
  'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'likeAllOf', 'likeAnyOf', 'ilikeAllOf', 'ilikeAnyOf',
  'is', 'isDistinct', 'in', 'notIn', 'contains', 'containedBy', 'overlaps', 'rangeGt', 'rangeGte', 'rangeLt',
  'rangeLte', 'rangeAdjacent', 'textSearch', 'match', 'not', 'or', 'filter', 'regexMatch', 'regexIMatch',
]);
const TRANSFORMS = new Set(['order', 'limit', 'range', 'single', 'maybeSingle', 'stripNulls']);
// Methods that only change what the app does with the answer.
const CLIENT_SIDE = new Set(['returns', 'overrideTypes', 'throwOnError', 'abortSignal', 'then', 'catch', 'finally', 'retry']);
// Methods the fake does not model: it would answer as if they were not there.
const NOT_MODELLED = new Set(['csv', 'geojson', 'explain', 'rollback', 'setHeader', 'maxAffected']);
// A builder method on a value whose type is a type parameter (`function f<Q extends {...}>(q: Q) { return q.is(...) }`).
const BUILDER_METHODS = new Set([...VERBS, ...FILTERS, ...TRANSFORMS]);

export function createScanner(ts, program) {
  const checker = program.getTypeChecker();
  const MAX = 64;

  const unwrap = (n) => {
    while (
      n &&
      (ts.isParenthesizedExpression(n) ||
        ts.isAsExpression(n) ||
        ts.isTypeAssertionExpression(n) ||
        ts.isNonNullExpression(n) ||
        (ts.isSatisfiesExpression && ts.isSatisfiesExpression(n)) ||
        ts.isAwaitExpression(n))
    ) {
      n = n.expression;
    }
    return n;
  };

  const symbolOf = (node) => {
    let s = checker.getSymbolAtLocation(node);
    if (s && s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
    return s ?? null;
  };
  const declOf = (node) => {
    const s = symbolOf(node);
    return s?.valueDeclaration ?? s?.declarations?.[0] ?? null;
  };
  const isConstDecl = (d) => ts.isVariableDeclaration(d) && (ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const) !== 0;
  const isTypeParameter = (expr) => (checker.getTypeAtLocation(expr).flags & ts.TypeFlags.TypeParameter) !== 0;

  // ---- Parameters ----
  // A chain whose root takes a function's parameter (`async function callRpc(name, args) { supabase.rpc(name, args) }`)
  // is checked once for each call of that function: an environment binds the parameters to that call's arguments
  // ({ map: Map(parameter -> argument node or null), parent: the caller's environment, site: the call }). Outside
  // an environment, a parameter's value is every value any call passes.
  let env = null;
  const withEnv = (e, fn) => {
    const saved = env;
    env = e;
    try {
      return fn();
    } finally {
      env = saved;
    }
  };
  const bound = (d) => {
    for (let e = env; e; e = e.parent) if (e.map.has(d)) return e;
    return null;
  };
  // The calls of the function a parameter belongs to.
  function sitesOf(fn) {
    index();
    const name = fn.name ?? (fn.parent && ts.isVariableDeclaration(fn.parent) ? fn.parent.name : null);
    const s = name ? symbolOf(name) : null;
    return s ? callsOf.get(s) ?? [] : [];
  }
  // The parameters whose values make up what these expressions name (not values that only fill a column).
  function paramRefs(n, out, depth = 0) {
    n = unwrap(n);
    if (!n || depth > 8) return out;
    if (ts.isIdentifier(n)) {
      const d = declOf(n);
      if (d && ts.isParameter(d)) out.add(d);
    } else if (ts.isConditionalExpression(n)) {
      paramRefs(n.whenTrue, out, depth + 1);
      paramRefs(n.whenFalse, out, depth + 1);
    } else if (ts.isBinaryExpression(n)) {
      paramRefs(n.left, out, depth + 1);
      paramRefs(n.right, out, depth + 1);
    } else if (ts.isTemplateExpression(n)) {
      for (const span of n.templateSpans) paramRefs(span.expression, out, depth + 1);
    } else if (ts.isObjectLiteralExpression(n)) {
      for (const p of n.properties) {
        if (ts.isSpreadAssignment(p)) paramRefs(p.expression, out, depth + 1);
        else if (p.name && ts.isComputedPropertyName(p.name)) paramRefs(p.name.expression, out, depth + 1);
      }
    } else if (ts.isArrayLiteralExpression(n)) {
      for (const el of n.elements) paramRefs(ts.isSpreadElement(el) ? el.expression : el, out, depth + 1);
    }
    return out;
  }
  // The environments to check a chain with these root arguments in: [null] when they take no parameter.
  function envsFor(nodes, depth = 0) {
    const params = new Set();
    for (const n of nodes) paramRefs(n, params);
    if (!params.size || depth > 6) return [null];
    const fn = [...params][0].parent;
    const sites = sitesOf(fn);
    if (!sites.length) return [null];
    const out = [];
    for (const site of sites) {
      const map = new Map(fn.parameters.map((p, i) => [p, site.arguments[i] ?? null]));
      for (const parent of envsFor(site.arguments, depth + 1)) if (out.length < 256) out.push({ map, parent, site });
    }
    return out;
  }
  // Where an environment's outermost call is.
  const siteOf = (e) => {
    let last = null;
    for (; e; e = e.parent) last = e.site;
    return last ? where(last) : null;
  };
  // A parameter's values: the bound argument, or every call's.
  function paramValues(d, evaluate, depth) {
    const e = bound(d);
    if (e) {
      const n = e.map.get(d);
      if (n) return withEnv(e.parent, () => evaluate(n, depth + 1));
      return d.initializer ? evaluate(d.initializer, depth + 1) : null;
    }
    const fn = d.parent;
    const at = fn.parameters.indexOf(d);
    const sites = sitesOf(fn);
    if (!sites.length) return null;
    const acc = [];
    for (const s of sites) {
      const a = s.arguments[at] ?? d.initializer;
      const v = a ? evaluate(a, depth + 1) : null;
      if (!v) return null;
      acc.push(...v);
    }
    return [...new Set(acc)];
  }

  // What a value of this type is to this tool ('filter', 'bucket', ...), from the supabase-js class it is an
  // instance of; null for anything else.
  function kindOfType(type) {
    for (const t of type.isUnion() ? type.types : [type]) {
      const sym = t.getSymbol() ?? t.aliasSymbol;
      const kind = sym && CLASSES[sym.getName()];
      if (!kind) continue;
      const file = sym.declarations?.[0]?.getSourceFile().fileName ?? '';
      if (file.includes('@supabase')) return kind;
    }
    return null;
  }
  const kindOf = (expr) => kindOfType(checker.getTypeAtLocation(expr));

  const where = (node) => {
    const sf = node.getSourceFile();
    return { file: relative(REPO, sf.fileName), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 };
  };

  // ---- Constant values ----

  const product = (a, b, sep = '') => {
    const out = [];
    for (const x of a) for (const y of b) out.push(x + sep + y);
    return out.length > MAX ? null : out;
  };
  const literalTypes = (node) => {
    const t = checker.getTypeAtLocation(node);
    const list = t.isUnion() ? t.types : [t];
    if (list.length && list.every((x) => x.isStringLiteral())) return list.map((x) => x.value);
    if (list.length && list.every((x) => x.isNumberLiteral())) return list.map((x) => String(x.value));
    return null;
  };

  // The values an expression can have, when they can be worked out: a list of strings, or null.
  function strings(node, depth = 0) {
    node = unwrap(node);
    if (!node || depth > 24) return null;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isNumericLiteral(node)) return [node.text];
    if (ts.isTemplateExpression(node)) {
      let acc = [node.head.text];
      for (const span of node.templateSpans) {
        const v = strings(span.expression, depth + 1);
        if (!v) return null;
        acc = product(acc, v.map((x) => x + span.literal.text));
        if (!acc) return null;
      }
      return acc;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const a = strings(node.left, depth + 1);
      const b = a && strings(node.right, depth + 1);
      return b ? product(a, b) : null;
    }
    if (ts.isConditionalExpression(node)) {
      const a = strings(node.whenTrue, depth + 1);
      const b = a && strings(node.whenFalse, depth + 1);
      return b ? [...new Set([...a, ...b])] : null;
    }
    if (ts.isIdentifier(node)) {
      const d = declOf(node);
      if (d && ts.isParameter(d)) return paramValues(d, strings, depth) || literalTypes(node);
      if (d && isConstDecl(d) && d.initializer) {
        const v = strings(d.initializer, depth + 1);
        if (v) return v;
      }
      // for (const bucket of ['a', 'b'])
      if (d && ts.isVariableDeclaration(d) && !d.initializer && d.parent?.parent && ts.isForOfStatement(d.parent.parent)) {
        const items = arrayItems(d.parent.parent.expression, depth + 1);
        if (items) return [...new Set(items.flat())];
      }
      return literalTypes(node);
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const lit = literalTypes(node);
      if (lit) return lit;
      const d = ts.isPropertyAccessExpression(node) ? declOf(node.name) : declOf(node.argumentExpression) && null;
      if (d && ts.isPropertyAssignment(d)) return strings(d.initializer, depth + 1);
      if (d && ts.isShorthandPropertyAssignment(d)) {
        const s = checker.getShorthandAssignmentValueSymbol(d);
        const vd = s?.valueDeclaration;
        if (vd && isConstDecl(vd) && vd.initializer) return strings(vd.initializer, depth + 1);
      }
      return null;
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'join') {
      const items = arrayItems(node.expression.expression, depth + 1);
      const sep = node.arguments.length ? strings(node.arguments[0], depth + 1) : [','];
      if (!items || !sep || sep.length !== 1) return null;
      let acc = [''];
      items.forEach((vals, i) => {
        if (acc) acc = product(acc, vals.map((v) => (i ? sep[0] : '') + v));
      });
      return acc;
    }
    return literalTypes(node);
  }

  // The items of an array literal (followed through const names and spreads), each with its possible values.
  function arrayItems(node, depth = 0) {
    node = unwrap(node);
    if (!node || depth > 24) return null;
    if (ts.isIdentifier(node)) {
      const d = declOf(node);
      return d && isConstDecl(d) && d.initializer ? arrayItems(d.initializer, depth + 1) : null;
    }
    if (!ts.isArrayLiteralExpression(node)) return null;
    const out = [];
    for (const el of node.elements) {
      if (ts.isSpreadElement(el)) {
        const inner = arrayItems(el.expression, depth + 1);
        if (!inner) return null;
        out.push(...inner);
      } else {
        const v = strings(el, depth + 1);
        if (!v) return null;
        out.push(v);
      }
    }
    return out;
  }

  const typeHas = (type, flag) => (type.isUnion() ? type.types : [type]).some((t) => (t.flags & flag) !== 0);
  const maybeUndefined = (node) => typeHas(checker.getTypeAtLocation(node), ts.TypeFlags.Undefined | ts.TypeFlags.Void);

  // The keys of an object an app sends (a write's values, an RPC's arguments, match()): { keys: Map(name ->
  // optional), open } where open means keys it cannot know (an index signature, any).
  function objectKeys(node, depth = 0) {
    node = unwrap(node);
    const out = { keys: new Map(), open: false };
    if (!node || depth > 12) return { keys: new Map(), open: true };
    if (ts.isObjectLiteralExpression(node)) {
      for (const p of node.properties) {
        if (ts.isSpreadAssignment(p)) {
          const inner = objectKeys(p.expression, depth + 1);
          const conditional = ts.isConditionalExpression(unwrap(p.expression)) || ts.isBinaryExpression(unwrap(p.expression));
          for (const [k, opt] of inner.keys) out.keys.set(k, (out.keys.get(k) ?? true) && (opt || conditional));
          out.open ||= inner.open;
          continue;
        }
        let name = null;
        if (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name))) name = p.name.text;
        else if (p.name && ts.isComputedPropertyName(p.name)) {
          const v = strings(p.name.expression, depth + 1);
          if (!v || v.length !== 1) {
            out.open = true;
            continue;
          }
          name = v[0];
        }
        if (name === null) {
          out.open = true;
          continue;
        }
        const value = ts.isPropertyAssignment(p) ? p.initializer : ts.isShorthandPropertyAssignment(p) ? p.name : null;
        out.keys.set(name, value ? maybeUndefined(value) : false);
      }
      return out;
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const el of node.elements) {
        const inner = objectKeys(ts.isSpreadElement(el) ? el.expression : el, depth + 1);
        for (const [k, opt] of inner.keys) out.keys.set(k, (out.keys.get(k) ?? true) && opt);
        out.open ||= inner.open;
      }
      return out;
    }
    if (ts.isIdentifier(node)) {
      const d = declOf(node);
      const e = d && ts.isParameter(d) ? bound(d) : null;
      if (e) {
        const n = e.map.get(d);
        return n ? withEnv(e.parent, () => objectKeys(n, depth + 1)) : { keys: new Map(), open: false };
      }
      // `const row: Record<string, unknown> = { day }; for (const { key } of LIST) row[key] = ...`: the literal's keys
      // and every key assigned to it afterwards.
      if (d && ts.isVariableDeclaration(d) && d.initializer && ts.isObjectLiteralExpression(unwrap(d.initializer))) {
        const declared = typeKeys(checker.getTypeAtLocation(node));
        if (declared.open) return assignedKeys(d, depth);
      }
    }
    const either = ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind);
    if (ts.isConditionalExpression(node) || either) {
      const a = objectKeys(either ? node.left : node.whenTrue, depth + 1);
      const b = objectKeys(either ? node.right : node.whenFalse, depth + 1);
      for (const [k] of new Map([...a.keys, ...b.keys])) {
        const inA = a.keys.has(k);
        const inB = b.keys.has(k);
        out.keys.set(k, !inA || !inB || a.keys.get(k) || b.keys.get(k));
      }
      out.open = a.open || b.open;
      return out;
    }
    return typeKeys(checker.getTypeAtLocation(node));
  }

  // The keys of a variable made from an object literal and filled in afterwards (`row[key] = ...`, `row.x = ...`).
  function assignedKeys(d, depth) {
    const out = objectKeys(d.initializer, depth + 1);
    const s = symbolOf(d.name);
    const scope = d.parent?.parent?.parent ?? d.getSourceFile();
    const visit = (n) => {
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        const left = unwrap(n.left);
        if ((ts.isElementAccessExpression(left) || ts.isPropertyAccessExpression(left)) && ts.isIdentifier(unwrap(left.expression)) && symbolOf(unwrap(left.expression)) === s) {
          const names = ts.isPropertyAccessExpression(left) ? [left.name.text] : strings(left.argumentExpression, depth + 1);
          if (!names) out.open = true;
          else for (const k of names) if (!out.keys.has(k)) out.keys.set(k, true);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(scope);
    return out;
  }

  function typeKeys(type, depth = 0) {
    const out = { keys: new Map(), open: false };
    if (depth > 6 || type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return { keys: out.keys, open: true };
    if (checker.isArrayType(type) || checker.isTupleType(type)) {
      const el = checker.getTypeArguments(type);
      const merged = { keys: new Map(), open: false };
      for (const e of el) {
        const inner = typeKeys(e, depth + 1);
        for (const [k, opt] of inner.keys) merged.keys.set(k, (merged.keys.get(k) ?? true) && opt);
        merged.open ||= inner.open;
      }
      return merged;
    }
    const members = (type.isUnion() ? type.types : [type]).filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
    const all = members.map((m) => {
      const keys = new Map();
      if (checker.getIndexInfoOfType(m, ts.IndexKind.String)) return { keys, open: true };
      for (const p of checker.getPropertiesOfType(m)) {
        const decl = p.valueDeclaration ?? p.declarations?.[0];
        const pt = decl ? checker.getTypeOfSymbolAtLocation(p, decl) : checker.getTypeOfSymbol(p);
        keys.set(p.getName(), (p.flags & ts.SymbolFlags.Optional) !== 0 || typeHas(pt, ts.TypeFlags.Undefined));
      }
      return { keys, open: false };
    });
    for (const m of all) {
      out.open ||= m.open;
      for (const [k, opt] of m.keys) out.keys.set(k, (out.keys.get(k) ?? false) || opt || all.some((o) => !o.keys.has(k)));
    }
    return out;
  }

  // A literal JS value (options objects): strings, numbers, booleans, null, and objects and arrays of them; UNKNOWN
  // for anything else.
  function literal(node, depth = 0) {
    node = unwrap(node);
    if (!node || depth > 12) return UNKNOWN;
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isIdentifier(node) && node.text === 'undefined') return undefined;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) return -Number(node.operand.text);
    if (ts.isObjectLiteralExpression(node)) {
      const out = {};
      for (const p of node.properties) {
        if (ts.isPropertyAssignment(p) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) out[p.name.text] = literal(p.initializer, depth + 1);
        else if (ts.isShorthandPropertyAssignment(p)) out[p.name.text] = literal(p.name, depth + 1);
        else return UNKNOWN;
      }
      return out;
    }
    if (ts.isArrayLiteralExpression(node)) return node.elements.map((e) => literal(e, depth + 1));
    const s = strings(node, depth + 1);
    if (s && s.length === 1) return s[0];
    const t = checker.getTypeAtLocation(node);
    if (t.flags & ts.TypeFlags.BooleanLiteral) return checker.typeToString(t) === 'true';
    return UNKNOWN;
  }

  // What a value is, for a placeholder of the right kind: 'array', 'number', 'boolean', 'null', 'object', 'string'.
  function valueKind(node) {
    const t = checker.getTypeAtLocation(unwrap(node) ?? node);
    const list = (t.isUnion() ? t.types : [t]).filter((x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
    const x = list[0];
    if (!x) return 'null';
    if (checker.isArrayType(x) || checker.isTupleType(x)) return 'array';
    if (x.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.BigIntLike)) return 'number';
    if (x.flags & ts.TypeFlags.BooleanLike) return 'boolean';
    if (x.flags & ts.TypeFlags.StringLike) return 'string';
    if (x.flags & ts.TypeFlags.Object) return 'object';
    return 'string';
  }

  // ---- Where a builder comes from ----

  // Every expression assigned to a variable (its initializer and each `name = ...`), by symbol.
  const assignments = new Map();
  const callsOf = new Map(); // function symbol -> call expressions
  let indexed = false;
  function index() {
    if (indexed) return;
    indexed = true;
    for (const sf of program.getSourceFiles()) {
      if (sf.isDeclarationFile || sf.fileName.includes('/node_modules/')) continue;
      const visit = (node) => {
        if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
          const s = symbolOf(node.left);
          if (s) (assignments.get(s) ?? assignments.set(s, []).get(s)).push(node.right);
        }
        if (ts.isCallExpression(node)) {
          const callee = unwrap(node.expression);
          if (ts.isIdentifier(callee) || ts.isPropertyAccessExpression(callee)) {
            const s = symbolOf(ts.isIdentifier(callee) ? callee : callee.name);
            if (s) (callsOf.get(s) ?? callsOf.set(s, []).get(s)).push(node);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }
  }

  // The roots (`x.from(...)`, `x.rpc(...)`, `x.storage.from(...)`) an expression's builder comes from. A root that
  // cannot be found adds { unresolved: <why> }.
  function rootsOf(expr, seen = new Set(), depth = 0) {
    expr = unwrap(expr);
    if (!expr || depth > 40) return [{ unresolved: 'too deep' }];
    if (seen.has(expr)) return [];
    seen.add(expr);
    if (ts.isCallExpression(expr)) {
      const callee = unwrap(expr.expression);
      if (ts.isPropertyAccessExpression(callee)) {
        const kind = kindOf(callee.expression);
        const m = callee.name.text;
        if ((kind === 'client' && (m === 'from' || m === 'rpc')) || (kind === 'storage' && m === 'from')) return [expr];
        if (kind === 'query' || kind === 'filter' || kind === 'bucket') return rootsOf(callee.expression, seen, depth + 1);
        if (!kind && BUILDER_METHODS.has(m) && isTypeParameter(callee.expression)) return rootsOf(callee.expression, seen, depth + 1);
      }
      // A function that returns a builder: what its return statements return.
      const d = declOf(ts.isPropertyAccessExpression(callee) ? callee.name : callee);
      const body = d && (ts.isFunctionDeclaration(d) || ts.isArrowFunction(d) || ts.isFunctionExpression(d) || ts.isMethodDeclaration(d))
        ? d
        : d && ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
          ? d.initializer
          : null;
      if (body?.body) {
        if (!ts.isBlock(body.body)) return rootsOf(body.body, seen, depth + 1);
        const out = [];
        const visit = (n) => {
          if (ts.isReturnStatement(n) && n.expression) out.push(...rootsOf(n.expression, seen, depth + 1));
          if (!ts.isFunctionLike(n)) ts.forEachChild(n, visit);
        };
        ts.forEachChild(body.body, visit);
        return out.length ? out : [{ unresolved: 'a function that returns no builder' }];
      }
      return [{ unresolved: `a call of ${callee.getText().slice(0, 40)}` }];
    }
    if (ts.isIdentifier(expr)) {
      const s = symbolOf(expr);
      const d = s?.valueDeclaration ?? s?.declarations?.[0];
      if (!d) return [{ unresolved: `${expr.text}, whose declaration it cannot find` }];
      // `q = q.eq(...)`: the variable's other values are already being followed.
      if (seen.has(s)) return [];
      seen.add(s);
      index();
      const out = [];
      if (ts.isVariableDeclaration(d) && d.initializer) out.push(...rootsOf(d.initializer, seen, depth + 1));
      for (const right of assignments.get(s) ?? []) out.push(...rootsOf(right, seen, depth + 1));
      if (ts.isParameter(d)) {
        // A parameter that takes a builder: what each call passes.
        const fn = d.parent;
        const at = fn.parameters.indexOf(d);
        const name = fn.name ?? (ts.isVariableDeclaration(fn.parent) ? fn.parent.name : null);
        const fs = name ? symbolOf(name) : null;
        const calls = fs ? callsOf.get(fs) ?? [] : [];
        for (const c of calls) if (c.arguments[at]) out.push(...rootsOf(c.arguments[at], seen, depth + 1));
        if (!calls.length) out.push({ unresolved: `the parameter ${expr.text}, which no call passes` });
      }
      if (!out.length && !ts.isParameter(d)) return [{ unresolved: `${expr.text}, which nothing assigns a builder to` }];
      return out;
    }
    if (ts.isConditionalExpression(expr)) return [...rootsOf(expr.whenTrue, seen, depth + 1), ...rootsOf(expr.whenFalse, seen, depth + 1)];
    if (ts.isBinaryExpression(expr) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(expr.operatorToken.kind)) {
      return [...rootsOf(expr.left, seen, depth + 1), ...rootsOf(expr.right, seen, depth + 1)];
    }
    return [{ unresolved: `${ts.SyntaxKind[expr.kind]} ${expr.getText().slice(0, 40)}` }];
  }

  // ---- The scan ----

  // Every call of a source file (or all of the program's under `dir`): { chains, auth, functions, channels,
  // unresolved }.
  function scan(dir) {
    const roots = new Map(); // root node -> chain
    const out = { chains: [], auth: [], functions: [], channels: 0, unresolved: [] };
    const chainOf = (root) => {
      if (roots.has(root)) return roots.get(root);
      const callee = unwrap(root.expression);
      const kind = kindOf(callee.expression) === 'storage' ? 'storage' : callee.name.text === 'rpc' ? 'rpc' : 'table';
      const chain = { kind, ...where(root), node: root, args: [...root.arguments], calls: [], envs: envsFor(root.arguments) };
      roots.set(root, chain);
      out.chains.push(chain);
      return chain;
    };
    for (const sf of program.getSourceFiles()) {
      if (sf.isDeclarationFile || !sf.fileName.startsWith(dir)) continue;
      const visit = (node) => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(unwrap(node.expression))) {
          const callee = unwrap(node.expression);
          const method = callee.name.text;
          let kind = kindOf(callee.expression);
          if (!kind && BUILDER_METHODS.has(method) && isTypeParameter(callee.expression)) kind = 'generic';
          if ((kind === 'client' && (method === 'from' || method === 'rpc')) || (kind === 'storage' && method === 'from')) chainOf(node);
          else if (kind === 'query' || kind === 'filter' || kind === 'bucket' || kind === 'generic') {
            const call = { method, on: kind, args: [...node.arguments], node, ...where(node) };
            for (const r of rootsOf(callee.expression)) {
              // A type parameter that is not always a builder is not a database call.
              if (r.unresolved) {
                if (kind !== 'generic') out.unresolved.push({ ...where(node), method, why: r.unresolved });
              } else chainOf(r).calls.push(call);
            }
          } else if (kind === 'auth' || kind === 'auth-admin' || kind === 'auth-mfa') {
            out.auth.push({ method: kind === 'auth' ? method : `${kind.slice(5)}.${method}`, args: [...node.arguments], node, ...where(node) });
          } else if (kind === 'functions' && method === 'invoke') {
            out.functions.push({ args: [...node.arguments], node, ...where(node) });
          } else if (kind === 'client' && method === 'channel') out.channels += 1;
          else if (kind === 'client' && method === 'schema') out.unresolved.push({ ...where(node), method, why: 'schema() switches away from public' });
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }
    // The verb (select, insert, ... on the query builder) first, then the rest as they come in the source.
    const rank = (c) => (c.on === 'query' ? 0 : 1);
    for (const c of out.chains) {
      c.calls.sort((a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file) || a.node.getEnd() - b.node.getEnd());
    }
    return out;
  }

  return { ts, checker, scan, strings, arrayItems, objectKeys, literal, valueKind, rootsOf, kindOf, unwrap, withEnv, siteOf };
}

export const UNKNOWN = Symbol('unknown');

// ---------------------------------------------------------------------------------------------------------------
// Checking the calls
// ---------------------------------------------------------------------------------------------------------------

// A placeholder value of a column's or argument's type (schema.json `type` and `json`).
export function placeholder(col) {
  if (!col) return 'x';
  const type = col.type ?? '';
  const json = col.json ?? 'string';
  if (json.startsWith('array:')) return [placeholder({ type: type.replace(/\[\]$/, ''), json: json.slice(6) })];
  if (json === 'number') return 1;
  if (json === 'boolean') return true;
  if (json === 'json' || json === 'object') return {};
  if (type === 'uuid') return '00000000-0000-4000-8000-000000000000';
  if (type.startsWith('timestamp')) return '2026-01-01T00:00:00+00:00';
  if (type === 'date') return '2026-01-01';
  if (type.startsWith('time')) return '00:00:00';
  return 'x';
}

const kindPlaceholder = (kind) => ({ array: ['x'], number: 1, boolean: true, null: null, object: {}, string: 'x' })[kind] ?? 'x';

// Every combination of the possible values of a list of options (each a list), at most `max`.
function combinations(lists, max = 32) {
  let acc = [[]];
  for (const list of lists) {
    const next = [];
    for (const a of acc) for (const v of list) if (next.length < max) next.push([...a, v]);
    acc = next;
  }
  return acc;
}

// The column a filter names: the embed path before the last dot (the fake's readParams rule), and the column
// with any JSON path after it.
function filterColumn(text) {
  const dot = text.lastIndexOf('.');
  const path = dot > 0 && !text.includes('->') ? text.slice(0, dot) : '';
  const name = (dot > 0 && !text.includes('->') ? text.slice(dot + 1) : text).split(/->>?/)[0].replace(/^"|"$/g, '');
  return { path, name };
}

// The tables a select reaches, by embed path, so a filter's placeholder can follow its column's type.
function selectPaths(schema, table, select) {
  const out = new Map([['', table]]);
  const walk = (tbl, nodes, path) => {
    for (const n of nodes) {
      if (n.kind !== 'embed') continue;
      try {
        const rel = resolveEmbed(schema, tbl, n);
        const p = path ? `${path}.${n.alias ?? n.name}` : (n.alias ?? n.name);
        out.set(p, rel.table);
        walk(rel.table, n.nodes, p);
      } catch {
        // the replay reports it
      }
    }
  };
  try {
    walk(table, parseSelect(select), '');
  } catch {
    // the replay reports it
  }
  return out;
}

// Works out one chain's calls as replay steps: [{ method, variants: [[args...]] }], with problems for what it cannot
// tell. `columnOf(path, name)` gives a column's schema entry for placeholders.
function planCalls(sc, chain, columnOf, problems) {
  const steps = [];
  const say = (call, what) => problems.push({ file: call.file, line: call.line, what });
  const str = (call, node, what) => {
    const v = node ? sc.strings(node) : null;
    if (!v) say(call, `cannot tell ${what} of .${call.method}()`);
    return v;
  };
  const opt = (node) => (node ? sc.literal(node) : undefined);
  const clean = (o) => {
    if (o === UNKNOWN || o === undefined) return undefined;
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      const out = {};
      for (const [k, v] of Object.entries(o)) {
        if (v === UNKNOWN) {
          // An option the app works out at run time: the forms the fake supports either way.
          if (k === 'count') out[k] = 'exact';
          else if (k === 'head' || k === 'ascending' || k === 'nullsFirst' || k === 'ignoreDuplicates' || k === 'defaultToNull') out[k] = false;
          continue;
        }
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    return o;
  };
  const valueFor = (call, node, path, column) => {
    const lit = node ? sc.literal(node) : UNKNOWN;
    if (lit !== UNKNOWN && lit !== undefined && (lit === null || typeof lit !== 'object')) return lit;
    const col = columnOf(path, column);
    if (col) return placeholder(col);
    return node ? kindPlaceholder(sc.valueKind(node)) : 'x';
  };
  const payload = (call, node) => {
    const k = node ? sc.objectKeys(node) : { keys: new Map(), open: true };
    if (k.open) say(call, `cannot tell every key of the values of .${call.method}()`);
    const row = {};
    for (const key of k.keys.keys()) row[key] = placeholder(columnOf('', key));
    return row;
  };
  for (const call of chain.calls) {
    const m = call.method;
    const a = call.args;
    if (CLIENT_SIDE.has(m)) continue;
    if (NOT_MODELLED.has(m)) {
      say(call, `.${m}() is not something the fake models`);
      continue;
    }
    if (m === 'select') {
      const cols = a[0] ? str(call, a[0], 'the columns') : ['*'];
      if (!cols) continue;
      steps.push({ method: m, call, variants: cols.map((c) => [c, clean(opt(a[1]))].filter((x) => x !== undefined)) });
    } else if (m === 'insert' || m === 'update' || m === 'upsert') {
      const values = payload(call, a[0]);
      const options = clean(opt(a[1]));
      if (options && a[1] && sc.literal(a[1])?.onConflict === UNKNOWN) say(call, 'cannot tell the onConflict columns');
      steps.push({ method: m, call, variants: [[values, options].filter((x) => x !== undefined)] });
    } else if (m === 'delete') {
      steps.push({ method: m, call, variants: [[clean(opt(a[0]))].filter((x) => x !== undefined)] });
    } else if (m === 'or') {
      const text = sc.strings(a[0]);
      if (!text) {
        say(call, 'cannot tell the filters of .or()');
        continue;
      }
      steps.push({ method: m, call, variants: text.map((t) => [t, clean(opt(a[1]))].filter((x) => x !== undefined)) });
    } else if (m === 'match') {
      const k = a[0] ? sc.objectKeys(a[0]) : { keys: new Map(), open: true };
      if (k.open) say(call, 'cannot tell the columns of .match()');
      const q = {};
      for (const key of k.keys.keys()) q[key] = placeholder(columnOf('', key));
      steps.push({ method: m, call, variants: [[q]] });
    } else if (m === 'not' || m === 'filter') {
      const cols = str(call, a[0], 'the column');
      const ops = str(call, a[1], 'the operator');
      if (!cols || !ops) continue;
      const variants = [];
      for (const c of cols) {
        for (const op of ops) {
          const { path, name } = filterColumn(c);
          let v = a[2] ? sc.literal(a[2]) : null;
          if (v === UNKNOWN || (v && typeof v === 'object')) {
            const p = placeholder(columnOf(path, name));
            v = op === 'in' ? `(${[].concat(p).join(',')})` : op === 'is' ? 'null' : Array.isArray(p) ? `{${p.join(',')}}` : typeof p === 'object' ? JSON.stringify(p) : p;
          }
          variants.push([c, op, v]);
        }
      }
      steps.push({ method: m, call, variants });
    } else if (FILTERS.has(m)) {
      const cols = str(call, a[0], 'the column');
      if (!cols) continue;
      steps.push({
        method: m,
        call,
        variants: cols.map((c) => {
          const { path, name } = filterColumn(c);
          let v;
          if (m === 'is') v = a[1] ? sc.literal(a[1]) : null;
          if (m === 'is' && (v === UNKNOWN || v === undefined)) v = null;
          else if (m !== 'is') {
            const p = valueFor(call, a[1], path, name);
            v = ['in', 'notIn', 'likeAllOf', 'likeAnyOf', 'ilikeAllOf', 'ilikeAnyOf'].includes(m) ? [].concat(p) : ['contains', 'containedBy', 'overlaps'].includes(m) ? (Array.isArray(p) || (p && typeof p === 'object') ? p : [p]) : Array.isArray(p) && !m.startsWith('range') ? p[0] : p;
          }
          return [c, v, ...(a[2] ? [clean(opt(a[2]))] : [])].filter((x) => x !== undefined);
        }),
      });
    } else if (m === 'order') {
      const cols = str(call, a[0], 'the column');
      if (!cols) continue;
      steps.push({ method: m, call, variants: cols.map((c) => [c, clean(opt(a[1]))].filter((x) => x !== undefined)) });
    } else if (m === 'limit') {
      steps.push({ method: m, call, variants: [[5, clean(opt(a[1]))].filter((x) => x !== undefined)] });
    } else if (m === 'range') {
      steps.push({ method: m, call, variants: [[0, 4, clean(opt(a[2]))].filter((x) => x !== undefined)] });
    } else if (TRANSFORMS.has(m)) {
      steps.push({ method: m, call, variants: [[]] });
    } else if (chain.kind === 'storage') {
      steps.push({ method: m, call, variants: [storageArgs(sc, call)] });
    } else {
      say(call, `.${m}() is a builder method the contract does not know`);
    }
  }
  return steps;
}

// Placeholder arguments of a Storage call.
const STORAGE_PATH = 'contract/x.png';

function storageArgs(sc, call) {
  const path = STORAGE_PATH;
  switch (call.method) {
    case 'upload':
    case 'update':
      return [path, Buffer.from('x'), { contentType: 'image/png', upsert: true }];
    case 'createSignedUrl':
      return [path, 60];
    case 'createSignedUrls':
      return [[path], 60];
    case 'remove':
      return [[path]];
    case 'list':
      return ['contract', { limit: 1 }];
    case 'move':
    case 'copy':
      return [path, 'contract/y.png'];
    case 'uploadToSignedUrl':
      return [path, 'token', Buffer.from('x')];
    default:
      return [path];
  }
}

// Placeholder arguments of an Auth call, as the apps call each.
const AUTH_CALLS = {
  getSession: () => [],
  getUser: () => [],
  onAuthStateChange: () => [() => {}],
  startAutoRefresh: () => [],
  stopAutoRefresh: () => [],
  signOut: () => [],
  refreshSession: () => [],
  signInWithPassword: () => [{ email: 'contract@example.com', password: 'password' }],
  signUp: () => [{ email: 'contract.new@example.com', password: 'password', options: { data: { full_name: 'X' } } }],
  signInWithOtp: () => [{ email: 'contract@example.com' }],
  verifyOtp: () => [{ email: 'contract@example.com', token: '000000', type: 'signup' }],
  resend: () => [{ email: 'contract@example.com', type: 'signup' }],
  resetPasswordForEmail: () => ['contract@example.com'],
  updateUser: () => [{ data: { full_name: 'X' } }],
  setSession: (s) => [{ access_token: s.access_token, refresh_token: s.refresh_token }],
  getUserIdentities: () => [],
};

export function checkCalls(sc, scanned, schema, { log = () => {} } = {}) {
  const problems = [];
  const plans = [];
  const say = (at, what) => problems.push({ file: at.file, line: at.line, what: at.via ? `${what} (through ${at.via})` : what });
  for (const u of scanned.unresolved) say(u, `cannot tell which table or function .${u.method}() works on (${u.why})`);
  const functionsDir = join(REPO, 'supabase', 'functions');

  // A chain whose root takes a function's parameters is checked at each call of that function (sc.siteOf), and a
  // chain with more than one verb (`const q = supabase.from(t); if (a) await q.update(v) else await q.insert(v)`)
  // once for each verb, with the rest of its calls.
  for (const whole of scanned.chains) {
    const verbs = whole.calls.filter((c) => c.on === 'query');
    const rest = whole.calls.filter((c) => c.on !== 'query');
    for (const chain of verbs.length > 1 ? verbs.map((v) => ({ ...whole, calls: [v, ...rest] })) : [whole]) {
      for (const env of chain.envs) {
        const site = sc.siteOf(env);
        const at = site && (site.file !== chain.file || site.line !== chain.line) ? { ...site, via: `${chain.file}:${chain.line}` } : chain;
        sc.withEnv(env, () => checkChain(chain, at));
      }
    }
  }

  function checkChain(chain, at) {
    if (chain.kind === 'table') {
      const tables = sc.strings(chain.args[0]);
      if (!tables) {
        say(at, 'cannot tell the table of .from()');
        return;
      }
      for (const table of tables) {
        const t = publicTable(schema, table);
        if (!t) {
          say(at, `.from('${table}'): the database has no table ${table}`);
          continue;
        }
        const selects = chain.calls.filter((c) => c.method === 'select').flatMap((c) => (c.args[0] ? sc.strings(c.args[0]) ?? [] : ['*']));
        const paths = selectPaths(schema, table, selects[0] ?? '*');
        const columnOf = (path, name) => publicTable(schema, paths.get(path) ?? table)?.columns[name] ?? null;
        const steps = planCalls(sc, chain, columnOf, problems);
        plans.push({ chain, at, table, steps });
      }
    } else if (chain.kind === 'rpc') {
      const names = sc.strings(chain.args[0]);
      if (!names) {
        say(at, 'cannot tell the function of .rpc()');
        return;
      }
      for (const fn of names) {
        const overloads = schema.functions[fn];
        if (!overloads) {
          say(at, `.rpc('${fn}'): the database has no function ${fn}`);
          continue;
        }
        const k = chain.args[1] ? sc.objectKeys(chain.args[1]) : { keys: new Map(), open: false };
        if (k.open) say(at, `.rpc('${fn}'): cannot tell every argument name`);
        const all = [...k.keys.keys()];
        const sure = all.filter((n) => !k.keys.get(n));
        let o = null;
        try {
          o = matchFunction(schema, fn, all);
        } catch (e) {
          say(at, `.rpc('${fn}', { ${all.join(', ')} }): ${e.body?.message ?? e.message}${e.body?.hint ? ` (${e.body.hint})` : ''}`);
          continue;
        }
        const missing = o.args.filter((a) => !a.default && !sure.includes(a.name)).map((a) => a.name);
        if (missing.length) say(at, `.rpc('${fn}'): ${missing.join(', ')} may be left out, and ${fn} has no default for ${missing.length > 1 ? 'them' : 'it'}`);
        if (!o.execute.authenticated && !o.execute.anon) say(at, `.rpc('${fn}'): neither anon nor authenticated may execute ${fn}`);
        // What the app reads of the result: the columns the function returns.
        const cols = o.returns.columns;
        const resultCol = (name) => (cols ? cols.find((c) => c.name === name) ?? null : null);
        for (const call of chain.calls) {
          const named = [];
          if (call.method === 'select' && call.args[0]) {
            for (const s of sc.strings(call.args[0]) ?? []) {
              try {
                for (const n of parseSelect(s)) {
                  if (n.kind === 'col') named.push(n.field.name);
                  if (n.kind === 'embed') say(call, `.rpc('${fn}').select('${s}'): an embed on a function's result is not something the fake models`);
                }
              } catch (e) {
                say(call, `.select('${s}'): ${e.body?.message ?? e.message}`);
              }
            }
          } else if ((FILTERS.has(call.method) || call.method === 'order') && call.method !== 'or' && call.method !== 'match' && call.args[0]) {
            for (const s of sc.strings(call.args[0]) ?? []) named.push(filterColumn(s).name);
          }
          for (const name of named) {
            if (cols && !resultCol(name)) say(call, `.rpc('${fn}') then .${call.method}('${name}'): ${fn} returns no column ${name}`);
          }
        }
        const args = {};
        for (const n of all) args[n] = placeholder(o.args.find((x) => x.name === n));
        const steps = planCalls(sc, chain, (path, name) => resultCol(name), problems);
        plans.push({ chain, at, fn, args, getOptions: chain.args[2] ? sc.literal(chain.args[2]) : undefined, steps });
      }
    } else if (chain.kind === 'storage') {
      const buckets = sc.strings(chain.args[0]);
      if (!buckets) {
        say(at, 'cannot tell the bucket of storage.from()');
        return;
      }
      for (const bucket of buckets) {
        if (!schema.buckets?.[bucket]) {
          say(at, `storage.from('${bucket}'): the database has no bucket ${bucket}`);
          continue;
        }
        plans.push({ chain, at, bucket, steps: planCalls(sc, chain, () => null, problems) });
      }
    }
  }
  for (const a of scanned.auth) {
    if (!AUTH_CALLS[a.method]) say(a, `auth.${a.method}() is not an Auth call the fake answers`);
  }
  for (const f of scanned.functions) {
    const names = f.args[0] ? sc.strings(f.args[0]) : null;
    if (!names) {
      say(f, 'cannot tell the Edge Function of functions.invoke()');
      continue;
    }
    for (const name of names) {
      if (!existsSync(join(functionsDir, name, 'index.ts'))) say(f, `functions.invoke('${name}'): there is no supabase/functions/${name}/index.ts`);
    }
  }
  log(`  ${plans.length} chains planned`);
  return { problems, plans };
}

// ---------------------------------------------------------------------------------------------------------------
// Replaying the calls through supabase-js against the fake
// ---------------------------------------------------------------------------------------------------------------

const PERSON = 'c0c7ac70-0000-4000-8000-000000000001';

// A fetch that answers from a fake (fake.handle), for supabase-js.
export function fakeFetch(fake) {
  return async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined));
    let body = init.body ?? null;
    if (body && typeof body !== 'string' && !Buffer.isBuffer(body)) {
      if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) body = Buffer.from(body.buffer ?? body);
      else if (typeof body.arrayBuffer === 'function') body = Buffer.from(await body.arrayBuffer());
      else if (body instanceof FormData) body = Buffer.from('form');
    }
    const res = fake.handle({ method: init.method ?? 'GET', url, headers, body });
    const empty = res.status === 204 || res.status === 304 || res.body === undefined || res.body === null || res.body === '';
    return new Response(empty ? null : res.body, { status: res.status, headers: res.headers });
  };
}

// The fake the replay runs against: one person signed in, no rows, a handler answering nothing for every
// function, every privilege enforced.
function replayFake(schema) {
  const rpc = {};
  for (const [fn, list] of Object.entries(schema.functions)) rpc[fn] = () => (list[0].returns.set ? [] : null);
  const fixture = {
    name: 'contract',
    tables: { 'auth.users': [{ id: PERSON, email: 'contract@example.com' }], profiles: [{ id: PERSON, role: 'trainer' }] },
    rpc,
    storage: storageObjects(schema),
  };
  return createFake({ fixtures: [fixture], strict: holdToSchema(schema, { privileges: 'all' }) });
}

// One object at the placeholder path in every bucket, so signed URLs and downloads have something to answer.
const storageObjects = (schema) =>
  Object.fromEntries(Object.keys(schema.buckets ?? {}).map((b) => [`${b}/${STORAGE_PATH}`, { type: 'image/png', body: Buffer.from('x') }]));

// What an answer says about the call form: null when the fake answered it as the database would (rows, nothing,
// a row-security refusal, no single row), the reason otherwise.
function verdict(error, fake) {
  const notes = fake.notes.filter((n) => n.kind !== 'rpc');
  fake.notes.length = 0;
  if (notes.length) return notes.map((n) => `${n.kind}: ${n.detail}`).join('; ');
  if (!error) return null;
  const code = error.code ?? error.statusCode;
  if (code === 'PGRST116' || code === '23505') return null;
  if (code === '42501' && /row-level security/.test(error.message ?? '')) return null;
  if (/Object not found|The resource was not found|Invalid login credentials|Token has expired|Email not confirmed|already/.test(error.message ?? '')) return null;
  return `${code ? `${code}: ` : ''}${error.message ?? String(error)}${error.hint ? ` (${error.hint})` : ''}`;
}

export async function replay(plans, auth, schema, { supabase, log = () => {} } = {}) {
  const problems = [];
  const fake = replayFake(schema);
  const fetch = fakeFetch(fake);
  const token = fake.auth.savedLogin(PERSON).access_token;
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch } };
  const signedIn = supabase.createClient(FAKE_URL, FAKE_KEY, { ...options, accessToken: async () => token });
  const service = supabase.createClient(FAKE_URL, FAKE_KEY, { ...options, accessToken: async () => 'service-role' });
  let count = 0;
  const show = (args) => args.map((v) => (Buffer.isBuffer(v) ? '<file>' : JSON.stringify(v))).join(', ');
  for (const plan of plans) {
    const { at } = plan;
    const fail = (what) => problems.push({ file: at.file, line: at.line, what: at.via ? `${what} (through ${at.via})` : what });
    // Storage: each call is a request of its own, with the placeholder object put back before it.
    if (plan.bucket) {
      for (const step of plan.steps) {
        count += 1;
        let failed = null;
        try {
          Object.entries(storageObjects(schema)).forEach(([k, v]) => fake.storage.objects.set(k, v));
          const res = await signedIn.storage.from(plan.bucket)[step.method](...step.variants[0]);
          failed = verdict(res?.error ?? null, fake);
        } catch (e) {
          failed = e.message;
        }
        if (failed) fail(`storage.from('${plan.bucket}').${step.method}(${show(step.variants[0])}): ${failed}`);
      }
      continue;
    }
    const variants = combinations(plan.steps.map((s) => s.variants));
    for (const variant of variants) {
      count += 1;
      let b;
      let failed = null;
      try {
        if (plan.table) b = signedIn.from(plan.table);
        else {
          const opts = plan.getOptions && plan.getOptions !== UNKNOWN ? { ...plan.getOptions } : undefined;
          for (const k of Object.keys(opts ?? {})) if (opts[k] === UNKNOWN) delete opts[k];
          b = service.rpc(plan.fn, plan.args, opts);
        }
        plan.steps.forEach((step, i) => {
          b = b[step.method](...variant[i]);
        });
        const res = await b;
        failed = verdict(res?.error ?? null, fake);
      } catch (e) {
        failed = e.message;
      }
      if (failed) {
        const what = plan.table ? `.from('${plan.table}')` : `.rpc('${plan.fn}')`;
        fail(`${what}${plan.steps.map((s, i) => `.${s.method}(${show(variant[i])})`).join('')}: ${failed}`);
        break;
      }
    }
  }
  // Auth: each method the apps call, once, against a fake with a person to sign in.
  const methods = [...new Set(auth.map((a) => a.method))].filter((m) => AUTH_CALLS[m]);
  for (const m of methods) {
    const c = supabase.createClient(FAKE_URL, FAKE_KEY, { ...options });
    count += 1;
    let failed = null;
    try {
      const { data } = await c.auth.signInWithPassword({ email: 'contract@example.com', password: 'password' });
      fake.notes.length = 0;
      const res = await c.auth[m](...AUTH_CALLS[m](data.session ?? {}));
      failed = verdict(res?.error ?? null, fake);
    } catch (e) {
      failed = e.message;
    }
    if (failed) {
      const at = auth.find((a) => a.method === m);
      problems.push({ file: at.file, line: at.line, what: `auth.${m}(): ${failed}` });
    }
  }
  log(`  ${count} replays`);
  return { problems, count };
}

// ---------------------------------------------------------------------------------------------------------------
// The inventory
// ---------------------------------------------------------------------------------------------------------------

export function inventory(sc, scanned) {
  const methods = new Map();
  const add = (k) => methods.set(k, (methods.get(k) ?? 0) + 1);
  const rpcNames = new Set();
  const tables = new Set();
  for (const c of scanned.chains) {
    if (c.kind === 'rpc') for (const n of sc.strings(c.args[0]) ?? []) rpcNames.add(n);
    if (c.kind === 'table') for (const n of sc.strings(c.args[0]) ?? []) tables.add(n);
    for (const call of c.calls) add(`${c.kind === 'storage' ? 'storage.' : ''}${call.method}`);
  }
  for (const a of scanned.auth) add(`auth.${a.method}`);
  return {
    chains: scanned.chains.length,
    tables: [...tables].sort(),
    rpc: [...rpcNames].sort(),
    functions: [...new Set(scanned.functions.flatMap((f) => sc.strings(f.args[0]) ?? []))].sort(),
    channels: scanned.channels,
    methods: [...methods].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Part 1 for an app
// ---------------------------------------------------------------------------------------------------------------

export async function checkApp(app, schema, { log = () => {}, list = false } = {}) {
  const req = appRequire(app);
  const ts = req('typescript');
  const supabase = req('@supabase/supabase-js');
  const t = Date.now();
  const program = makeProgram(ts, { app });
  const sc = createScanner(ts, program);
  const scanned = sc.scan(join(REPO, 'apps', app, 'src') + '/');
  const inv = inventory(sc, scanned);
  log(`${app}: ${inv.chains} database and storage calls, ${scanned.auth.length} Auth calls, ${scanned.functions.length} Edge Function calls, ${inv.channels} channels (${((Date.now() - t) / 1000).toFixed(1)} s to read)`);
  log(`  ${inv.tables.length} tables, ${inv.rpc.length} functions (${inv.rpc.length ? inv.rpc.join(' ') : 'none'}), Edge Functions: ${inv.functions.join(' ') || 'none'}`);
  log(`  ${inv.methods.map(([m, n]) => `${m} ${n}`).join(', ')}`);
  if (list) {
    for (const c of scanned.chains) {
      log(`  ${c.file}:${c.line} ${c.kind} ${c.args.map((a) => a.getText()).join(', ').slice(0, 80)} ${c.calls.map((x) => `.${x.method}`).join('')}`);
    }
  }
  const checked = checkCalls(sc, scanned, schema, { log });
  const replayed = await replay(checked.plans, scanned.auth, schema, { supabase, log });
  const seen = new Set();
  const problems = [...checked.problems, ...replayed.problems].filter((p) => {
    const key = `${p.file}:${p.line}:${p.what}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { app, problems, inventory: inv, replays: replayed.count };
}

// ---------------------------------------------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { apps: [], only: null, list: false, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const value = () => (a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i]);
    if (a.startsWith('--app')) opts.apps.push(value());
    else if (a.startsWith('--only')) opts.only = value();
    else if (a === '--list') opts.list = true;
    else if (a === '--verbose' || a === '-v') opts.verbose = true;
    else throw new Error(`Unknown option ${a}`);
  }
  for (const app of opts.apps) if (!APPS.includes(app)) throw new Error(`--app is coach or client, not ${app}`);
  if (opts.only && !['calls', 'functions'].includes(opts.only)) throw new Error('--only is calls or functions');
  return opts;
}

// schema.json, written first when it is missing or older than the migrations.
async function schemaNow(log) {
  try {
    const s = loadSchema();
    if (s) return s;
  } catch (e) {
    if (!(e instanceof StaleSchema)) throw e;
  }
  log(`${relative(REPO, SCHEMA_FILE)} is missing or older than the migrations: writing it (node e2e/tools/schema.mjs)`);
  const { makeSchema, serialise } = await import('./schema.mjs');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(SCHEMA_FILE, serialise(await makeSchema()));
  return loadSchema();
}

async function main(argv) {
  const started = Date.now();
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  const log = (s) => console.log(s);
  const schema = await schemaNow(log);
  const problems = [];
  if (opts.only !== 'functions') {
    for (const app of opts.apps.length ? opts.apps : APPS) {
      const r = await checkApp(app, schema, { log, list: opts.list });
      problems.push(...r.problems.map((p) => ({ ...p, part: 'calls' })));
      log(r.problems.length ? `FAIL  ${app}: ${r.problems.length} problem(s)` : `ok    ${app}: every call names what the database has, as the signed-in person may, in a form the fake answers (${r.replays} replays)`);
    }
  }
  if (opts.only !== 'calls') {
    const { checkFunctions } = await import('./contract-functions.mjs').catch(() => ({ checkFunctions: null }));
    if (checkFunctions) problems.push(...(await checkFunctions(schema, { log, verbose: opts.verbose })));
  }
  for (const p of problems) log(`FAIL  ${p.file}${p.line ? `:${p.line}` : ''} ${p.what}`);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  log(problems.length ? `Failed: ${problems.length} problem(s) (${seconds} s).` : `Passed (${seconds} s).`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
