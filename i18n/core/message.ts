// The message parser and compiler (DESIGN 1.3). Used by the tools and the tests only: the apps and the functions
// never parse, they interpret the compiled form with render.ts.
//
// The syntax is a subset of ICU MessageFormat:
//   {name}                                   a text, name or ltr argument (its kind comes from the catalogue's `args`)
//   {n, number} {n, number, integer|percent|compact}
//   {d, date, <named style>} {d, date}       (medium)
//   {d, time, short} {d, time}
//   {from, timeRange, to}                    from one time to another, as CLDR writes the interval (both are dates)
//   {when, relative}
//   {count, plural, =0 {...} one {...} other {...}}   `#` inside is the formatted number; `other` required
//   {kind, select, a {...} other {...}}      `other` required
//   <tag>...</tag>                           rich text
//   {@some.key}                              a reference, replaced at build time by that key's text
// Refused: selectordinal, offset, choice, free date and number patterns, skeletons, self-closing tags, HTML.
// Quoting is ICU's "double optional": an apostrophe before `{`, `}`, `<` (and `#` inside a plural) starts quoted
// text that runs to the next lone apostrophe, `''` is one apostrophe, any other apostrophe is literal.

import type { Category, Compiled, DateStyle, NumberStyle, Part } from './types.ts';

export type ArgKind = 'text' | 'name' | 'ltr' | 'compact' | { code: string[] };

export type Node =
  | { type: 'text'; value: string }
  | { type: 'arg'; name: string; at: number }
  | { type: 'number'; name: string; style: NumberStyle; at: number }
  | { type: 'date'; name: string; style: DateStyle; at: number }
  | { type: 'time'; name: string; style: 'short'; at: number }
  | { type: 'timeRange'; name: string; end: string; at: number }
  | { type: 'relative'; name: string; at: number }
  | { type: 'plural'; name: string; cases: Record<string, Node[]>; at: number }
  | { type: 'select'; name: string; cases: Record<string, Node[]>; at: number }
  | { type: 'pound'; name: string; at: number }
  | { type: 'tag'; name: string; children: Node[]; at: number }
  | { type: 'ref'; key: string; at: number };

export class MessageError extends Error {
  offset: number;
  constructor(message: string, offset: number) {
    super(message);
    this.name = 'MessageError';
    this.offset = offset;
  }
}

export const CATEGORIES: readonly Category[] = ['zero', 'one', 'two', 'few', 'many', 'other'];
export const NUMBER_STYLES: readonly NumberStyle[] = ['decimal', 'integer', 'percent', 'compact'];
export const DATE_STYLES: readonly DateStyle[] = [
  'short', 'medium', 'long', 'full', 'dayMonth', 'dayMonthShort', 'dayMonthYear', 'dayMonthShortOrYear',
  'month', 'monthShort', 'weekdayDayMonth', 'monthYear', 'monthYearGenitive', 'weekday', 'weekdayShort',
];
const REFUSED_TYPES: Record<string, string> = {
  selectordinal: 'selectordinal is not supported: no screen shows an ordinal (DESIGN 1.8)',
  choice: 'choice is not supported: use plural or select',
  spellout: 'spellout is not supported',
  ordinal: 'ordinal is not supported',
  duration: 'duration is not supported: format durations in code with the formatters',
  list: 'list is not supported: format lists in code with the formatters',
};

export const KEY_RE = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)*$/;
const NAME_RE = /^(?:[A-Za-z_][A-Za-z0-9_]*|[0-9]+)$/;
const TAG_RE = /^[A-Za-z][A-Za-z0-9]*$/;
const SELECT_KEY_RE = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;

function isSpace(c: string): boolean {
  return c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\u000B' || c === '\u000C' ||
    c === '\u0085' || c === '‎' || c === '‏' || c === ' ' || c === ' ';
}

class Parser {
  src: string;
  i = 0;
  constructor(src: string) {
    this.src = src;
  }

  fail(message: string, at = this.i): never {
    throw new MessageError(message, at);
  }

  ws(): void {
    while (this.i < this.src.length && isSpace(this.src[this.i])) this.i++;
  }

  word(): string {
    const start = this.i;
    while (this.i < this.src.length && /[A-Za-z0-9_@.:-]/.test(this.src[this.i])) this.i++;
    return this.src.slice(start, this.i);
  }

  expect(c: string): void {
    if (this.src[this.i] !== c) {
      this.fail(this.i >= this.src.length ? `expected "${c}" but the message ended` : `expected "${c}"`);
    }
    this.i++;
  }

