// Messages from Voltrix in the language on screen (design-worldwide 7.5). The database stores each one in English
// (supabase/migrations/20261015090000_owner_centre.sql, private.send_notice); its kind and ref hold the facts, so the
// title and the standard sentence come from shared.notices keys, and the owner's own words (a reason, a warning)
// follow below as written, in English. A stored title or sentence is replaced only when it is exactly what the
// database writes for that kind, compared with the catalogue's own English, so nothing is lost: anything else (a
// missing fact, an unknown kind, words the database wrote another way) shows the stored English as it is.
// A store build of Voltrix Coach names no plan or subscription (lib/notices.tsx passes `store`): its own keys stand in.
// Pure, for tests/notices-*.test.ts. Identical in both apps.
import { inEnglish, t, type Args, type Key } from '@/i18n/runtime';

export type NoticeFacts = { kind: string; title: string; body: string; ref: Record<string, unknown> | null };

export type NoticeWords = {
  // The title: from a key, or the stored English when `ownTitle`.
  title: string;
  ownTitle: boolean;
  // The standard sentence in the language on screen, or null.
  standard: string | null;
  // The owner's own words, or the stored English, shown as written (in English); null when there are none.
  own: string | null;
};

type Fixed = Exclude<Key, keyof Args>;

// What a report was about, as the database names it (owner_centre.sql:2675-2676), and what a removal took away
// (`ref.kind`, :2780, :2821, :2858).
const REPORTED = ['account', 'comment', 'reel', 'story', 'post', 'profile'] as const;
type Reported = (typeof REPORTED)[number];
const REMOVED = ['reel', 'story', 'comment', 'photo'] as const;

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
  return { title: n.title, ownTitle: true, standard: null, own: n.body.trim() || null };
}

// A kind whose title and sentence never change: keys when the stored words are those, else the stored words.
function fixed(n: NoticeFacts, title: Fixed, body: Fixed): NoticeWords {
  if (!same(n.title, inEnglish(() => t(title))) || !same(n.body, inEnglish(() => t(body)))) return asStored(n);
  return { title: t(title), ownTitle: false, standard: t(body), own: null };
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
      if (!what) return { title, ownTitle: false, standard: null, own: n.body.trim() || null };
      return { title, ownTitle: false, standard: reportSentence(ref.decision, what), own: null };
    }

    case 'content_removed': {
      const kind = REMOVED.find((k) => k === ref.kind);
      if (!kind || !same(n.title, inEnglish(() => t('shared.notices.removed.title', { kind })))) return asStored(n);
      return { title: t('shared.notices.removed.title', { kind }), ownTitle: false, standard: null, own: n.body.trim() || null };
    }

    case 'profile_changed':
      if (!same(n.title, inEnglish(() => t('shared.notices.profileChanged.title')))) return asStored(n);
      return { title: t('shared.notices.profileChanged.title'), ownTitle: false, standard: null, own: n.body.trim() || null };

    // From the owner: a warning (its own title, or the standard one with an optional day) or a message.
    case 'warning': {
      if (!same(n.title, inEnglish(() => t('shared.notices.warning.title')))) return asStored(n);
      const title = t('shared.notices.warning.title');
      const until = dayOf(ref.notice_until);
      const end = until ? SUSPENDED_FROM.exec(n.body) : null;
      if (!until || !end) return { title, ownTitle: false, standard: null, own: n.body.trim() || null };
      return {
        title,
        ownTitle: false,
        standard: t('shared.notices.warning.until', { until }),
        own: n.body.slice(0, end.index).trim() || null,
      };
    }

    case 'listing_hidden': {
      if (!same(n.title, inEnglish(() => t('shared.notices.listingHidden.title')))) return asStored(n);
      const title = t('shared.notices.listingHidden.title');
      if (same(n.body, inEnglish(() => t('shared.notices.listingHidden.body')))) {
        return { title, ownTitle: false, standard: t('shared.notices.listingHidden.body'), own: null };
      }
      return { title, ownTitle: false, standard: null, own: n.body.trim() || null };
    }

    case 'trial_ended': {
      if (!same(n.title, inEnglish(() => t('shared.notices.trialEnded.title')))) return asStored(n);
      const title = t(store ? 'shared.notices.trialEnded.titleStore' : 'shared.notices.trialEnded.title');
      const reason = wordsBefore(n.body, inEnglish(() => t('shared.notices.trialEnded.body')));
      if (reason === null) return { title, ownTitle: false, standard: null, own: n.body.trim() || null };
      return {
        title,
        ownTitle: false,
        standard: t(store ? 'shared.notices.recordsStay' : 'shared.notices.trialEnded.body'),
        own: reason || null,
      };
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
        return {
          title: t('shared.notices.freeAccess.ended.title'),
          ownTitle: false,
          standard: t(store ? 'shared.notices.recordsStay' : 'shared.notices.freeAccess.ended.body'),
          own: null,
        };
      }
      // A planned end: the day is in ref (owner_centre.sql:3194-3198), the owner's reason before the standard words.
      const ends = dayOf(ref.ends_on);
      const reason = ends ? wordsBefore(n.body, inEnglish(() => t('shared.notices.freeAccess.ends.body'))) : null;
      if (!ends || reason === null) return asStored(n);
      return {
        title: t('shared.notices.freeAccess.ends.title', { ends }),
        ownTitle: false,
        standard: t(store ? 'shared.notices.recordsStay' : 'shared.notices.freeAccess.ends.body'),
        own: reason || null,
      };
    }

    default:
      return asStored(n);
  }
}
