import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { installReferrerInvite } from '@/lib/install-referrer';
import { readPending, type InviteFrom, type PendingInvite } from '@/lib/invite-link';

// A trainer's invite that arrived before the person could answer it: a link opened while signed out (or
// before the app had started), the Play Store's install referrer, or a code pasted on Welcome. It is kept on
// this phone (or in this browser) through sign-up, the email link and the Terms, and once the person is
// signed in, Home opens the code sheet with the code already filled. Answered or put away, it is gone; it
// is never kept longer than a code lasts (30 days).
//
// A link that looks like an invite but whose code is cut short is "broken": Welcome or Home then says so
// calmly, until it is put away. That is only kept while the app runs.
const KEY = 'voltrix.pendingInvite';

type State = { invite: PendingInvite | null; broken: boolean };

let state: State = { invite: null, broken: false };
// The invite changed since the app started (a link, a paste, an answer), so what was kept from before is older.
let changed = false;
const listeners = new Set<() => void>();

// Screens that show the invite (Home among them) draw again only when it really changed, so starting the app
// with nothing kept costs them nothing.
function set(next: Partial<State>) {
  const merged = { ...state, ...next };
  if (merged.invite === state.invite && merged.broken === state.broken) return;
  state = merged;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let loading: Promise<void> | null = null;

// Reads what was kept, once per run, then asks the Play Store (Android, first days after an install only).
export function loadPendingInvite(): Promise<void> {
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    const kept = readPending(raw, Date.now());
    if (raw && !kept) AsyncStorage.removeItem(KEY).catch(() => {});
    if (!changed) set({ invite: kept });
    if (state.invite) return;
    const referred = await installReferrerInvite();
    if (referred && !changed) savePendingInvite(referred.code, referred.lang, 'referrer');
  })().catch(() => {});
  return loading;
}

export function savePendingInvite(code: string, lang: string | null, from: InviteFrom) {
  changed = true;
  const invite: PendingInvite = { code, at: Date.now(), lang, from };
  set({ invite, broken: false });
  AsyncStorage.setItem(KEY, JSON.stringify(invite)).catch(() => {});
}

// The invite was answered or put away. With a code, only that invite goes (a newer link opened meanwhile stays).
export function clearPendingInvite(code?: string) {
  if (code && state.invite?.code !== code) return;
  changed = true;
  if (state.invite) set({ invite: null });
  AsyncStorage.removeItem(KEY).catch(() => {});
}

// An invite link whose code is cut short or mistyped.
export function markBrokenInvite() {
  set({ broken: true });
}

export function dismissBrokenInvite() {
  if (state.broken) set({ broken: false });
}

// The invite waiting for an answer and whether a broken link was opened.
export function usePendingInvite(): State {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  useEffect(() => {
    loadPendingInvite();
  }, []);
  return current;
}
