// Keeping in a functions pack only the format data its server messages use (DESIGN 7.1).
//
// The pack's layout belongs to F1b, so nothing here names its fields. Instead the pack is exercised through F1b's own
// code, with the pack behind a Proxy that records which top-level fields are read, and the pack keeps those fields.
// Only whole top-level fields are ever dropped. A field that is read at all is kept with every child, because its
// children can be keyed by things no battery lists in advance: a regional overlay per region, digits per numbering
// system.
//
// The battery, all of it recorded:
//   1. Every server message over sample values (each argument through all its samples), rendered through
//      createFormatters in the language's own region (ZA when the code names none), with both hour cycles and each
//      numbering system the pack names. The formatter calls these renders make are kept.
//   2. Those calls replayed: under every region the battery has tried or that a read field names (until no new
//      region turns up), with both hour cycles and each of those numbering systems; under every numbering system Intl
//      knows, every first day of the week and a few time zones. Outside the renders' own format choices a replay uses
//      up to SPREAD values per kind of call.
//   3. F1b's serverPrefs, when it is given, for every region the battery tried or regions.json names (the server
//      reads the pack's default digits, DESIGN 4.1), and the calls replayed under the choice it makes.
// The replays then run again on the smaller pack. If any output differs, or anything fails while the pack is being
// recorded, the whole pack is kept. Without F1b's formatters (before wave 0.1 merges) the whole pack is kept.

import { renderText } from '../../core/render.ts';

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
// Regions every battery tries, whatever the pack names.
const REGIONS = ['ZA', 'US', 'GB', 'DE', 'IN', 'EG', 'IR', 'CN', 'JP', 'BR'];
const ZONES = ['Africa/Johannesburg', 'UTC', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Kiritimati'];
const CYCLES = ['h23', 'h12'];
const REGION_RE = /^(?:[A-Z]{2}|[0-9]{3})$/;
// What render.ts asks of the formatters (MessageFormatters).
const METHODS = ['number', 'operand', 'date', 'time', 'timeRange', 'relative'];
// Values per kind of call in a replay outside the renders' own format choices.
const SPREAD = 12;

// Every numbering system a person's device or account may name (FormatPrefs.digits).
const SYSTEMS = (() => {
  try {
    const s = Intl.supportedValuesOf('numberingSystem');
    if (s.length) return [...new Set(['latn', ...s])];
  } catch {
    // fall through
  }
  return ['latn', 'arab', 'arabext', 'beng', 'deva', 'gujr', 'guru', 'hanidec', 'khmr', 'knda', 'mlym', 'mymr', 'orya', 'tamldec', 'telu', 'thai'];
})();

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isRegion = (s) => REGION_RE.test(s);
const isSystem = (s) => SYSTEMS.includes(s);

// Keys (and, with `values`, string values) down to `depth` levels that pass `test`.
function namesIn(obj, depth, test, values, out = new Set()) {
  if (!isObj(obj) || depth <= 0) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (test(k)) out.add(k);
    if (values && typeof v === 'string' && test(v)) out.add(v);
    if (isObj(v)) namesIn(v, depth - 1, test, values, out);
  }
  return out;
}

// Records each top-level field read; listing the pack's keys keeps it whole.
function recorder(pack, seen) {
  return new Proxy(pack, {
    get(t, k, r) {
      if (typeof k === 'string' && hasOwn(t, k)) seen.add(k);
      return Reflect.get(t, k, r);
    },
    has(t, k) {
      if (typeof k === 'string') seen.add(k);
      return Reflect.has(t, k);
    },
    ownKeys(t) {
      seen.add(ALL);
      return Reflect.ownKeys(t);
    },
    getOwnPropertyDescriptor(t, k) {
      if (typeof k === 'string') seen.add(k);
      return Reflect.getOwnPropertyDescriptor(t, k);
    },
  });
}

