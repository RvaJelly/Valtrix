// A trainer's week as Voltrix shows it ("Their week"): free and booked times, never who with. The
// database answers 7 of the trainer's days at a time (trainer_week), in UTC with the trainer's zone
// named; this file lays them out on the phone's own days and clock, joins times that touch, works out
// the free times and writes the words. Pure: no imports, so the unit checks can load it as it is.

const MINUTE = 60_000;
const DAY_MS = 86_400_000;

// The database answers up to 7 days at a time, from the trainer's today to 4 weeks ahead.
export const PAGE_DAYS = 7;
export const PAGES = 4;
// Free time shorter than this (a gap between two sessions) isn't shown: nobody could book it.
export const MIN_FREE_MINUTES = 15;

// A stretch of time, in milliseconds since 1970 (UTC).
export type Span = { from: number; to: number };

export type WeekPage = {
  // The trainer's zone ('Africa/Johannesburg').
  zone: string;
  // The page's first day on the trainer's clock, 'YYYY-MM-DD'.
  from: string;
  days: { date: string; hours: Span[]; busy: Span[] }[];
  // The signed-in person can book this trainer in the app now.
  canBook: boolean;
};

export type Block = { kind: 'free' | 'booked'; from: number; to: number; minutes: number };

export type DayPlan = {
  key: string;
  blocks: Block[];
  // Minutes free and booked in all.
  free: number;
  booked: number;
  // The trainer works some of this day (booking hours).
  working: boolean;
};

const KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const two = (n: number) => String(n).padStart(2, '0');
const NB = ' ';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- Reading the database's answer ----------

function readSpans(raw: unknown): Span[] {
  if (!Array.isArray(raw)) return [];
  const out: Span[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as { from?: unknown; to?: unknown };
    const from = typeof r.from === 'string' ? Date.parse(r.from) : NaN;
    const to = typeof r.to === 'string' ? Date.parse(r.to) : NaN;
    if (Number.isFinite(from) && Number.isFinite(to) && to > from) out.push({ from, to });
  }
  return out;
}

// trainer_week's answer, checked: null when it isn't one.
export function readWeek(raw: unknown): WeekPage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const from = typeof r.from === 'string' ? r.from.slice(0, 10) : '';
  if (!KEY.test(from)) return null;
  const days = (Array.isArray(r.days) ? r.days : []).flatMap((d) => {
    if (!d || typeof d !== 'object') return [];
    const day = d as Record<string, unknown>;
    const date = typeof day.date === 'string' ? day.date.slice(0, 10) : '';
    return KEY.test(date) ? [{ date, hours: readSpans(day.hours), busy: readSpans(day.busy) }] : [];
  });
  return {
    zone: typeof r.time_zone === 'string' ? r.time_zone : '',
    from,
    days,
    canBook: r.can_book === true,
  };
}

// ---------- Times ----------

// In time order, joined where they touch or overlap.
export function joinSpans(list: Span[]): Span[] {
  const sorted = list.filter((s) => s.to > s.from).sort((a, b) => a.from - b.from || a.to - b.to);
  const out: Span[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else out.push({ from: s.from, to: s.to });
  }
  return out;
}

// The parts of each span between from and to.
export function clipSpans(list: Span[], from: number, to: number): Span[] {
  return list.map((s) => ({ from: Math.max(s.from, from), to: Math.min(s.to, to) })).filter((s) => s.to > s.from);
}

// What is left of `base` once `cut` is taken out of it.
export function cutSpans(base: Span[], cut: Span[]): Span[] {
  const cuts = joinSpans(cut);
  const out: Span[] = [];
  for (const b of joinSpans(base)) {
    let at = b.from;
    for (const c of cuts) {
      if (c.to <= at || c.from >= b.to) continue;
      if (c.from > at) out.push({ from: at, to: c.from });
      at = Math.max(at, c.to);
      if (at >= b.to) break;
    }
    if (at < b.to) out.push({ from: at, to: b.to });
  }
  return out;
}

// ---------- Days ----------

// Calendar arithmetic on 'YYYY-MM-DD': '2026-10-31' + 1 → '2026-11-01'.
export function addDays(key: string, days: number): string {
  const m = KEY.exec(key);
  const t = new Date(Date.UTC(Number(m?.[1] ?? 1970), Number(m?.[2] ?? 1) - 1, Number(m?.[3] ?? 1)) + days * DAY_MS);
  return `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`;
}

