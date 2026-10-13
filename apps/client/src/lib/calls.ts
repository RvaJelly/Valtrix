import { Platform } from 'react-native';

import type { CallInfo } from '@/lib/chat';
import { CHAT_ROLE } from '@/lib/chat-role';
import { clientInfo } from '@/lib/device';
import { supabase } from '@/lib/supabase';

// Voice and video calls between a trainer and their client. The database keeps
// each call's state (ringing, answered, ended...) and tells both phones about every
// change; the two phones then connect to each other over WebRTC: directly when they
// can, or through the calls relay when the network between them doesn't allow it.

export type Call = CallInfo & {
  chat_id: string;
  callee_id: string;
  created_at: string;
  // Whether the person being called is the trainer or the client in that chat.
  callee_role: 'trainer' | 'client';
  caller_name: string;
  caller_avatar: string | null;
  callee_name: string;
  callee_avatar: string | null;
  // Only in the answer to "accept": whether this tap answered the call (false when the
  // same person already answered it on another device).
  answered_here?: boolean;
};

export type CallAction = 'accept' | 'decline' | 'cancel' | 'missed' | 'end';

// Public servers (STUN) that tell each phone its own address on the internet, so the two
// can find each other. Google runs them; they see the phones' IP addresses.
export const STUN_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

// How long a call waits for the relay's pass before going ahead without it.
export const RELAY_WAIT_MS = 2500;

// How long a call rings before it counts as missed.
export const RING_SECONDS = 45;

// The servers for one call: the STUN servers, then the calls relay (Cloudflare's TURN) when the
// turn-credentials server function hands out a pass for this call (supabase/functions/turn-credentials).
// Many mobile networks hide phones behind the carrier's own NAT, and calls between them only connect
// through the relay. Asked once per call, just before it connects. Any problem (the relay isn't set up,
// a server without the function, no answer within 2.5 seconds) means STUN only, which is how calls
// always worked. The pass is short-lived and is kept only by this call, never stored.
export async function iceServersFor(callId: string): Promise<RTCIceServer[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<RTCIceServer[]>((resolve) => {
    timer = setTimeout(() => resolve([]), RELAY_WAIT_MS);
  });
  const relay = await Promise.race([askRelay(callId), tooSlow]).catch(() => []);
  clearTimeout(timer);
  return [...STUN_SERVERS, ...relay];
}

async function askRelay(callId: string): Promise<RTCIceServer[]> {
  const { data, error } = await supabase.functions.invoke('turn-credentials', {
    body: { call: callId },
    timeout: RELAY_WAIT_MS,
  });
  return error ? [] : relayServers(data);
}

// Only relay entries WebRTC can use: turn: and turns: addresses with their username and credential.
export function relayServers(data: unknown): RTCIceServer[] {
  const list = (data as { iceServers?: unknown } | null)?.iceServers;
  if (!Array.isArray(list)) return [];
  const out: RTCIceServer[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const { urls, username, credential } = entry as { urls?: unknown; username?: unknown; credential?: unknown };
    const all = (Array.isArray(urls) ? urls : [urls]).filter((u): u is string => typeof u === 'string');
    const relay = all.filter((u) => /^turns?:\S+$/i.test(u));
    if (relay.length && typeof username === 'string' && typeof credential === 'string') {
      out.push({ urls: relay, username, credential });
    }
  }
  return out;
}

const known = new Map<string, Call>();

// How far a call has got. A call only ever moves forward: ringing, then answered, then over.
function stage(status: Call['status']) {
  return status === 'ringing' ? 0 : status === 'accepted' ? 1 : 2;
}

// Keeps the latest state of a call. News of it arrives from two places (the answer to this phone's
// own request, and the live update to both phones) in either order, so an older state never replaces
// a newer one: a call that has ended can't start ringing again here. Returns the call as it is now.
export function rememberCall(call: Call): Call {
  const before = known.get(call.id);
  const next =
    before && stage(before.status) > stage(call.status)
      ? {
          ...before,
          ...call,
          status: before.status,
          answered_at: before.answered_at ?? call.answered_at,
          ended_at: before.ended_at ?? call.ended_at,
        }
      : { ...before, ...call };
  known.set(call.id, next);
  return next;
}