  // Reads nodes until the end of input, a `}` (when inside a branch) or `</` (when inside a tag).
  nodes(plural: string | null, inBranch: boolean, tag: string | null): Node[] {
    const out: Node[] = [];
    let text = '';
    const flush = () => {
      if (text !== '') {
        out.push({ type: 'text', value: text });
        text = '';
      }
    };
    const s = this.src;
    while (this.i < s.length) {
      const c = s[this.i];
      if (c === "'") {
        const next = s[this.i + 1];
        if (next === "'") {
          text += "'";
          this.i += 2;
        } else if (next === '{' || next === '}' || next === '<' || (next === '#' && plural !== null)) {
          // Quoted literal: runs to the next lone apostrophe (or the end, as ICU does).
          this.i += 1;
          while (this.i < s.length) {
            if (s[this.i] === "'") {
              if (s[this.i + 1] === "'") {
                text += "'";
                this.i += 2;
                continue;
              }
              this.i += 1;
              break;
            }
            text += s[this.i];
            this.i += 1;
          }
        } else {
          text += "'";
          this.i += 1;
        }
      } else if (c === '{') {
        flush();
        out.push(this.argument(plural));
      } else if (c === '}') {
        if (inBranch) break;
        this.fail('unmatched "}"');
      } else if (c === '#' && plural !== null) {
        flush();
        out.push({ type: 'pound', name: plural, at: this.i });
        this.i += 1;
      } else if (c === '<' && s[this.i + 1] === '/') {
        if (tag !== null) break;
        this.fail('closing tag without an opening tag');
      } else if (c === '<' && /[A-Za-z]/.test(s[this.i + 1] || '')) {
        flush();
        out.push(this.tag(plural));
      } else {
        text += c;
        this.i += 1;
      }
    }
    flush();
    return out;
  }

  tag(plural: string | null): Node {
    const at = this.i;
    this.i += 1; // <
    const start = this.i;
    while (this.i < this.src.length && /[A-Za-z0-9]/.test(this.src[this.i])) this.i++;
    const name = this.src.slice(start, this.i);
    if (!TAG_RE.test(name)) this.fail('bad tag name', at);
    if (this.src[this.i] === '/' && this.src[this.i + 1] === '>') this.fail(`self-closing tag <${name}/> is not supported`, at);
    if (this.src[this.i] !== '>') this.fail(`tag <${name}: attributes and HTML are not supported`, at);
    this.i += 1;
    const children = this.nodes(plural, false, name);
    if (this.i >= this.src.length) this.fail(`tag <${name}> is not closed`, at);
    // We stopped at `</`.
    const closeAt = this.i;
    this.i += 2;
    const cstart = this.i;
    while (this.i < this.src.length && /[A-Za-z0-9]/.test(this.src[this.i])) this.i++;
    const close = this.src.slice(cstart, this.i);
    if (close !== name) this.fail(`tag <${name}> is closed by </${close}>`, closeAt);
    if (this.src[this.i] !== '>') this.fail(`bad closing tag </${close}`, closeAt);
    this.i += 1;
    return { type: 'tag', name, children, at };
  }