// The day of an instant on the phone's clock.
export function phoneDay(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

// When a day starts on the phone's clock.
export function phoneDayStart(key: string): number {
  const m = KEY.exec(key);
  return new Date(Number(m?.[1] ?? 1970), Number(m?.[2] ?? 1) - 1, Number(m?.[3] ?? 1)).getTime();
}

// How many minutes a zone is ahead of UTC at an instant, or null when this phone can't say.
export function zoneOffset(zone: string, at: number): number | null {
  if (!zone) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(new Date(at));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
    if (!Number.isFinite(wall)) return null;
    return Math.round((wall - Math.floor(at / MINUTE) * MINUTE) / MINUTE);
  } catch {
    return null;
  }
}

// When a day starts on a zone's clock; on the phone's clock when this phone doesn't know the zone.
export function zoneDayStart(key: string, zone: string): number {
  const m = KEY.exec(key);
  const midnight = Date.UTC(Number(m?.[1] ?? 1970), Number(m?.[2] ?? 1) - 1, Number(m?.[3] ?? 1));
  const first = zoneOffset(zone, midnight);
  if (first == null) return phoneDayStart(key);
  const guess = midnight - first * MINUTE;
  // Across a change of clocks the offset at the guess is the right one.
  const second = zoneOffset(zone, guess);
  return second == null || second === first ? guess : midnight - second * MINUTE;
}

// The day of an instant on a zone's clock; on the phone's when this phone doesn't know the zone.
export function zoneDay(at: number, zone: string): string {
  const offset = zoneOffset(zone, at);
  if (offset == null) return phoneDay(at);
  const t = new Date(at + offset * MINUTE);
  return `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`;
}

// The stretch of time page i covers: 7 of the trainer's days from their today + 7i.
export function pageSpan(today: string, zone: string, page: number): Span {
  return {
    from: zoneDayStart(addDays(today, page * PAGE_DAYS), zone),
    to: zoneDayStart(addDays(today, (page + 1) * PAGE_DAYS), zone),
  };
}

// The phone's days the week can show: from the phone's today, each day that ends by the end of the
// trainer's four weeks (all 28 when the clocks agree; one fewer when the phone is far ahead).
export function phoneDays(now: number, today: string, zone: string): string[] {
  const end = zoneDayStart(addDays(today, PAGES * PAGE_DAYS), zone);
  const out: string[] = [];
  let key = phoneDay(now);
  while (out.length < PAGES * PAGE_DAYS && phoneDayStart(addDays(key, 1)) <= end) {
    out.push(key);
    key = addDays(key, 1);
  }
  return out;
}

// The phone's days in groups of 7, as the strip pages through them.
export function weeksOf(days: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < days.length; i += PAGE_DAYS) out.push(days.slice(i, i + PAGE_DAYS));
  return out;
}

// The stretch of time some of the phone's days cover, from now on.
export function daysSpan(days: string[], now: number): Span {
  if (!days.length) return { from: now, to: now };
  return { from: Math.max(now, phoneDayStart(days[0])), to: phoneDayStart(addDays(days[days.length - 1], 1)) };
}

// The trainer's pages a stretch of time needs.
export function pagesFor(span: Span, today: string, zone: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < PAGES; i++) {
    const p = pageSpan(today, zone, i);
    if (p.from < span.to && p.to > span.from) out.push(i);
  }
  return out;
}

// One of the phone's days: its free and booked times in order, from now on. Booked times are every
// busy time (inside working hours or not); free times are the working hours nobody booked, at least
// MIN_FREE_MINUTES long.
export function planDay(key: string, pages: WeekPage[], now: number): DayPlan {
  const from = Math.max(phoneDayStart(key), now);
  const to = phoneDayStart(addDays(key, 1));
  const all = pages.flatMap((p) => p.days);
  const hours = clipSpans(joinSpans(all.flatMap((d) => d.hours)), from, to);
  const busy = clipSpans(joinSpans(all.flatMap((d) => d.busy)), from, to);
  const free = cutSpans(hours, busy).filter((s) => s.to - s.from >= MIN_FREE_MINUTES * MINUTE);
  const minutes = (s: Span) => Math.round((s.to - s.from) / MINUTE);
  const blocks: Block[] = [
    ...free.map((s) => ({ kind: 'free' as const, ...s, minutes: minutes(s) })),
    ...busy.map((s) => ({ kind: 'booked' as const, ...s, minutes: minutes(s) })),
  ].sort((a, b) => a.from - b.from);
  return {
    key,
    blocks,
    free: free.reduce((n, s) => n + minutes(s), 0),
    booked: busy.reduce((n, s) => n + minutes(s), 0),
    working: hours.length > 0,
  };
}

