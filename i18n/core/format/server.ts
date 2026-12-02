// The format locale on the server (DESIGN 4.1), for push words (send-push) and calendar texts (calendar-feed), which
// have no phone to ask.

import type { FormatPack, FormatPrefs, Weekday } from '../types.ts';

// A formats object as stored in profiles.formats or push_devices.formats (DESIGN 2.5, 7.2): any field may be null
// or missing; "kept" and other keys are ignored.
export type StoredFormats = {
  region?: string | null;
  hourCycle?: string | null;
  firstDay?: number | null;
  digits?: string | null;
  [key: string]: unknown;
};

// What push_render passes in its i18n object (DESIGN 7.2), or what calendar-feed reads.
export type ServerInput = {
  locale: string | null; // profiles.locale
  device?: StoredFormats | null; // push_devices.formats: what the target phone resolved and sent
  account?: StoredFormats | null; // profiles.formats: the person's own choices
  country?: string | null; // profiles.country (not null, default 'ZA')
  zone?: string | null; // the zone the server already uses for this person
};

// Today's look (DESIGN 4.1): English, region ZA, 24-hour, Monday, ASCII digits, Johannesburg time.
export const TODAY: Readonly<FormatPrefs> = Object.freeze({
  locale: 'en',
  region: 'ZA',
  hourCycle: 'h23',
  firstDay: 1,
  digits: 'latn',
  timeZone: 'Africa/Johannesburg',
});

type RegionData = { firstDay?: number; hourCycle?: string };

const validRegion = (x: unknown): x is string => typeof x === 'string' && /^([A-Z]{2}|\d{3})$/.test(x);
const validCycle = (x: unknown): x is 'h12' | 'h23' => x === 'h12' || x === 'h23';
const validDay = (x: unknown): x is Weekday => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 7;
const validDigits = (x: unknown): x is string => typeof x === 'string' && /^[a-z]{4,8}$/.test(x);

function regionData(regions: unknown, region: string): RegionData | null {
  if (typeof regions !== 'object' || regions === null) return null;
  const table = (regions as { regions?: Record<string, unknown> }).regions;
  const entry = table?.[region];
  return typeof entry === 'object' && entry !== null ? (entry as RegionData) : null;
}

// The default numbering system of a pack for a region: the region's overlay chain, else the pack's own.
function packDigits(pack: FormatPack | undefined, region: string): string {
  if (!pack) return 'latn';
  const overlays = (typeof pack.overlays === 'object' && pack.overlays !== null ? pack.overlays : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  for (let r: unknown = region; typeof r === 'string' && !seen.has(r); ) {
    seen.add(r);
    const o = overlays[r];
    if (typeof o !== 'object' || o === null) break;
    const d = (o as Record<string, unknown>).digits;
    if (validDigits(d)) return d;
    r = (o as Record<string, unknown>)['^'];
  }
  return validDigits(pack.digits) ? pack.digits : 'latn';
}

// The server rule: a null locale gets today's look; otherwise each field is the phone's resolved value, else the
// account's choice, else the default of the region (account region, else profiles.country, else ZA) from
// regions.json, ZA being Monday and 24-hour. Never likely subtags: "en" alone would mean the US.
// `regions` is data/regions.json; `pack` is the language's data/cldr/<lang>.json, for its default digits.
export function serverPrefs(input: ServerInput, regions: unknown, pack?: FormatPack): FormatPrefs {
  const zone = typeof input.zone === 'string' && input.zone ? input.zone : TODAY.timeZone;
  if (!input.locale) return { ...TODAY, timeZone: zone };
  const device = input.device ?? null;
  const account = input.account ?? null;
  const pick = <T>(key: keyof StoredFormats, valid: (x: unknown) => x is T): T | null => {
    if (device && valid(device[key])) return device[key] as T;
    if (account && valid(account[key])) return account[key] as T;
    return null;
  };
  const country = validRegion(input.country) ? input.country : null;
  const region = pick('region', validRegion) ?? country ?? 'ZA';
  const data = regionData(regions, region);
  const za = region === 'ZA';
  const hourCycle = pick('hourCycle', validCycle) ?? (za ? 'h23' : validCycle(data?.hourCycle) ? data.hourCycle : 'h23');
  const firstDay = pick('firstDay', validDay) ?? (za ? 1 : validDay(data?.firstDay) ? data.firstDay : 1);
  const digits = pick('digits', validDigits) ?? packDigits(pack, region);
  return { locale: input.locale, region, hourCycle, firstDay, digits, timeZone: zone };
}
