// Compiling catalogues per language (DESIGN 1.3, 1.11): references resolved in the same language, a missing,
// stale or broken translation replaced by English and counted.

import { MessageError, compile, parse, resolveRefs } from '../../core/message.ts';
import { structuralProblems } from './shape.mjs';
import { textHash } from './util.mjs';

export class Compiler {
  // en: Map key -> English entry; tr: Map locale -> Map key -> translation.
  constructor(en, tr) {
    this.en = en;
    this.tr = tr;
    this.nodes = new Map(); // `${locale}|${key}` -> { nodes } | { error }
    this.done = new Map(); // `${locale}|${key}` -> result
  }

  // The English message's parsed nodes, or { error }.
  englishNodes(key) {
    return this.parsed('en', key, this.en.get(key).text);
  }

  parsed(locale, key, text) {
    const id = locale + '|' + key;
    let p = this.nodes.get(id);
    if (!p) {
      try {
        p = { nodes: parse(text) };
      } catch (e) {
        if (!(e instanceof MessageError)) throw e;
        p = { error: e };
      }
      this.nodes.set(id, p);
    }
    return p;
  }

  // Where a language's text for a key comes from: { state: 'ok' | 'missing' | 'stale' | 'broken' | 'english',
  // entry, nodes, problems }. 'english' means the language is English or the key is never translated.
  source(locale, key) {
    const e = this.en.get(key);
    if (!e) throw new Error(`unknown key ${key}`);
    if (locale === 'en' || e.translate === false) return { state: 'english' };
    const t = this.tr.get(locale)?.get(key);
    if (!t) return { state: 'missing' };
    if (t.h !== textHash(e.text)) return { state: 'stale', entry: t };
    if (t.t.trim() === '') return { state: 'broken', entry: t, problems: [{ code: 'empty', message: 'the translation is empty' }] };
    const p = this.parsed(locale, key, t.t);
    if (p.error) return { state: 'broken', entry: t, problems: [{ code: 'parse', message: `does not parse: ${p.error.message} (at ${p.error.offset})` }] };
    const en = this.englishNodes(key);
    if (en.error) return { state: 'broken', entry: t, problems: [{ code: 'parse', message: 'the English does not parse' }] };
    const problems = structuralProblems(en.nodes, p.nodes, e.args || {});
    if (problems.length) return { state: 'broken', entry: t, nodes: p.nodes, problems };
    return { state: 'ok', entry: t, nodes: p.nodes };
  }

  // { compiled, from: 'tr' | 'en', state, error? }. Throws nothing: an English message that cannot compile gives
  // { error } and the key's own text as a plain string.
  compiled(locale, key, stack = []) {
    const id = locale + '|' + key;
    const hit = this.done.get(id);
    if (hit) return hit;
    if (stack.includes(id)) {
      return { error: new MessageError(`reference cycle: ${[...stack, id].map((s) => s.split('|')[1]).join(' → ')}`, 0) };
    }
    const e = this.en.get(key);
    const src = this.source(locale, key);
    let res = null;
    if (src.state === 'ok') {
      res = this.build(locale, key, src.nodes, e, [...stack, id]);
      if (res.error) res = { ...this.english(locale, key, e, [...stack, id]), state: 'broken', trError: res.error };
      else res = { ...res, from: 'tr', state: 'ok' };
    }
    if (!res) res = { ...this.english(locale, key, e, [...stack, id]), state: src.state };
    this.done.set(id, res);
    return res;
  }

  english(locale, key, e, stack) {
    const p = this.englishNodes(key);
    if (p.error) return { compiled: e.text, from: 'en', error: p.error };
    // An English message inside another language resolves its references in that language.
    const r = this.build(locale, key, p.nodes, e, stack);
    return { compiled: r.compiled ?? e.text, from: 'en', error: r.error };
  }

  build(locale, key, nodes, e, stack) {
    try {
      const resolved = resolveRefs(nodes, (ref, at) => {
        if (!this.en.has(ref)) throw new MessageError(`unknown reference {@${ref}}`, at);
        const target = this.compiled(locale, ref, stack);
        if (target.error && !target.trError) throw new MessageError(`reference {@${ref}}: ${target.error.message}`, at);
        if (typeof target.compiled !== 'string') throw new MessageError(`reference {@${ref}} names a message with arguments or tags`, at);
        return target.compiled;
      });
      return { compiled: compile(resolved, e.args || {}) };
    } catch (err) {
      if (!(err instanceof MessageError)) throw err;
      return { error: err };
    }
  }

  // Compiles a key list for a language: { messages: Compiled[], counts: { missing, stale, broken }, keys: {state} }.
  language(locale, keys) {
    const messages = [];
    const missing = [];
    const stale = [];
    const broken = [];
    const errors = [];
    for (const key of keys) {
      const r = this.compiled(locale, key);
      messages.push(r.compiled);
      if (r.state === 'missing') missing.push(key);
      if (r.state === 'stale') stale.push(key);
      if (r.state === 'broken') broken.push(key);
      if (r.error && r.from === 'en') errors.push({ key, error: r.error });
    }
    return { messages, missing, stale, broken, errors };
  }
}
