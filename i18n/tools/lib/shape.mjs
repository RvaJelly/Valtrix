// What a translation may change against its English (DESIGN 1.9, 13.3), shared by the build (which falls back to
// English for a translation that breaks these) and the checks (which report them).

import { argType, describe } from '../../core/message.ts';

const SHOWN = new Set(['text', 'number', 'date', 'time', 'relative', 'pound']);

function setOf(list) {
  return [...new Set(list)].sort();
}

function sameSet(a, b) {
  const x = setOf(a);
  const y = setOf(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

// Every time range in a message, as [start, end] argument names.
function ranges(nodes, out = []) {
  for (const n of nodes) {
    if (n.type === 'timeRange') out.push([n.name, n.end]);
    if (n.type === 'plural' || n.type === 'select') for (const k of Object.keys(n.cases)) ranges(n.cases[k], out);
    if (n.type === 'tag') ranges(n.children, out);
  }
  return out;
}

// Problems that make a translation unusable: the build shows English instead. Each is { code, message }.
// Codes: args, tags, refs, code-bare.
export function structuralProblems(enNodes, trNodes, kinds = {}) {
  const out = [];
  const en = describe(enNodes);
  const tr = describe(trNodes);
  if (!sameSet(en.refs, tr.refs)) {
    out.push({ code: 'refs', message: `references differ from English: ${setOf(tr.refs).join(', ') || 'none'} instead of ${setOf(en.refs).join(', ') || 'none'}` });
  }
  if (!sameSet(en.tags, tr.tags)) {
    out.push({ code: 'tags', message: `tags differ from English: ${setOf(tr.tags).map((t) => `<${t}>`).join(' ') || 'none'} instead of ${setOf(en.tags).map((t) => `<${t}>`).join(' ') || 'none'}` });
  }
  for (const [name, uses] of tr.args) {
    const k = kinds[name];
    if (!en.args.has(name) && k === undefined) {
      out.push({ code: 'args', message: `argument {${name}} is not in the English` });
      continue;
    }
    const tt = argType(uses);
    if (tt === 'mixed') {
      out.push({ code: 'args', message: `argument {${name}} is used in two ways` });
      continue;
    }
    if (k && typeof k === 'object') {
      if (uses.some((u) => u.kind === 'text')) out.push({ code: 'code-bare', message: `code argument {${name}} is shown as it is; it may only choose a select branch` });
      else if (tt !== 'select') out.push({ code: 'args', message: `code argument {${name}} is used as a ${tt}` });
      for (const u of uses) {
        if (u.kind === 'select') {
          for (const c of u.cases) {
            if (c !== 'other' && !k.code.includes(c)) out.push({ code: 'args', message: `select on {${name}} has case "${c}", not one of its codes` });
          }
        }
      }
      continue;
    }
    const enUses = en.args.get(name);
    if (!enUses) continue;
    const et = argType(enUses);
    if (et === 'mixed') continue;
    if (et !== tt) out.push({ code: 'args', message: `argument {${name}} is a ${et} in English and a ${tt} here` });
  }
  // {to, timeRange, from} against an English {from, timeRange, to} would show the end first: "11:00–10:00".
  const enRanges = ranges(enNodes);
  for (const [start, end] of new Map(ranges(trNodes).map((r) => [r.join(' '), r])).values()) {
    const has = (a, b) => enRanges.some((r) => r[0] === a && r[1] === b);
    if (has(end, start) && !has(start, end)) out.push({ code: 'args', message: `the ends of the time range are swapped: {${start}, timeRange, ${end}} instead of {${end}, timeRange, ${start}}` });
  }
  for (const [name, uses] of en.args) {
    const shownEn = uses.some((u) => SHOWN.has(u.kind));
    if (!shownEn) continue;
    const trUses = tr.args.get(name) || [];
    if (!trUses.some((u) => SHOWN.has(u.kind))) out.push({ code: 'args', message: `argument {${name}} is missing` });
  }
  return out;
}

// Select cases the English has that the translation lacks (DESIGN 1.9, 13.3).
export function missingSelectCases(enNodes, trNodes) {
  const want = new Map();
  const have = new Map();
  const collect = (nodes, map) => {
    for (const n of nodes) {
      if (n.type === 'select') {
        const s = map.get(n.name) || new Set();
        for (const k of Object.keys(n.cases)) s.add(k);
        map.set(n.name, s);
      }
      if (n.type === 'plural' || n.type === 'select') for (const k of Object.keys(n.cases)) collect(n.cases[k], map);
      if (n.type === 'tag') collect(n.children, map);
    }
  };
  collect(enNodes, want);
  collect(trNodes, have);
  const out = [];
  for (const [name, cases] of want) {
    const got = have.get(name) || new Set();
    for (const c of cases) if (!got.has(c)) out.push(`select on {${name}} lacks the case "${c}" the English has`);
  }
  return out;
}

// Every plural in a message: { name, cases: {key: nodes} }.
export function plurals(nodes, out = []) {
  for (const n of nodes) {
    if (n.type === 'plural') out.push(n);
    if (n.type === 'plural' || n.type === 'select') for (const k of Object.keys(n.cases)) plurals(n.cases[k], out);
    if (n.type === 'tag') plurals(n.children, out);
  }
  return out;
}

// Whether nodes show the plural's number: a `#` of that plural (the parser names each `#` after its innermost
// plural's argument) or the argument itself as a number or text.
export function showsCount(nodes, name) {
  for (const n of nodes) {
    if ((n.type === 'pound' || n.type === 'arg' || n.type === 'number') && n.name === name) return true;
    if (n.type === 'plural' || n.type === 'select') {
      for (const k of Object.keys(n.cases)) if (showsCount(n.cases[k], name)) return true;
    }
    if (n.type === 'tag' && showsCount(n.children, name)) return true;
  }
  return false;
}