function pick(pack, seen) {
  if (seen.has(ALL)) return { small: pack, dropped: [] };
  const small = {};
  const dropped = [];
  for (const k of Object.keys(pack)) {
    if (seen.has(k) || k === 'lang' || k === 'gaps') small[k] = pack[k];
    else dropped.push(k);
  }
  return { small, dropped };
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

// Up to SPREAD calls of each kind (method and everything but the value), spread over the values tried.
function spread(calls) {
  const kinds = new Map();
  for (const call of calls) {
    const kind = `${call[0]} ${JSON.stringify(call[1].slice(1))}`;
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push(call);
  }
  const out = [];
  for (const list of kinds.values()) {
    if (list.length <= SPREAD) {
      out.push(...list);
      continue;
    }
    for (let i = 0; i < SPREAD; i++) out.push(list[Math.round((i * (list.length - 1)) / (SPREAD - 1))]);
  }
  return out;
}

const prefsKey = (p) => `${p.region} ${p.hourCycle} ${p.firstDay} ${p.digits} ${p.timeZone}`;

// prunePack: the pack with only the top-level fields the battery reads, or the whole pack with the reason.
// Returns { pack, pruned, reason, dropped }.
export function prunePack({ pack, locale, dir, messages, args, regions, text, createFormatters, plural, serverPrefs }) {
  if (!pack) return { pack, pruned: false, reason: 'no format pack', dropped: [] };
  if (typeof createFormatters !== 'function') return { pack, pruned: false, reason: 'F1b formatters not present', dropped: [] };
  const own = /-([A-Z]{2}|[0-9]{3})$/.exec(locale)?.[1];
  const base = own || REGIONS[0];
  const P = (region, hourCycle, digits, firstDay = 1, timeZone = ZONES[0]) => ({ locale, region, hourCycle, firstDay, digits, timeZone });
  const digitsList = [...new Set(['latn', ...namesIn(pack, 3, isSystem, true)])];

  const seen = new Set();
  const subject = recorder(pack, seen);
  let failed = null;
  const make = (p, prefs) => {
    try {
      return createFormatters(p, regions, prefs, text);
    } catch (e) {
      if (p === subject && !failed) failed = `createFormatters failed for ${prefsKey(prefs)}: ${e && e.message}`;
      return null;
    }
  };

  // 1. The renders, collecting every formatter call.
  const runs = battery(messages, args);
  const core = [];
  for (const hourCycle of CYCLES) for (const digits of digitsList) core.push(P(base, hourCycle, digits));
  const recorded = new Map();
  for (const prefs of core) {
    const f = make(subject, prefs);
    if (!f) continue;
    const tap = {};
    for (const m of METHODS) {
      tap[m] = (...a) => {
        recorded.set(`${m} ${JSON.stringify(a)}`, [m, a]);
        return f[m](...a);
      };
    }
    const env = { locale, rtl: dir === 'rtl', plural, formatters: tap, now: () => NOW };
    for (const [c, values] of runs) {
      try {
        renderText(c, values, env, 'isolated');
      } catch {
        // the replays compare what the formatters give
      }
    }
  }
  if (failed) return { pack, pruned: false, reason: failed, dropped: [] };
  const calls = [...recorded.values()];
  const some = spread(calls);

  // 2 and 3. The replays, each a list of outputs; `plan` is kept to run them again on the smaller pack.
  const plan = [];
  const done = new Set();
  const replay = (p, prefs, list) => {
    const f = make(p, prefs);
    if (!f) return ['!construct'];
    const outs = [];
    for (const [m, a] of list) {
      try {
        outs.push(String(f[m](...a)));
      } catch (e) {
        outs.push('!' + (e && e.message));
      }
    }
    return outs;
  };
  const full = [];
  const run = (prefs, list) => {
    const k = prefsKey(prefs);
    if (done.has(k)) return;
    done.add(k);
    plan.push(['replay', prefs, list]);
    full.push(replay(subject, prefs, list));
  };
  for (const prefs of core) run(prefs, calls);
  for (const digits of SYSTEMS) run(P(base, 'h23', digits), some);
  for (let day = 2; day <= 7; day++) run(P(base, 'h23', 'latn', day), some);
  for (const zone of ZONES) run(P(base, 'h12', 'latn', 1, zone), some);
  const tried = new Set();
  for (;;) {
    const next = new Set([...(own ? [own] : []), ...REGIONS]);
    for (const field of seen) if (hasOwn(pack, field)) namesIn({ [field]: pack[field] }, 2, isRegion, false, next);
    const fresh = [...next].filter((r) => !tried.has(r));
    if (!fresh.length) break;
    for (const region of fresh) {
      tried.add(region);
      for (const hourCycle of CYCLES) for (const digits of digitsList) run(P(region, hourCycle, digits), some);
    }
  }
  if (typeof serverPrefs === 'function') {
    for (const country of new Set([...tried, ...namesIn(regions, 2, isRegion, false)])) {
      const input = { locale, country, zone: ZONES[0] };
      plan.push(['server', input]);
      let chosen = null;
      try {
        chosen = serverPrefs(input, regions, subject);
        full.push([JSON.stringify(chosen)]);
      } catch (e) {
        if (!failed) failed = `serverPrefs failed for ${country}: ${e && e.message}`;
        full.push(['!' + (e && e.message)]);
      }
      if (chosen && typeof chosen === 'object' && tried.has(country)) run({ ...chosen, locale }, some);
    }
  }
  if (failed) return { pack, pruned: false, reason: failed, dropped: [] };

  const { small, dropped } = pick(pack, seen);
  if (!dropped.length) return { pack, pruned: false, reason: 'every field is read', dropped };
  let same = true;
  for (let i = 0; i < plan.length && same; i++) {
    const [kind, x, list] = plan[i];
    let again;
    try {
      again = kind === 'server' ? [JSON.stringify(serverPrefs(x, regions, small))] : replay(small, x, list);
    } catch (e) {
      again = ['!' + (e && e.message)];
    }
    same = again.length === full[i].length && again.every((v, j) => v === full[i][j]);
  }
  if (!same) return { pack, pruned: false, reason: 'the smaller pack formats differently', dropped: [] };
  return { pack: small, pruned: true, reason: `kept ${Object.keys(small).length} of ${Object.keys(pack).length} fields; dropped ${dropped.join(', ')}`, dropped };
}
