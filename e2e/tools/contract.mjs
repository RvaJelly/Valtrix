#!/usr/bin/env node
// The contract between the apps, the fake and the real database (DESIGN 12.1 "Held to the real schema"). Two parts:
//
// 1. The apps' calls. Reads apps/*/src with the apps' own TypeScript (its type checker tells a supabase-js builder,
//    a Storage bucket, Auth and Functions from anything else) and finds every database, Auth, Storage and Edge
//    Function call: the chain of each `.from(table)`, `.rpc(fn)` and `storage.from(bucket)`, followed through
//    variables (`let q = ...; q = q.eq(...)`), functions that return a builder, parameters that take one (also a
//    type parameter: `libraryOnly<Q>(q: Q)`), and wrappers whose parameters name the function or table
//    (`callRpc(name, args)` is checked at each of its calls). Every table, column list, column, function name,
//    argument name and bucket must be a value it can work out: string constants, template strings, `+`,
//    `[...].join()`, conditionals, object properties, `for (const x of [...])`, literal types, and the keys of an
//    object filled in with `row[key] = ...`. It fails on
//      - a table, column, embed, function or bucket that is not in e2e/fake/schema.json, a function no version of
//        which takes the call's argument names, an argument the call may leave out that the function needs, a
//        function neither anon nor authenticated may execute, a trigger function, a column of a function's result
//        that the function does not return, an Edge Function with no supabase/functions/<name>/index.ts, an Auth
//        method the fake does not answer;
//      - a call the signed-in person (the authenticated role) may not make, or one in a form the fake does not
//        support: every chain is replayed through the apps' own supabase-js against a fake held to the schema with
//        every privilege enforced (fake/strict.mjs, privileges 'all'; a function signed out when only anon may
//        execute it), with placeholder values of each column's type and every value a constant can take (every
//        combination of them, up to MAX_VARIANTS a chain: a chain with more is a problem, since the rest would go
//        unchecked); each Storage call and each Auth method once. An answer other than the database's own (rows,
//        no row, a row-security refusal, a duplicate key) fails, as does a method the fake does not model (csv,
//        geojson, explain, rollback, setHeader, maxAffected);
//      - a call whose table, columns or function it cannot work out, so that the code can be made checkable.
//
// 2. The fixtures' functions. Every RPC handler of every fixture in e2e/fixtures runs against the real function on
//    the database harness (supabase/tests/run.mjs, without lib.sql), seeded from the same fixture rows, as the same
//    person with the same arguments, and the two answers must have the same keys and types (`compareShapes`); an
//    answer with rows or a value on one side and none on the other differs; when both refuse, the same error code,
//    and for a Release C refusal (a `vt:` hint, DESIGN 7.9) the same sentence, hint and details.
//    The calls are those of `RPC_CALLS` below and of a fixture's own `contract` export (an area fixture that adds an
//    RPC handler adds its calls there, in the same form:
//    `export const contract = { fn: [{ as: '<auth.users id>', args: {...} }] }`). A handler with no call, a handler
//    for a function the database does not have, a call of a function no fixture answers, a fixture value its
//    column cannot hold and a fixture row the database refuses (a check constraint) fail too. Both sides run at
//    the fixtures' clock (fake/server.mjs CLOCK): the fake is made at it, and inside the transaction that holds the
//    calls (rolled back) the database's now(), transaction_timestamp(), statement_timestamp() and clock_timestamp()
//    read it too (`plantClockSql`), so no answer depends on the day or hour the check runs. Only SQL's own words for
//    the time (current_date, current_timestamp, localtimestamp) still read the machine's clock; a compared function
//    that uses one is named in the output.
//    The differences found when this was written are in `KNOWN`, one entry for each, listed but not failing until
//    they are fixed.
//
//   node e2e/tools/contract.mjs [--app coach|client] [--only calls|functions] [--list] [--verbose]
//                               [--machine-clock <time>]
//
//   --app       the calls of one app (both when left out; part 1)
//   --only      only part 1 (calls) or only part 2 (functions)
//   --list      print every chain found, with what it names (part 1)
//   --verbose   print every function call compared, and why each known difference is known (part 2)
//   --machine-clock  run as if the machine's clock read this time (an ISO time, or +3d, -12h, +3d7h): Date in this
//               process is moved by the difference. Part 2 gives the same answers at any time.
//
// It needs e2e/fake/schema.json (written first when it is missing or older than the migrations), the apps'
// node_modules (typescript and @supabase/supabase-js) and, for part 2, PostgreSQL 16. About 12 s for both parts.
import { existsSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { CLOCK, createFake, FAKE_KEY, loadFixtures } from '../fake/server.mjs';
import { parseSelect } from '../fake/postgrest.mjs';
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

// The most combinations of values one chain is replayed with. A chain with more is a problem: the combinations
// past the cap would go unchecked.
export const MAX_VARIANTS = 32;

// The combinations of the possible values of a list of options (each a list): the first `max` of them in order, and
// how many there are in all.
export function combinations(lists, max = MAX_VARIANTS) {
  const total = lists.reduce((n, list) => n * list.length, 1);
  let acc = [[]];
  for (const list of lists) {
    const next = [];
    for (const a of acc) for (const v of list) if (next.length < max) next.push([...a, v]);
    acc = next;
  }
  return { variants: acc, total };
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
        if (['trigger', 'event_trigger'].includes(o.returns.type)) say(at, `.rpc('${fn}'): ${fn} is a trigger function, which only a trigger can call`);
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
        // Replayed as the signed-in person, or signed out when only anon may execute it.
        const as = o.execute.authenticated ? 'authenticated' : 'anon';
        plans.push({ chain, at, fn, args, as, getOptions: chain.args[2] ? sc.literal(chain.args[2]) : undefined, steps });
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
  const signedOut = supabase.createClient(FAKE_URL, FAKE_KEY, { ...options });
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
    const { variants, total } = combinations(plan.steps.map((s) => s.variants));
    if (total > MAX_VARIANTS) {
      const what = plan.table ? `.from('${plan.table}')` : `.rpc('${plan.fn}')`;
      const counts = plan.steps.filter((s) => s.variants.length > 1).map((s) => `.${s.method}() ${s.variants.length}`);
      fail(`${what}: ${total} combinations of the values its calls may take (${counts.join(' x ')}), more than the ${MAX_VARIANTS} the contract replays; the first ${MAX_VARIANTS} are replayed and the rest would go unchecked: split the chain or give it fewer values`);
    }
    for (const variant of variants) {
      count += 1;
      let b;
      let failed = null;
      try {
        if (plan.table) b = signedIn.from(plan.table);
        else {
          const opts = plan.getOptions && plan.getOptions !== UNKNOWN ? { ...plan.getOptions } : undefined;
          for (const k of Object.keys(opts ?? {})) if (opts[k] === UNKNOWN) delete opts[k];
          b = (plan.as === 'anon' ? signedOut : signedIn).rpc(plan.fn, plan.args, opts);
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
// Part 2: the fixtures' functions against the real ones
// ---------------------------------------------------------------------------------------------------------------

const FIXTURES_DIR = join(REPO, 'e2e', 'fixtures');
const DAY_MS = 86_400_000;
const SAST_MS = 2 * 3_600_000; // Johannesburg is UTC+2 all year (the fixtures' clock is a time there)
const NONE = '00000000-0000-4000-8000-0000000000ff'; // an id no fixture row has

const dayOf = (ms) => new Date(ms + SAST_MS).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const weekday = (day) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1; // 1 Monday ... 7 Sunday

// The frame a call's arguments are written in, at the fixtures' clock (clockMs): now is that time, day(n) the date
// in Johannesburg n days from its day, at(day, 'HH:MM') a time there on day(n) (or on a date), next(weekday, n) the
// first date on or after day(n) that is that weekday (1 Monday ... 7 Sunday); today(n) is n days from the
// database's own day (dbMs) and dbNow its time, for what the database wants in the past (a payment, a habit, a
// workout done). Part 2 plants the database's clock at the fixtures' (plantClockSql), so there the two are one.
export function callFrame(clockMs, extra = {}, dbMs = clockMs) {
  const base = dayOf(clockMs);
  const day = (n = 0) => addDays(base, n);
  return {
    ...extra,
    now: new Date(clockMs).toISOString(),
    today: (n = 0) => addDays(dayOf(dbMs), n),
    dbNow: new Date(dbMs).toISOString(),
    day,
    at: (d, time) => new Date(`${typeof d === 'number' ? day(d) : d}T${time}:00+02:00`).toISOString(),
    next: (wd, n = 0) => {
      let d = day(n);
      while (weekday(d) !== wd) d = addDays(d, 1);
      return d;
    },
  };
}

const call = (as, args = {}, more = {}) => ({ as, args, ...more });
const PUSH_TOKEN = 'contract-push-token-0123456789';
const INSTALL = '0123456789abcdef'.repeat(4); // the apps send 64 hex digits
const HARDWARE = 'fedcba9876543210'.repeat(4);
const client = (key) => (f) => ({ p_client: f.ids[key] });

// One or more calls of every function the fixtures answer: who calls (a person of the base fixture by name, an
// auth.users id, or null for signed out), the arguments (an object, or a function of the frame above, whose `ids`
// are the base fixture's and `base` its functions module), `with` an area fixture whose rows the call needs, and
// `answeredBy` the fixture that will answer it when another package of the same wave adds that fixture (the calls
// wait until it is there; planFunctionCalls). A call the database refuses is compared by its error code: the
// arguments here aim at an answer where the fixtures' rows allow one.
export const RPC_CALLS = {
  accept_invite_code: [call('kagiso', { p_code: 'K7QM2XJ9' })],
  accept_terms: [
    call('zanele', (f) => ({
      p_terms: { version: f.base.TERMS, app: 'coach', platform: 'ios', accepted_at: f.dbNow, checks: { age: true, terms: true, health: true } },
    })),
  ],
  accept_trainer_invite: [call('kagiso', client('linkPieter'))],
  answer_booking: [call('thandi', { p_request: NONE, p_approve: true })],
  answer_request: [call('thandi', { p_request: NONE, p_accept: true })],
  archived_owing: [call('thandi')],
  ask_trainer: [call('kagiso', (f) => ({ p_trainer: f.ids.thandi, p_note: 'I would like to train with you.', p_phone: '+27 82 555 0100', p_consent: true }))],
  assign_program: [call('thandi', (f) => ({ p_program: f.ids.program, p_client: f.ids.linkLerato, p_starts_on: f.next(1, 1) }))],
  assign_workout: [call('thandi', (f) => ({ p_workout: f.ids.workoutA, p_client: f.ids.linkLerato, p_weekdays: [2], p_note: 'Easy pace' }))],
  book_series: [
    call('thandi', (f) => ({ p_client: f.ids.linkLerato, p_title: 'Strength', p_starts_at: f.at(f.next(2, 7), '10:00'), p_duration: 60, p_until: f.day(60) })),
  ],
  book_slot: [call('sipho', (f) => ({ p_trainer: f.ids.thandi, p_starts_at: f.at(f.next(2, 2), '08:00'), p_minutes: 60, p_note: 'Legs, please' }))],
  booking_info: [call('sipho', (f) => ({ p_trainer: f.ids.thandi }))],
  booking_preview: [call('thandi', (f) => ({ p_from: f.day(1), p_days: 7, p_minutes: 60 }))],
  booking_requests_for_me: [call('thandi')],
  calendar_link: [call('thandi', { p_make: false }), call('thandi', { p_make: true })],
  calendar_link_off: [call('thandi')],
  cancel_my_session: [call('sipho', (f) => ({ p_session: f.ids.sessionJohan }))],
  change_series: [call('thandi', (f) => ({ p_session: f.ids.sessionTomorrow, p_starts_at: f.at(2, '07:00'), p_duration: 60 }))],
  client_body_weights: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_from: f.day(-30), p_to: f.day(0) }))],
  client_check_ins: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_limit: 10 }))],
  client_food_diary: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_from: f.day(-7), p_to: f.day(0) }))],
  client_habit_targets: [call('thandi', client('linkSipho'))],
  client_habits: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_from: f.day(-7), p_to: f.day(0) }))],
  client_health_form: [call('thandi', client('linkSipho'))],
  client_measurements: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_from: f.day(-30), p_to: f.day(0) }))],
  client_packs: [call('thandi', client('linkLerato')), call('thandi')],
  client_personal_bests: [call('thandi', client('linkSipho'))],
  client_progress_photos: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_limit: 10 }))],
  client_records: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_limit: 10 }))],
  client_workout_logs: [call('thandi', (f) => ({ p_client: f.ids.linkSipho, p_limit: 10 }))],
  clients_overview: [call('thandi', (f) => ({ p_today: f.day(0) }))],
  clients_overview_v2: [call('thandi', (f) => ({ p_today: f.day(0) })), call('thandi', (f) => ({ p_today: f.day(0), p_client: f.ids.linkSipho }))],
  copy_program: [call('thandi', (f) => ({ p_program: f.ids.program, p_name: 'Strong in 4 weeks (copy)' }))],
  copy_workout: [call('thandi', (f) => ({ p_workout: f.ids.workoutA, p_name: 'Full body A (copy)' }))],
  current_announcements: [call('thandi', { p_app: 'coach' }), call('sipho', { p_app: 'client' })],
  current_terms_version: [call(null), call('thandi')],
  decline_trainer_invite: [call('kagiso', client('linkPieter'))],
  delete_my_account: [call('nomsa')],
  delete_my_client_account: [call('kagiso')],
  extend_series: [call('thandi')],
  feed_reels: [call('sipho'), call('sipho', (f) => ({ before: f.now }))],
  feed_reels_v2: [call('sipho')],
  feed_stories: [call('sipho')],
  fill_session_prices: [call('thandi', (f) => ({ p_from: f.at(-30, '00:00'), p_to: f.at(1, '00:00') }))],
  finish_workout: [
    call('sipho', (f) => ({
      p_log: {
        id: 'c0c7ac70-0000-4000-8000-0000000000f1',
        plan_item_id: f.ids.planItemA,
        workout_name: 'Full body A',
        day: f.today(-1),
        started_at: f.at(f.today(-1), '17:00'),
        finished_at: f.at(f.today(-1), '17:45'),
        note: 'Felt strong',
        sets: [{ position: 0, exercise_name: 'Goblet squat', set_number: 1, weight_kg: 12, reps: 10 }],
      },
    })),
  ],
  forget_push_device: [call('thandi', { p_token: PUSH_TOKEN })],
  has_coach_access: [call('thandi'), call('david')],
  health_questions: [call('sipho'), call('sipho', { p_version: 1 })],
  invite_by_code: [call('kagiso', { p_code: 'K7QM2XJ9' })],
  invite_client_again: [call('thandi', client('linkPieter'))],
  invite_code: [call('thandi', client('linkPieter'))],
  invite_shared: [call('thandi', client('linkPieter'))],
  leave_trainer: [call('sipho', client('linkSipho'))],
  list_trainers: [call('kagiso')],
  list_trainers_v2: [call('kagiso')],
  log_habit: [call('sipho', (f) => ({ p_day: f.today(0), p_habit: 'water', p_amount: 250, p_add: true }))],
  mark_chat_read: [call('thandi', (f) => ({ p_chat: f.ids.linkSipho }))],
  money_totals: [call('thandi', (f) => ({ p_from: f.at(-30, '00:00'), p_to: f.at(1, '00:00') }))],
  my_account_status: [call('thandi'), call('ruan'), call('sipho')],
  my_blocks: [call('thandi')],
  my_booking_infos: [call('sipho')],
  my_booking_requests: [call('sipho')],
  my_chat_photos: [call('thandi')],
  my_chats: [call('thandi', { p_as: 'trainer' }), call('sipho', { p_as: 'client' })],
  my_check_ins: [call('sipho', { p_limit: 10 })],
  my_health_form: [call('sipho')],
  my_inbox_since: [call('thandi', { p_seconds: 3600 })],
  my_invites: [call('sipho'), call('kagiso')],
  my_last_sets: [call('sipho', { p_exercises: ['Dumbbell row', 'Goblet squat'] })],
  my_notices: [call('thandi')],
  my_notification_settings: [call('thandi', { p_app: 'coach' })],
  my_nutrition_plans: [call('sipho')],
  my_packs: [call('lerato')],
  my_personal_bests: [call('sipho')],
  my_plan: [call('sipho', (f) => ({ p_from: f.day(-7), p_to: f.day(7) }))],
  my_plan_v2: [call('sipho', (f) => ({ p_from: f.day(-7), p_to: f.day(7) }))],
  my_plan_workout: [call('sipho', (f) => ({ p_item: f.ids.planItemA }))],
  my_plan_workout_v2: [call('sipho', (f) => ({ p_item: f.ids.planItemA }))],
  my_progress_photo_file_count: [call('sipho')],
  my_records: [call('sipho', { p_limit: 10 })],
  my_sessions_v2: [call('sipho', (f) => ({ range_start: f.at(-7, '00:00'), range_end: f.at(7, '00:00') }))],
  my_sessions_v3: [call('sipho', (f) => ({ range_start: f.at(-7, '00:00'), range_end: f.at(7, '00:00') }))],
  my_trainers: [call('sipho')],
  my_trainers_v2: [call('sipho')],
  my_training_requests: [call('kagiso')],
  my_workout_logs: [call('sipho', { p_limit: 10 })],
  notices_seen: [call('thandi', { p_ids: [] })],
  open_slots: [call('sipho', (f) => ({ p_trainer: f.ids.thandi, p_from: f.day(1), p_days: 7, p_minutes: 60 }))],
  owed_items: [call('thandi', client('linkLerato'))],
  paused_people: [call('thandi', (f) => ({ p_ids: [f.ids.sipho, f.ids.ruan] }))],
  post_comments_for: [call('sipho', (f) => ({ p_post: f.ids.reel }))],
  post_counts: [call('sipho', (f) => ({ p_ids: [f.ids.reel, f.ids.reelJohan] }))],
  post_likers: [call('thandi', (f) => ({ p_post: f.ids.reel }))],
  reels_by_ids: [call('sipho', (f) => ({ p_ids: [f.ids.reel, f.ids.reelJohan] }))],
  register_device: [
    call('thandi', {
      p_app: 'coach',
      p_platform: 'ios',
      p_install: INSTALL,
      p_hardware: HARDWARE,
      p_model: 'iPhone',
      p_os: '18.1',
      p_build: 1,
      p_app_version: '1.0.0',
    }),
  ],
  register_push_device: [call('thandi', { p_app: 'coach', p_platform: 'ios', p_token: PUSH_TOKEN, p_time_zone: 'Africa/Johannesburg' })],
  reply_to_check_in: [call('thandi', (f) => ({ p_check_in: f.ids.checkIn, p_body: 'Great week, keep it up.' }))],
  report_content: [call('sipho', (f) => ({ p_kind: 'post', p_target: f.ids.reelJohan, p_reason: 'spam' }))],
  report_person: [call('sipho', (f) => ({ p_person: f.ids.johan, p_reason: 'spam' }))],
  reset_calendar_link: [call('thandi')],
  save_assignment_as_program: [call('thandi', (f) => ({ p_assignment: f.ids.assignment, p_name: 'Sipho’s plan' }))],
  save_health_form: [
    call('kagiso', (f) => ({
      p_answers: Object.fromEntries(f.base.HEALTH_QUESTIONS.map(([key]) => [key, false])),
      p_details: '',
      p_emergency_name: 'Mpho Molefe',
      p_emergency_phone: '+27 82 555 0123',
      p_signed_name: 'Kagiso Molefe',
    })),
  ],
  save_notification_settings: [call('thandi', { p_app: 'coach', p_changes: { messages: false, quiet: true, quiet_from: '22:00', quiet_to: '06:00' } })],
  sell_pack: [call('thandi', (f) => ({ p_client: f.ids.linkLerato, p_sessions: 5, p_price_cents: 180000, p_paid_on: f.today(0), p_paid_method: 'cash' }))],
  series_clashes: [call('thandi', (f) => ({ p_starts_at: f.at(f.next(2, 7), '10:00'), p_duration: 60, p_until: f.day(60) }))],
  service_status: [call(null, { p_app: 'coach', p_platform: 'ios', p_build: 1 }), call(null)],
  session_totals: [call('thandi', (f) => ({ p_from: f.at(-30, '00:00'), p_to: f.at(1, '00:00') }))],
  set_paid: [call('thandi', (f) => ({ p_sessions: [f.ids.sessionNoShow], p_packs: [], p_paid_on: f.today(0), p_method: 'cash' }))],
  set_series_end: [call('thandi', (f) => ({ p_series: NONE, p_last_day: f.day(30) }))],
  set_trainer_visibility: [call('thandi', { p_ghost: false, p_show_week: true })],
  signup_check: [call(null, { p_install: INSTALL, p_hardware: HARDWARE })],
  start_call: [call('thandi', (f) => ({ p_chat: f.ids.linkSipho, p_video: false }))],
  start_my_trial: [call('lindiwe'), call('nomsa')],
  trainer_distances: [call('kagiso', { p_lat: -26.2, p_lng: 28.05 })],
  trainer_request_state: [call('kagiso', (f) => ({ p_trainer: f.ids.thandi }))],
  trainer_week: [call('sipho', (f) => ({ p_trainer: f.ids.thandi, p_from: f.day(0), p_days: 7 }))],
  training_requests_for_me: [call('thandi')],
  update_call: [
    call('thandi', (f) => ({ p_call: f.ids.call, p_action: 'end' })),
    call('thandi', (f) => ({ p_call: f.fixtures['call-ringing'].call, p_action: 'accept' }), { with: 'call-ringing' }),
    call('thandi', (f) => ({ p_call: f.fixtures['call-ringing'].call, p_action: 'decline' }), { with: 'call-ringing' }),
    call('sipho', (f) => ({ p_call: f.fixtures['call-ringing'].call, p_action: 'cancel' }), { with: 'call-ringing' }),
  ],
  use_voltrix_template: [call('thandi', (f) => ({ p_template: f.ids.template, p_name: 'Beginner full body' }))],
  verified_trainers: [call('kagiso')],
  withdraw_booking: [call('sipho', { p_request: NONE })],
  withdraw_request: [call('kagiso', { p_request: NONE })],
  // F3's migration adds the function and F4's e2e/fixtures/shared-language.mjs answers it (wave 0.2): compared once
  // both have merged.
  set_my_language: [
    call('thandi', (f) => ({ p_locale: 'zu', p_formats: { region: 'ZA', hourCycle: 'h23', firstDay: null, digits: null }, p_chosen_at: f.dbNow }), {
      answeredBy: 'shared-language',
    }),
    call('thandi', { p_locale: 'not a tag', p_formats: null, p_chosen_at: null }, { answeredBy: 'shared-language' }),
    call(null, { p_locale: 'zu', p_formats: null, p_chosen_at: null }, { answeredBy: 'shared-language' }),
  ],
  workout_videos_in_use: [call('thandi', (f) => ({ p_paths: [`${f.ids.thandi}/squat.mp4`] }))],
};


