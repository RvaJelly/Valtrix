// The interpreter the apps and the functions run (DESIGN 1.3, 1.7, 1.8, 4.3). It walks a compiled message; it
// never parses. No Intl: numbers, dates, times and relative times come from the formatters it is given.

import type { Compiled, Formatters, Part, PluralFn, TextContext } from './types.ts';
import { isolate, isolateLtr, plainLtr } from './bidi.ts';

export type Values = { readonly [name: string]: unknown };

// What a message needs from the formatters; a full `Formatters` (F1b's createFormatters) is one.
export type MessageFormatters = Pick<Formatters, 'number' | 'operand' | 'date' | 'time' | 'timeRange' | 'relative'>;

export type RenderEnv = {
  locale: string;
  rtl: boolean;
  plural: PluralFn;
  formatters: MessageFormatters;
  now: () => Date;
  // What a time and an end of a time range write for 00:00, which the formatters use on an English 12-hour clock only
  // (DESIGN 4.3); in figures when absent.
  midnight?: string;
};

// Rich text for <T>: strings, and a node per tag holding its rendered children.
export type RichPart = string | { tag: string; children: RichPart[] };

type Mode = 'isolated' | 'plain';

type State = {
  env: RenderEnv;
  values: Values;
  mode: Mode;
  standalone: boolean; // the message is one relative time and nothing else
  started: boolean; // something visible has been written
};

const INVISIBLE = /^[\s؜​-‏‪-‮⁦-⁩﻿]*$/;

function visible(s: string): boolean {
  return s !== '' && !INVISIBLE.test(s);
}

function num(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '') return Number(v);
  if (typeof v === 'bigint') return Number(v);
  return NaN;
}

function isDateValue(v: unknown): v is Date | string {
  if (v instanceof Date) return !isNaN(v.getTime());
  return typeof v === 'string' && v !== '';
}

// The plural branch for a value: an exact `=n` case first, then the locale's category of the number as shown.
export function pluralCase(
  cases: Record<string, unknown>,
  value: number,
  compact: boolean,
  env: Pick<RenderEnv, 'locale' | 'plural' | 'formatters'>,
): string {
  if (!isFinite(value)) return 'other';
  for (const k of Object.keys(cases)) {
    if (k.charAt(0) === '=' && Number(k.slice(1)) === value) return k;
  }
  const operand = env.formatters.operand(value, compact ? 'compact' : 'decimal');
  const cat = env.plural(env.locale, operand);
  return Object.prototype.hasOwnProperty.call(cases, cat) ? cat : 'other';
}

function relContext(st: State): TextContext {
  if (st.standalone) return 'standalone';
  return st.started ? 'middle' : 'start';
}

function scalar(p: Part, st: State): string {
  if (typeof p === 'string') return p;
  const v = st.values[p[1]];
  switch (p[0]) {
    case 0: {
      const s = v === undefined || v === null ? '' : String(v);
      if (p.length === 3) return st.mode === 'plain' ? plainLtr(s, st.env.rtl) : isolateLtr(s);
      return st.mode === 'plain' ? s : isolate(s);
    }
    case 1: {
      const n = num(v);
      return isFinite(n) ? st.env.formatters.number(n, p[2]) : '';
    }
    case 2:
      return isDateValue(v) ? st.env.formatters.date(v, p[2]) : '';
    case 3:
      return isDateValue(v) ? st.env.formatters.time(v, st.env.midnight) : '';
    case 8: {
      const end = st.values[p[2]];
      const s = isDateValue(v) && isDateValue(end) ? st.env.formatters.timeRange(v, end, st.env.midnight) : '';
      // Two times and a dash: a right-to-left line would lay "10:00–11:00" out with its start on the right, so there
      // the range is one isolated unit, as a range passed as a text argument is (DESIGN 1.7).
      return st.env.rtl && st.mode !== 'plain' ? isolate(s) : s;
    }
    case 7:
      return isDateValue(v) ? st.env.formatters.relative(v, st.env.now(), relContext(st)) : '';
    default:
      return '';
  }
}

function branch(p: Part, st: State): Part[] {
  if (typeof p === 'string') return [];
  if (p[0] === 4) {
    const k = pluralCase(p[2], num(st.values[p[1]]), p.length === 4, st.env);
    return p[2][k] || [];
  }
  if (p[0] === 5) {
    const v = st.values[p[1]];
    const k = v === undefined || v === null ? 'other' : String(v);
    return p[2][k] || p[2].other || [];
  }
  return [];
}

function textOf(parts: Part[], st: State): string {
  let out = '';
  for (const p of parts) {
    if (typeof p !== 'string' && (p[0] === 4 || p[0] === 5)) {
      out += textOf(branch(p, st), st);
    } else if (typeof p !== 'string' && p[0] === 6) {
      out += textOf(p[2], st);
    } else {
      const s = scalar(p, st);
      if (visible(s)) st.started = true;
      out += s;
    }
  }
  return out;
}

function richOf(parts: Part[], st: State, out: RichPart[]): RichPart[] {
  const push = (s: string) => {
    if (s === '') return;
    const last = out[out.length - 1];
    if (typeof last === 'string') out[out.length - 1] = last + s;
    else out.push(s);
  };
  for (const p of parts) {
    if (typeof p !== 'string' && (p[0] === 4 || p[0] === 5)) {
      richOf(branch(p, st), st, out);
    } else if (typeof p !== 'string' && p[0] === 6) {
      out.push({ tag: p[1], children: richOf(p[2], st, []) });
    } else {
      const s = scalar(p, st);
      if (visible(s)) st.started = true;
      push(s);
    }
  }
  return out;
}

function isStandalone(c: Part[]): boolean {
  let rel = 0;
  for (const p of c) {
    if (typeof p === 'string') {
      if (visible(p)) return false;
    } else if (p[0] === 7) rel++;
    else return false;
  }
  return rel === 1;
}

function state(c: Part[], values: Values | undefined, env: RenderEnv, mode: Mode): State {
  return { env, values: values || {}, mode, standalone: isStandalone(c), started: false };
}

// The message as one string: tags render their content only. `plain` leaves out the isolation marks.
export function renderText(c: Compiled, values: Values | undefined, env: RenderEnv, mode: Mode = 'isolated'): string {
  if (typeof c === 'string') return c;
  return textOf(c, state(c, values, env, mode));
}

// The message as rich parts for <T>.
export function renderRich(c: Compiled, values: Values | undefined, env: RenderEnv): RichPart[] {
  if (typeof c === 'string') return c === '' ? [] : [c];
  return richOf(c, state(c, values, env, 'isolated'), []);
}
