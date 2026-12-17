// The days a step sync reads and how Health Connect's answers become them (PLAN H1, decisions 3 to 5). Pure: no
// React Native, so the unit tests load it (tests/health-days.test.ts).
//
// Days are the phone's own calendar days, as every habit is (lib/habits.ts): a day starts at local midnight, also on
// a day whose clocks change, and a phone that moves to another time zone counts from then on in the new one.

// A day of the year as the habit rows key it: '2026-12-17', in the phone's time zone.
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Local midnight that starts the day n days from date's own day (n may be negative).
export function startOfLocalDay(date: Date, n = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

// Every sync reads the last 7 days (a watch can upload late); the first one, right after the phone connects, the last
// 30, Health Connect's own window before a permission was first granted (so no READ_HEALTH_DATA_HISTORY).
export const SYNC_DAYS = 7;
export const FIRST_SYNC_DAYS = 30;

export type SyncRange = { from: Date; to: Date; days: string[] };

// The days to read, oldest first, ending today: 30 at the first sync, else 7, stretched back to include any day the
// person asked to take from the phone again (never more than the first sync's 30).
export function syncRange(now: Date, first: boolean, force: readonly string[] = []): SyncRange {
  let count = first ? FIRST_SYNC_DAYS : SYNC_DAYS;
  const asked = force.filter((d) => d <= localDay(now)).sort()[0];
  while (asked && count < FIRST_SYNC_DAYS && localDay(startOfLocalDay(now, -(count - 1))) > asked) count += 1;
  const days = Array.from({ length: count }, (_, i) => localDay(startOfLocalDay(now, i - (count - 1))));
  return { from: startOfLocalDay(now, -(count - 1)), to: now, days };
}

// The day a Health Connect bucket counts for. aggregateGroupByPeriod with a period of one day answers each bucket's
// start as the phone's local date and time ('2026-12-17T00:00'), so its first ten characters are the day.
export function bucketDay(startTime: unknown): string | null {
  if (typeof startTime !== 'string') return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(startTime);
  return m ? m[1] : null;
}

export const MAX_STEPS = 200000;

export type StepEntry = { day: string; steps: number };

// The daily totals to save: the days of the range that Health Connect has steps for, whole and within the
// database's limits, oldest first. A day with nothing counted is left out, so it never writes a 0 over a day, except
// a day the person asked to take from the phone again ("Use my phone's count"): the phone's count for it is 0, and
// the card then says so instead of staying "Set by you" with no reason.
export function entriesOf(
  totals: Readonly<Record<string, number>>,
  range: SyncRange,
  force: readonly string[] = [],
): StepEntry[] {
  const out: StepEntry[] = [];
  for (const day of range.days) {
    const n = totals[day];
    const counted = typeof n === 'number' && Number.isFinite(n) && n > 0;
    if (counted) out.push({ day, steps: Math.min(MAX_STEPS, Math.round(n)) });
    else if (force.includes(day)) out.push({ day, steps: 0 });
  }
  return out;
}

// What a saved day says about its steps, as lib/habits.ts reads it.
export type SavedSteps = { steps: number; steps_source: 'manual' | 'health' };

// Steps typed by the person (or added with the quick button) win over the phone's count: the database keeps them, so
// the phone does not send them, unless the person asked to take that day from the phone again. A day with no steps
// typed (a row made by water or sleep) takes the phone's count, as does a day the phone saved before. A day the phone
// would save unchanged is not sent again, except today: sending it each time keeps today's steps_synced_at the time of
// the last sync, which the trainer's view (H4) shows.
export function isTyped(saved: SavedSteps | null | undefined): boolean {
  return !!saved && saved.steps_source === 'manual' && saved.steps > 0;
}

export function planSync(
  entries: readonly StepEntry[],
  saved: Readonly<Record<string, SavedSteps | undefined>>,
  force: readonly string[] = [],
  today: string | null = null,
): StepEntry[] {
  return entries.filter((e) => {
    const row = saved[e.day];
    if (force.includes(e.day)) return true;
    if (isTyped(row)) return false;
    if (e.day === today) return true;
    return !(row && row.steps_source === 'health' && row.steps === e.steps);
  });
}

// The app starting or coming back to the front reads Health Connect at most once every 10 minutes.
export const FOREGROUND_EVERY_MS = 10 * 60_000;

export function throttled(lastAttemptAt: string | null | undefined, now: Date, every = FOREGROUND_EVERY_MS): boolean {
  if (!lastAttemptAt) return false;
  const last = Date.parse(lastAttemptAt);
  if (!Number.isFinite(last)) return false;
  // A clock set back makes the last try look in the future: try again.
  return now.getTime() >= last && now.getTime() - last < every;
}