// Differences between the fixtures and the database that this check found when it was written (F2c), each in a file
// F2c does not own and reported to the conductor (docs/worldwide/reports/f2c.md, "For the conductor"). Part 2 lists
// each as known instead of failing while it still happens, and fails once one no longer happens, so that its entry
// comes out with the fix; any other difference fails.
//
// Each entry is one whole difference: a fixture value or row of e2e/fixtures/base.mjs the database refuses
// { file, table, row (its primary key), difference }, or a difference in an answer { fn, as (the caller as the
// output names them), with (the area fixtures of the set, none when left out), args (when given, the call's
// arguments must hold these), difference }. `difference` is the whole text after the row or the call. An entry that
// matches more than one difference, or a difference two entries match, fails too.
const BASE_FILE = 'e2e/fixtures/base.mjs';
const baseRow = (n) => `ba5e0000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOT_A_UUID = (column, value) => `has ${column} ${JSON.stringify(value)}, which is not a uuid (the column is uuid) (the database got null)`;
const refusedBy = (table, constraint) => `the database refuses it: 23514 new row for relation "${table}" violates check constraint "${constraint}" (left out of the database)`;
const seedValue = (table, n, difference, why) => ({ file: BASE_FILE, table, row: baseRow(n), difference, why });
const answer = (fn, as, difference, why, more = {}) => ({ fn, as, ...more, difference, why });
const NO_EXERCISES = 'the database refuses with 23503 (insert or update on table "workout_exercises" violates foreign key constraint "workout_exercises_exercise_id_fkey")';
const CALL_ROW = '$: the fake leaves out id, video, chat_id, callee_id, caller_id, created_at, callee_name, callee_role, caller_name, callee_avatar, caller_avatar';

const WHY = {
  bookedBy: 'sessions.booked_by is the uuid of the person who booked in Voltrix (20261011120000_round3.sql:305); base.mjs and the booking handlers write "trainer" or "client"',
  cancelledBy: 'sessions.cancelled_by is the uuid of the person who cancelled; base.mjs writes "client"',
  exercises: "exercises.video_path is null or a path in the trainer's own folder (exercises_video_path_check); base.mjs writes '' for every exercise",
  templates: "voltrix_templates.equipment is 'gym' or 'home'; base.mjs writes 'dumbbells' and 'none'",
  meals: 'nutrition_plans.meals must pass valid_plan_meals(); base.mjs writes {}',
  callRow: "the database answers the call's row with both people's names and avatars, the fake { call_id, status } (start_call) or { status, answered_at, ended_at } (update_call)",
};

export const KNOWN = [
  seedValue('sessions', 201, NOT_A_UUID('booked_by', 'trainer'), WHY.bookedBy),
  seedValue('sessions', 202, NOT_A_UUID('booked_by', 'client'), WHY.bookedBy),
  seedValue('sessions', 203, NOT_A_UUID('booked_by', 'trainer'), WHY.bookedBy),
  seedValue('sessions', 204, NOT_A_UUID('booked_by', 'trainer'), WHY.bookedBy),
  seedValue('sessions', 205, NOT_A_UUID('booked_by', 'client'), WHY.bookedBy),
  seedValue('sessions', 205, NOT_A_UUID('cancelled_by', 'client'), WHY.cancelledBy),
  seedValue('sessions', 206, NOT_A_UUID('booked_by', 'trainer'), WHY.bookedBy),
  seedValue('sessions', 207, NOT_A_UUID('booked_by', 'trainer'), WHY.bookedBy),
  seedValue('exercises', 401, refusedBy('exercises', 'exercises_video_path_check'), WHY.exercises),
  seedValue('exercises', 402, refusedBy('exercises', 'exercises_video_path_check'), WHY.exercises),
  seedValue('exercises', 403, refusedBy('exercises', 'exercises_video_path_check'), WHY.exercises),
  seedValue('exercises', 404, refusedBy('exercises', 'exercises_video_path_check'), WHY.exercises),
  seedValue('voltrix_templates', 501, refusedBy('voltrix_templates', 'voltrix_templates_equipment_check'), WHY.templates),
  seedValue('voltrix_templates', 502, refusedBy('voltrix_templates', 'voltrix_templates_equipment_check'), WHY.templates),
  seedValue('nutrition_plans', 901, refusedBy('nutrition_plans', 'nutrition_plans_meals_check'), WHY.meals),

  answer('assign_program', 'thandi', `${NO_EXERCISES}, the fake answers a string ("fffffff0-0000-4000-8000-000000000001")`, 'follows from the exercises rows: the database cannot copy the workouts without them'),
  answer('assign_workout', 'thandi', `${NO_EXERCISES}, the fake answers a string ("fffffff0-0000-4000-8000-000000000001")`, 'follows from the exercises rows'),
  answer('copy_program', 'thandi', `${NO_EXERCISES}, the fake answers null`, 'follows from the exercises rows'),
  answer('copy_workout', 'thandi', `${NO_EXERCISES}, the fake answers null`, 'follows from the exercises rows'),
  answer('use_voltrix_template', 'thandi', 'the database refuses with 22023 (That template is no longer available.), the fake answers a string ("fffffff0-0000-4000-8000-000000000001")', 'follows from the voltrix_templates rows'),
  answer('my_plan_workout', 'sipho', 'the database answers no rows, the fake 2 rows', "follows from the exercises rows: the database's join on exercises finds none"),
  answer('my_plan_workout_v2', 'sipho', 'the database answers no rows, the fake 2 rows', "follows from the exercises rows: the database's join on exercises finds none"),
  answer('my_nutrition_plans', 'sipho', 'the database answers no rows, the fake 1 row', 'follows from the nutrition_plans row the database refuses'),
  answer(
    'paused_people',
    'thandi',
    'the database answers no rows, the fake 1 row',
    'the fake answers every suspended person asked about; the database only those the caller coaches or is coached by (20261015090000_owner_centre.sql:1683-1685)',
  ),
  answer('my_account_status', 'thandi', '$: the fake adds owner, which the database does not answer', 'the fake adds an owner key that my_account_status does not answer'),
  answer('my_account_status', 'sipho', '$: the fake adds owner, which the database does not answer', 'the fake adds an owner key that my_account_status does not answer'),
  answer(
    'accept_terms',
    'zanele',
    "the database refuses with VT001 (That version of the Terms isn't published yet.), the fake answers an object (version, accepted_at)",
    "the fixtures' Terms version (base/functions.mjs TERMS, 2026-10-13) is not published in the database, whose only version is 2026-10-11 (20261011130000_terms.sql:131,146)",
  ),
  answer('report_content', 'sipho', '$: the fake leaves out reported', 'the database answers { reported }, the fake { status, id }'),
  answer('report_content', 'sipho', '$: the fake adds status, id, which the database does not answer', 'the database answers { reported }, the fake { status, id }'),
  answer(
    'start_call',
    'thandi',
    '$: the fake leaves out id, video, chat_id, ended_at, callee_id, caller_id, created_at, answered_at, callee_name, callee_role, caller_name, callee_avatar, caller_avatar',
    WHY.callRow,
  ),
  answer('start_call', 'thandi', '$: the fake adds call_id, which the database does not answer', WHY.callRow),
  answer('update_call', 'thandi', CALL_ROW, WHY.callRow, { args: { p_action: 'end' } }),
  answer(
    'update_call',
    'thandi',
    '$: the fake leaves out id, video, chat_id, callee_id, caller_id, created_at, callee_name, callee_role, caller_name, answered_here, callee_avatar, caller_avatar',
    WHY.callRow,
    { with: ['call-ringing'], args: { p_action: 'accept' } },
  ),
  answer('update_call', 'thandi', CALL_ROW, WHY.callRow, { with: ['call-ringing'], args: { p_action: 'decline' } }),
  answer('update_call', 'sipho', CALL_ROW, WHY.callRow, { with: ['call-ringing'], args: { p_action: 'cancel' } }),
  answer('book_series', 'thandi', '$: the fake leaves out last, first, booked', 'the database answers { booked, first, last }, the fake { made, skipped }'),
  answer('book_series', 'thandi', '$: the fake adds made, skipped, which the database does not answer', 'the database answers { booked, first, last }, the fake { made, skipped }'),
  answer('book_slot', 'sipho', '$: the fake leaves out kind, starts_at', 'the database answers { kind, starts_at, ... }, the fake { status, ... }'),
  answer('book_slot', 'sipho', '$: the fake adds status, which the database does not answer', 'the database answers { kind, starts_at, ... }, the fake { status, ... }'),
  answer('finish_workout', 'sipho', '$: the fake leaves out ticked', 'the fake leaves out ticked'),
  answer(
    'start_my_trial',
    'nomsa',
    'the database refuses with 22023 (Name your business first.), the fake answers a string ("2026-11-30T08:00:00.000Z")',
    'the fake starts a trial for a trainer with no business name; the database refuses (Name your business first)',
  ),
  answer('change_series', 'thandi', "the database refuses with 22023 (This session doesn't repeat.), the fake answers a number (0)", "the fake answers 0 for a session that doesn't repeat; the database refuses"),
  answer(
    'set_series_end',
    'thandi',
    'the database refuses with 22023 (That repeat booking is no longer available.), the fake answers an array',
    'the fake answers [] for a repeat booking that does not exist; the database refuses',
  ),
  answer(
    'accept_trainer_invite',
    'kagiso',
    'the database refuses with 22023 (This invite is no longer available.), the fake answers a number (1)',
    "the fake accepts an invite made for someone else's email; the database refuses",
  ),
  answer(
    'cancel_my_session',
    'sipho',
    'the database refuses with 22023 (Message Johan to cancel.), the fake answers a boolean (true)',
    'the fake cancels a session with a trainer who has no booking rules; the database says to message the trainer',
  ),
];

// Whether a KNOWN entry is this problem: the same file, row and difference, or the same function, caller, set of
// fixtures and difference (and the arguments the entry gives).
export function knownMatches(k, p) {
  if (k.difference !== p.difference) return false;
  if (k.table !== undefined) return p.file === k.file && p.table === k.table && p.row === k.row;
  if (k.fn === undefined || p.fn !== k.fn || p.as !== k.as) return false;
  if (k.file !== undefined && p.file !== k.file) return false;
  const want = [...(k.with ?? [])].sort().join(',');
  const got = [...(p.with ?? [])].sort().join(',');
  if (want !== got) return false;
  return Object.entries(k.args ?? {}).every(([name, v]) => isDeepStrictEqual(p.args?.[name], v));
}

// A KNOWN entry in the words of the output.
export function knownLabel(k) {
  if (k.table !== undefined) return `${k.file} a ${k.table} row (${k.row}): ${k.difference}`;
  const args = k.args && Object.keys(k.args).length ? ` ${shortArgs(k.args)}` : '';
  return `rpc ${k.fn} as ${k.as}${args}${k.with?.length ? ` with ${k.with.join(', ')}` : ''}: ${k.difference}`;
}

// Splits part 2's problems into those KNOWN lists and the rest. An entry that matches nothing (it no longer
// happens), an entry that matches more than one problem, and a problem that more than one entry matches are
// problems too; the problems such an entry matched stay failures.
export function applyKnown(problems, known = KNOWN) {
  const hits = known.map((k) => problems.filter((p) => knownMatches(k, p)));
  const rest = [];
  const matched = [];
  const file = 'e2e/tools/contract.mjs';
  known.forEach((k, i) => {
    if (!hits[i].length) rest.push({ file, what: `KNOWN lists ${knownLabel(k)}, which no longer happens: take the entry out` });
    else if (hits[i].length > 1) rest.push({ file, what: `KNOWN lists ${knownLabel(k)}, which matches ${hits[i].length} differences: an entry is one difference (name its args or with)` });
  });
  for (const p of problems) {
    const by = known.filter((k, i) => hits[i].length === 1 && hits[i][0] === p);
    if (by.length === 1) matched.push({ ...p, why: by[0].why });
    else {
      rest.push(p);
      if (by.length > 1) rest.push({ file, what: `KNOWN lists ${p.what} ${by.length} times: keep one entry` });
    }
  }
  return { rest, known: matched };
}

// ---- Comparing two answers ----

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$/;
const TIME = /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

// What a string holds, where its form says: a uuid, a date, a timestamp, a time of day, or text.
export function stringKind(s) {
  if (UUID.test(s)) return 'uuid';
  if (DATE.test(s)) return 'date';
  if (TIMESTAMP.test(s)) return 'timestamp';
  if (TIME.test(s)) return 'time';
  return 'text';
}

const jsonKind = (v) => (v === null || v === undefined ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const describe = (v) => {
  const k = jsonKind(v);
  if (k === 'string') return `a string (${JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}...` : v)})`;
  if (k === 'object') return `an object (${Object.keys(v).slice(0, 6).join(', ') || 'no keys'})`;
  return { array: 'an array', number: `a number (${v})`, boolean: `a boolean (${v})` }[k] ?? k;
};
// An object whose keys are data (ids, dates, numbers), compared by its values.
const isMap = (o) => {
  const keys = Object.keys(o);
  return keys.length > 0 && keys.every((k) => UUID.test(k) || DATE.test(k) || /^\d+$/.test(k));
};

