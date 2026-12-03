#!/usr/bin/env node
// The counting scanner (docs/worldwide/DESIGN.md 10.3).
//
// Parses every file in scope (i18n/eslint/scope.cjs) with the apps' own TypeScript (apps/coach/node_modules/typescript)
// and counts, per file and per rule, what each of the six voltrix rules flags, through the same walk the ESLint rules
// use (i18n/eslint/walk.cjs), plus every `i18n-ignore` comment and every eslint-disable comment that names a voltrix/
// rule (or no rule, which silences them all). The counts live in i18n/literals-baseline.json.
//
//   node i18n/tools/literals.mjs                 the totals, and the files with the most findings
//   node i18n/tools/literals.mjs --check         fails when a count rose or a new file has counts
//   node i18n/tools/literals.mjs --check --zero  also fails on any count other than i18n-ignore (the freeze, DESIGN 14)
//   node i18n/tools/literals.mjs --write         the conductor, at a train merge, after --check: lowers counts only
//   node i18n/tools/literals.mjs --init          writes the first baseline; refuses when one exists
//   node i18n/tools/literals.mjs --file <path>   every finding in that file (repeatable); exits 1 when there is one;
//                                               with --json, one JSON document for all the files
//   node i18n/tools/literals.mjs --keys          the catalogue keys the code names, as JSON (for i18n/tools/check.mjs)
//   node i18n/tools/literals.mjs --json          the counts per file, as JSON
//   --root <dir> and --baseline <path> point at another tree or baseline (the tests use them).
//
// The scanner counts a finding also where an eslint-disable comment silences it in ESLint: the comment is counted
// as well, so a disable can never lower a count.
//
// An i18n-ignore comment marks text that is not language (PLAN extraction step 5) on a line that was counted as
// literal text before, so in one file the i18n-ignore count may rise when no-literal-text falls at least as much:
// the sum of the two may not rise. Every other count may only fall.
//
// Uses no packages besides the apps' TypeScript: Node's own modules only.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..');
const walker = require(path.join(REPO_ROOT, 'i18n', 'eslint', 'walk.cjs'));
const scope = require(path.join(REPO_ROOT, 'i18n', 'eslint', 'scope.cjs'));

export const { RULES, COUNTED } = walker;
export const BASELINE_PATH = path.join(REPO_ROOT, 'i18n', 'literals-baseline.json');
const IGNORE = 'i18n-ignore';
const DISABLE = 'eslint-disable';
const ABOUT =
  'Counts per file in scope of the six voltrix rules, i18n-ignore comments and eslint-disable comments that name a ' +
  'voltrix rule (docs/worldwide/DESIGN.md 10.3). Written by i18n/tools/literals.mjs: --init once (F1c), then --write ' +
  'by the conductor at train merges, which only lowers counts. Packages never edit this file.';

let tsCache = null;
export function typescript() {
  if (tsCache) return tsCache;
  for (const app of ['coach', 'client']) {
    try {
      tsCache = createRequire(path.join(REPO_ROOT, 'apps', app, 'package.json'))('typescript');
      return tsCache;
    } catch {
      // try the other app
    }
  }
  throw new Error('literals: TypeScript not found in apps/coach/node_modules or apps/client/node_modules (run npm ci).');
}

// ---------------------------------------------------------------------------------------------------------------
// Scanning

// One file's walk: findings, ignores, disables and keys, with counts. ESLint drops a byte order mark before the rules
// see the text, so the scanner does too: offsets and lines are the same in both.
export function scanText(fileName, text) {
  const ts = typescript();
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const sf = walker.parse(ts, fileName, clean);
  const result = walker.walk(ts, sf, { explain: true });
  const at = (pos) => {
    const lc = sf.getLineAndCharacterOfPosition(pos);
    return { line: lc.line + 1, column: lc.character + 1 };
  };
  return {
    counts: walker.count(result),
    findings: result.findings.map((f) => ({ ...f, ...at(f.start), excerpt: clean.slice(f.start, f.end) })),
    ignores: result.ignores.map((i) => ({ line: i.line + 1, reason: i.reason })),
    disables: result.disables.map((d) => ({ ...at(d.start), rules: d.rules })),
    keys: result.keys.map((k) => ({ key: k.key, line: at(k.pos).line, ...(k.dynamic ? { dynamic: true } : {}) })),
    ltrOnly: result.ltrOnly,
  };
}

export function scanFile(root, repoPath) {
  return scanText(repoPath, fs.readFileSync(path.join(root, repoPath), 'utf8'));
}

// Only the counts above zero, in the order of COUNTED.
function nonZero(counts) {
  const out = {};
  for (const k of COUNTED) if (counts[k]) out[k] = counts[k];
  return out;
}

