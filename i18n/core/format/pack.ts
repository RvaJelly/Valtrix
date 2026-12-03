// Reading a format pack (data/cldr/<lang>.json, written by tools/cldr.mjs) for one region.
//
// A pack holds the language's fields, nested by the dots of their paths ("dates.long" is pack.dates.long), and an
// overlay per CLDR regional locale holding only the fields that differ; an overlay's "^" names the region it was
// written against. A field a pack leaves out is read from another field (fallbackOf, the same rule as the tool's):
// a plural form from "other", a stand-alone month from the format month, and so on.

import type { FormatPack } from '../types.ts';

type Node = { [key: string]: unknown };

const isNode = (x: unknown): x is Node => typeof x === 'object' && x !== null && !Array.isArray(x);

// The field a missing field is read from, or null. Keep in step with fallbackOf in tools/cldr.mjs.
export function fallbackOf(p: string): string | null {
  let m: RegExpExecArray | null;
  if ((m = /^currencies\.(\w+)\.one$/.exec(p))) return `currencies.${m[1]}.name`;
  if ((m = /^(units\.[\w-]+\.\w+|relative\.\w+\.\w+|currencies\.\w+|numbers\.\w+\.compact\.\d+)\.(zero|one|two|few|many)$/.exec(p))) {
    return `${m[1]}.other`;
  }
  if ((m = /^currencies\.(\w+)\.other$/.exec(p))) return `currencies.${m[1]}.name`;
  if ((m = /^units\.([\w-]+)\.narrow\.other$/.exec(p))) return `units.${m[1]}.short.other`;
  if ((m = /^months\.standalone\.(\w+)\.(m\d+)$/.exec(p))) return `months.format.${m[1]}.${m[2]}`;
  if ((m = /^days\.format\.(\w+)\.(\w+)$/.exec(p))) return `days.standalone.${m[1]}.${m[2]}`;
  if ((m = /^numbers\.(\w+)\.money(Decimal|Group)$/.exec(p))) return `numbers.${m[1]}.${m[2].toLowerCase()}`;
  if ((m = /^numbers\.(\w+)\.(.+)$/.exec(p)) && m[1] !== 'latn') return `numbers.latn.${m[2]}`;
  if ((m = /^lists\.(\w+)\.start$/.exec(p))) return `lists.${m[1]}.middle`;
  if ((m = /^lists\.unitNarrow\.(\w+)$/.exec(p))) return `lists.unitShort.${m[1]}`;
  if ((m = /^lists\.unitShort\.(\w+)$/.exec(p))) return `lists.unit.${m[1]}`;
  if ((m = /^ranges\.(h12|h23)\.m$/.exec(p))) return `ranges.${m[1]}.h`;
  if (p === 'dates.monthYearGenitive') return 'dates.monthYear';
  return null;
}

// A gap field holds the translated message where the build (F1a) has put one; a compiled message is read as its
// text.
function asText(v: unknown): unknown {
  if (Array.isArray(v)) return v.map((part) => (typeof part === 'string' ? part : '')).join('');
  return v;
}

export interface View {
  // The field at a dotted path ("units.kilogram.short.one"), through the region's overlays and the fallbacks;
  // null when the pack has none.
  read(path: string): unknown;
  text(path: string): string | null;
  // A name list keyed by whole codes: regionNames, languageNames, zoneCities (by area, then the rest of the id).
  name(list: 'regionNames' | 'languageNames', code: string): string | null;
  zoneCity(zone: string): string | null;
  // The region the base of the pack stands for, and the pack's digit strings by numbering system.
  digitsOf(system: string): string | null;
  defaultDigits(): string;
}

function walk(layer: Node, parts: string[]): unknown {
  let node: unknown = layer;
  for (const part of parts) {
    if (!isNode(node) || !Object.prototype.hasOwnProperty.call(node, part)) return undefined;
    node = node[part];
  }
  return node;
}

export function viewOf(pack: FormatPack, region: string): View {
  const layers: Node[] = [];
  const overlays = isNode(pack.overlays) ? pack.overlays : {};
  const seen = new Set<string>();
  for (let r: unknown = region; typeof r === 'string' && !seen.has(r); ) {
    seen.add(r);
    const overlay = overlays[r];
    if (!isNode(overlay)) break;
    layers.push(overlay);
    r = overlay['^'];
  }
  layers.push(pack as Node);
  const cache = new Map<string, unknown>();

  const get = (path: string): unknown => {
    const parts = path.split('.');
    for (const layer of layers) {
      const v = walk(layer, parts);
      if (v !== undefined) return v;
    }
    return undefined;
  };

  const read = (path: string): unknown => {
    if (cache.has(path)) return cache.get(path);
    let out: unknown = null;
    for (let q: string | null = path; q; q = fallbackOf(q)) {
      const v = get(q);
      if (v !== undefined) {
        out = asText(v);
        break;
      }
    }
    cache.set(path, out);
    return out;
  };

  return {
    read,
    text(path) {
      const v = read(path);
      return typeof v === 'string' ? v : null;
    },
    name(list, code) {
      const names = pack[list];
      const v = isNode(names) ? asText(names[code]) : undefined;
      return typeof v === 'string' ? v : null;
    },
    zoneCity(zone) {
      const i = zone.indexOf('/');
      if (i < 0) return null;
      const cities = pack.zoneCities;
      const area = isNode(cities) ? cities[zone.slice(0, i)] : undefined;
      const v = isNode(area) ? asText(area[zone.slice(i + 1)]) : undefined;
      return typeof v === 'string' ? v : null;
    },
    digitsOf(system) {
      if (system === 'latn') return '0123456789';
      const all = pack.digitChars;
      const v = isNode(all) ? all[system] : undefined;
      return typeof v === 'string' && [...v].length === 10 ? v : null;
    },
    defaultDigits() {
      const v = get('digits');
      return typeof v === 'string' ? v : 'latn';
    },
  };
}
