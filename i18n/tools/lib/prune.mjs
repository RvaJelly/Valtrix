// Keeping in a functions pack only the format data its server messages use (DESIGN 7.1).
//
// The pack's layout belongs to F1b, so nothing here names its fields. Instead the server messages are rendered
// through F1b's own createFormatters, over a battery of values and format choices, with the pack behind a Proxy that
// records which fields are read (to two levels: a top-level field and its direct children). The pack keeps those
// fields. The battery is then rendered again with the smaller pack, and if any output differs or anything throws,
// the whole pack is kept instead. Without F1b's formatters (before wave 0.1 merges) the whole pack is kept.

import { renderText } from '../../core/render.ts';

const DEPTH = 2;
const ALL = '\u0000all';

const NOW = new Date('2026-11-16T07:00:00Z');
const NUMBERS = [0, 1, 2, 3, 5, 11, 21, 100, 101, 1000, 1234.5, -3, 0.5, 1.5, 999999, 1000000, 1200, 15300];
const DATES = (() => {
  const out = [];
  for (let m = 0; m < 12; m++) out.push(new Date(Date.UTC(2026, m, 15, 7, 5)).toISOString());
  for (let d = 16; d <= 22; d++) out.push(new Date(Date.UTC(2026, 10, d, 22, 0)).toISOString());
  out.push('2025-03-01T00:00:00Z', '2027-01-02T10:30:00Z', '2026-11-16T10:00:00Z', '2026-11-16T11:30:00Z');
  for (const s of [-30, -300, -7200, -86400, -172800, -518400, -1814400, -5184000, -31536000, 30, 300, 7200, 86400, 172800, 518400, 1814400, 5184000, 31536000]) {
    out.push(new Date(NOW.getTime() + s * 1000).toISOString());
  }
  return out;
})();
const REGIONS = ['ZA', 'US', 'GB', 'DE', 'IN', 'EG', 'IR', 'CN', 'JP', 'BR'];
const NATIVE_DIGITS = {
  ar: 'arab', ckb: 'arab', fa: 'arabext', ps: 'arabext', ur: 'arabext', hi: 'deva', mr: 'deva', ne: 'deva',
  bn: 'beng', my: 'mymr',
};

const SEP = '\u0001';

// Records `top` for a top-level field read, `top SEP child` for a child read, and `top SEP ALL` when a field's
// keys are listed (kept whole). Reading the root's keys keeps the whole pack.
function recorder(obj, path, seen) {
  if (obj === null || typeof obj !== 'object') return obj;
  const note = (k) => {
    if (path.length < DEPTH) seen.add([...path, k].join(SEP));
  };
  return new Proxy(obj, {
    get(t, k, r) {
      const v = Reflect.get(t, k, r);
      if (typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k)) {
        note(k);
        if (path.length + 1 < DEPTH && v && typeof v === 'object') return recorder(v, [...path, k], seen);
      }
      return v;
    },
    has(t, k) {
      if (typeof k === 'string') note(k);
      return Reflect.has(t, k);
    },
    ownKeys(t) {
      seen.add(path.length === 0 ? ALL : [...path, ALL].join(SEP));
      return Reflect.ownKeys(t);
    },
    getOwnPropertyDescriptor(t, k) {
      if (typeof k === 'string') note(k);
      return Reflect.getOwnPropertyDescriptor(t, k);
    },
  });
}

function pick(pack, seen) {
  if (seen.has(ALL)) return pack;
  const children = new Map();
  for (const id of seen) {
    const [a, b] = id.split(SEP);
    if (!Object.prototype.hasOwnProperty.call(pack, a)) continue;
    if (!children.has(a)) children.set(a, new Set());
    if (b !== undefined) children.get(a).add(b);
  }
  const out = {};
  for (const [a, kids] of children) {
    const v = pack[a];
    const whole = v === null || typeof v !== 'object' || Array.isArray(v) || kids.size === 0 || kids.has(ALL);
    if (whole) {
      out[a] = v;
      continue;
    }
    out[a] = {};
    for (const b of kids) if (Object.prototype.hasOwnProperty.call(v, b)) out[a][b] = v[b];
  }
  out.lang = pack.lang;
  out.gaps = pack.gaps;
  return out;
}

function samples(info) {
  if (info.type === 'number') return NUMBERS;
  if (info.type === 'date') return DATES;
  if (info.type === 'select') return [...(info.cases || []), 'zz-other'];
  return ['Thabo'];
}

// args: per message, Map name -> { type, cases }.
function battery(messages, args) {
  const runs = [];
  messages.forEach((c, i) => {
    if (typeof c === 'string') return;
    const a = args[i];
    const base = {};
    for (const [n, info] of a) base[n] = samples(info)[0];
    runs.push([c, base]);
    for (const [n, info] of a) for (const v of samples(info)) runs.push([c, { ...base, [n]: v }]);
  });
  return runs;
}

export function prunePack({ pack, locale, dir, messages, args, regions, text, createFormatters, plural }) {
  if (!pack) return { pack, pruned: false, reason: 'no format pack' };
  if (typeof createFormatters !== 'function') return { pack, pruned: false, reason: 'F1b formatters not present' };
  const runs = battery(messages, args);
  const lang = locale.split('-')[0];
  const regionOf = /-([A-Z]{2}|[0-9]{3})$/.exec(locale);
  const prefsList = [];
  for (const region of [...new Set([...(regionOf ? [regionOf[1]] : []), ...REGIONS])]) {
    for (const hourCycle of ['h23', 'h12']) {
      for (const digits of ['latn', ...(NATIVE_DIGITS[lang] ? [NATIVE_DIGITS[lang]] : [])]) {
        prefsList.push({ locale, region, hourCycle, firstDay: 1, digits, timeZone: 'Africa/Johannesburg' });
      }
    }
  }
  const renderAll = (p, record) => {
    const outs = [];
    for (const prefs of prefsList) {
      let f;
      try {
        f = createFormatters(record ? recorder(p, [], record) : p, regions, prefs, text);
      } catch {
        outs.push('!construct');
        continue;
      }
      const env = { locale, rtl: dir === 'rtl', plural, formatters: f, now: () => NOW };
      for (const [c, values] of runs) {
        try {
          outs.push(renderText(c, values, env, 'isolated'));
        } catch (e) {
          outs.push('!' + (e && e.message));
        }
      }
    }
    return outs;
  };
  const seen = new Set();
  const full = renderAll(pack, seen);
  const small = pick(pack, seen);
  const again = renderAll(small, null);
  const same = full.length === again.length && full.every((v, i) => v === again[i]);
  if (!same) return { pack, pruned: false, reason: 'the smaller pack renders differently' };
  return { pack: small, pruned: true, reason: `${Object.keys(small).length} of ${Object.keys(pack).length} fields` };
}
