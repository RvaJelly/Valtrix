// "Needs you" on Home: the clients with something for the trainer to do today, one reason each,
// the most important first. The rules are narrow so a row always means something to do, and
// doing it clears the row. The words are the coach.home.need messages; the dates in them are days
// ('YYYY-MM-DD'), which the messages write for the person's language.

import type { Href } from 'expo-router';

import { t, type Key } from '@/i18n/runtime';
import { unitText } from '@/lib/format';
import type { ClientOverview } from '@/lib/overview';

export type NeedKind = 'check_in' | 'health' | 'quiet' | 'missed_check_in' | 'no_shows' | 'pack' | 'owes' | 'invite';

export type Need = {
  kind: NeedKind;
  client: ClientOverview;
  subtitle: string;
  // When it started (ms): the longest waiting comes first within a reason.
  since: number;
  href: Href;
  // A button at the end of the row: a chat with the client, the WhatsApp invite, Sell a pack or Mark
  // paid.
  trailing: 'message' | 'whatsapp' | 'sell' | 'paid' | null;
};

// People's safety and answers before money, money before invites.
export const NEED_KINDS: NeedKind[] = [
  'check_in',
  'health',
  'quiet',
  'missed_check_in',
  'no_shows',
  'pack',
  'owes',
  'invite',
];

// The heading over each reason on the Needs you page.
export const NEED_TITLES: Record<NeedKind, Key> = {
  check_in: 'coach.home.needs.kind.checkIn',
  health: 'coach.home.needs.kind.health',
  quiet: 'coach.home.needs.kind.quiet',
  missed_check_in: 'coach.home.needs.kind.missedCheckIn',
  no_shows: 'coach.home.needs.kind.noShows',
  pack: 'coach.home.needs.kind.pack',
  owes: 'coach.home.needs.kind.owes',
  invite: 'coach.home.needs.kind.invite',
};

const DAY_MS = 86_400_000;
// No-shows count over this many days (clients_overview's no_shows_30d).
const NO_SHOW_DAYS = 30;

