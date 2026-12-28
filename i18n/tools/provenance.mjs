#!/usr/bin/env node
// The provenance check (docs/worldwide/DESIGN.md 12.1): every English catalogue text a package adds must come from the
// code it replaces, or be listed as a change.
//
//   node i18n/tools/provenance.mjs --base <commit> --files <path>... [--changes <file>...] [--head <commit>] [--json]
//
// The texts a package adds: each `text` in i18n/en/**/*.json (the working tree, or --head) that is new or different
// from the base commit. Each is taken apart the way DESIGN 12.1 says: arguments written as `{}`, and each plural or
// select branch taken alone (the message around it keeps a `{}` in its place; in a plural branch `#` is `{}`, or the
// number for `one` and `=N`). Rich-text tags are dropped and kept their content, `{@key}` references are replaced by
// that key's English text, and ICU quoting is undone. A text passes when every part is equal to a string or template
// literal (holes written as `{}`) in the base commit's copy of one of the --files, or when every whole variant of the
// message (one branch chosen in each plural and select) is; or when the package's english-changes file lists it, by
// key or by its `after`.
//
// A text that quotes a label by reference where it had the words typed (or the other way round, or through another key)
// has changed but its English has not: when the text at the base, its references replaced by the base's texts, equals the
// new one with today's, it is found, whether or not --files names the catalogue. Everything else in the message
// (arguments, their styles, branches, tags, spaces) must be the same.
//
// The base copies give: string literals, template literals, JSX texts and whole JSX elements read as one text
// (expressions as `{}`, so `Tap <Text>Save</Text>` gives "Tap Save"), in .ts, .tsx, .js, .jsx, .mjs and .cjs files;
// single-quoted strings in .sql files; string values in .json files; lines of any other file. Whitespace runs count as
// one space and both ends are trimmed, on both sides; nothing else is loosened (an apostrophe that changed is a
// change of English).
//
// --files takes paths and globs (`*`, `**`), relative to the repository root or to the current folder, until the
// next option. --changes defaults to the files under docs/worldwide/english-changes/ that differ from the base.
// Exit 0: every added text found or listed. Exit 1: a text neither found nor listed. Exit 2: wrong arguments.
//
// An english-changes entry whose `before` or `after` is not a string stops the run (exit 2), naming the file and the
// entry's index, instead of explaining nothing.
//
// Uses no packages besides the apps' TypeScript: Node's own modules only.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { MessageError, compileText } from '../core/message.ts';
import { changeTextProblems } from './lib/checks.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..');
const { decodeEntities } = require(path.join(REPO_ROOT, 'i18n', 'eslint', 'walk.cjs'));
const { globToRegExp } = require(path.join(REPO_ROOT, 'i18n', 'eslint', 'scope.cjs'));

const CATALOGUE_DIR = 'i18n/en';
const CHANGES_DIR = 'docs/worldwide/english-changes';
const HOLE = '{}';
const MAX_VARIANTS = 256;

let tsCache = null;
function typescript() {
  if (tsCache) return tsCache;
  for (const app of ['coach', 'client']) {
    try {
      tsCache = createRequire(path.join(REPO_ROOT, 'apps', app, 'package.json'))('typescript');
      return tsCache;
    } catch {
      // try the other app
    }
  }
  throw new Error('provenance: TypeScript not found in apps/coach/node_modules or apps/client/node_modules (run npm ci).');
}

export function normalize(s) {
  return String(s).replace(/[ \t\r\n]+/g, ' ').trim();
}

const LETTER = /\p{L}/u;

// ---------------------------------------------------------------------------------------------------------------
// Messages (the ICU subset of DESIGN 1.3)