// 'no rows' for an empty list, 'nothing (null)' for null: an answer with nothing in it to compare. Null otherwise.
export function emptiness(v) {
  if (v === null || v === undefined) return 'nothing (null)';
  if (Array.isArray(v) && !v.length) return 'no rows';
  return null;
}
// How much an answer holds, for a message: rows for a list.
const amount = (v) => (Array.isArray(v) ? `${v.length} row${v.length === 1 ? '' : 's'}` : describe(v));

// One value that stands for every item of a list: objects merged key by key (the first value that is not null of
// each), anything else the first item that is not null. EMPTY when the list has none.
const EMPTY = Symbol('empty');
export function mergeItems(list) {
  const items = list.filter((x) => x !== null && x !== undefined);
  if (!items.length) return EMPTY;
  if (!items.every((x) => jsonKind(x) === 'object')) return items[0];
  const out = {};
  for (const item of items) {
    for (const [k, v] of Object.entries(item)) {
      if (!(k in out) || out[k] === null || out[k] === undefined) out[k] = v;
      else if (jsonKind(out[k]) === 'object' && jsonKind(v) === 'object') out[k] = mergeItems([out[k], v]);
      else if (jsonKind(out[k]) === 'array' && jsonKind(v) === 'array') out[k] = [...out[k], ...v];
    }
  }
  return out;
}

