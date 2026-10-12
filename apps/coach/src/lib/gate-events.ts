// A tiny event hub, so lib/supabase.ts (and the inbox) can tell the account-status provider something
// changed without importing React. 'account' is the inbox's word that the owner changed this account.
export type GateMarker = 'voltrix_suspended' | 'voltrix_signed_out' | 'voltrix_maintenance' | 'voltrix_update';
export type GateSignal = GateMarker | 'account';

const listeners = new Set<(signal: GateSignal) => void>();

export function onGate(listener: (signal: GateSignal) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyGate(signal: GateSignal) {
  for (const listener of listeners) listener(signal);
}

const MARKER = /voltrix_(suspended|signed_out|maintenance|update)/;

// The marker in a refused reply's body (the database's `details`, or the Edge Function's `code`), if any.
export function gateMarker(body: unknown): GateMarker | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as { details?: unknown; code?: unknown };
  const found = MARKER.exec(
    `${typeof b.details === 'string' ? b.details : ''} ${typeof b.code === 'string' ? b.code : ''}`,
  );
  return found ? (found[0] as GateMarker) : null;
}