// The message as a list of nodes: strings, { arg }, { hash }, { ref }, { tag, nodes }, { branchy, cases: [{ selector,
// nodes }] }.
export function parseMessage(src) {
  let i = 0;
  const fail = (what) => {
    throw new Error(`${what} at ${i} in ${JSON.stringify(src)}`);
  };
  const skipSpace = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };

  function nodes(inPlural, inBraces, tag) {
    const out = [];
    let buf = '';
    const flush = () => {
      if (buf) out.push(buf);
      buf = '';
    };
    while (i < src.length) {
      const c = src[i];
      if (c === "'") {
        const n = src[i + 1];
        if (n === "'") {
          buf += "'";
          i += 2;
          continue;
        }
        if (n === '{' || n === '}' || n === '<' || n === '|' || (n === '#' && inPlural)) {
          i++;
          while (i < src.length) {
            if (src[i] === "'") {
              if (src[i + 1] === "'") {
                buf += "'";
                i += 2;
                continue;
              }
              i++;
              break;
            }
            buf += src[i++];
          }
          continue;
        }
        buf += c;
        i++;
        continue;
      }
      if (c === '}') {
        if (inBraces) break;
        fail('unexpected }');
      }
      if (c === '#' && inPlural) {
        flush();
        out.push({ hash: true });
        i++;
        continue;
      }
      if (c === '<') {
        const rest = src.slice(i);
        const close = /^<\/([A-Za-z][\w-]*)\s*>/.exec(rest);
        if (close && close[1] === tag) {
          flush();
          i += close[0].length;
          return out;
        }
        const open = /^<([A-Za-z][\w-]*)\s*(\/?)>/.exec(rest);
        if (open) {
          flush();
          i += open[0].length;
          out.push({ tag: open[1], nodes: open[2] ? [] : nodes(inPlural, inBraces, open[1]) });
          continue;
        }
      }
      if (c === '{') {
        flush();
        out.push(argument(inPlural));
        continue;
      }
      buf += c;
      i++;
    }
    if (tag) fail(`unclosed <${tag}>`);
    flush();
    return out;
  }

  function argument(inPlural) {
    i++; // {
    skipSpace();
    let name = '';
    while (i < src.length && !/[\s,}]/.test(src[i])) name += src[i++];
    skipSpace();
    if (name.startsWith('@')) {
      if (src[i] !== '}') fail('bad reference');
      i++;
      return { ref: name.slice(1) };
    }
    if (src[i] === '}') {
      i++;
      return { arg: name };
    }
    if (src[i] !== ',') fail('expected , or }');
    i++;
    skipSpace();
    let type = '';
    while (i < src.length && /[A-Za-z]/.test(src[i])) type += src[i++];
    skipSpace();
    if (type === 'plural' || type === 'select' || type === 'selectordinal') {
      if (src[i] !== ',') fail(`expected , after ${type}`);
      i++;
      const cases = [];
      for (;;) {
        skipSpace();
        if (i >= src.length) fail('unclosed argument');
        if (src[i] === '}') {
          i++;
          break;
        }
        let selector = '';
        while (i < src.length && !/[\s{]/.test(src[i])) selector += src[i++];
        skipSpace();
        if (selector.startsWith('offset:')) continue;
        if (src[i] !== '{') fail(`expected { after ${selector}`);
        i++;
        const inner = nodes(type !== 'select' || inPlural, true, null);
        if (src[i] !== '}') fail('unclosed branch');
        i++;
        cases.push({ selector, plural: type !== 'select', nodes: inner });
      }
      return { branchy: type, arg: name, cases };
    }
    // number, date, time, relative: a value, whatever its style.
    let depth = 1;
    while (i < src.length && depth) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
      i++;
    }
    if (depth) fail('unclosed argument');
    return { arg: name };
  }

  const out = nodes(false, false, null);
  return out;
}

