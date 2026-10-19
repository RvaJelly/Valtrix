// The freshness rule shared by the screens and the live connection (the same file in Voltrix and Voltrix Coach).
// Pure: no imports, so it is tested as it is (with a made-up clock). lib/app-active.ts wraps it for screens and
// providers; lib/chat-live.tsx uses it to ask the server what was missed while the live connection was down.
//
// - A screen reloads when it comes into view, when the app comes back to the front, or when the live connection
//   comes back, but only when its data is older than its limit, or something was missed, or live updates are down
//   (then every chance reloads, as before).
// - Missed news: when the live connection comes back (and when it first connects after the app opens), the app
//   asks my_inbox_since() which kinds of message were sent to this person meanwhile and how long ago. Any doubt (an
//   error, an older database, a slow answer, an answer that isn't what was agreed) counts as everything missed, just
//   now, so every screen reloads as before.

// A message is stamped when its change starts saving, and the change is visible once the save is done: a load
// that starts this long after the stamp surely has it (so does one that starts after the server said it was sent).
export const COMMIT_MS = 10_000;
// The question itself may take this long to reach the server; a slower answer isn't trusted.
export const TRANSIT_MS = 60_000;
// How long a connection can be dead before the app notices (the live connection's heartbeat runs every 25 s),
// plus how long Supabase may take to pass a message on.
export const DETECT_MS = 120_000;
// The server answers for at most a day.
export const MAX_WINDOW_S = 86_400;
// Back after this long away, the phone may have lost the live connection without the app knowing yet (a new
// network, a mobile network forgetting an idle connection): coming back then counts as live updates being down.
export const AWAY_MS = 30_000;

// What was missed: the kinds of inbox message (null: unknown, so all of them; empty: nothing), and the time (on the
// app's steady clock) from which a load surely shows it.
export type Missed = { kinds: string[] | null; at: number };

// Everything, just now: what any doubt means.
export const missedAll = (now: number): Missed => ({ kinds: null, at: now });

// A clock that never goes back and that keeps counting while the phone sleeps: it moves on by the larger of what
// the wall clock and the monotonic clock moved since the last reading. A wall clock set back doesn't shrink a
// gap, and a monotonic clock that stops while an iPhone sleeps doesn't either.
export function makeSteadyClock(wall: () => number, mono: () => number) {
  const moved = (from: number, to: number) => (Number.isFinite(to - from) ? to - from : 0);
  let lastWall = wall();
  let lastMono = mono();
  let t = Number.isFinite(lastWall) ? lastWall : 0;
  return () => {
    const w = wall();
    const m = mono();
    t += Math.max(moved(lastWall, w), moved(lastMono, m), 0);
    if (Number.isFinite(w)) lastWall = w;
    if (Number.isFinite(m)) lastMono = m;
    return t;
  };
}

const perf = (globalThis as { performance?: { now?: () => number } }).performance;
export const steadyNow = makeSteadyClock(
  () => Date.now(),
  () => (typeof perf?.now === 'function' ? perf.now() : Date.now()),
);

// The window to ask my_inbox_since() for, in whole seconds, so that it surely starts before needFrom even if the
// question takes up to TRANSIT_MS to arrive. null: longer than the server answers for (count everything as missed).
export function windowSeconds(needFrom: number, sentAt: number): number | null {
  const seconds = Math.ceil((Math.max(0, sentAt - needFrom) + TRANSIT_MS) / 1000);
  return seconds > MAX_WINDOW_S ? null : seconds;
}

// What my_inbox_since()'s answer says was sent after needFrom. null: nothing. Anything unexpected: everything.
// The newest message of each kind was sent newest_ms before the server answered, which was at answeredAt at
// the latest; a kind counts when that can be at or after needFrom. A load shows it once it starts COMMIT_MS after
// the newest was sent, or after the answer came (the server only sees a message once its change is saved).
export function missedFrom(answer: unknown, needFrom: number, sentAt: number, answeredAt: number): Missed | null {
  if (answeredAt - sentAt > TRANSIT_MS) return missedAll(answeredAt);
  const a = answer as { complete?: unknown; kinds?: unknown } | null;
  if (!a || typeof a !== 'object' || Array.isArray(a) || a.complete !== true) return missedAll(answeredAt);
  const kinds = a.kinds;
  if (!kinds || typeof kinds !== 'object' || Array.isArray(kinds)) return missedAll(answeredAt);
  const names: string[] = [];
  let at = -Infinity;
  for (const [name, value] of Object.entries(kinds as Record<string, unknown>)) {
    const v = value as { count?: unknown; newest_ms?: unknown } | null;
    if (!v || typeof v !== 'object' || typeof v.count !== 'number' || typeof v.newest_ms !== 'number') {
      return missedAll(answeredAt);
    }
    if (!(v.count > 0) || !Number.isFinite(v.newest_ms) || v.newest_ms < 0) return missedAll(answeredAt);
    const sent = answeredAt - v.newest_ms;
    if (sent < needFrom) continue;
    names.push(name);
    at = Math.max(at, sent);
  }
  return names.length ? { kinds: names.sort(), at: Math.min(at + COMMIT_MS, answeredAt) } : null;
}