  argument(plural: string | null): Node {
    const at = this.i;
    this.i += 1; // {
    this.ws();
    if (this.src[this.i] === '@') {
      this.i += 1;
      const start = this.i;
      while (this.i < this.src.length && /[A-Za-z0-9.]/.test(this.src[this.i])) this.i++;
      const key = this.src.slice(start, this.i);
      if (!KEY_RE.test(key) || key.indexOf('.') < 0) this.fail(`bad reference "{@${key}}"`, at);
      this.ws();
      this.expect('}');
      return { type: 'ref', key, at };
    }
    const nameStart = this.i;
    while (this.i < this.src.length && /[A-Za-z0-9_]/.test(this.src[this.i])) this.i++;
    const name = this.src.slice(nameStart, this.i);
    if (name === '') this.fail(this.i >= this.src.length ? 'the message ended inside "{"' : 'empty or bad argument name', at);
    if (!NAME_RE.test(name)) this.fail(`bad argument name "${name}"`, at);
    this.ws();
    if (this.src[this.i] === '}') {
      this.i += 1;
      return { type: 'arg', name, at };
    }
    this.expect(',');
    this.ws();
    const typeAt = this.i;
    const type = this.word();
    this.ws();
    if (Object.prototype.hasOwnProperty.call(REFUSED_TYPES, type)) this.fail(REFUSED_TYPES[type], typeAt);
    if (type === 'number') {
      let style: NumberStyle = 'decimal';
      if (this.src[this.i] === ',') {
        this.i += 1;
        this.ws();
        const styleAt = this.i;
        const st = this.styleText();
        if (st === 'integer' || st === 'percent' || st === 'compact') style = st;
        else this.fail(`number style "${st}" is not supported: use integer, percent or compact`, styleAt);
      }
      this.ws();
      this.expect('}');
      return { type: 'number', name, style, at };
    }
    if (type === 'date') {
      let style: DateStyle = 'medium';
      if (this.src[this.i] === ',') {
        this.i += 1;
        this.ws();
        const styleAt = this.i;
        const st = this.styleText();
        if ((DATE_STYLES as readonly string[]).indexOf(st) >= 0) style = st as DateStyle;
        else this.fail(`date style "${st}" is not supported: free date patterns are refused; use a named style`, styleAt);
      }
      this.ws();
      this.expect('}');
      return { type: 'date', name, style, at };
    }
    if (type === 'time') {
      if (this.src[this.i] === ',') {
        this.i += 1;
        this.ws();
        const styleAt = this.i;
        const st = this.styleText();
        if (st !== 'short') this.fail(`time style "${st}" is not supported: use {${name}, time, short}`, styleAt);
      }
      this.ws();
      this.expect('}');
      return { type: 'time', name, style: 'short', at };
    }
    if (type === 'timeRange') {
      const form = `use {${name}, timeRange, <the argument it ends at>}`;
      if (this.src[this.i] !== ',') this.fail(`timeRange needs the argument it ends at: ${form}`);
      this.i += 1;
      this.ws();
      const endAt = this.i;
      const end = this.styleText();
      if (!NAME_RE.test(end)) this.fail(`timeRange ends at "${end}", which is not an argument name: ${form}`, endAt);
      if (end === name) this.fail(`timeRange starts and ends at "${name}": ${form}`, endAt);
      this.expect('}');
      return { type: 'timeRange', name, end, at };
    }
    if (type === 'relative') {
      if (this.src[this.i] === ',') this.fail('relative takes no style', this.i);
      this.expect('}');
      return { type: 'relative', name, at };
    }
    if (type === 'plural' || type === 'select') {
      this.expect(',');
      this.ws();
      const cases: Record<string, Node[]> = {};
      if (type === 'plural' && this.src.slice(this.i, this.i + 7) === 'offset:') this.fail('plural offset is not supported', this.i);
      while (this.i < this.src.length && this.src[this.i] !== '}') {
        const selAt = this.i;
        let sel: string;
        if (type === 'plural' && this.src[this.i] === '=') {
          this.i += 1;
          const start = this.i;
          while (this.i < this.src.length && /[0-9]/.test(this.src[this.i])) this.i++;
          const digits = this.src.slice(start, this.i);
          if (digits === '') this.fail('"=" must be followed by a whole number', selAt);
          sel = '=' + String(Number(digits));
        } else {
          sel = this.word();
          if (sel === '') this.fail(`expected a ${type} case`, selAt);
          if (type === 'plural' && (CATEGORIES as readonly string[]).indexOf(sel) < 0) {
            this.fail(`"${sel}" is not a plural category (zero, one, two, few, many, other or =n)`, selAt);
          }
          if (type === 'select' && !SELECT_KEY_RE.test(sel)) this.fail(`bad select case "${sel}"`, selAt);
        }
        if (Object.prototype.hasOwnProperty.call(cases, sel)) this.fail(`case "${sel}" appears twice`, selAt);
        this.ws();
        if (this.src[this.i] !== '{') this.fail(`expected "{" after case "${sel}"`);
        this.i += 1;
        cases[sel] = this.nodes(type === 'plural' ? name : plural, true, null);
        this.expect('}');
        this.ws();
      }
      this.expect('}');
      if (!Object.prototype.hasOwnProperty.call(cases, 'other')) this.fail(`${type} "${name}" needs an "other" case`, at);
      return type === 'plural' ? { type: 'plural', name, cases, at } : { type: 'select', name, cases, at };
    }
    if (type === '') this.fail('expected an argument type after ","', typeAt);
    return this.fail(`argument type "${type}" is not supported`, typeAt);
  }