// Whether the trainer set working hours: any day of what has loaded has some (past hours today are
// left out by the database, so one day isn't enough to tell).
export function hasHours(pages: WeekPage[]): boolean {
  return pages.some((p) => p.days.some((d) => d.hours.length > 0));
}

// ---------- Words ----------

// '07:05', on the phone's clock.
export function clock(at: number): string {
  const d = new Date(at);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

// '45 min', '1 h', '1 h 30 min'.
export function durationWords(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}${NB}min`;
  return m ? `${h}${NB}h ${m}${NB}min` : `${h}${NB}h`;
}

// '45 minutes', '1 hour', '2 hours 30 minutes', for screen readers.
export function spokenDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h === 1 ? '1 hour' : `${h} hours`;
  const mins = m === 1 ? '1 minute' : `${m} minutes`;
  return h && m ? `${hours} ${mins}` : h ? hours : mins;
}

// What the time column says: 'Now' for what is happening now, else its start ('07:00').
export function startWords(block: Block, now: number): string {
  return block.from <= now + MINUTE ? 'Now' : clock(block.from);
}

// The line under "Free" or "Booked": 'Until 09:00 · 2 h'. A time that runs past midnight ends at '00:00'.
export function blockLine(block: Block): string {
  return `Until ${clock(block.to)} · ${durationWords(block.minutes)}`;
}

// 'Free from 07:00 to 09:00, 2 hours', for screen readers.
export function spokenBlock(block: Block, now: number): string {
  const what = block.kind === 'free' ? 'Free' : 'Booked';
  const start = block.from <= now + MINUTE ? 'now' : clock(block.from);
  return `${what} from ${start} to ${clock(block.to)}, ${spokenDuration(block.minutes)}`;
}

// The day in one line: '3 h free · 1 h booked', 'Fully booked', '2 h booked', or '' for an empty day.
export function daySummary(plan: DayPlan): string {
  if (plan.free && plan.booked) return `${durationWords(plan.free)} free · ${durationWords(plan.booked)} booked`;
  if (plan.free) return `${durationWords(plan.free)} free`;
  if (plan.booked) return plan.working ? 'Fully booked' : `${durationWords(plan.booked)} booked`;
  return '';
}

// What an empty day says: nothing more today, no working hours that day, or nothing booked (for a
// trainer without working hours, whose week shows only booked times).
export function emptyWords(key: string, today: string, withHours: boolean): string {
  if (key === today) return withHours ? 'Nothing more today.' : 'Nothing booked for the rest of today.';
  const weekday = WEEKDAYS[new Date(phoneDayStart(key)).getDay()];
  return withHours ? `No working hours on ${weekday}.` : `Nothing booked on ${weekday}.`;
}

// '12–18 Oct', '28 Oct – 3 Nov', for the week the strip shows.
export function rangeWords(first: string, last: string): string {
  const a = new Date(phoneDayStart(first));
  const b = new Date(phoneDayStart(last));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()}${NB}${MONTHS[b.getMonth()]}`;
  return `${a.getDate()}${NB}${MONTHS[a.getMonth()]} – ${b.getDate()}${NB}${MONTHS[b.getMonth()]}`;
}

// 'Africa/Johannesburg' → 'Johannesburg', 'America/New_York' → 'New York'.
export function zoneCityName(zone: string): string {
  return (zone.split('/').pop() ?? zone).replace(/_/g, ' ');
}

// The note under the week when the trainer's clock differs from the phone's at some point in the next
// four weeks: 'Times are your time. Thandi trains in London time, 1 hour behind you.' Null when the
// clocks agree (or the trainer's zone isn't known).
export function zoneNote(trainerZone: string, first: string, now: number): string | null {
  if (!trainerZone) return null;
  const phoneOffset = (at: number) => -new Date(at).getTimezoneOffset();
  const city = zoneCityName(trainerZone);
  const checks = [0, 7, 14, 21, 28].map((d) => now + d * DAY_MS);
  const offsets = checks.map((at) => zoneOffset(trainerZone, at));
  if (offsets.some((o) => o == null)) return null;
  if (offsets.every((o, i) => o === phoneOffset(checks[i]))) return null;
  const diff = (offsets[0] as number) - phoneOffset(now);
  if (!diff) return `Times are your time. ${first} trains in ${city} time.`;
  const amount = spokenDuration(Math.abs(diff));
  return `Times are your time. ${first} trains in ${city} time, ${amount} ${diff > 0 ? 'ahead of' : 'behind'} you.`;
}
