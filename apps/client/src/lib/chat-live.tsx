import type { RealtimeChannel } from '@supabase/supabase-js';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import { useAppLocked } from '@/components/app-lock';
import { useAuth } from '@/lib/auth';
import { CHAT_ROLE, ringStep } from '@/lib/chat-role';
import { loadChats, type ChatSummary, type Message } from '@/lib/chat';
import {
  currentCall,
  fetchCall,
  isOver,
  knownCall,
  onCallFree,
  rememberCall,
  RING_SECONDS,
  ringingCalls,
  type Call,
} from '@/lib/calls';
import {
  AWAY_MS,
  COMMIT_MS,
  DETECT_MS,
  FreshRule,
  missedAll,
  missedFrom,
  steadyNow,
  windowSeconds,
  type Missed,
} from '@/lib/fresh-rule';
import { notifyGate } from '@/lib/gate-events';
import type { NewsKind } from '@/lib/news';
import { dismissPush } from '@/lib/push';
import { refreshReminders } from '@/lib/reminders';
import { playTone, stopTone } from '@/lib/ring';
import { supabase } from '@/lib/supabase';

// Keeps the chat list and unread count up to date while the app is open, and
// opens the incoming call screen when someone calls. Everything arrives on the
// person's private inbox channel, which only the database can send to. 'link'
// news says a trainer invite was sent, answered or withdrawn, or a link started
// or ended, so screens showing invites and clients can load again. 'progress' news
// says a trainer replied to a check-in (kind 'reply'), so the check-in screen and
// Home can show it. 'session' news says a trainer booked, moved, cancelled or marked
// one of the person's sessions, and 'plan' news that their plan changed, so Home and
// the Plan tab can load again. 'news' says a trainer answered a request for a time or a
// request to train (kept in the news table until seen), or that a request was settled
// elsewhere (kind 'withdrawn'). Reminders follow every change to the person's sessions.
//
// When the live connection comes back, and when it first connects after the app opens, the server says what was
// sent to this person meanwhile (my_inbox_since), and 'reconnected' tells the screens what was missed (any doubt,
// such as an error or an older database: everything) so they load again (lib/app-active.ts). On the first
// connection after the app opens it comes only when something was missed: the screens have only just loaded.
// Later (and when the first connection only came after failing), it always comes, with nothing missed when nothing
// was, because it also means "the connection is back" (a workout that didn't save tries again).

export type ChatEvent =
  | { type: 'message'; message: Message }
  | { type: 'message_deleted'; id: string; chat_id: string }
  | { type: 'read'; chat_id: string; reader_id: string; read_at: string }
  | { type: 'call'; call: Call }
  | { type: 'link'; client_id: string; invite_status: string }
  | { type: 'progress'; client_id: string | null; kind: ProgressKind; check_in_id: string | null }
  | { type: 'session'; client_id: string }
  | { type: 'plan'; client_id: string }
  | {
      type: 'news';
      id: string | null;
      kind: NewsKind | 'withdrawn';
      client_id: string | null;
      request_id: string | null;
    }
  // A new message from Voltrix (a warning, a removal, an answer to a report), and, for the owner, a new
  // report in the Owner centre (urgent: a child, an intimate image, a threat or self-harm).
  | { type: 'notice'; id: string | null; kind: string | null }
  | { type: 'owner'; report_id: string | null; kind: string | null; urgent: boolean }
  // The live connection is back, with what was sent while it was down (kinds null: unknown, so anything;
  // empty: nothing).
  | { type: 'reconnected'; missed: Missed };

export type ProgressKind = 'workout' | 'weight' | 'measurements' | 'photo' | 'check_in' | 'reply';

type ChatState = {
  chats: ChatSummary[];
  // False until the chat list has loaded once.
  ready: boolean;
  // True while live updates are coming in. Screens check for new messages themselves when not.
  live: boolean;
  unread: number;
  refresh: () => Promise<ChatSummary[] | null>;
  listen: (listener: (event: ChatEvent) => void) => () => void;
};

const ChatContext = createContext<ChatState | null>(null);