  // A style: a plain word. Anything else (a skeleton "::...", a pattern) is read up to "}" for the message.
  styleText(): string {
    const start = this.i;
    let depth = 0;
    while (this.i < this.src.length) {
      const c = this.src[this.i];
      if (c === '{') depth++;
      if (c === '}') {
        if (depth === 0) break;
        depth--;
      }
      this.i++;
    }
    const st = this.src.slice(start, this.i).trim();
    return st;
  }
}

export function parse(text: string): Node[] {
  const p = new Parser(text);
  const nodes = p.nodes(null, false, null);
  if (p.i < text.length) p.fail('unexpected text');
  return nodes;
}

// ---------- Analysis ----------

export type Use =
  | { kind: 'text' }
  | { kind: 'number'; style: NumberStyle }
  | { kind: 'date'; style: DateStyle }
  | { kind: 'time' }
  | { kind: 'relative' }
  | { kind: 'plural'; cases: string[] }
  | { kind: 'select'; cases: string[] }
  | { kind: 'pound' };

export type Shape = {
  args: Map<string, Use[]>;
  tags: string[]; // every tag, in order, repeated as often as it appears
  refs: string[];
};

export function describe(nodes: Node[]): Shape {
  const shape: Shape = { args: new Map(), tags: [], refs: [] };
  const note = (name: string, u: Use) => {
    const list = shape.args.get(name);
    if (list) list.push(u);
    else shape.args.set(name, [u]);
  };
  const walk = (list: Node[]) => {
    for (const n of list) {
      switch (n.type) {
        case 'text':
          break;
        case 'arg':
          note(n.name, { kind: 'text' });
          break;
        case 'number':
          note(n.name, { kind: 'number', style: n.style });
          break;
        case 'date':
          note(n.name, { kind: 'date', style: n.style });
          break;
        case 'time':
          note(n.name, { kind: 'time' });
          break;
        case 'timeRange':
          // Each end is a time the message shows, so what reads the uses (types, shown arguments, DESIGN 1.9) needs
          // nothing more: a translation may also show the two ends as times of their own.
          note(n.name, { kind: 'time' });
          note(n.end, { kind: 'time' });
          break;
        case 'relative':
          note(n.name, { kind: 'relative' });
          break;
        case 'pound':
          note(n.name, { kind: 'pound' });
          break;
        case 'plural':
        case 'select':
          note(n.name, { kind: n.type, cases: Object.keys(n.cases) });
          for (const k of Object.keys(n.cases)) walk(n.cases[k]);
          break;
        case 'tag':
          shape.tags.push(n.name);
          walk(n.children);
          break;
        case 'ref':
          shape.refs.push(n.key);
          break;
      }
    }
  };
  walk(nodes);
  return shape;
}

// The type an argument takes: 'number' (plural, number, #, compact), 'date' (date, time, relative), 'select'
// (only chooses a branch), 'text' (shown as text). Mixed uses are reported by argProblems().
export type ArgType = 'number' | 'date' | 'select' | 'text';

export function argType(uses: Use[]): ArgType | 'mixed' {
  const types = new Set<ArgType>();
  for (const u of uses) {
    if (u.kind === 'number' || u.kind === 'plural' || u.kind === 'pound') types.add('number');
    else if (u.kind === 'date' || u.kind === 'time' || u.kind === 'relative') types.add('date');
    else if (u.kind === 'select') types.add('select');
    else types.add('text');
  }
  // A select on a value that is also shown as text is a text argument.
  if (types.size === 2 && types.has('select') && types.has('text')) return 'text';
  if (types.size !== 1) return 'mixed';
  return types.values().next().value as ArgType;
}

// Problems with how a message uses its arguments, given the catalogue's declarations.
export function argProblems(shape: Shape, kinds: Record<string, ArgKind> | undefined): string[] {
  const out: string[] = [];
  const decl = kinds || {};
  shape.args.forEach((uses, name) => {
    const t = argType(uses);
    if (t === 'mixed') {
      out.push(`argument "${name}" is used both as ${uses.map((u) => u.kind).filter((k, i, a) => a.indexOf(k) === i).join(' and ')}`);
      return;
    }
    const k = decl[name];
    if (k === undefined) return;
    if (typeof k === 'object') {
      if (uses.some((u) => u.kind === 'text')) out.push(`code argument "${name}" is shown as it is: a code only chooses a select branch`);
      if (t === 'number' || t === 'date') out.push(`code argument "${name}" is used as a ${t}`);
      for (const u of uses) {
        if (u.kind === 'select') {
          for (const c of u.cases) {
            if (c !== 'other' && k.code.indexOf(c) < 0) out.push(`select on "${name}" has case "${c}", which is not one of its codes (${k.code.join(', ')})`);
          }
        }
      }
    } else if (k === 'compact') {
      if (t !== 'number') out.push(`compact argument "${name}" must be a number, plural or #`);
    } else if (t === 'number' || t === 'date') {
      out.push(`${k} argument "${name}" is used as a ${t}`);
    }
  });
  return out;
}

