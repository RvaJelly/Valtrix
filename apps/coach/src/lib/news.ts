// News for the person: what someone else did that they should know about (a client booked or
// cancelled, someone asked to train, a trainer answered). The same file in Voltrix and Voltrix Coach.
// Below them, the words of Messages from Voltrix (lib/notices.tsx), worked out from each message's kind and facts.
// The database keeps each piece of news until it has been seen, so nothing is missed while the app is
// closed, and sends a live `news` event as it happens. RLS keeps every row the person's own.

import { inEnglish, t, type Args, type Key } from '@/i18n/runtime';
import { supabase } from '@/lib/supabase';

export type NewsKind =
  | 'booked'
  | 'requested'
  | 'cancelled'
  | 'training_request'
  | 'health'
  | 'booking_answered'
  | 'training_answered';

export type News = {
  id: string;
  kind: NewsKind;
  client_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  seen_at: string | null;
};

const COLUMNS = 'id, kind, client_id, payload, created_at, seen_at';
const DAY_MS = 86_400_000;

// The person's news, newest first: only some kinds, only unseen, only the last `days` days, a page
// of `limit` from `offset`. Errors are thrown.
export async function loadNews(
  opts: { kinds?: NewsKind[]; unseen?: boolean; days?: number; limit?: number; offset?: number } = {},
): Promise<News[]> {
  let query = supabase.from('news').select(COLUMNS);
  if (opts.kinds?.length) query = query.in('kind', opts.kinds);
  if (opts.unseen) query = query.is('seen_at', null);
  if (opts.days) query = query.gte('created_at', new Date(Date.now() - opts.days * DAY_MS).toISOString());
  const from = opts.offset ?? 0;
  const limit = opts.limit ?? 50;
  const { data, error } = await query.order('created_at', { ascending: false }).range(from, from + limit - 1);
  if (error) throw error;
  return ((data ?? []) as News[]).map((n) => ({ ...n, payload: n.payload ?? {} }));
}

// Marks these as seen.
export async function markSeen(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const { error } = await supabase.from('news').update({ seen_at: new Date().toISOString() }).in('id', ids);
  if (error) throw error;
}

// Marks every unseen one as seen, or every unseen one of these kinds.
export async function markAllSeen(kinds?: NewsKind[]): Promise<void> {
  let query = supabase.from('news').update({ seen_at: new Date().toISOString() }).is('seen_at', null);
  if (kinds?.length) query = query.in('kind', kinds);
  const { error } = await query;
  if (error) throw error;
}

// The day news was last tidied on this phone, so it happens once a day while the app runs.
let prunedOn: string | null = null;

// Once a day: removes the person's own news older than 90 days. Best effort; errors are ignored.
export async function pruneOldNews(): Promise<void> {
  const now = new Date();
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  if (prunedOn === today) return;
  prunedOn = today;
  try {
    await supabase
      .from('news')
      .delete()
      .lt('created_at', new Date(now.getTime() - 90 * DAY_MS).toISOString());
  } catch {
    // Tidying up can wait for tomorrow.
  }
}

// ---------- Messages from Voltrix ----------

// Messages from Voltrix in the language on screen (design-worldwide 7.5). The database stores each one in English
// (supabase/migrations/20261015090000_owner_centre.sql, private.send_notice); its kind and ref hold the facts, so the
// title and the standard sentence come from shared.notices keys, and the owner's own words (a reason, a warning)
// follow below as written, in English. A removal says why first in the language on screen, from its reason code, then
// the owner's words under "Note from Voltrix" (design-worldwide 7.5). A stored title or sentence is replaced only when it is exactly what the
// database writes for that kind, compared with the catalogue's own English, so nothing is lost: anything else (a
// missing fact, an unknown kind, words the database wrote another way) shows the stored English as it is.
// A store build of Voltrix Coach names no plan or subscription (lib/notices.tsx passes `store`): its own keys stand in.
// No React Native imports, for tests/notices-*.test.ts.

export type NoticeFacts = { kind: string; title: string; body: string; ref: Record<string, unknown> | null };

export type NoticeWords = {
  // The title: from a key, or the stored English when `ownTitle`.
  title: string;
  ownTitle: boolean;
  // The standard sentence in the language on screen, or null.
  standard: string | null;
  // The owner's own words, or the stored English, shown as written (in English); null when there are none.
  own: string | null;
  // The owner's words go under the label "Note from Voltrix" (a removal whose reason code gave the standard sentence).
  note: boolean;
};

type Fixed = Exclude<Key, keyof Args>;