// The differences between the database's answer and the fake's, in keys and types: an object's keys must be the
// same, and each value the same JSON type (null goes with anything, an empty list with any list); strings that
// both read as a uuid, date, timestamp or time must read as the same one. Lists compare their items merged.
export function compareShapes(real, fake, path = '$', out = []) {
  if (real === null || real === undefined || fake === null || fake === undefined) return out;
  const a = jsonKind(real);
  const b = jsonKind(fake);
  if (a !== b) {
    out.push(`${path}: the database answers ${describe(real)}, the fake ${describe(fake)}`);
    return out;
  }
  if (a === 'string') {
    const x = stringKind(real);
    const y = stringKind(fake);
    if (x !== y && x !== 'text' && y !== 'text') out.push(`${path}: the database answers a ${x} (${JSON.stringify(real)}), the fake a ${y} (${JSON.stringify(fake)})`);
    return out;
  }
  if (a === 'array') {
    const r = mergeItems(real);
    const f = mergeItems(fake);
    if (r !== EMPTY && f !== EMPTY) compareShapes(r, f, `${path}[]`, out);
    return out;
  }
  if (a === 'object') {
    if (isMap(real) && isMap(fake)) {
      const r = mergeItems(Object.values(real));
      const f = mergeItems(Object.values(fake));
      if (r !== EMPTY && f !== EMPTY) compareShapes(r, f, `${path}{}`, out);
      return out;
    }
    const missing = Object.keys(real).filter((k) => !(k in fake));
    const extra = Object.keys(fake).filter((k) => !(k in real));
    if (missing.length) out.push(`${path}: the fake leaves out ${missing.join(', ')}`);
    if (extra.length) out.push(`${path}: the fake adds ${extra.join(', ')}, which the database does not answer`);
    for (const k of Object.keys(real)) if (k in fake) compareShapes(real[k], fake[k], `${path}.${k}`, out);
  }
  return out;
}