// Whether missed news is about any of these kinds (null: any kind).
export function concerns(missed: Missed, kinds: readonly string[] | null) {
  if (!missed.kinds) return true;
  if (!missed.kinds.length) return false;
  return !kinds || missed.kinds.some((k) => kinds.includes(k));
}

// One screen's (or provider's) data: when it was loaded, and whether a reload is due.
export class FreshRule {
  maxAgeMs: number;
  kinds: readonly string[] | null;
  // When the newest load that succeeded started.
  private okFrom = -Infinity;
  // When each load still running started, and when the newest load (running or not) started.
  private running: number[] = [];
  private lastStart = -Infinity;
  // News that no load has shown yet: a load must start at or after this time and succeed.
  private dirtyFrom: number | null = null;
  // Loads that started before this were for data that is gone (another account): they don't count.
  private resetAt = -Infinity;

  constructor(maxAgeSeconds: number, kinds: readonly string[] | null = null) {
    this.maxAgeMs = maxAgeSeconds * 1000;
    this.kinds = kinds;
  }

  configure(maxAgeSeconds: number, kinds: readonly string[] | null = null) {
    this.maxAgeMs = maxAgeSeconds * 1000;
    this.kinds = kinds;
  }

  private latestRun() {
    return this.running.length ? Math.max(...this.running) : -Infinity;
  }

  // A load that started at or after `from` succeeded, or is running.
  private covered(from: number) {
    return this.okFrom >= from || this.latestRun() >= from;
  }

  // The screen came into view, the app came back to the front, or the live connection came back with nothing
  // missed. live: live updates are coming in now. True: load now.
  due(now: number, live: boolean): boolean {
    if (this.dirtyFrom !== null && !this.covered(this.dirtyFrom)) return true;
    const newest = Math.max(this.okFrom, this.latestRun());
    // Without live updates every chance reloads, as before (a load started in the last 2 seconds is enough).
    if (!live) return now - this.lastStart >= 2000;
    return now - newest >= this.maxAgeMs;
  }

  // News was missed while the live connection was down. True: load now.
  missed(missed: Missed): boolean {
    if (!concerns(missed, this.kinds)) return false;
    const from = missed.at;
    if (this.okFrom >= from) return false;
    this.dirtyFrom = Math.max(this.dirtyFrom ?? -Infinity, from);
    // A load that started late enough is running: it shows the news (if it fails, the next chance reloads).
    return this.latestRun() < from;
  }

  // Something changed while the screen couldn't show it (hidden): the next chance reloads.
  stale(now: number) {
    this.dirtyFrom = Math.max(this.dirtyFrom ?? -Infinity, now);
  }

  // A load starts now; finished() gets the same time back.
  started(now: number) {
    this.running.push(now);
    this.lastStart = Math.max(this.lastStart, now);
    return now;
  }

  // False: the load started before reset(), so what it loaded is for data that is gone.
  finished(startedAt: number, ok: boolean) {
    if (startedAt < this.resetAt) return false;
    const i = this.running.indexOf(startedAt);
    if (i >= 0) this.running.splice(i, 1);
    if (!ok) return true;
    this.okFrom = Math.max(this.okFrom, startedAt);
    if (this.dirtyFrom !== null && startedAt >= this.dirtyFrom) this.dirtyFrom = null;
    return true;
  }

  // The data is gone (signed out, another account): the next chance loads, and loads still running don't count.
  reset(now: number) {
    this.okFrom = -Infinity;
    this.dirtyFrom = null;
    this.running = [];
    this.lastStart = -Infinity;
    this.resetAt = now;
  }
}