function utc(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function keyOf(time: number) {
  const d = new Date(time);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

// The person's own day for a moment in time.
function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysFrom(from: string, to: string) {
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}

// How long ago, in a few words: "20 min", "3 h", "2 days" (CLDR's short units, the days a catalogue plural).
export function waitedFor(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return unitText(Math.max(1, minutes), 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return unitText(hours, 'hour');
  return t('coach.home.need.waitedDays', { count: Math.floor(hours / 24) });
}

// The newest weekly check-in that has closed: the week before last until Thursday, last week from
// Friday (when the check-in opens) to Sunday. The same rule as the client's check-in.
export function closedCheckInWeek(today: string): string {
  const weekday = ((new Date(utc(today)).getUTCDay() + 6) % 7) + 1;
  const monday = utc(today) - (weekday - 1) * DAY_MS;
  return keyOf(monday - (weekday >= 5 ? 7 : 14) * DAY_MS);
}

function clientHref(id: string, params?: Record<string, string>): Href {
  return { pathname: '/clients/[id]', params: { id, ...params } };
}

// Every reason a client needs the trainer, in the order of NEED_KINDS. `money` writes an amount in
// the trainer's currency (lib/money.ts formatMoney).
export function needsOf(row: ClientOverview, today: string, now: number, money: (cents: number) => string): Need[] {
  if (row.status !== 'active') return [];
  // Someone who said no to Voltrix, left it or deleted their account only needs the trainer for money:
  // a pack running out or money owed still count.
  const offApp = row.app_status === 'declined' || row.app_status === 'left' || row.app_status === 'gone';
  const needs: Need[] = [];
  const id = row.client_id;

  if (!offApp && row.unanswered_check_ins > 0) {
    const since = row.unanswered_since ? Date.parse(row.unanswered_since) : now;
    needs.push({
      kind: 'check_in',
      client: row,
      subtitle: t('coach.home.need.checkIn', {
        count: row.unanswered_check_ins,
        since: row.unanswered_since ? 'known' : 'new',
        waited: row.unanswered_since ? waitedFor(row.unanswered_since, now) : '',
      }),
      since,
      href: clientHref(id, {
        tab: 'progress',
        ...(row.unanswered_check_in_id ? { checkIn: row.unanswered_check_in_id } : {}),
      }),
      trailing: null,
    });
  }

  if (!offApp && row.health === 'doctor') {
    const signed = row.health_signed_at ? localDay(row.health_signed_at) : null;
    needs.push({
      kind: 'health',
      client: row,
      subtitle: t('coach.home.need.healthYes', { signed: signed ? 'yes' : 'no', day: signed ?? '' }),
      since: row.health_signed_at ? Date.parse(row.health_signed_at) : now,
      href: { pathname: '/clients/[id]/health', params: { id } },
      trailing: null,
    });
  }

  if (!offApp && row.linked && row.plan_planned_week > 0) {
    const last =
      [row.last_workout_on, row.last_tick_on]
        .filter((d): d is string => !!d)
        .sort()
        .pop() ?? null;
    if (last) {
      const days = daysFrom(last, today);
      if (days >= 7) {
        needs.push({
          kind: 'quiet',
          client: row,
          subtitle: t('coach.home.need.quietDays', { days }),
          since: utc(last),
          href: clientHref(id, { tab: 'plan' }),
          trailing: 'message',
        });
      }
    } else if (row.joined_at && daysFrom(localDay(row.joined_at), today) >= 7) {
      needs.push({
        kind: 'quiet',
        client: row,
        subtitle: t('coach.home.need.quietJoined'),
        since: Date.parse(row.joined_at),
        href: clientHref(id, { tab: 'plan' }),
        trailing: 'message',
      });
    }
  }

  if (!offApp && row.linked && row.last_check_in_week) {
    const closed = closedCheckInWeek(today);
    const opened = keyOf(utc(closed) + 4 * DAY_MS);
    if (row.last_check_in_week < closed && row.joined_at && localDay(row.joined_at) < opened) {
      needs.push({
        kind: 'missed_check_in',
        client: row,
        subtitle: t('coach.home.need.missedCheckIn', { day: closed }),
        since: utc(row.last_check_in_week),
        href: clientHref(id, { tab: 'progress' }),
        trailing: 'message',
      });
    }
  }

  if (!offApp && row.no_shows_30d >= 2) {
    needs.push({
      kind: 'no_shows',
      client: row,
      subtitle: t('coach.home.need.noShows', { count: row.no_shows_30d, days: NO_SHOW_DAYS }),
      // More no-shows first.
      since: now - row.no_shows_30d * DAY_MS,
      href: { pathname: '/clients/[id]/sessions', params: { id, show: 'no_show' } },
      trailing: null,
    });
  }

  if (row.pack_id && (row.pack_expires_on == null || row.pack_expires_on >= today)) {
    const endsSoon = row.pack_left > 0 && row.pack_expires_on != null && daysFrom(today, row.pack_expires_on) <= 7;
    if (row.pack_left === 0 || endsSoon) {
      needs.push({
        kind: 'pack',
        client: row,
        subtitle: t('coach.home.need.pack', { sessions: row.pack_left, day: row.pack_expires_on ?? '' }),
        // Used up first, then the soonest end.
        since: row.pack_left === 0 ? 0 : utc(row.pack_expires_on!),
        href: { pathname: '/clients/[id]/money', params: { id } },
        trailing: 'sell',
      });
    }
  }

  if (row.owed_cents > 0 && row.owed_since && daysFrom(row.owed_since, today) >= 14) {
    needs.push({
      kind: 'owes',
      client: row,
      subtitle: t('coach.home.need.owes', {
        money: money(row.owed_cents),
        day: row.owed_since,
        other: row.owed_other ? 'yes' : 'no',
      }),
      since: utc(row.owed_since),
      href: { pathname: '/clients/[id]/money', params: { id } },
      trailing: 'paid',
    });
  }

  if (!offApp && !row.linked && (row.app_status === 'not_on_app' || row.app_status === 'invited')) {
    const ask = row.invite_shared_at ?? (row.email ? row.invited_at : null);
    if (!ask) {
      if (!row.email && daysFrom(localDay(row.created_at), today) <= 30) {
        needs.push({
          kind: 'invite',
          client: row,
          subtitle: t('coach.home.need.notInvited'),
          since: Date.parse(row.created_at),
          href: clientHref(id),
          trailing: 'whatsapp',
        });
      }
    } else {
      const days = daysFrom(localDay(ask), today);
      if (days >= 3 && days <= 30) {
        needs.push({
          kind: 'invite',
          client: row,
          subtitle: t('coach.home.need.inviteSent', { days }),
          since: Date.parse(ask),
          href: clientHref(id),
          trailing: 'whatsapp',
        });
      }
    }
  }
  return needs;
}

function byReason(a: Need, b: Need) {
  return NEED_KINDS.indexOf(a.kind) - NEED_KINDS.indexOf(b.kind) || a.since - b.since;
}

// Home: one row per client with their most important reason, at most `limit`; `more` when other
// clients need something too.
export function needsYou(
  rows: ClientOverview[],
  today: string,
  now: number,
  limit: number,
  money: (cents: number) => string,
): { rows: Need[]; more: boolean; total: number } {
  const first = rows
    .map((row) => needsOf(row, today, now, money)[0])
    .filter((n): n is Need => !!n)
    .sort(byReason);
  return { rows: first.slice(0, limit), more: first.length > limit, total: first.length };
}

// The Needs you page: every reason of every client, grouped by reason.
export function needsYouAll(
  rows: ClientOverview[],
  today: string,
  now: number,
  money: (cents: number) => string,
): Record<NeedKind, Need[]> {
  const all = Object.fromEntries(NEED_KINDS.map((k) => [k, [] as Need[]])) as Record<NeedKind, Need[]>;
  for (const row of rows) for (const need of needsOf(row, today, now, money)) all[need.kind].push(need);
  for (const kind of NEED_KINDS) all[kind].sort(byReason);
  return all;
}

// What the empty Needs you says.
export const NEEDS_EMPTY: Key = 'coach.home.needs.empty.message';
