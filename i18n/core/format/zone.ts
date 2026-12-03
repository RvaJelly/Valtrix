// Wall-clock fields of an instant in a time zone. The only use of Intl in the formatters (DESIGN 4.2): a zone's
// offset comes from Intl.DateTimeFormat; when Intl is missing or does not know the zone, the device's clock is used.

export type Wall = {
  year: number;
  month: number; // 1 to 12
  day: number;
  weekday: number; // 0 is Sunday
  hour: number;
  minute: number;
  second: number;
};

const formats = new Map<string, Intl.DateTimeFormat | null>();

function formatOf(zone: string): Intl.DateTimeFormat | null {
  if (formats.has(zone)) return formats.get(zone) ?? null;
  let f: Intl.DateTimeFormat | null = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        era: 'short',
      });
    }
  } catch {
    f = null;
  }
  formats.set(zone, f);
  return f;
}

// Minutes east of UTC in a zone at an instant, or null when it cannot be known here.
export function zoneOffset(ms: number, zone: string): number | null {
  const f = formatOf(zone);
  if (!f) return null;
  try {
    const parts = f.formatToParts(new Date(ms));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const era = parts.find((p) => p.type === 'era')?.value ?? 'AD';
    let year = get('year');
    if (/^B/.test(era)) year = 1 - year;
    const utc = Date.UTC(year, get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
    const whole = Math.floor(ms / 1000) * 1000;
    const offset = Math.round((utc - whole) / 60000);
    return Number.isFinite(offset) ? offset : null;
  } catch {
    return null;
  }
}

function fromUtcFields(d: Date): Wall {
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

// The wall clock of an instant in a zone, or on the device's clock when no zone is given or it cannot be used.
export function wallOf(ms: number, zone: string | undefined): Wall {
  const offset = zone ? zoneOffset(ms, zone) : null;
  if (offset !== null) return fromUtcFields(new Date(ms + offset * 60000));
  const d = new Date(ms);
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    weekday: d.getDay(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: d.getSeconds(),
  };
}

// A calendar day ("2026-10-09") as a wall clock at its midnight, with no zone.
export function wallOfDay(year: number, month: number, day: number): Wall {
  return fromUtcFields(new Date(Date.UTC(year, month - 1, day)));
}