// Every file in scope under `root`: { files: { path: counts above zero }, ignores: { path: [{ line, reason }] },
// scanned: number of files }.
export function scanTree(root = REPO_ROOT) {
  const list = scope.list(root);
  const files = {};
  const ignores = {};
  for (const p of list) {
    const r = scanFile(root, p);
    const c = nonZero(r.counts);
    if (Object.keys(c).length) files[p] = c;
    if (r.ignores.length) ignores[p] = r.ignores;
  }
  return { files, ignores, scanned: list.length };
}

export function totals(files) {
  const out = {};
  for (const k of COUNTED) out[k] = 0;
  for (const c of Object.values(files)) for (const k of COUNTED) out[k] += c[k] || 0;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Comparing with the baseline

// The problems of `current` against `baseline` (both { path: counts }): a count that rose, a new file with counts. An
// i18n-ignore count may rise while no-literal-text + i18n-ignore does not (see the head of this file).
export function compare(baseline, current) {
  const problems = [];
  for (const file of Object.keys(current).sort()) {
    const now = current[file];
    const was = baseline[file];
    if (!was) {
      // DESIGN 10.3: a new file may have no count at all, i18n-ignore included. An i18n-ignore takes the place of a
      // counted literal; a new file has none, so it would be the one place an ignore could come on top.
      const counted = COUNTED.filter((k) => now[k]);
      const what = counted.map((k) => `${k} ${now[k]}`).join(', ');
      const hint = counted.every((k) => k === IGNORE)
        ? '; a new file may not carry i18n-ignore lines (DESIGN 10.3): keep the line in the file it came from'
        : '';
      problems.push({ file, kind: 'new', message: `${file}: a file the baseline does not list has counts (${what})${hint}` });
      continue;
    }
    for (const k of COUNTED) {
      const a = was[k] || 0;
      const b = now[k] || 0;
      if (b <= a) continue;
      if (k === IGNORE) {
        const before = a + (was['no-literal-text'] || 0);
        const after = b + (now['no-literal-text'] || 0);
        if (after <= before) continue;
        problems.push({
          file,
          kind: 'rose',
          rule: k,
          from: a,
          to: b,
          message: `${file}: i18n-ignore ${a} -> ${b} without as many fewer no-literal-text findings (${before} -> ${after} together)`,
        });
        continue;
      }
      problems.push({ file, kind: 'rose', rule: k, from: a, to: b, message: `${file}: ${k} ${a} -> ${b}` });
    }
  }
  return problems;
}

// With --zero: every count other than i18n-ignore must be 0 (the freeze, PLAN FZ-lock).
export function nonZeroProblems(current) {
  const problems = [];
  for (const file of Object.keys(current).sort()) {
    for (const k of COUNTED) {
      if (k === IGNORE || !current[file][k]) continue;
      problems.push({ file, kind: 'zero', rule: k, message: `${file}: ${k} ${current[file][k]} (must be 0)` });
    }
  }
  return problems;
}

// What --write writes: the current counts, which compare() found nowhere above the baseline. Files gone, or at zero,
// are dropped.
export function baselineDocument(scan) {
  const files = {};
  for (const p of Object.keys(scan.files).sort()) files[p] = scan.files[p];
  const ignores = {};
  for (const p of Object.keys(scan.ignores).sort()) ignores[p] = scan.ignores[p];
  return { about: ABOUT, rules: COUNTED, totals: totals(files), files, ignores };
}

export function readBaseline(file = BASELINE_PATH) {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!doc || typeof doc !== 'object' || !doc.files || typeof doc.files !== 'object') {
    throw new Error(`${file}: not a literals baseline (no "files")`);
  }
  return doc;
}

export function writeBaseline(doc, file = BASELINE_PATH) {
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n');
}

// ---------------------------------------------------------------------------------------------------------------
// The command

function parseArgs(argv) {
  const opts = { mode: 'summary', files: [], zero: false, root: REPO_ROOT, baseline: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--check') opts.mode = 'check';
    else if (a === '--write') opts.mode = 'write';
    else if (a === '--init') opts.mode = 'init';
    else if (a === '--keys') opts.mode = 'keys';
    else if (a === '--json') opts.json = true;
    else if (a === '--zero') opts.zero = true;
    else if (a === '--file') {
      opts.mode = 'file';
      opts.files.push(value());
    } else if (a === '--root') opts.root = path.resolve(value());
    else if (a === '--baseline') opts.baseline = path.resolve(value());
    else if (a === '--help' || a === '-h') opts.mode = 'help';
    else throw new Error(`unknown argument: ${a}`);
  }
  if (!opts.baseline) opts.baseline = path.join(opts.root, 'i18n', 'literals-baseline.json');
  return opts;
}

const HELP = `node i18n/tools/literals.mjs [--check [--zero] | --write | --init | --file <path>... | --keys | --json]
  [--root <dir>] [--baseline <path>]`;

// The repository path of a --file argument: relative to the root, or to the current folder.
function repoPathOf(root, arg) {
  const candidates = [path.resolve(root, arg), path.resolve(arg)];
  for (const abs of candidates) {
    if (fs.existsSync(abs)) return path.relative(root, abs).split(path.sep).join('/');
  }
  return null;
}