// ---- The database's clock ----

// The SQL that makes the database read `at` as the time, until the transaction it runs in is rolled back: now() and
// transaction_timestamp() answer `at`, statement_timestamp() and clock_timestamp() `at` plus the time since the
// transaction began, so they still move forward. Column defaults and every function call them by these names (the
// migrations' functions set search_path = '', which reads pg_catalog first). It needs a superuser, as the harness
// is, and the contract schema of CALL_HELPER. SQL's own words for the time (current_date, current_timestamp,
// localtimestamp, ...) are not functions and still read the machine's clock: CLOCK_WORDS finds them in a source.
export function plantClockSql(at) {
  const iso = new Date(at).toISOString();
  return [
    "create function contract.real_now() returns timestamptz language internal stable parallel safe as 'now';",
    "create function contract.real_clock() returns timestamptz language internal volatile parallel safe as 'clock_timestamp';",
    "create function contract.real_statement() returns timestamptz language internal stable parallel safe as 'statement_timestamp';",
    `create function contract.planted() returns timestamptz language sql immutable parallel safe as $$ select '${iso}'::timestamptz $$;`,
    'create or replace function pg_catalog.now() returns timestamptz language sql stable parallel safe as $$ select contract.planted() $$;',
    'create or replace function pg_catalog.transaction_timestamp() returns timestamptz language sql stable parallel safe as $$ select contract.planted() $$;',
    'create or replace function pg_catalog.statement_timestamp() returns timestamptz language sql stable parallel safe',
    '  as $$ select contract.planted() + (contract.real_statement() - contract.real_now()) $$;',
    'create or replace function pg_catalog.clock_timestamp() returns timestamptz language sql volatile parallel safe',
    '  as $$ select contract.planted() + (contract.real_clock() - contract.real_now()) $$;',
    // Read by the roles the calls run as (a row-security policy or a function that is not security definer).
    'grant usage on schema contract to public;',
  ].join('\n');
}

// The SQL words for the time that plantClockSql cannot reach, as a Postgres regular expression: a function whose
// source uses one reads the machine's clock.
export const CLOCK_WORDS = '\\m(current_date|current_timestamp|current_time|localtimestamp|localtime)\\M';

// ---- SQL ----

const ident = (s) => `"${String(s).replace(/"/g, '""')}"`;
function dollar(text) {
  let tag = 'c';
  while (text.includes(`$${tag}$`)) tag += 'c';
  return `$${tag}$${text}$${tag}$`;
}

const INTEGER = /^(smallint|integer|bigint)$/;
const NUMBER = /^(numeric|real|double precision)(\(.*\))?$/;

