// One update's line for Home and Updates: what a client did in Voltrix, in a few words (the coach.home.update
// messages). `first` is the client's first name, or null when none is known: the message then says "A client".
import { t } from '@/i18n/runtime';

// When the news is about a time (a session booked or cancelled, a time asked for): that time, else null.
export function updateAt(payload: Record<string, unknown>): Date | null {
  const at = typeof payload.starts_at === 'string' ? new Date(payload.starts_at) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}

// Whether a sentence about someone has their name: the branch of the sentence's `who` select.
export function whoOf(name: string | null | undefined): 'named' | 'unknown' {
  return name ? 'named' : 'unknown';
}

export function updateLine(kind: string, payload: Record<string, unknown>, first: string | null): string {
  const who = { who: whoOf(first), first: first ?? '' };
  const at = updateAt(payload);
  const timed = { ...who, time: at ? ('known' as const) : ('unknown' as const), at: at ?? '' };
  switch (kind) {
    case 'booked':
      return t('coach.home.update.booked', timed);
    case 'cancelled':
      // Whether it was paid shows as a pill under the line (update-row.tsx).
      return t('coach.home.update.cancelled', timed);
    case 'requested':
      return t('coach.home.update.requested', timed);
    case 'training_request':
      return t('coach.home.update.training', who);
    case 'health': {
      const change = payload.change;
      return t('coach.home.update.health', {
        ...who,
        change: change === 'delete' ? 'delete' : change === 'update' ? 'update' : 'insert',
      });
    }
    default:
      return t('coach.home.update.other', who);
  }
}

// The icon at the start of an update's row.
export function updateIcon(kind: string) {
  switch (kind) {
    case 'booked':
      return 'calendar-outline' as const;
    case 'cancelled':
      return 'close-circle-outline' as const;
    case 'requested':
      return 'time-outline' as const;
    case 'training_request':
      return 'person-add-outline' as const;
    case 'health':
      return 'medkit-outline' as const;
    default:
      return 'notifications-outline' as const;
  }
}
