// Sample 1 of the literal-guard tests: module constants, returns, throws, setError and error fallbacks, the patterns of
// docs/worldwide/inventory/coach-texts.md. Hand count (i18n/tests/literals-scanner.test.mjs): no-literal-text 9,
// i18n-ignore 1. The numbers in brackets mark each finding.
import { plainError } from '@/lib/errors';
import type { Tone } from '@/components/ui';

export const CHANNEL_NAMES = {
  calls: 'Calls', // [1]
  updates: 'Updates', // [2]
} as const;

const STATUS_TONE: Record<string, Tone> = { paid: 'positive', owed: 'warning' };

export function relativeDay(days: number): string {
  if (days === 0) return 'Today'; // [3]
  if (days === 1) return 'Yesterday'; // [4]
  return `${days} days ago`; // [5]
}

export function save(kind: string) {
  if (kind === 'session') return null;
  switch (kind) {
    case 'pack':
      throw new Error('This pack could not be saved.'); // [6]
  }
  console.warn('save failed for kind', kind);
  return plainError(new Error(kind), 'That couldn’t be saved. Try again.'); // [7]
}

export function check(setError: (s: string) => void, setBusy: (b: boolean) => void) {
  setError('Enter your new email.'); // [8]
  setBusy(false);
  return supabase.rpc('client_overview', { p_id: 1 }).select('id, first_name, packs(sessions_left)');
}

export const ROW_KEY = 'coach.clients.rowTitle';
const storageKey = 'voltrix.lastTab';
export const HELP_LINE = 'kg'; // [9]
// i18n-ignore: a brand line that is not language (test value)
export const SITE = 'Voltrix on the web';
export const BRAND = 'Voltrix Coach';
const unit = 'kg';

export { STATUS_TONE, storageKey, unit };