// Why a value cannot go in a column of this schema.json type, or null when it can.
export function misfit(value, col) {
  if (value === null || value === undefined) return null;
  const type = col.type ?? '';
  if (type.endsWith('[]')) {
    if (!Array.isArray(value)) return `is not a list (the column is ${type})`;
    for (const v of value) {
      const why = misfit(v, { type: type.slice(0, -2) });
      if (why) return `has ${JSON.stringify(v)}, which ${why}`;
    }
    return null;
  }
  const say = (what) => `is not ${what} (the column is ${type})`;
  if (type === 'uuid') return typeof value === 'string' && UUID.test(value) ? null : say('a uuid');
  if (type === 'date') return typeof value === 'string' && DATE.test(value) ? null : say('a date');
  if (type.startsWith('timestamp')) return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? null : say('a timestamp');
  if (type.startsWith('time')) return typeof value === 'string' && TIME.test(value) ? null : say('a time of day');
  if (type === 'boolean') return typeof value === 'boolean' ? null : say('true or false');
  if (INTEGER.test(type)) return Number.isInteger(Number(value)) && value !== '' && typeof value !== 'boolean' ? null : say('a whole number');
  if (NUMBER.test(type)) return Number.isFinite(Number(value)) && value !== '' && typeof value !== 'boolean' ? null : say('a number');
  if (col.enum) return col.enum.includes(value) ? null : `is not one of ${col.enum.join(', ')}`;
  return null;
}

// The database's rows from the fake's: every table the fixtures give rows emptied and filled with the fake's rows
// (with the database's defaults the strict fake filled in), with triggers and foreign keys off while it happens. A
// value the column cannot hold is a problem, and goes in as null; a row the database refuses (a check constraint, a
// unique key) is left out and named in contract_seed (select it after).
export function seedSql(fake, schema) {
  const out = [
    'create temp table contract_seed (tbl text, pk text, code text, message text, detail text) on commit drop;',
    'set session_replication_role = replica;',
  ];
  const problems = [];
  for (const table of Object.keys(fake.fixtures.tables)) {
    const t = schema.tables[table];
    if (!t) continue;
    const name = `${ident(t.schema)}.${ident(t.name)}`;
    out.push(`delete from ${name};`);
    const rows = fake.db.rows(table);
    if (!rows.length) continue;
    const present = new Set(rows.flatMap((r) => Object.keys(r)));
    const cols = Object.entries(t.columns)
      .filter(([c, col]) => present.has(c) && !col.generated)
      .map(([c]) => c);
    const pk = t.primaryKey.length ? t.primaryKey : cols.slice(0, 1);
    // The fake reads an auth.users row with no email_confirmed_at as confirmed when it was made (fake/auth.mjs).
    if (table === 'auth.users' && t.columns.email_confirmed_at) cols.push(...['email_confirmed_at'].filter((c) => !cols.includes(c)));
    const data = rows.map((r0) => {
      const r = table === 'auth.users' && r0.email_confirmed_at === undefined ? { ...r0, email_confirmed_at: r0.created_at ?? fake.now.toISOString() } : r0;
      const row = {};
      for (const c of cols) {
        if (r[c] === undefined) continue;
        const why = misfit(r[c], t.columns[c]);
        if (why) {
          const id = pk.map((k) => r[k] ?? '').join(', ');
          const difference = `has ${c} ${JSON.stringify(r[c])}, which ${why}`;
          problems.push({ table, row: id, difference, what: `a ${table} row (${id}) ${difference}` });
        }
        row[c] = why ? null : r[c];
      }
      return row;
    });
    const list = cols.map(ident).join(', ');
    const key = pk.map((k) => `coalesce(r ->> ${dollar(k)}, '')`).join(` || ', ' || `);
    out.push(
      [
        `do $seed$ declare r jsonb; begin`,
        `  for r in select * from jsonb_array_elements(${dollar(JSON.stringify(data))}::jsonb) loop`,
        `    begin`,
        `      insert into ${name} (${list}) overriding system value select ${list} from jsonb_populate_record(null::${name}, r);`,
        `    exception when others then`,
        `      insert into contract_seed values (${dollar(table)}, ${key}, sqlstate, sqlerrm, null);`,
        `    end;`,
        `  end loop;`,
        `end $seed$;`,
      ].join('\n'),
    );
  }
  out.push('set session_replication_role = origin;');
  return { sql: out.join('\n'), problems };
}

// Runs a statement as a role with request.jwt.claims set, as PostgREST does, and rolls back what it did: the
// answer as json, or the error's code, message, details and hint.
const CALL_HELPER = `
create schema contract;
create function contract.call(p_sql text, p_claims text, p_role text) returns json language plpgsql as $f$
declare
  v_result json;
  v_code text;
  v_message text;
  v_details text;
  v_hint text;
begin
  begin
    perform set_config('request.jwt.claims', p_claims, true);
    perform set_config('role', p_role, true);
    execute p_sql into v_result;
    raise sqlstate 'ZC001';
  exception
    when sqlstate 'ZC001' then
      return json_build_object('ok', true, 'result', v_result);
    when others then
      get stacked diagnostics v_code = returned_sqlstate, v_message = message_text, v_details = pg_exception_detail, v_hint = pg_exception_hint;
      return json_build_object('ok', false, 'code', v_code, 'message', v_message, 'details', nullif(v_details, ''), 'hint', nullif(v_hint, ''));
  end;
end
$f$;
`;

// The statement that calls fn as PostgREST would with these arguments (by name, each cast to the argument's type
// as json_to_record reads it) and gives its answer as PostgREST's json: a list for a set, an object for a row, the
// value for anything else.
export function callSql(fn, o, args) {
  const names = Object.keys(args);
  const typeOf = (n) => o.args.find((a) => a.name === n)?.type ?? 'text';
  const from = names.length
    ? `json_to_record(${dollar(JSON.stringify(args))}::json) as a(${names.map((n) => `${ident(n)} ${typeOf(n)}`).join(', ')})`
    : '(select 1) as a';
  const fcall = `public.${ident(fn)}(${names.map((n) => `${ident(n)} => a.${ident(n)}`).join(', ')})`;
  // A function with columns (returns table, out arguments, a row type) answers objects, even with one column.
  if (o.returns.columns) {
    const rows = `select r.* from ${from}, lateral ${fcall} as r`;
    return o.returns.set ? `select coalesce(json_agg(x), '[]'::json) from (${rows}) as x` : `select to_json(x) from (${rows}) as x`;
  }
  if (o.returns.set) return `select coalesce(json_agg(r), '[]'::json) from ${from}, lateral ${fcall} as r`;
  if (o.returns.type === 'void') return `select to_json(${fcall}::text) from ${from}`;
  return `select to_json(${fcall}) from ${from}`;
}

// ---- Running it ----

// A call's arguments, short: ids as their last four digits.
const shortArgs = (args) => {
  const text = JSON.stringify(args, (k, v) => (typeof v === 'string' && UUID.test(v) ? `…${v.slice(-4)}` : v));
  return text.length > 90 ? `${text.slice(0, 89)}…}` : text;
};

// The fixture modules (e2e/fixtures/*.mjs but ids.mjs), base first.
async function fixtureModules() {
  const names = readdirSync(FIXTURES_DIR)
    .filter((f) => f.endsWith('.mjs') && f !== 'ids.mjs')
    .map((f) => f.slice(0, -4))
    .sort((a, b) => (a === 'base' ? -1 : b === 'base' ? 1 : a.localeCompare(b)));
  return loadFixtures(names);
}

// The calls of every fixture's RPC handler, by the set of fixtures each runs with, and the problems found before
// any runs: a handler with no call, a handler for a function the database lacks, a call for a function no fixture
// answers.
export function planFunctionCalls(mods, schema, calls = RPC_CALLS) {
  const problems = [];
  const owner = new Map(); // fn -> fixture name
  for (const m of mods) for (const fn of Object.keys(m.rpc ?? {})) if (!owner.has(fn)) owner.set(fn, m.__name ?? m.name);
  const listed = new Map(); // fn -> [{ as, args, with, from }]
  const add = (fn, list, from) => {
    for (const c of list) (listed.get(fn) ?? listed.set(fn, []).get(fn)).push({ ...c, from });
  };
  for (const [fn, list] of Object.entries(calls)) add(fn, list, 'RPC_CALLS');
  for (const m of mods) for (const [fn, list] of Object.entries(m.contract ?? {})) add(fn, list, `${m.__name ?? m.name}.mjs contract`);
  const sets = new Map(); // 'base' or 'base+area' -> [{ fn, call }]
  for (const [fn, fixture] of owner) {
    const file = `e2e/fixtures/${fixture}.mjs`;
    if (!schema.functions[fn]) {
      problems.push({ file, what: `rpc ${fn}: the fixture answers a function the database does not have` });
      continue;
    }
    const list = listed.get(fn) ?? [];
    if (!list.length) {
      problems.push({ file, what: `rpc ${fn}: no call to compare with the database (add one to RPC_CALLS in e2e/tools/contract.mjs or to the fixture's contract export)` });
      continue;
    }
    for (const c of list) {
      const names = [...new Set(['base', fixture, ...(c.with ? [c.with] : [])])];
      const key = names.join('+');
      (sets.get(key) ?? sets.set(key, []).get(key)).push({ fn, fixture, call: c });
    }
  }
  // A call names the fixture that answers it with `answeredBy` when that fixture comes from a package of the same
  // wave: until e2e/fixtures/<answeredBy>.mjs is there, its calls wait instead of failing.
  const present = new Set(mods.map((m) => m.__name ?? m.name));
  const waiting = [];
  for (const [fn, list] of listed) {
    if (owner.has(fn)) continue;
    if (list.every((c) => c.answeredBy && !present.has(c.answeredBy))) waiting.push({ fn, fixture: list[0].answeredBy });
    else problems.push({ file: 'e2e/tools/contract.mjs', what: `${list[0].from} has calls of ${fn}, which no fixture answers` });
  }
  return { problems, sets, waiting };
}