// The parts of a message to find (DESIGN 12.1): the message with each plural and select as `{}`, and each branch alone
// (recursively). Each part is a list of renderings, any of which may be found (`#` as `{}`, or as the number of a `one`
// or `=N` branch).
export function partsOf(text, resolve = () => null) {
  const parts = [];
  const render = (list, hash, seen) => {
    let s = '';
    for (const n of list) {
      if (typeof n === 'string') s += n;
      else if (n.hash) s += hash;
      else if (n.tag) s += render(n.nodes, hash, seen);
      else if (n.ref) s += referenced(n.ref, seen);
      else s += HOLE;
    }
    return s;
  };
  const referenced = (key, seen) => {
    if (seen.has(key)) throw new Error(`a cycle of references through {@${key}}`);
    const t = resolve(key);
    if (t == null) return HOLE;
    return render(parseMessage(t), HOLE, new Set([...seen, key]));
  };
  const hashes = (selector) => {
    const m = /^=(\d+)$/.exec(selector);
    if (m) return [HOLE, m[1]];
    if (selector === 'one') return [HOLE, '1'];
    return [HOLE];
  };
  const collect = (list, hashOptions) => {
    const renderings = [...new Set(hashOptions.map((h) => normalize(render(list, h, new Set()))))];
    if (renderings.some((r) => LETTER.test(r))) parts.push(renderings);
    for (const n of list) {
      if (n.tag) continue;
      if (n.branchy) for (const c of n.cases) collect(c.nodes, c.plural ? hashes(c.selector) : hashOptions);
    }
    // Branches inside tags are parts as well.
    const inTags = (l) => {
      for (const n of l) {
        if (n.tag) {
          for (const m of n.nodes) if (m.branchy) for (const c of m.cases) collect(c.nodes, c.plural ? hashes(c.selector) : hashOptions);
          inTags(n.nodes);
        }
      }
    };
    inTags(list);
  };
  collect(parseMessage(text), [HOLE]);
  return parts;
}

// Every whole variant of a message, one branch chosen in each plural and select (null when there are too many).
export function variantsOf(text, resolve = () => null) {
  // Each variant is a list of renderings (the `#` options of its plural branches).
  const expand = (list, hash, seen) => {
    let acc = [['']];
    const join = (choices) => {
      const next = [];
      for (const a of acc) for (const c of choices) next.push(a.flatMap((x) => c.map((y) => x + y)));
      if (next.length > MAX_VARIANTS) throw new RangeError('too many variants');
      acc = next;
    };
    for (const n of list) {
      if (typeof n === 'string') join([[n]]);
      else if (n.hash) join([hash]);
      else if (n.tag) join(expand(n.nodes, hash, seen));
      else if (n.ref) {
        if (seen.has(n.ref)) throw new Error(`a cycle of references through {@${n.ref}}`);
        const t = resolve(n.ref);
        join(t == null ? [[HOLE]] : expand(parseMessage(t), [HOLE], new Set([...seen, n.ref])));
      } else if (n.branchy) {
        const choices = [];
        for (const c of n.cases) {
          const h = c.plural ? (/^=(\d+)$/.test(c.selector) ? [HOLE, c.selector.slice(1)] : c.selector === 'one' ? [HOLE, '1'] : [HOLE]) : hash;
          choices.push(...expand(c.nodes, h, seen));
        }
        join(choices);
      } else join([[HOLE]]);
    }
    return acc;
  };
  try {
    return expand(parseMessage(text), [HOLE], new Set()).map((alts) => [...new Set(alts.map(normalize))]);
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Catalogues

// { fullKey: text } of one catalogue file. The file's keys are relative to `<namespace>.<area>` (its path under
// i18n/en); nested objects without `text` are read as more key segments.
export function catalogueTexts(relPath, json) {
  const prefix = relPath.replace(/^i18n\/en\//, '').replace(/\.json$/, '').split('/').join('.');
  const out = {};
  (function walk(obj, keyPrefix) {
    for (const [k, v] of Object.entries(obj || {})) {
      if (k.startsWith('$')) continue;
      const key = `${keyPrefix}.${k}`;
      if (v && typeof v === 'object' && typeof v.text === 'string') out[key] = v.text;
      else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, key);
    }
  })(json, prefix);
  return out;
}

// A key's English in the compiled form the apps run (DESIGN 1.3), its references replaced from the same catalogues, as
// one string to compare; null when it cannot be read (a syntax error, an unknown reference, a cycle).
export function resolvedEnglish(texts, key) {
  const compiled = (k, stack) => {
    if (!Object.hasOwn(texts, k)) throw new MessageError(`unknown reference {@${k}}`, 0);
    if (stack.includes(k)) throw new MessageError(`reference cycle through {@${k}}`, 0);
    return compileText(texts[k], {}, (ref) => {
      const target = compiled(ref, [...stack, k]);
      if (typeof target !== 'string') throw new MessageError(`{@${ref}} names a message with arguments or tags`, 0);
      return target;
    });
  };
  try {
    return JSON.stringify(compiled(key, []));
  } catch (e) {
    if (e instanceof MessageError) return null;
    throw e;
  }
}

// Whether a key's text changed only in how it quotes other keys: one side has a reference, and both read the same.
function onlyReferencesChanged(before, after, key) {
  if (!Object.hasOwn(before, key) || !(before[key].includes('{@') || after[key].includes('{@'))) return false;
  const was = resolvedEnglish(before, key);
  return was !== null && was === resolvedEnglish(after, key);
}

// ---------------------------------------------------------------------------------------------------------------
// Git

function git(root, args, { allowFail = false } = {}) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20 });
  } catch (e) {
    if (allowFail) return null;
    throw new Error(`git ${args.join(' ')}: ${(e.stderr || e.message || '').toString().trim()}`);
  }
}

