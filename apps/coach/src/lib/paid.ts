import AsyncStorage from '@react-native-async-storage/async-storage';

import { t, type Key } from '@/i18n/runtime';
import { callRpc, rpcOrThrow } from '@/lib/rpc';
import { dayFromKey } from '@/lib/zones';

// Paid or not: the trainer's own record of money that changed hands (cash, EFT, a card machine).
// Voltrix moves no money. A session not on a pack, or a pack, is paid on a day and in a way; what a
// client owes is counted by the database from what isn't.

export type PayMethod = 'cash' | 'eft' | 'card' | 'other';

// The catalogue's word for each way, by its code.
export const PAY_KEYS: Record<PayMethod, Key> = {
  cash: 'coach.money.method.cash',
  eft: 'coach.money.method.eft',
  card: 'coach.money.method.card',
  other: 'coach.money.method.other',
};

// Each way's word in the app's language, read when used. Kept for the pages that show it on its own; a sentence
// passes the way as a code (payCode) and words it itself.
export const PAY_METHODS: Record<PayMethod, string> = {
  get cash() {
    return t(PAY_KEYS.cash);
  },
  get eft() {
    return t(PAY_KEYS.eft);
  },
  get card() {
    return t(PAY_KEYS.card);
  },
  get other() {
    return t(PAY_KEYS.other);
  },
};

// The ways as the catalogue's messages take them: `other` is a select's fallback there, so the fourth way is
// `otherWay`; a payment whose way wasn't noted is `unknown`.
export function payCode(method: PayMethod): 'cash' | 'eft' | 'card' | 'otherWay';
export function payCode(method: PayMethod | null): 'cash' | 'eft' | 'card' | 'otherWay' | 'unknown';
export function payCode(method: PayMethod | null) {
  if (!method) return 'unknown';
  return method === 'other' ? 'otherWay' : method;
}

// A way's word for each choice, last used first: the options of the chips that pick one.
export function methodOptions(order: PayMethod[]): Record<PayMethod, string> {
  return Object.fromEntries(order.map((m) => [m, t(PAY_KEYS[m])])) as Record<PayMethod, string>;
}

export const PAY_ICONS = {
  cash: 'cash-outline',
  eft: 'swap-horizontal-outline',
  card: 'card-outline',
  other: 'ellipsis-horizontal-outline',
} as const;

export type OwedItem = {
  kind: 'session' | 'pack';
  id: string;
  // The session's day, or the day the pack was sold (the trainer's clock).
  day: string;
  starts_at: string | null;
  status: string | null;
  // A pack's size.
  sessions: number | null;
  cents: number;
  currency: string;
};

// What one client owes now, oldest first (sessions done and charged no-shows not on a pack and not
// paid, and packs not paid). Errors are thrown; an older database answers an empty list.
export async function loadOwed(clientId: string): Promise<OwedItem[]> {
  const answer = await callRpc<OwedItem[]>('owed_items', { p_client: clientId });
  if (answer.missing) return [];
  return (answer.data ?? []).map((i) => ({
    ...i,
    cents: Number(i.cents ?? 0),
    sessions: i.sessions == null ? null : Number(i.sessions),
  }));
}

// Marks sessions and packs paid on a day in a way, or unpaid (paidOn null). Answers how many changed.
export async function setPaid(
  sessions: string[],
  packs: string[],
  paidOn: string | null,
  method?: PayMethod | null,
): Promise<number> {
  const changed = await rpcOrThrow<number>('set_paid', {
    p_sessions: sessions,
    p_packs: packs,
    p_paid_on: paidOn,
    p_method: paidOn ? (method ?? null) : null,
  });
  return Number(changed ?? 0);
}

const LAST_METHOD = 'voltrix.coach.lastPayMethod';

// The way the trainer marked something paid last on this phone, so it comes first next time.
export async function lastMethod(): Promise<PayMethod | null> {
  try {
    const value = await AsyncStorage.getItem(LAST_METHOD);
    return value && value in PAY_KEYS ? (value as PayMethod) : null;
  } catch {
    return null;
  }
}

export async function rememberMethod(m: PayMethod): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_METHOD, m);
  } catch {
    // Only the order of the choices depends on it.
  }
}

// The four ways, the last used first.
export function methodsInOrder(last: PayMethod | null): PayMethod[] {
  const all = Object.keys(PAY_KEYS) as PayMethod[];
  return last ? [last, ...all.filter((m) => m !== last)] : all;
}

// Whether a client's name can go in a sentence: a sentence for no name is its own branch (DECISIONS.md:48-49).
export function personOf(first: string | null | undefined): 'named' | 'unknown' {
  return first && first.trim() ? 'named' : 'unknown';
}

// Whether a day is in this year (a date shows without its year) or another (with it).
export function yearOf(d: Date, now = new Date()): 'thisYear' | 'otherYear' {
  return d.getFullYear() === now.getFullYear() ? 'thisYear' : 'otherYear';
}

// What a client owes, in the same words on every page: "4 items · since 25 Sep", "Archived · 1 item", or "Owed in
// another currency" when all of it is in another currency. A count never breaks from its word.
export function owedLine(count: number, since: string | null, other = false, archived = false): string {
  return t('coach.money.owed.line', {
    archived: archived ? 'yes' : 'no',
    count,
    dated: since ? 'yes' : 'no',
    since: since ? dayFromKey(since) : new Date(0),
    other: other ? 'yes' : 'no',
  });
}

// The texts itemCount() gave, to their counts, so that owedWords() words them whole (owedLine).
const counted = new Map<string, number>();

// Kept for the pages that build the line from itemCount() (components/client-overview.tsx); owedLine() says it in
// one message. A `what` from itemCount() is worded whole; any other text goes in as it is.
export function owedWords(what: string, since: string | null, other = false): string {
  const count = counted.get(what);
  if (count !== undefined) return owedLine(count, since, other);
  return t('coach.money.owed.since', {
    what,
    dated: since ? 'yes' : 'no',
    since: since ? dayFromKey(since) : new Date(0),
    other: other ? 'yes' : 'no',
  });
}

// "1 item", "4 items".
export function itemCount(n: number): string {
  const text = t('coach.money.owed.items', { count: n });
  if (counted.size > 200) counted.clear();
  counted.set(text, n);
  return text;
}