// Who a call is made as: { id, email, claims, role } (id null for signed out).
function caller(as, ids, fake) {
  if (as === null || as === undefined) return { id: null, label: 'signed out', claims: { role: 'anon' }, role: 'anon' };
  const id = UUID.test(as) ? as : ids[as];
  if (!id) throw new Error(`a call is made as ${as}, who is not a person of the base fixture`);
  const user = fake.db.rows('auth.users').find((u) => u.id === id);
  return {
    id,
    label: UUID.test(as) ? (user?.email ?? as) : as,
    claims: { sub: id, role: 'authenticated', aud: 'authenticated', email: user?.email ?? null, aal: 'aal1', session_id: NONE },
    role: 'authenticated',
  };
}

// The fake's answer to a call: { ok, result } or { ok: false, code, message, details, hint }.
function askFake(fake, fn, args, who) {
  const headers = new Headers({ apikey: FAKE_KEY, 'content-type': 'application/json', accept: 'application/json' });
  if (who.id) headers.set('authorization', `Bearer ${fake.auth.savedLogin(who.id).access_token}`);
  let res;
  try {
    res = fake.handle({ method: 'POST', url: `${FAKE_URL}/rest/v1/rpc/${fn}`, headers, body: JSON.stringify(args) });
  } catch (e) {
    return { ok: false, code: 'thrown', message: e.message };
  }
  const text = res.body === undefined || res.body === null ? '' : Buffer.isBuffer(res.body) ? res.body.toString('utf8') : typeof res.body === 'string' ? res.body : JSON.stringify(res.body);
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (res.status >= 400) {
    return { ok: false, code: body?.code ?? String(res.status), message: body?.message ?? text, details: body?.details ?? null, hint: body?.hint ?? null };
  }
  return { ok: true, result: body };
}

// Which fixture of a set holds the row of `table` whose primary key reads `key` (the set's order: base first).
function rowOwner(names, byName, schema, table, key) {
  const pk = schema.tables[table]?.primaryKey?.length ? schema.tables[table].primaryKey : ['id'];
  return names.find((n) => (byName[n]?.tables?.[table] ?? []).some((r) => pk.map((k) => r[k] ?? '').join(', ') === key)) ?? names.at(-1);
}

// Part 2. options: log, verbose, and for the tests modules (fixture modules, base first, in place of e2e/fixtures) and
// calls (in place of RPC_CALLS).
//
// Each problem names what it is about, so that a KNOWN entry can match it whole: a fixture value or row the database
// refuses { file, table, row, difference }, a difference in an answer { file, fn, as, args, with, difference }; `what`
// is the line printed.
export async function checkFunctions(schema, { log = () => {}, verbose = false, modules, calls = RPC_CALLS } = {}) {
  const t0 = Date.now();
  const mods = modules ?? (await fixtureModules());
  const byName = Object.fromEntries(mods.map((m) => [m.__name ?? m.name, m]));
  const base = byName.base;
  const baseFunctions = await import(pathToFileURL(join(FIXTURES_DIR, 'base', 'functions.mjs')).href);
  const { problems, sets, waiting } = planFunctionCalls(mods, schema, calls);
  for (const w of waiting) log(`waiting: the calls of ${w.fn} (no e2e/fixtures/${w.fixture}.mjs yet)`);
  const total = [...sets.values()].reduce((n, l) => n + l.length, 0);
  const compared = [...new Set([...sets.values()].flat().map((x) => x.fn))];
  log(`fixtures: ${Object.keys(byName).join(', ')}; ${total} calls of ${compared.length} functions, in ${sets.size} set(s) of fixtures; both sides at the fixtures' clock, ${CLOCK}`);
  const { withDatabase } = await import('../../supabase/tests/run.mjs');
  const counts = { same: 0, empty: 0, refused: 0, differ: 0 };
  const seen = new Set();
  const clock = Date.parse(CLOCK);
  await withDatabase(
    async (db) => {
      // The functions compared here whose source reads the machine's clock through a word plantClockSql cannot reach.
      const machine = await db.json(
        `select p.proname as fn, array(select distinct lower(m[1]) from regexp_matches(p.prosrc, ${dollar(CLOCK_WORDS)}, 'gi') as m order by 1) as words
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = any(${dollar(`{${compared.join(',')}}`)}::text[]) and p.prosrc ~* ${dollar(CLOCK_WORDS)}
          order by 1`,
      );
      if (machine.length) {
        log(`clock: read through SQL's own words for the time, which the planted clock cannot reach: ${machine.map((m) => `${m.fn} (${m.words.join(', ')})`).join('; ')}`);
      }
      for (const [key, list] of sets) {
        const names = key.split('+');
        const strict = holdToSchema(schema);
        const fixtures = names.map((n) => byName[n]);
        const fresh = () => createFake({ fixtures, now: CLOCK, strict });
        const seedFake = fresh();
        const seed = seedSql(seedFake, schema);
        for (const p of seed.problems) {
          const what = `${p.what} (the database got null)`;
          if (seen.has(what)) continue;
          seen.add(what);
          const owner = rowOwner(names, byName, schema, p.table, p.row);
          problems.push({ file: `e2e/fixtures/${owner}.mjs`, table: p.table, row: p.row, difference: `${p.difference} (the database got null)`, what });
        }
        const frame = callFrame(clock, { ids: base.ids, base: baseFunctions, fixtures: byName }, clock);
        const runs = list.map(({ fn, fixture, call: c }) => {
          const args = typeof c.args === 'function' ? c.args(frame) : (c.args ?? {});
          const who = caller(c.as, base.ids, seedFake);
          const o = matchFunction(schema, fn, Object.keys(args));
          return { fn, fixture, c, args, who, o, sql: callSql(fn, o, args) };
        });
        const values = runs.map((r, i) => `(${i}, ${dollar(r.sql)}, ${dollar(JSON.stringify(r.who.claims))}, '${r.who.role}')`);
        const input = [
          'begin;',
          "set local statement_timeout = '120s';",
          CALL_HELPER,
          plantClockSql(clock),
          seed.sql,
          `select 'SEEDED ' || translate(coalesce(json_agg(s), '[]'::json)::text, E'\\n', ' ') from contract_seed s;`,
          `select 'CONTRACT ' || translate(coalesce(json_agg(contract.call(v.q, v.claims, v.role) order by v.n), '[]'::json)::text, E'\\n', ' ') from (values\n${values.join(',\n')}\n) as v(n, q, claims, role);`,
          'rollback;',
        ].join('\n');
        const r = await db.psql(input, { args: ['-A', '-t', '-f', '-'] });
        const line = r.stdout.split('\n').find((l) => l.startsWith('CONTRACT '));
        if (r.code !== 0 || !line) {
          problems.push({ file: `e2e/fixtures/${names.at(-1)}.mjs`, what: `seeding the database from ${key} or calling its functions failed:\n${r.stderr.trim().split('\n').slice(0, 12).join('\n')}` });
          continue;
        }
        const refused = JSON.parse(r.stdout.split('\n').find((l) => l.startsWith('SEEDED '))?.slice('SEEDED '.length) ?? '[]');
        for (const s of refused) {
          const what = `the database refuses the ${s.tbl} row (${s.pk}): ${s.code} ${s.message} (left out of the database)`;
          if (seen.has(what)) continue;
          seen.add(what);
          const owner = rowOwner(names, byName, schema, s.tbl, s.pk);
          problems.push({ file: `e2e/fixtures/${owner}.mjs`, table: s.tbl, row: s.pk, difference: `the database refuses it: ${s.code} ${s.message} (left out of the database)`, what });
        }
        const answers = JSON.parse(line.slice('CONTRACT '.length));
        runs.forEach((run, i) => {
          const real = answers[i];
          const fake = askFake(fresh(), run.fn, run.args, run.who);
          const label = `rpc ${run.fn} as ${run.who.label}${Object.keys(run.args).length ? ` ${shortArgs(run.args)}` : ''}${key !== 'base' ? ` with ${names.slice(1).join(', ')}` : ''}`;
          const file = `e2e/fixtures/${run.fixture}.mjs`;
          let diffs = [];
          let nothing = null; // why two answers alike had nothing to compare
          if (real.ok && fake.ok) {
            const r = emptiness(real.result);
            const f = emptiness(fake.result);
            if (run.o.returns.type === 'void') nothing = `${run.fn} answers nothing (void)`;
            else if (r && f) nothing = r === f ? `both answer ${r}` : `the database answers ${r}, the fake ${f}`;
            // An answer on one side only leaves nothing to compare, and is a difference itself.
            else if (r || f) diffs = [`the database answers ${r ?? amount(real.result)}, the fake ${f ?? amount(fake.result)}`];
            else diffs = compareShapes(real.result, fake.result);
            if (!diffs.length) {
              counts.same += 1;
              if (nothing) counts.empty += 1;
            }
          } else if (!real.ok && !fake.ok) {
            if (real.code !== fake.code) diffs = [`the database refuses with ${real.code} (${real.message}), the fake with ${fake.code} (${fake.message})`];
            else diffs = refusalDifferences(real, fake);
            if (!diffs.length) counts.refused += 1;
          } else if (real.ok) diffs = [`the database answers ${describe(real.result)}, the fake refuses with ${fake.code} (${fake.message})`];
          else diffs = [`the database refuses with ${real.code} (${real.message}${real.hint ? `; ${real.hint}` : ''}), the fake answers ${describe(fake.result)}`];
          if (diffs.length) {
            counts.differ += 1;
            for (const d of diffs) problems.push({ file, fn: run.fn, as: run.who.label, args: run.args, with: names.slice(1), difference: d, what: `${label}: ${d}` });
          } else if (verbose) {
            log(`  ok  ${label}${real.ok ? (nothing ? ` (nothing to compare: ${nothing})` : '') : `: both refuse with ${real.code}${real.hint ? `, ${real.hint}` : ''}`}`);
          }
        });
      }
    },
    { lib: false },
  );
  log(
    `functions: ${counts.same} answers alike (${counts.empty} of them with nothing to compare: no rows or null on both sides, or void), ${counts.refused} refused alike, ${counts.differ} differ (${((Date.now() - t0) / 1000).toFixed(1)} s)`,
  );
  return problems;
}

