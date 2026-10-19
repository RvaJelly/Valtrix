import Constants from 'expo-constants';
import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { supabase } from '@/lib/supabase';

// Messages from Voltrix: what the owner told this person (a warning, a removal and why, an answer to their
// report, a change to their listing or plan). Kept on the server; shown for 180 days, newest first.
// Identical in both apps.

export type NoticeKind =
  | 'content_removed'
  | 'profile_changed'
  | 'warning'
  | 'ban_lifted'
  | 'verified'
  | 'unverified'
  | 'trial_ended'
  | 'free_access'
  | 'listing_hidden'
  | 'listing_restored'
  | 'report_answered';

export type VoltrixNotice = {
  id: string;
  kind: NoticeKind | string;
  title: string;
  body: string;
  ref: Record<string, unknown> | null;
  created_at: string;
  seen_at: string | null;
};

type NoticesState = {
  notices: VoltrixNotice[];
  // False until the list has loaded once (or the database doesn't have it yet).
  ready: boolean;
  // The last try failed (offline, a server error): the list says so, with Try again.
  failed: boolean;
  unseen: number;
  // An unseen warning or removal: Home shows "You have a message from Voltrix".
  important: boolean;
  refresh: () => Promise<void>;
  markSeen: (ids: string[]) => Promise<void>;
};

const NoticesContext = createContext<NoticesState | null>(null);

const SHOWN_DAYS = 180;
const IMPORTANT: string[] = ['warning', 'content_removed', 'profile_changed', 'trial_ended', 'free_access'];

// A store build of Voltrix Coach (extra.storeBuild, Voltrix Coach's lib/store-build.ts) names no plan, trial or
// subscription, so in the messages a trainer gets when their free days or free access end, the database's words about
// subscribing read as plain words there. Voltrix gets no such messages; the tester APK and the web app keep the
// database's words.
const STORE_BUILD = Constants.expoConfig?.extra?.storeBuild === true;
const STORE_WORDS: readonly (readonly [string, string])[] = [
  ['Your free trial has ended', 'Your free days have ended'],
  ['Subscribe to keep adding clients, workouts and sessions.', 'Your clients, sessions and records stay.'],
  ['After that, subscribe to keep using Voltrix Coach. ', ''],
  ['Subscribe to keep using Voltrix Coach. ', ''],
];
function forBuild(notice: VoltrixNotice): VoltrixNotice {
  if (!STORE_BUILD || (notice.kind !== 'trial_ended' && notice.kind !== 'free_access')) return notice;
  let { title, body } = notice;
  for (const [from, to] of STORE_WORDS) {
    title = title.split(from).join(to);
    body = body.split(from).join(to);
  }
  return { ...notice, title, body };
}

export function NoticesProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [notices, setNotices] = useState<VoltrixNotice[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(
    async () =>
      await supabase.rpc('my_notices').then(
        ({ data, error }) => {
          // An older database without messages: nothing to show. Offline: what is on screen stays.
          if (error) {
            if (error.code === 'PGRST202') {
              setNotices([]);
              setReady(true);
              setFailed(false);
            } else setFailed(true);
            return;
          }
          const since = Date.now() - SHOWN_DAYS * 24 * 3600 * 1000;
          const list = ((data ?? []) as VoltrixNotice[])
            .filter((n) => Date.parse(n.created_at) > since)
            .map(forBuild)
            .sort((a, b) => b.created_at.localeCompare(a.created_at));
          setNotices(list);
          setReady(true);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [],
  );

  const markSeen = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const at = new Date().toISOString();
    setNotices((list) => list.map((n) => (ids.includes(n.id) && !n.seen_at ? { ...n, seen_at: at } : n)));
    await supabase.rpc('notices_seen', { p_ids: ids }).then(
      () => {},
      () => {},
    );
  }, []);

  useEffect(() => {
    if (!userId) return;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [userId, refresh]);

  useChatEvents((event) => {
    if (event.type === 'notice' || event.type === 'reconnected') refresh();
  });

  const value = useMemo(() => {
    const fresh = notices.filter((n) => !n.seen_at);
    return {
      notices,
      ready,
      failed,
      unseen: fresh.length,
      important: fresh.some((n) => IMPORTANT.includes(n.kind)),
      refresh,
      markSeen,
    };
  }, [notices, ready, failed, refresh, markSeen]);

  return <NoticesContext value={value}>{children}</NoticesContext>;
}

export function useNotices() {
  const value = use(NoticesContext);
  if (!value) throw new Error('useNotices must be used inside NoticesProvider');
  return value;
}
