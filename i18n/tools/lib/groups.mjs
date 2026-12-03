// Review groups (DESIGN 13.4, 14; PLAN FZ-lock): i18n/groups.json splits the English catalogues into groups of 300
// to 800 messages made of whole catalogue files, the same groups for every language. A distinct English text counts
// in the group of its first occurrence (later copies are filled from translation memory, DESIGN 13.4).
//
//   { "groups": [ { "id": "g1", "files": ["coach/settings.json", ...], "messages": 512 }, ... ] }
//
// Files are given from i18n/en/, so a group's translations are the same paths under i18n/tr/<locale>/.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NAMESPACES } from './catalog.mjs';

export const GROUP_MIN = 300;
export const GROUP_MAX = 800;
const GROUP_TARGET = 550;

// English catalogue files (from i18n/en/) in namespace order, then area order, each with its keys.
export function englishFiles(en) {
  const files = new Map();
  for (const e of en.values()) {
    const f = e.file.slice('i18n/en/'.length);
    if (!files.has(f)) files.set(f, { file: f, ns: e.ns, area: e.area, keys: [] });
    files.get(f).keys.push(e.key);
  }
  return [...files.values()].sort((a, b) => NAMESPACES.indexOf(a.ns) - NAMESPACES.indexOf(b.ns) || (a.area < b.area ? -1 : a.area > b.area ? 1 : 0));
}

// Proposes groups: files in order, a group closed once it holds GROUP_TARGET messages or the next file would take it
// over GROUP_MAX (when it already holds GROUP_MIN); a last group under GROUP_MIN joins the one before when they fit.
export function makeGroups(en) {
  const seen = new Set();
  const groups = [];
  let cur = null;
  for (const f of englishFiles(en)) {
    let n = 0;
    for (const k of f.keys) {
      const e = en.get(k);
      if (e.translate === false || seen.has(e.text)) continue;
      seen.add(e.text);
      n++;
    }
    if (cur && (cur.messages >= GROUP_TARGET || (cur.messages >= GROUP_MIN && cur.messages + n > GROUP_MAX))) cur = null;
    if (!cur) {
      cur = { id: `g${groups.length + 1}`, files: [], messages: 0 };
      groups.push(cur);
    }
    cur.files.push(f.file);
    cur.messages += n;
  }
  if (groups.length > 1) {
    const last = groups[groups.length - 1];
    const before = groups[groups.length - 2];
    if (last.messages < GROUP_MIN && before.messages + last.messages <= GROUP_MAX) {
      before.files.push(...last.files);
      before.messages += last.messages;
      groups.pop();
    }
  }
  return groups;
}

export function readGroups(i18nDir) {
  const path = join(i18nDir, 'groups.json');
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8'));
}

// Problems with groups.json against the English catalogues: every file in exactly one group, ids g1..gN.
export function groupProblems(groups, en) {
  const out = [];
  if (!groups || !Array.isArray(groups.groups)) return ['groups.json is { "groups": [ { "id", "files", "messages" } ] }'];
  const where = new Map();
  groups.groups.forEach((g, i) => {
    if (!g || g.id !== `g${i + 1}`) out.push(`group ${i + 1} must have the id "g${i + 1}"`);
    if (!g || !Array.isArray(g.files) || g.files.length === 0) {
      out.push(`group ${g?.id ?? i + 1} has no files`);
      return;
    }
    for (const f of g.files) {
      if (where.has(f)) out.push(`${f} is in both ${where.get(f)} and ${g.id}`);
      where.set(f, g.id);
    }
  });
  const files = new Set(englishFiles(en).map((f) => f.file));
  for (const f of files) if (!where.has(f)) out.push(`i18n/en/${f} is in no group`);
  for (const f of where.keys()) if (!files.has(f)) out.push(`${where.get(f)} lists ${f}, which is not an English catalogue`);
  return out;
}

// "3", "g3" or "G3" -> "g3".
export function groupId(n) {
  const m = /^[gG]?([1-9][0-9]*)$/.exec(String(n).trim());
  return m ? `g${m[1]}` : null;
}

// The keys of one group.
export function groupKeys(groups, id, en) {
  const g = groups?.groups?.find((x) => x.id === id);
  if (!g) return null;
  const files = new Set(g.files);
  const keys = new Set();
  for (const e of en.values()) if (files.has(e.file.slice('i18n/en/'.length))) keys.add(e.key);
  return keys;
}