// Two refusals with the same code: a Release C refusal (a vt: hint on either side, DESIGN 7.9) must also have the
// same sentence, hint and details, since the apps read the key from the hint and its values from the details.
// - The details are compared as the JSON they hold: PostgreSQL writes jsonb_build_object(...)::text as
//   {"count": 3} and json_build_object as {"count" : 3}, the fake {"count":3}. Details that are not JSON are
//   compared as text.
// - The sentences are compared with their apostrophes made straight: the fake writes the catalogue's sentence with
//   straight ones, a migration may write curly ones, and the apps' lookup reads both alike (raises.mjs lookup).
export function refusalDifferences(real, fake) {
  const vt = (h) => typeof h === 'string' && h.startsWith('vt:');
  if (!vt(real.hint) && !vt(fake.hint)) return [];
  const show = (v) => (v === null || v === undefined ? 'none' : JSON.stringify(v));
  const out = [];
  if (real.hint !== fake.hint) out.push(`the database refuses with the hint ${show(real.hint)}, the fake with ${show(fake.hint)}`);
  if (!sameDetails(real.details, fake.details)) out.push(`the database refuses with the details ${show(real.details)}, the fake with ${show(fake.details)}`);
  const straight = (s) => (typeof s === 'string' ? s.replace(/\u2019/g, "'") : s);
  if (straight(real.message) !== straight(fake.message)) out.push(`the database refuses with the sentence ${show(real.message)}, the fake with ${show(fake.message)}`);
  return out;
}

function sameDetails(a, b) {
  if (typeof a === 'string' && typeof b === 'string') {
    try {
      return isDeepStrictEqual(JSON.parse(a), JSON.parse(b));
    } catch {
      // not JSON on one side: as text
    }
  }
  return (a ?? null) === (b ?? null);
}

// ---------------------------------------------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------------------------------------------

// --machine-clock: how far to move this process's clock, in ms, for a time (an ISO time) or a move (+3d, -12h,
// +3d7h, +90m).
export function machineOffset(text, now = Date.now()) {
  const move = /^([+-])((?:\d+[dhm])+)$/.exec(String(text));
  if (move) {
    const unit = { d: 86_400_000, h: 3_600_000, m: 60_000 };
    const ms = [...move[2].matchAll(/(\d+)([dhm])/g)].reduce((n, [, k, u]) => n + Number(k) * unit[u], 0);
    return move[1] === '-' ? -ms : ms;
  }
  const at = /^\d{4}-\d{2}-\d{2}/.test(String(text)) ? Date.parse(text) : Number.NaN;
  if (Number.isNaN(at)) throw new Error(`--machine-clock is a time (2026-12-25T09:00:00Z) or a move (+3d, -12h, +3d7h), not ${text}`);
  return at - now;
}

// Moves Date in this process by `offset` ms, as faketime would: new Date(), Date() and Date.now() read the moved
// clock; Date with a value, Date.parse and Date.UTC are as they were. Answers a function that puts Date back.
export function moveMachineClock(offset) {
  const Real = globalThis.Date;
  function Moved(...args) {
    if (!new.target) return new Real(Real.now() + offset).toString();
    return args.length ? new Real(...args) : new Real(Real.now() + offset);
  }
  Object.setPrototypeOf(Moved, Real);
  Moved.prototype = Real.prototype;
  Moved.now = () => Real.now() + offset;
  globalThis.Date = Moved;
  return () => {
    globalThis.Date = Real;
  };
}

function parseArgs(argv) {
  const opts = { apps: [], only: null, list: false, verbose: false, machineClock: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const value = () => (a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i]);
    if (a.startsWith('--app')) opts.apps.push(value());
    else if (a.startsWith('--only')) opts.only = value();
    else if (a === '--list') opts.list = true;
    else if (a === '--verbose' || a === '-v') opts.verbose = true;
    else if (a.startsWith('--machine-clock')) opts.machineClock = machineOffset(value());
    else throw new Error(`Unknown option ${a}`);
  }
  for (const app of opts.apps) if (!APPS.includes(app)) throw new Error(`--app is coach or client, not ${app}`);
  if (opts.only && !['calls', 'functions'].includes(opts.only)) throw new Error('--only is calls or functions');
  return opts;
}

// Writes the schema file as e2e/tools/schema.mjs does: a temporary file next to it, renamed over it, so that a
// reader never sees half a file.
export function writeSchemaFile(text, out = SCHEMA_FILE) {
  const tmp = join(dirname(out), `.${process.pid}.schema.json.tmp`);
  writeFileSync(tmp, text);
  renameSync(tmp, out);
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
  writeSchemaFile(serialise(await makeSchema()));
  return loadSchema();
}

async function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  const log = (s) => console.log(s);
  if (opts.machineClock !== null) {
    moveMachineClock(opts.machineClock);
    log(`machine clock: moved by ${(opts.machineClock / 3_600_000).toFixed(1)} h, to ${new Date().toISOString()}`);
  }
  const started = Date.now();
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
    const { rest, known } = applyKnown(await checkFunctions(schema, { log, verbose: opts.verbose }));
    for (const k of known) log(`known ${k.file} ${k.what}${opts.verbose ? `\n        (${k.why})` : ''}`);
    if (known.length) log(`      ${known.length} known difference(s) between the fixtures and the database (KNOWN in e2e/tools/contract.mjs)`);
    problems.push(...rest.map((p) => ({ ...p, part: 'functions' })));
  }
  for (const p of problems) log(`FAIL  ${p.file}${p.line ? `:${p.line}` : ''} ${p.what}`);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  log(problems.length ? `Failed: ${problems.length} problem(s) (${seconds} s).` : `Passed (${seconds} s).`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
