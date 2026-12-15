import { t } from '@/i18n/runtime';
import { supabase } from '@/lib/supabase';

// A database function's answer, or `missing` when the database doesn't have that function yet (an
// older database: the app carries on without the part that needs it).
export type RpcAnswer<T> = { data: T; missing: false } | { data: null; missing: true };

// Calls a database function. PGRST202 (no such function) answers { missing: true }; any other
// error is thrown as it comes, for plainError or addError to put into words.
export async function callRpc<T>(name: string, args?: Record<string, unknown>): Promise<RpcAnswer<T>> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code === 'PGRST202') return { data: null, missing: true };
    throw error;
  }
  return { data: data as T, missing: false };
}

// The English of this stays as it is (subscribe-view.tsx throws it; rule 6): notYet() is the same sentence in the
// person's language, which rpcOrThrow throws.
// i18n-ignore: English kept for the file that throws it (rule 6); notYet() and rpcOrThrow throw the translation
export const NOT_YET = 'That isn’t ready yet. Try again later.';

export function notYet(): string {
  return t('coach.frame.notYet');
}

// A table the database doesn't have yet (an older database): PGRST205, or 42P01 from an older PostgREST. That part
// of the screen is just empty, as it was before the table came.
export function missingTable(error: { code?: string } | null | undefined): boolean {
  return !!error && (error.code === 'PGRST205' || error.code === '42P01');
}

// A read that failed for real: any error except a table the database doesn't have yet.
export function readFailed(error: { code?: string } | null | undefined): boolean {
  return !!error && !missingTable(error);
}

// The same for a function the screen can't do without: missing reads as an error too, in the person's language.
export async function rpcOrThrow<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const answer = await callRpc<T>(name, args);
  if (answer.missing) throw new Error(notYet());
  return answer.data;
}