// What a report was about, as the database names it (owner_centre.sql:2675-2676), and what a removal took away
// (`ref.kind`, :2780, :2821, :2858).
const REPORTED = ['account', 'comment', 'reel', 'story', 'post', 'profile'] as const;
type Reported = (typeof REPORTED)[number];
const REMOVED = ['reel', 'story', 'comment', 'photo'] as const;

// Why something was removed or a profile changed, by the reason code in a removal's `ref` (owner_centre.sql:235-244,
// private.reason_ok): one whole sentence each. Its English is the Owner centre's suggested words for a removal
// (lib/owner-rules.ts REASONS[].removed), which the owner usually sends as they are.
const REASON_SENTENCES = {
  spam: 'shared.notices.reason.spam',
  nudity: 'shared.notices.reason.nudity',
  sexual: 'shared.notices.reason.sexual',
  violence: 'shared.notices.reason.violence',
  hate: 'shared.notices.reason.hate',
  bullying: 'shared.notices.reason.bullying',
  harassment: 'shared.notices.reason.harassment',
  scam: 'shared.notices.reason.scam',
  impersonation: 'shared.notices.reason.impersonation',
  underage: 'shared.notices.reason.underage',
  child_safety: 'shared.notices.reason.childSafety',
  privacy: 'shared.notices.reason.privacy',
  copyright: 'shared.notices.reason.copyright',
  safety: 'shared.notices.reason.safety',
  terms: 'shared.notices.reason.terms',
  legal: 'shared.notices.reason.legal',
  other: 'shared.notices.reason.other',
} as const satisfies Record<string, Key>;
export const REASON_CODES = Object.keys(REASON_SENTENCES) as (keyof typeof REASON_SENTENCES)[];

// Voltrix accounts are for people this age and older (the Terms).
const MIN_AGE = 18;

function reasonSentence(code: unknown): string | null {
  if (typeof code !== 'string' || !Object.prototype.hasOwnProperty.call(REASON_SENTENCES, code)) return null;
  const key = REASON_SENTENCES[code as keyof typeof REASON_SENTENCES];
  return key === 'shared.notices.reason.underage' ? t(key, { age: MIN_AGE }) : t(key);
}

// The end the database adds to a warning with a date (owner_centre.sql:2970-2973): its day is written
// 'FMDD FMMonth YYYY', in English.
const SUSPENDED_FROM = /\s*If this continues, your account will be suspended from \d{1,2} \p{L}+ \d{4}\.$/u;

// Straight and curly apostrophes read the same, and isolation marks are not words.
function bare(s: string): string {
  return s.replace(/[‘’]/g, "'").replace(/[⁦-⁩]/g, '').trim();
}

function same(stored: string, english: string): boolean {
  return bare(stored) === bare(english);
}

// The stored words before the given sentence at their end ('' when they are only that sentence), or null when they
// don't end with it.
function wordsBefore(stored: string, english: string): string | null {
  const s = bare(stored);
  const tail = bare(english);
  if (s === tail) return '';
  const cut = s.length - tail.length - 1;
  if (cut < 1 || !s.endsWith(tail) || s.charAt(cut) !== ' ') return null;
  return s.slice(0, cut).trim();
}