function showAt(root, commit, file) {
  return git(root, ['show', `${commit}:${file}`], { allowFail: true });
}

function filesAt(root, commit) {
  const out = git(root, ['ls-tree', '-r', '-z', '--name-only', commit]);
  return out.split('\0').filter(Boolean);
}

function workingFiles(root, dir) {
  const out = [];
  (function walk(d) {
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, d), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) {
        if (e.name !== 'node_modules') walk(p);
      } else if (e.isFile()) out.push(p);
    }
  })(dir);
  return out.sort();
}

// The texts of every catalogue, at a commit or (commit null) in the working tree.
function cataloguesAt(root, commit) {
  const files = (commit ? filesAt(root, commit) : workingFiles(root, CATALOGUE_DIR)).filter(
    (p) => p.startsWith(`${CATALOGUE_DIR}/`) && p.endsWith('.json'),
  );
  const texts = {};
  const where = {};
  for (const f of files) {
    const raw = commit ? showAt(root, commit, f) : fs.readFileSync(path.join(root, f), 'utf8');
    if (raw == null) continue;
    let json;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      throw new Error(`${f}${commit ? ` at ${commit}` : ''}: not JSON (${e.message})`);
    }
    for (const [k, v] of Object.entries(catalogueTexts(f, json))) {
      texts[k] = v;
      where[k] = f;
    }
  }
  return { texts, where };
}

// ---------------------------------------------------------------------------------------------------------------
// Literals of the base copies

// The texts a file's source gives, normalised.
export function literalsOf(fileName, text) {
  const out = new Set();
  const add = (s) => {
    const n = normalize(s);
    if (n) out.add(n);
  };
  if (/\.(?:[cm]?[jt]sx?)$/i.test(fileName)) {
    const ts = typescript();
    const K = ts.SyntaxKind;
    const kind = /\.tsx$/i.test(fileName) ? ts.ScriptKind.TSX : /\.[cm]?ts$/i.test(fileName) ? ts.ScriptKind.TS : ts.ScriptKind.JSX;
    const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
    // A JSX element read as one text: texts as shown, string expressions as their text, other expressions as `{}`.
    const flat = (el) => {
      let s = '';
      for (const ch of el.children) {
        if (ch.kind === K.JsxText) s += decodeEntities(ch.text);
        else if (ch.kind === K.JsxExpression) {
          const e = ch.expression;
          if (!e) continue;
          if (e.kind === K.StringLiteral || e.kind === K.NoSubstitutionTemplateLiteral) s += e.text;
          else if (e.kind === K.TemplateExpression) s += templateText(e);
          else s += HOLE;
        } else if (ch.kind === K.JsxElement || ch.kind === K.JsxFragment) s += flat(ch);
        else if (ch.kind === K.JsxSelfClosingElement) s += '';
      }
      return s;
    };
    const templateText = (e) => e.head.text + e.templateSpans.map((sp) => HOLE + sp.literal.text).join('');
    (function visit(node) {
      switch (node.kind) {
        case K.StringLiteral:
        case K.NoSubstitutionTemplateLiteral:
          add(node.text);
          break;
        case K.TemplateExpression:
          add(templateText(node));
          break;
        case K.JsxText:
          add(decodeEntities(node.text));
          break;
        case K.JsxElement:
        case K.JsxFragment:
          add(flat(node));
          break;
      }
      ts.forEachChild(node, visit);
    })(sf);
  } else if (/\.sql$/i.test(fileName)) {
    const re = /'((?:[^']|'')*)'/g;
    let m;
    while ((m = re.exec(text))) add(m[1].replace(/''/g, "'"));
  } else if (/\.json$/i.test(fileName)) {
    try {
      (function walk(v) {
        if (typeof v === 'string') add(v);
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
      })(JSON.parse(text));
    } catch {
      for (const line of text.split(/\r?\n/)) add(line);
    }
  } else {
    for (const line of text.split(/\r?\n/)) add(line);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The check

// A path as the repository names it: relative to the root first (where the base commit has it, whether or not the
// working tree still does), else relative to the current folder.
function toRepoPath(root, p) {
  let abs;
  if (path.isAbsolute(p)) abs = p;
  else if (fs.existsSync(path.resolve(root, p)) || !fs.existsSync(path.resolve(p))) abs = path.resolve(root, p);
  else abs = path.resolve(p);
  return path.relative(root, abs).split(path.sep).join('/');
}

// The --files arguments as repository paths: plain paths as given, globs expanded against the base commit's files and
// the working tree's.
export function expandFiles(root, base, args) {
  const out = new Set();
  let all = null;
  for (const a of args) {
    if (!/[*?]/.test(a)) {
      out.add(toRepoPath(root, a));
      continue;
    }
    if (!all) {
      all = new Set(filesAt(root, base));
      const tracked = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { allowFail: true });
      if (tracked) for (const p of tracked.split('\0').filter(Boolean)) all.add(p);
    }
    const re = globToRegExp(toRepoPath(root, a).replace(/\?/g, '*'));
    for (const p of all) if (re.test(p)) out.add(p);
  }
  return [...out].sort();
}