function fmtCounts(c) {
  return COUNTED.filter((k) => c[k]).map((k) => `${k} ${c[k]}`).join(', ') || 'none';
}

export function main(argv = process.argv.slice(2), out = console.log, err = console.error) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    err(`literals: ${e.message}\n${HELP}`);
    return 2;
  }
  if (opts.mode === 'help') {
    out(HELP);
    return 0;
  }

  if (opts.mode === 'file') {
    // With --json, one document for all the files: { found, files: [{ file, inScope, found, counts, findings, ... }] }.
    let found = 0;
    const docs = [];
    for (const arg of opts.files) {
      const rel = repoPathOf(opts.root, arg);
      if (!rel) {
        err(`literals: ${arg}: no such file`);
        return 2;
      }
      if (!scope.inScope(rel)) {
        if (opts.json) docs.push({ file: rel, inScope: false, found: 0 });
        else out(`${rel}: not in scope (i18n/eslint/scope.cjs), 0`);
        continue;
      }
      const r = scanFile(opts.root, rel);
      const n = r.findings.length + r.disables.length;
      found += n;
      if (opts.json) {
        docs.push({ file: rel, inScope: true, found: n, ...r });
        continue;
      }
      for (const f of r.findings) {
        const excerpt = f.excerpt.replace(/\s+/g, ' ').slice(0, 80);
        out(`${rel}:${f.line}:${f.column}  ${f.rule}  ${excerpt}${f.why ? `  (${f.why})` : ''}`);
      }
      for (const i of r.ignores) out(`${rel}:${i.line}  i18n-ignore: ${i.reason}`);
      for (const d of r.disables) out(`${rel}:${d.line}:${d.column}  eslint-disable ${d.rules.join(', ') || '(every rule)'}`);
      out(`${rel}: ${n} (${fmtCounts(r.counts)})`);
    }
    if (opts.json) out(JSON.stringify({ found, files: docs }, null, 2));
    return found ? 1 : 0;
  }

  const started = Date.now();
  const scan = scanTree(opts.root);

  if (opts.mode === 'keys') {
    const keys = [];
    for (const p of scope.list(opts.root)) for (const k of scanFile(opts.root, p).keys) keys.push({ ...k, file: p });
    out(JSON.stringify({ keys }, null, 2));
    return 0;
  }

  if (opts.mode === 'summary') {
    const t = totals(scan.files);
    if (opts.json) {
      out(JSON.stringify({ scanned: scan.scanned, totals: t, files: scan.files }, null, 2));
      return 0;
    }
    out(`${scan.scanned} files in scope, ${Object.keys(scan.files).length} with counts (${Date.now() - started} ms)`);
    for (const k of COUNTED) out(`  ${k.padEnd(18)} ${t[k]}`);
    return 0;
  }

  if (opts.mode === 'init') {
    if (fs.existsSync(opts.baseline)) {
      err(`literals: ${path.relative(process.cwd(), opts.baseline)} exists; --init writes only the first baseline (use --write)`);
      return 1;
    }
    writeBaseline(baselineDocument(scan), opts.baseline);
    out(`literals: wrote ${path.relative(process.cwd(), opts.baseline)}: ${Object.keys(scan.files).length} files, ${fmtCounts(totals(scan.files))}`);
    return 0;
  }

  let base;
  try {
    base = readBaseline(opts.baseline);
  } catch (e) {
    err(`literals: ${e.code === 'ENOENT' ? `${opts.baseline}: no baseline (the first one is written with --init)` : e.message}`);
    return 1;
  }
  const problems = compare(base.files, scan.files);
  if (opts.mode === 'check' && opts.zero) problems.push(...nonZeroProblems(scan.files));

  if (opts.mode === 'check') {
    if (problems.length) {
      for (const p of problems) err(`literals: ${p.message}`);
      err(`literals: --check failed: ${problems.length} problem(s). Fix the code; packages never edit the baseline.`);
      return 1;
    }
    out(`literals: --check passed: ${scan.scanned} files in scope, no count above the baseline (${fmtCounts(totals(scan.files))}; ${Date.now() - started} ms)`);
    return 0;
  }

  // --write
  if (problems.length) {
    for (const p of problems) err(`literals: ${p.message}`);
    err('literals: --write refused: it only lowers counts and never adds a file with counts.');
    return 1;
  }
  const doc = baselineDocument(scan);
  writeBaseline(doc, opts.baseline);
  const before = totals(base.files);
  const after = doc.totals;
  const lowered = COUNTED.filter((k) => before[k] !== after[k]).map((k) => `${k} ${before[k]} -> ${after[k]}`);
  out(`literals: wrote ${path.relative(process.cwd(), opts.baseline)}${lowered.length ? `: ${lowered.join(', ')}` : ' (no change in the totals)'}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main();
}