// A calendar day 'YYYY-MM-DD' from `ref`, or null.
function dayOf(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function asStored(n: NoticeFacts): NoticeWords {
  return { title: n.title, ownTitle: true, standard: null, own: n.body.trim() || null, note: false };
}

// A title from a key, with the standard sentence and the owner's words when there are any.
function words(title: string, standard: string | null, own: string | null): NoticeWords {
  return { title, ownTitle: false, standard, own: own?.trim() || null, note: false };
}

// A removal: the title from a key, then why from the reason code and the owner's words under "Note from Voltrix";
// when the owner sent the code's own sentence, that sentence alone. An unknown code: the owner's words as before.
function removal(n: NoticeFacts, title: string, code: unknown): NoticeWords {
  const standard = reasonSentence(code);
  if (!standard) return words(title, null, n.body);
  if (same(n.body, inEnglish(() => reasonSentence(code) ?? ''))) return words(title, standard, null);
  const own = n.body.trim() || null;
  return { title, ownTitle: false, standard, own, note: own !== null };
}

// A kind whose title and sentence never change: keys when the stored words are those, else the stored words.
function fixed(n: NoticeFacts, title: Fixed, body: Fixed): NoticeWords {
  if (!same(n.title, inEnglish(() => t(title))) || !same(n.body, inEnglish(() => t(body)))) return asStored(n);
  return words(t(title), t(body), null);
}

function reportSentence(decision: unknown, what: Reported): string {
  if (decision === 'removed') return t('shared.notices.report.removed', { what });
  if (decision === 'banned') return t('shared.notices.report.banned', { what });
  return t('shared.notices.report.kept', { what });
}

export function noticeWords(n: NoticeFacts, store = false): NoticeWords {
  const ref = n.ref ?? {};
  switch (n.kind) {
    case 'ban_lifted':
      return fixed(n, 'shared.notices.banLifted.title', 'shared.notices.banLifted.body');
    case 'listing_restored':
      return fixed(n, 'shared.notices.listingRestored.title', 'shared.notices.listingRestored.body');
    case 'verified':
      return fixed(n, 'shared.notices.verified.title', 'shared.notices.verified.body');
    case 'unverified':
      return fixed(n, 'shared.notices.unverified.title', 'shared.notices.unverified.body');

    case 'report_answered': {
      if (!same(n.title, inEnglish(() => t('shared.notices.report.title')))) return asStored(n);
      const title = t('shared.notices.report.title');
      const what = REPORTED.find((w) => same(n.body, inEnglish(() => reportSentence(ref.decision, w))));
      if (!what) return words(title, null, n.body);
      return words(title, reportSentence(ref.decision, what), null);
    }

    case 'content_removed': {
      const kind = REMOVED.find((k) => k === ref.kind);
      if (!kind || !same(n.title, inEnglish(() => t('shared.notices.removed.title', { kind })))) return asStored(n);
      return removal(n, t('shared.notices.removed.title', { kind }), ref.reason_code);
    }

    case 'profile_changed':
      if (!same(n.title, inEnglish(() => t('shared.notices.profileChanged.title')))) return asStored(n);
      return removal(n, t('shared.notices.profileChanged.title'), ref.reason_code);

    // From the owner: a warning (its own title, or the standard one with an optional day) or a message.
    case 'warning': {
      if (!same(n.title, inEnglish(() => t('shared.notices.warning.title')))) return asStored(n);
      const title = t('shared.notices.warning.title');
      const until = dayOf(ref.notice_until);
      const end = until ? SUSPENDED_FROM.exec(n.body) : null;
      if (!until || !end) return words(title, null, n.body);
      return words(title, t('shared.notices.warning.until', { until }), n.body.slice(0, end.index));
    }

    case 'listing_hidden': {
      if (!same(n.title, inEnglish(() => t('shared.notices.listingHidden.title')))) return asStored(n);
      const title = t('shared.notices.listingHidden.title');
      if (same(n.body, inEnglish(() => t('shared.notices.listingHidden.body')))) {
        return words(title, t('shared.notices.listingHidden.body'), null);
      }
      return words(title, null, n.body);
    }

    case 'trial_ended': {
      if (!same(n.title, inEnglish(() => t('shared.notices.trialEnded.title')))) return asStored(n);
      const title = t(store ? 'shared.notices.trialEnded.titleStore' : 'shared.notices.trialEnded.title');
      const reason = wordsBefore(n.body, inEnglish(() => t('shared.notices.trialEnded.body')));
      if (reason === null) return words(title, null, n.body);
      return words(title, t(store ? 'shared.notices.recordsStay' : 'shared.notices.trialEnded.body'), reason);
    }

    case 'free_access': {
      if (
        same(n.title, inEnglish(() => t('shared.notices.freeAccess.carriesOn.title'))) &&
        same(n.body, inEnglish(() => t('shared.notices.freeAccess.carriesOn.body')))
      ) {
        return fixed(n, 'shared.notices.freeAccess.carriesOn.title', 'shared.notices.freeAccess.carriesOn.body');
      }
      if (
        same(n.title, inEnglish(() => t('shared.notices.freeAccess.ended.title'))) &&
        same(n.body, inEnglish(() => t('shared.notices.freeAccess.ended.body')))
      ) {
        return words(
          t('shared.notices.freeAccess.ended.title'),
          t(store ? 'shared.notices.recordsStay' : 'shared.notices.freeAccess.ended.body'),
          null,
        );
      }
      // A planned end: the day is in ref (owner_centre.sql:3194-3198), the owner's reason before the standard words.
      const ends = dayOf(ref.ends_on);
      const reason = ends ? wordsBefore(n.body, inEnglish(() => t('shared.notices.freeAccess.ends.body'))) : null;
      if (!ends || reason === null) return asStored(n);
      return words(
        t('shared.notices.freeAccess.ends.title', { ends }),
        t(store ? 'shared.notices.recordsStay' : 'shared.notices.freeAccess.ends.body'),
        reason,
      );
    }

    default:
      return asStored(n);
  }
}