// The chat list loads again when the app comes back only when it is older than this (seconds), or live updates are
// down. While they come in, every new message, read and call reloads it.
const CHATS_MAX_AGE = 60;
// Missed news of these kinds changes the chat list.
const CHAT_KINDS = ['message', 'message_deleted', 'read', 'link', 'call'];

// What was sent to this person after needFrom (on the steady clock) that the live connection may not have brought.
// null: nothing. Any doubt: everything, just now.
async function missedSince(needFrom: number): Promise<Missed | null> {
  const sentAt = steadyNow();
  const seconds = windowSeconds(needFrom, sentAt);
  if (seconds === null) return missedAll(sentAt);
  try {
    const { data, error } = await supabase.rpc('my_inbox_since', { p_seconds: seconds });
    const answeredAt = steadyNow();
    return error ? missedAll(answeredAt) : missedFrom(data, needFrom, sentAt, answeredAt);
  } catch {
    return missedAll(steadyNow());
  }
}

export function ChatProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const listeners = useRef(new Set<(event: ChatEvent) => void>());
  // Calls this phone already rang for, so one call never opens two screens.
  const rang = useRef(new Set<string>());
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = useAppLocked();
  // The call whose screen the route shows now: the call screen's address carries its id (/call?id=…). A screen opened
  // by its address (a notification tapped, Join video call) tells lib/calls it is the current call only once it
  // starts, so ring() reads the route too: one call has one screen.
  const pathname = usePathname();
  const { id: routeCall } = useGlobalSearchParams<{ id?: string | string[] }>();
  const screenCall = pathname === '/call' && typeof routeCall === 'string' && routeCall ? routeCall : null;
  // Calls that came in while the Face ID or fingerprint lock showed, each with a timer for
  // when it would have rung out. They ring, and once the app is unlocked the call screen
  // opens for one that is still ringing.
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const wasLocked = useRef(false);
  // Calls that rang while this phone was starting or ringing out a call of its own (the two people
  // called each other at the same moment), with when they came. Once the phone is free, one still
  // ringing opens its call screen.
  const deferred = useRef(new Map<string, number>());
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reminderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The chat list: when it last loaded, the newest one, and the first load after signing in.
  const [chatsRule] = useState(() => new FreshRule(CHATS_MAX_AGE, CHAT_KINDS));
  const latestList = useRef<ChatSummary[] | null>(null);
  const firstLoad = useRef<Promise<ChatSummary[] | null> | null>(null);
  // The live connection, on the steady clock: when this person's app started, whether it has connected yet (and
  // failed before it did), when it last stopped, and when the app left the front while it was up (and came back).
  const startedAt = useRef(0);
  const connectedOnce = useRef(false);
  const failedFirst = useRef(false);
  const subscribed = useRef(false);
  const lostAt = useRef<number | null>(null);
  const awayAt = useRef<number | null>(null);
  const backAt = useRef<number | null>(null);
  // When the app last went to the background.
  const leftAt = useRef<number | null>(null);

  // null: it failed, or it was for someone who has since signed out.
  const refresh = useCallback(() => {
    const at = chatsRule.started(steadyNow());
    return loadChats().then(
      (list) => {
        if (!chatsRule.finished(at, true)) return null;
        latestList.current = list;
        setChats(list);
        setReady(true);
        return list;
      },
      // Keep what is on screen; the next update or pull-to-refresh tries again.
      () => {
        chatsRule.finished(at, false);
        return null;
      },
    );
  }, [chatsRule]);

  const listen = useCallback((listener: (event: ChatEvent) => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const emit = useEffectEvent((event: ChatEvent) => {
    for (const listener of listeners.current) listener(event);
  });

  // Many messages can arrive at once (for example after a call); reload the list once.
  const refreshSoon = useEffectEvent(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      refresh();
    }, 250);
  });

  // A session was booked, moved, cancelled or approved: set the phone's reminders again once the news
  // stops (one booking of 12 weekly sessions is one piece of news), so none fires for a time that moved.
  const remindSoon = useEffectEvent(() => {
    if (reminderTimer.current) clearTimeout(reminderTimer.current);
    reminderTimer.current = setTimeout(() => {
      reminderTimer.current = null;
      refreshReminders();
    }, 1000);
  });

  // Stops waiting for one call, or for all of them. The ringtone stops with the last one.
  const stopWaiting = useEffectEvent((id?: string) => {
    const ids = id ? [id] : [...waiting.current.keys()];
    if (!ids.some((each) => waiting.current.has(each))) return;
    for (const each of ids) {
      clearTimeout(waiting.current.get(each));
      waiting.current.delete(each);
    }
    if (!waiting.current.size) stopTone();
  });

  const ring = useEffectEvent((call: Pick<Call, 'id'>) => {
    // The app rings now: the notification's ringtone stops (only in front: in the background the
    // notification is all the person sees).
    if (AppState.currentState === 'active') dismissPush('call:' + call.id);
    // What to do, from what this phone knows (lib/chat-role.ts has the cases).
    const step = ringStep(call.id, {
      locked,
      rang: rang.current.has(call.id),
      waiting: waiting.current.has(call.id),
      anyWaiting: waiting.current.size > 0,
      current: currentCall(),
      onScreen: screenCall,
    });
    // On an iPhone the call screen would open on top of the lock screen, and the call
    // could be answered without unlocking. So only the ringtone plays until then.
    if (locked) {
      if (step === 'nothing') return;
      if (step === 'tone') playTone('incoming');
      waiting.current.set(
        call.id,
        setTimeout(() => stopWaiting(call.id), (RING_SECONDS + 10) * 1000),
      );
      return;
    }
    // The call screen does the ringing from here.
    stopWaiting();
    if (step === 'nothing') return;
    if (step === 'defer') {
      deferred.current.set(call.id, Date.now());
      return;
    }
    deferred.current.delete(call.id);
    rang.current.add(call.id);
    // The call's own screen is open already (opened by its address): nothing to open.
    if (step === 'onScreen') return;
    router.push({ pathname: '/call', params: { id: call.id, incoming: '1' } });
  });

  // The phone's own call ended: a call that rang meanwhile and still rings opens now.
  const onFree = useEffectEvent(() => {
    for (const [id, at] of [...deferred.current]) {
      const call = knownCall(id);
      if (!call || call.status !== 'ringing' || Date.now() - at > RING_SECONDS * 1000) {
        deferred.current.delete(id);
        continue;
      }
      ring(call);
      if (currentCall() || rang.current.has(id)) break;
    }
  });
  useEffect(() => onCallFree(() => onFree()), []);

  const onCall = useEffectEvent((call: Call) => {
    rememberCall(call);
    emit({ type: 'call', call });
    if (call.status !== 'ringing') {
      stopWaiting(call.id);
      if (AppState.currentState === 'active') dismissPush('call:' + call.id);
    }
    // Only ring in the app for this side of the chat: a trainer who also uses
    // the client app hears calls from their clients in Voltrix Coach.
    if (call.status === 'ringing' && call.callee_id === userId && call.callee_role === CHAT_ROLE) ring(call);
    if (call.status !== 'ringing' && call.status !== 'accepted') refreshSoon();
  });

  // Someone may have called while the app was closed, offline or locked. False when the
  // calls couldn't be checked.
  const checkRinging = useEffectEvent(async (list: ChatSummary[] | null) => {
    if (!userId) return true;
    if (!list) return false;
    const calls = await ringingCalls(userId).catch(() => null);
    if (!calls) return false;
    const mine = new Set(list.map((c) => c.chat_id));
    for (const call of calls) {
      if (mine.has(call.chat_id)) ring(call);
    }
    return true;
  });

  // The chat list to check calls against: the one loaded, else the first load still under way, else a new one.
  const chatList = useEffectEvent(async () => latestList.current ?? (await firstLoad.current) ?? (await refresh()));

  // The connection was still up well after the app came back from being away, so it lasted through it.
  const lastedAway = (now: number) =>
    awayAt.current !== null && backAt.current !== null && backAt.current >= awayAt.current
      ? now - backAt.current >= DETECT_MS
      : false;

  const onConnected = useEffectEvent(async () => {
    setLive(true);
    const now = steadyNow();
    // Since when news may not have reached this phone: the first time, since the app opened (its screens loaded
    // after that); later, since the connection was last surely up (it can die unnoticed for a while, and while the
    // app is away the phone may stop it).
    const lost = lostAt.current ?? now;
    const away = awayAt.current === null || lastedAway(lost) ? now : awayAt.current;
    const needFrom = connectedOnce.current ? Math.min(lost, away) - DETECT_MS : startedAt.current - COMMIT_MS;
    // The first connection right after the app opened: the screens have only just loaded.
    const fresh = !connectedOnce.current && !failedFirst.current;
    connectedOnce.current = true;
    subscribed.current = true;
    lostAt.current = null;
    awayAt.current = AppState.currentState === 'active' ? null : now;
    // Someone may be calling now: check at once, against the chat list already here.
    const ringing = chatList().then((list) => {
      checkRinging(list);
      return list;
    });
    const missed = await missedSince(needFrom);
    if (!missed && fresh) return;
    const news = missed ?? { kinds: [], at: steadyNow() };
    // The chat list loads again when the news is about chats (unless a load since has it) or the list is old.
    const list = chatsRule.missed(news) || chatsRule.due(steadyNow(), true) ? await refresh() : null;
    emit({ type: 'reconnected', missed: news });
    // A new chat came with the news: its calls too.
    const before = await ringing;
    if (list && list.some((c) => !before?.some((b) => b.chat_id === c.chat_id))) checkRinging(list);
    if (news.kinds?.includes('account')) notifyGate('account');
    if (news.kinds?.some((k) => k === 'session' || k === 'news')) remindSoon();
  });

  // gone: the channel was closed on purpose (signed out, another account).
  const onDisconnected = useEffectEvent((gone: boolean) => {
    setLive(false);
    if (gone) return;
    if (!connectedOnce.current) failedFirst.current = true;
    if (!subscribed.current) return;
    subscribed.current = false;
    lostAt.current = steadyNow();
  });

  const onAway = useEffectEvent((state: string) => {
    const now = steadyNow();
    if (state === 'background' && leftAt.current === null) leftAt.current = now;
    if (subscribed.current && (awayAt.current === null || lastedAway(now))) awayAt.current = now;
  });

  // Back in front: calls ring at once; the chat list loads again only when it is old, the app was away long enough
  // to have lost the live connection unnoticed, or live updates are down.
  const onFront = useEffectEvent(() => {
    const now = steadyNow();
    const away = leftAt.current === null ? 0 : now - leftAt.current;
    leftAt.current = null;
    backAt.current = now;
    const list = chatsRule.due(now, live && away < AWAY_MS) ? refresh() : Promise.resolve(latestList.current);
    list.then((l) => checkRinging(l));
  });

  useEffect(() => {
    if (!userId) return;
    // A new person: nothing loaded or connected for them yet.
    startedAt.current = steadyNow();
    connectedOnce.current = false;
    failedFirst.current = false;
    subscribed.current = false;
    lostAt.current = null;
    awayAt.current = null;
    backAt.current = null;
    leftAt.current = null;
    latestList.current = null;
    chatsRule.reset(steadyNow());
    let channel: RealtimeChannel | null = null;
    let stopped = false;
    (async () => {
      // Private channels check who is listening with the person's sign-in.
      await supabase.realtime.setAuth();
      if (stopped) return;
      channel = supabase
        .channel(`inbox:${userId}`, { config: { private: true } })
        .on('broadcast', { event: 'message' }, ({ payload }) => {
          emit({ type: 'message', message: payload as Message });
          refreshSoon();
        })
        .on('broadcast', { event: 'message_deleted' }, ({ payload }) => {
          emit({ type: 'message_deleted', id: payload.id, chat_id: payload.chat_id });
          refreshSoon();
        })
        .on('broadcast', { event: 'read' }, ({ payload }) => {
          emit({ type: 'read', chat_id: payload.chat_id, reader_id: payload.reader_id, read_at: payload.read_at });
          refreshSoon();
        })
        .on('broadcast', { event: 'call' }, ({ payload }) => onCall(payload as Call))
        .on('broadcast', { event: 'link' }, ({ payload }) => {
          emit({ type: 'link', client_id: payload.client_id, invite_status: payload.invite_status });
          refreshSoon();
        })
        .on('broadcast', { event: 'session' }, ({ payload }) => {
          emit({ type: 'session', client_id: payload.client_id });
          remindSoon();
        })
        .on('broadcast', { event: 'news' }, ({ payload }) => {
          emit({
            type: 'news',
            id: payload.id ?? null,
            kind: payload.kind,
            client_id: payload.client_id ?? null,
            request_id: payload.request_id ?? null,
          });
          if (payload.kind === 'booking_answered') remindSoon();
        })
        .on('broadcast', { event: 'plan' }, ({ payload }) => {
          emit({ type: 'plan', client_id: payload.client_id });
        })
        // The owner suspended, lifted or signed out this account: the account-status provider asks the
        // server what changed (lib/account-status.tsx).
        .on('broadcast', { event: 'account' }, () => notifyGate('account'))
        .on('broadcast', { event: 'notice' }, ({ payload }) => {
          emit({ type: 'notice', id: payload?.id ?? null, kind: payload?.kind ?? null });
        })
        .on('broadcast', { event: 'owner' }, ({ payload }) => {
          emit({
            type: 'owner',
            report_id: payload?.report_id ?? null,
            kind: payload?.kind ?? null,
            urgent: payload?.urgent === true,
          });
        })
        .on('broadcast', { event: 'progress' }, ({ payload }) => {
          emit({
            type: 'progress',
            client_id: payload.client_id ?? null,
            kind: payload.kind,
            check_in_id: payload.check_in_id ?? null,
          });
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') onConnected();
          else onDisconnected(stopped);
        });
    })();
    return () => {
      stopped = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, chatsRule]);

  useEffect(() => {
    if (!userId) return;
    firstLoad.current = refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onFront();
      else onAway(state);
    });
    return () => sub.remove();
  }, [userId, refresh]);

  // Unlocked: open the call screen for the newest call that rang meanwhile, unless it has
  // ended since. If that can't be checked, the call screen opens anyway and checks itself.
  // Then look for any other call ringing now (live updates may have been down), and try
  // once more if that fails.
  const onUnlocked = useEffectEvent(async () => {
    if (!userId) return stopWaiting();
    for (const id of [...waiting.current.keys()].reverse()) {
      const call = await fetchCall(id).catch(() => null);
      // Stopped waiting meanwhile: it ended, or a call screen opened.
      if (!waiting.current.has(id)) continue;
      if (call && isOver(call.status)) stopWaiting(id);
      else {
        ring({ id });
        break;
      }
    }
    const check = () => refresh().then((list) => checkRinging(list));
    if (await check()) return;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      check();
    }, 3000);
  });

  useEffect(() => {
    if (locked) wasLocked.current = true;
    else if (wasLocked.current) {
      wasLocked.current = false;
      onUnlocked();
    }
  }, [locked]);

  // Signing out from the lock screen stops the ringing too.
  const onLeave = useEffectEvent(() => {
    stopWaiting();
    if (retryTimer.current) clearTimeout(retryTimer.current);
    if (reminderTimer.current) clearTimeout(reminderTimer.current);
  });
  useEffect(() => () => onLeave(), []);

  const unread = chats.reduce((sum, c) => sum + c.unread, 0);
  const value = useMemo(
    () => ({ chats, ready, live, unread, refresh, listen }),
    [chats, ready, live, unread, refresh, listen],
  );
  return <ChatContext value={value}>{children}</ChatContext>;
}

export function useChat() {
  const value = use(ChatContext);
  if (!value) throw new Error('useChat must be used inside ChatProvider'); // i18n-ignore: a mistake in the code, for developers
  return value;
}

// Runs the handler for every chat event while the screen is open.
export function useChatEvents(handler: (event: ChatEvent) => void) {
  const { listen } = useChat();
  const onEvent = useEffectEvent(handler);
  useEffect(() => listen((event) => onEvent(event)), [listen]);
}