function changesFiles(root, base, head) {
  const diff = head
    ? git(root, ['diff', '--name-only', '-z', base, head, '--', CHANGES_DIR], { allowFail: true })
    : git(root, ['diff', '--name-only', '-z', base, '--', CHANGES_DIR], { allowFail: true });
  const untracked = head ? null : git(root, ['ls-files', '-z', '--others', '--exclude-standard', '--', CHANGES_DIR], { allowFail: true });
  const out = new Set();
  for (const s of [diff, untracked]) if (s) for (const p of s.split('\0').filter(Boolean)) if (p.endsWith('.json')) out.add(p);
  return [...out].sort();
}

function readChanges(root, files, head) {
  const entries = [];
  for (const f of files) {
    const raw = head ? showAt(root, head, f) : fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : null;
    if (raw == null) continue;
    let json;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      throw new Error(`${f}: not JSON (${e.message})`);
    }
    if (!Array.isArray(json)) throw new Error(`${f}: an english-changes file is a list of entries (DESIGN 12.1)`);
    json.forEach((e, i) => {
      const wrong = changeTextProblems(e);
      if (wrong.length) throw new Error(`${f}[${i}]: ${wrong.join('; ')} (DESIGN 12.1)`);
      entries.push({ ...e, file: f });
    });
  }
  return entries;
}

