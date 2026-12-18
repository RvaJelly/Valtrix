import { t } from '@/i18n/runtime';
import { plainError } from '@/lib/errors';
import { STORE_BUILD } from '@/lib/store-build';
import { supabase } from '@/lib/supabase';

type DbError = { code?: string; message: string };

// It leads to the plan screen, where (until card payments open) Keep going free starts it again. A store build names
// no plan (lib/store-build.ts): its first sentence is the store build's words for the database's (lib/errors.ts).
export function planNotActive(): string {
  return t('coach.start.save.notActive', { build: STORE_BUILD ? 'store' : 'web' });
}

// A plain message for a refused save. A broken check (23514) means something is too long
// or not allowed, which the form should normally stop before it gets that far.
// With `inUse`, a 23503 (still used elsewhere) means an exercise that a workout still has.
export function saveError(error: DbError, options?: { inUse?: boolean }) {
  if (error.code === '23514') return t('coach.start.save.tooLong');
  if (error.code === '23503' && options?.inUse) return t('coach.start.save.inUse');
  return plainError(error);
}

// The same for adding something new: a client, workout, exercise, session, plan or video.
// Only a trainer with a trial, plan or free access can add these, and the database turns
// the rest away (42501). The app shows the plan screen first, but a trial or plan can
// end, or free access be switched off, while the app is open.
export async function addError(error: DbError) {
  if (error.code === '42501') return accessRefused();
  return saveError(error);
}

const listeners = new Set<() => void>();

// The sign-in code listens here, to check the trainer's account again.
export function onAccessRefused(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Something new was turned away. Asks the database whether the trainer can still add things: if not, their
// account is checked again, which moves them to the plan screen. Answers whether they still can.
async function stillHasAccess(): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_coach_access');
  if (!error && data === true) return true;
  for (const listener of listeners) listener();
  return false;
}

// The same, as the message to show. Still having access means something else was wrong, like a client removed
// meanwhile.
export async function accessRefused() {
  return (await stillHasAccess()) ? t('coach.start.save.refused') : planNotActive();
}

// addError for a thrown failure (an RPC through rpcOrThrow): a refusal the database explains itself
// keeps its sentence while the trainer still has access.
export async function addFailure(e: unknown): Promise<string> {
  const error = (e && typeof e === 'object' ? e : { message: String(e) }) as DbError;
  if (error.code === '42501') {
    return (await stillHasAccess()) ? plainError(error, t('coach.start.save.refused')) : planNotActive();
  }
  return saveError(error);
}