export function knownCall(id: string) {
  return known.get(id) ?? null;
}

// A call to this person from the other one in the same chat that is still ringing (the two of them
// called each other at the same moment).
export function ringingFrom(chatId: string, callerId: string, except: string) {
  for (const call of known.values()) {
    if (call.id !== except && call.chat_id === chatId && call.caller_id === callerId && call.status === 'ringing') {
      return call;
    }
  }
  return null;
}

export async function startCall(chatId: string, video: boolean): Promise<Call> {
  const { data, error } = await supabase.rpc('start_call', { p_chat: chatId, p_video: video });
  if (error) throw error;
  return rememberCall(data as Call);
}

export async function updateCall(id: string, action: CallAction): Promise<Call> {
  const { data, error } = await supabase.rpc('update_call', { p_call: id, p_action: action });
  if (error) throw error;
  return rememberCall(data as Call);
}

// The page is closing or reloading (web): ends the call in the database with a request the browser still sends
// once the page is gone (keepalive). The app's usual requests are cut off then, and so is its live connection, so
// the other phone would otherwise wait for the line to drop. The same request the app makes, with its login.
export function endCallAsPageCloses(id: string) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  const token = supabase.realtime.accessTokenValue;
  if (Platform.OS !== 'web' || typeof fetch === 'undefined' || !url || !key || !token) return;
  fetch(`${url}/rest/v1/rpc/update_call`, {
    method: 'POST',
    keepalive: true,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Client-Info': `${clientInfo(CHAT_ROLE === 'trainer' ? 'coach' : 'client')} supabase-js-react-native`,
    },
    body: JSON.stringify({ p_call: id, p_action: 'end' }),
  }).catch(() => {});
}

const CALL_COLUMNS = 'id, chat_id, caller_id, callee_id, video, status, created_at, answered_at, ended_at';
export type CallRow = Omit<Call, 'callee_role' | 'caller_name' | 'caller_avatar' | 'callee_name' | 'callee_avatar'>;

// Calls ringing for this person right now, for when the app opens while someone is calling.
// Throws when they couldn't be loaded, so the app can try again.
export async function ringingCalls(myId: string): Promise<CallRow[]> {
  const since = new Date(Date.now() - RING_SECONDS * 1000).toISOString();
  const { data, error } = await supabase
    .from('calls')
    .select(CALL_COLUMNS)
    .eq('callee_id', myId)
    .eq('status', 'ringing')
    .gt('created_at', since);
  if (error) throw error;
  return (data ?? []) as CallRow[];
}

export async function fetchCall(id: string): Promise<CallRow | null> {
  const { data } = await supabase.from('calls').select(CALL_COLUMNS).eq('id', id).maybeSingle();
  return (data as CallRow | null) ?? null;
}

// On the web, the address the page was loaded at. A reload or a restored tab during a call opens the call screen
// straight away, from its address, with no tap.
const loadedAt = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.pathname : null;
let loadSeen = false;

// True (once) when this call screen is the page the browser opened by itself (a reload, a restored tab), not one a
// tap in the app opened: it then never calls anyone, and says the call ended. Web only; the phones always open
// the call screen from a tap or the call's own notification.
export function callScreenFromBrowser() {
  if (loadSeen || !loadedAt || !/\/call\/?$/.test(loadedAt)) return false;
  loadSeen = true;
  // Opened at the start (the page shows the call screen first), not long after from a tap.
  return typeof performance === 'undefined' || performance.now() < 20_000;
}

// The call this phone is on, so a second call doesn't open on top of it.
let current: string | null = null;
const freeListeners = new Set<() => void>();

export function setCurrentCall(id: string | null) {
  const was = current;
  current = id;
  // The phone is free again: a call that rang meanwhile can ring now (chat-live).
  if (was && !id) for (const listener of freeListeners) listener();
}

export function currentCall() {
  return current;
}

export function onCallFree(listener: () => void) {
  freeListeners.add(listener);
  return () => {
    freeListeners.delete(listener);
  };
}

export function isOver(status: Call['status']) {
  return !['ringing', 'accepted'].includes(status);
}