// Runs the check. Returns { added, missing: [{ key, file, text, parts }], listed, found, files, changes }.
export function check({ root = REPO_ROOT, base, head = null, files = [], changes = null }) {
  if (!base) throw new Error('--base <commit> is required');
  git(root, ['rev-parse', '--verify', `${base}^{commit}`]);
  if (head) git(root, ['rev-parse', '--verify', `${head}^{commit}`]);

  const before = cataloguesAt(root, base);
  const after = cataloguesAt(root, head);
  const resolve = (key) => (Object.prototype.hasOwnProperty.call(after.texts, key) ? after.texts[key] : null);

  const added = Object.keys(after.texts)
    .filter((k) => before.texts[k] !== after.texts[k])
    .sort();

  const paths = expandFiles(root, base, files);
  const literals = new Set();
  for (const p of paths) {
    const src = showAt(root, base, p);
    if (src == null) continue; // a file the base does not have gives nothing
    for (const s of literalsOf(p, src)) literals.add(s);
  }

  const changeFiles = changes ? changes.map((c) => toRepoPath(root, c)) : changesFiles(root, base, head);
  const entries = readChanges(root, changeFiles, changes ? null : head);
  const listedKeys = new Set(entries.map((e) => e.key).filter((k) => typeof k === 'string'));
  const listedTexts = new Set();
  for (const e of entries) {
    if (e.after === undefined) continue; // a `pixels` or `blank` entry without its texts
    listedTexts.add(normalize(e.after));
    try {
      for (const part of partsOf(e.after, resolve)) for (const r of part) listedTexts.add(r);
      for (const v of variantsOf(e.after, resolve) || []) for (const r of v) listedTexts.add(r);
    } catch {
      // an `after` that is not a message is matched as written
    }
  }

  const missing = [];
  let listed = 0;
  let found = 0;
  for (const key of added) {
    const text = after.texts[key];
    if (listedKeys.has(key) || listedTexts.has(normalize(text))) {
      listed++;
      continue;
    }
    if (onlyReferencesChanged(before.texts, after.texts, key)) {
      found++;
      continue;
    }
    let parts;
    let variants;
    try {
      parts = partsOf(text, resolve);
      variants = variantsOf(text, resolve);
    } catch (e) {
      missing.push({ key, file: after.where[key], text, parts: [], error: e.message });
      continue;
    }
    const known = (r) => literals.has(r) || listedTexts.has(r);
    const partsLeft = parts.filter((renderings) => !renderings.some(known));
    const variantsOk = variants && variants.every((renderings) => !renderings.some((r) => LETTER.test(r)) || renderings.some(known));
    if (!partsLeft.length || variantsOk) {
      found++;
      continue;
    }
    missing.push({ key, file: after.where[key], text, parts: partsLeft.map((r) => r[0]) });
  }
  return { added: added.length, found, listed, missing, files: paths, changes: changeFiles };
}

// ---------------------------------------------------------------------------------------------------------------
// The command

const HELP = `node i18n/tools/provenance.mjs --base <commit> --files <path or glob>... [--changes <file>...] [--head <commit>]
  [--root <dir>] [--json]`;

function parseArgs(argv) {
  const opts = { base: null, head: null, files: [], changes: null, root: REPO_ROOT, json: false, help: false };
  let list = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) list = null;
    const value = () => {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--base') opts.base = value();
    else if (a === '--head') opts.head = value();
    else if (a === '--root') opts.root = path.resolve(value());
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--files') list = opts.files;
    else if (a === '--changes') list = opts.changes = opts.changes || [];
    else if (a.startsWith('--')) throw new Error(`unknown argument: ${a}`);
    else if (list) list.push(...a.split(',').map((s) => s.trim()).filter(Boolean));
    else throw new Error(`unexpected argument: ${a}`);
  }
  return opts;
}

export function main(argv = process.argv.slice(2), out = console.log, err = console.error) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    err(`provenance: ${e.message}\n${HELP}`);
    return 2;
  }
  if (opts.help) {
    out(HELP);
    return 0;
  }
  if (!opts.base || !opts.files.length) {
    err(`provenance: --base and --files are required\n${HELP}`);
    return 2;
  }
  let r;
  try {
    r = check(opts);
  } catch (e) {
    err(`provenance: ${e.message}`);
    return 2;
  }
  if (opts.json) out(JSON.stringify(r, null, 2));
  else {
    for (const m of r.missing) {
      const detail = m.error ? `cannot read the message: ${m.error}` : `not found: ${m.parts.map((p) => JSON.stringify(p)).join(', ')}`;
      err(`provenance: ${m.key} (${m.file}) ${JSON.stringify(m.text)}: ${detail}`);
    }
    const summary = `${r.added} added or changed text(s): ${r.found} found in the base copies of ${r.files.length} file(s), ${r.listed} listed in ${r.changes.length ? r.changes.join(', ') : 'no english-changes file'}, ${r.missing.length} neither`;
    (r.missing.length ? err : out)(`provenance: ${summary}`);
    if (r.missing.length) err('provenance: take the text from the code word for word, or list the change in the package\'s english-changes file (DESIGN 12.1).');
  }
  return r.missing.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main();
}