// ---------- Compiling ----------

// Replaces each reference with the referenced key's text, which `lookup` returns already resolved.
export function resolveRefs(nodes: Node[], lookup: (key: string, at: number) => string): Node[] {
  const out: Node[] = [];
  const push = (n: Node) => {
    const last = out[out.length - 1];
    if (n.type === 'text' && last && last.type === 'text') out[out.length - 1] = { type: 'text', value: last.value + n.value };
    else out.push(n);
  };
  for (const n of nodes) {
    if (n.type === 'ref') push({ type: 'text', value: lookup(n.key, n.at) });
    else if (n.type === 'plural' || n.type === 'select') {
      const cases: Record<string, Node[]> = {};
      for (const k of Object.keys(n.cases)) cases[k] = resolveRefs(n.cases[k], lookup);
      push({ ...n, cases });
    } else if (n.type === 'tag') push({ ...n, children: resolveRefs(n.children, lookup) });
    else push(n);
  }
  return out;
}

function compileList(nodes: Node[], kinds: Record<string, ArgKind>): Part[] {
  const out: Part[] = [];
  for (const n of nodes) {
    let p: Part;
    switch (n.type) {
      case 'text':
        if (typeof out[out.length - 1] === 'string') {
          out[out.length - 1] = (out[out.length - 1] as string) + n.value;
          continue;
        }
        p = n.value;
        break;
      case 'arg':
        p = kinds[n.name] === 'ltr' ? [0, n.name, 'ltr'] : [0, n.name];
        break;
      case 'number':
        p = [1, n.name, n.style];
        break;
      case 'pound':
        p = [1, n.name, kinds[n.name] === 'compact' ? 'compact' : 'decimal'];
        break;
      case 'date':
        p = [2, n.name, n.style];
        break;
      case 'time':
        p = [3, n.name, 'short'];
        break;
      case 'timeRange':
        p = [8, n.name, n.end];
        break;
      case 'relative':
        p = [7, n.name];
        break;
      case 'plural': {
        const cases: Record<string, Part[]> = {};
        for (const k of Object.keys(n.cases)) cases[k] = compileList(n.cases[k], kinds);
        p = kinds[n.name] === 'compact' ? [4, n.name, cases, 'compact'] : [4, n.name, cases];
        break;
      }
      case 'select': {
        const cases: Record<string, Part[]> = {};
        for (const k of Object.keys(n.cases)) cases[k] = compileList(n.cases[k], kinds);
        p = [5, n.name, cases];
        break;
      }
      case 'tag':
        p = [6, n.name, compileList(n.children, kinds)];
        break;
      case 'ref':
        throw new MessageError(`reference {@${n.key}} was not resolved`, n.at);
    }
    out.push(p);
  }
  return out;
}

// The compiled form (DESIGN 1.3): a plain string when the message has only text, otherwise an array of parts.
export function compile(nodes: Node[], kinds?: Record<string, ArgKind>): Compiled {
  const parts = compileList(nodes, kinds || {});
  if (parts.length === 0) return '';
  if (parts.length === 1 && typeof parts[0] === 'string') return parts[0];
  return parts;
}

// Parses, resolves references and compiles in one step (the tools' usual path).
export function compileText(
  text: string,
  kinds?: Record<string, ArgKind>,
  lookup?: (key: string, at: number) => string,
): Compiled {
  let nodes = parse(text);
  nodes = resolveRefs(nodes, lookup || ((key, at) => { throw new MessageError(`unknown reference {@${key}}`, at); }));
  return compile(nodes, kinds);
}

// The literal text of a message with every argument left out, every branch kept: for searching and for counts.
export function literalText(nodes: Node[]): string {
  let s = '';
  for (const n of nodes) {
    if (n.type === 'text') s += n.value;
    else if (n.type === 'plural' || n.type === 'select') for (const k of Object.keys(n.cases)) s += ' ' + literalText(n.cases[k]);
    else if (n.type === 'tag') s += literalText(n.children);
  }
  return s;
}
