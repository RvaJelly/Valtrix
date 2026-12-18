import { useSyncExternalStore } from 'react';

import { errorKey } from '@/lib/errors';
import { dayOffset } from '@/lib/format';
import { steadyNow } from '@/lib/fresh-rule';
import { callRpc, rpcOrThrow } from '@/lib/rpc';

// Requests waiting for the trainer's answer: clients asking for a time in Voltrix, and people asking
// to train with them. The Home tab's badge counts the ones still waiting: every load of the two lists sets it
// (Home's, the Calendar's, the Requests page's), and the tab bar counts only when none of them has.

export type TimeRequest = {
  id: string;
  client_id: string;
  first_name: string;
  last_name: string | null;
  starts_at: string;
  duration_minutes: number;
  note: string | null;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn' | 'expired';
  created_at: string;
  answered_at: string | null;
  session_id: string | null;
  // Something else is at that time now.
  clashes: boolean;
};

export type PersonRequest = {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  note: string | null;
  phone: string | null;
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'expired';
  created_at: string;
  answered_at: string | null;
  client_id: string | null;
  // Only once accepted.
  email: string | null;
};

// ---------- The waiting count, for the Home tab's badge ----------

let waiting = 0;
const listeners = new Set<() => void>();

function setWaiting(n: number) {
  if (n === waiting) return;
  waiting = n;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWaitingCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => waiting,
    () => 0,
  );
}

function countWaiting(times: TimeRequest[], people: PersonRequest[], now = Date.now()) {
  return (
    times.filter((t) => t.status === 'pending' && Date.parse(t.starts_at) > now).length +
    people.filter((p) => p.status === 'pending').length
  );
}

// Loads of the two lists, numbered: only the newest answer sets the count, and a request answered here
// (answeredOne) isn't put back by an answer that was already on its way.
let started = 0;
let countedBy = 0;
// When the newest load that answered started, and the loads still on their way (on the steady clock).
let answeredFrom = -Infinity;
const running = new Set<{ at: number; done: Promise<boolean> }>();

// Home counts them itself while it shows (it loads them at the same moments), so the tab bar doesn't.
let homeShows = false;
export function setHomeShows(shows: boolean) {
  homeShows = shows;
}
export function homeCounts() {
  return homeShows;
}

async function fetchRequests(): Promise<{ times: TimeRequest[]; people: PersonRequest[] } | null> {
  const [times, people] = await Promise.all([
    callRpc<TimeRequest[]>('booking_requests_for_me'),
    callRpc<PersonRequest[]>('training_requests_for_me'),
  ]);
  if (times.missing && people.missing) return null;
  const t = (times.data ?? []).map((r) => ({
    ...r,
    duration_minutes: Number(r.duration_minutes),
    clashes: !!r.clashes,
  }));
  return { times: t, people: people.data ?? [] };
}

// Both lists, waiting ones first, or null on an older database (nothing to show). Errors are thrown.
// Also sets the waiting count.
export function loadRequests(): Promise<{ times: TimeRequest[]; people: PersonRequest[] } | null> {
  const n = ++started;
  const at = steadyNow();
  const answer = fetchRequests().then((lists) => {
    if (n > countedBy) {
      countedBy = n;
      setWaiting(lists ? countWaiting(lists.times, lists.people) : 0);
    }
    answeredFrom = Math.max(answeredFrom, at);
    return lists;
  });
  const run = {
    at,
    done: answer.then(
      () => true,
      () => false,
    ),
  };
  running.add(run);
  run.done.then(() => running.delete(run));
  return answer;
}

// Counts again, unless a load that started at `since` or later (on the steady clock) already has or is on its
// way (then its answer is awaited, and if it fails this one asks). Answers whether the count is that fresh;
// failures keep the last count.
export async function refreshWaitingCount(since: number): Promise<boolean> {
  if (answeredFrom >= since) return true;
  for (const run of running) if (run.at >= since && (await run.done)) return true;
  try {
    await loadRequests();
    return true;
  } catch {
    // The badge keeps what it showed.
    return false;
  }
}

// Approves (making the session, answering its id) or declines a time asked for. Refusals are thrown
// as they come; a time filled since carries the hint 'busy' (see isBusy).
export async function answerTime(id: string, approve: boolean, evenIfBusy = false): Promise<string | null> {
  const session = await rpcOrThrow<string | null>('answer_booking', {
    p_request: id,
    p_approve: approve,
    p_even_if_busy: evenIfBusy,
  });
  return session ?? null;
}

// Accepts (linking the person as a client, answering the client row) or declines someone asking to
// train; `block` also blocks them.
export async function answerPerson(id: string, accept: boolean, block = false): Promise<string | null> {
  const client = await rpcOrThrow<string | null>('answer_request', {
    p_request: id,
    p_accept: accept,
    p_block: block,
  });
  return client ?? null;
}

// The trainer has something else at that time now.
export function isBusy(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { hint?: unknown }).hint === 'busy';
}

// Refusals from answer_booking and answer_request that mean the request isn't waiting any more (the client withdrew
// it, its time passed, it was answered already or is gone, the client is archived): the request sheets turn their
// buttons off. Compared by key (design-worldwide 7.9), never by the English sentence; tests/request-keys.test.ts
// reads the sentences from the migrations and checks that each lands on one of these keys, or not.
export const SETTLED_KEYS: readonly string[] = [
  'errors.server.clientWithdrewRequest',
  'errors.server.requestExpiredTimePassed',
  'errors.server.answeredRequestAlready',
  'errors.server.requestNoLongerAvailable',
  'errors.server.clientArchivedRestoreFirst',
];

// Whether a refusal settled the request.
export function isSettled(e: unknown): boolean {
  const key = errorKey(e);
  return !!key && SETTLED_KEYS.includes(key);
}

// How long ago a request was made, for the sentences that say so (coach.home.sheet.asked, person.askedToTrain):
// now within the last minute, recent within the last week (the sentence writes a relative time), older before that
// (the sentence writes the date). The same rule as ago() in lib/format.ts.
export type AskedAge = 'now' | 'recent' | 'older';
export function askedAge(iso: string, now = Date.now()): AskedAge {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (!(minutes >= 1)) return 'now';
  return dayOffset(new Date(iso), new Date(now)) <= -7 ? 'older' : 'recent';
}

// Removes one request from the count straight away (it was answered here). Answers already on their way don't
// count it again; the next load does.
export function answeredOne() {
  countedBy = started;
  setWaiting(Math.max(0, waiting - 1));
}
