import type { RealtimeChannel } from '@supabase/supabase-js';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams, useNavigation, useRoute } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { CallView, type CallViewHandle } from '@/components/call-view';
import { PersonMenu } from '@/components/report-sheet';
import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import errorMap from '@/i18n/generated/data/error-map.json';
import type { CallPageEvent, CallSignal } from '@/lib/call-page';
import {
  callScreenFromBrowser,
  currentCall,
  endCallAsPageCloses,
  fetchCall,
  iceServersFor,
  isOver,
  knownCall,
  rememberCall,
  RING_SECONDS,
  ringingFrom,
  setCurrentCall,
  startCall,
  STUN_SERVERS,
  updateCall,
  type Call,
  type CallRow,
} from '@/lib/calls';
import { aboutThem, formatSeconds, shownName } from '@/lib/chat';
import { useChat, useChatEvents } from '@/lib/chat-live';
import { Ionicons } from '@/lib/ionicons';
import { playTone, stopTone } from '@/lib/ring';
import { startFailedKey } from '@/lib/stand-ins';
import { supabase } from '@/lib/supabase';

type Phase = 'starting' | 'ringing-out' | 'ringing-in' | 'connecting' | 'connected' | 'ended';

const GREEN = '#22C55E';
const RED = '#EF4444';

// Calls need the microphone, and video calls the camera too. Browsers ask by themselves.
async function askPermissions(video: boolean) {
  if (Platform.OS === 'web') return null;
  const mic = await requestRecordingPermissionsAsync();
  if (!mic.granted) return t('shared.chat.call.allow.microphone');
  if (video) {
    const camera = await ImagePicker.requestCameraPermissionsAsync();
    if (!camera.granted) return t('shared.chat.call.allow.camera');
  }
  return null;
}

// What went wrong when the call page couldn't use the camera or microphone (the browser's name for
// it), in words, and whether the fix is in the phone's settings.
function mediaProblem(error: string | undefined, video: boolean): { text: string; settings: boolean } {
  const kind = video ? 'video' : 'voice';
  if (error === 'NotAllowedError' || error === 'PermissionDeniedError' || error === 'SecurityError') {
    if (Platform.OS === 'web') return { text: t('shared.chat.call.media.blockedWeb', { kind }), settings: false };
    return { text: t('shared.chat.call.media.blockedPhone', { kind }), settings: true };
  }
  if (error === 'NotReadableError' || error === 'TrackStartError' || error === 'AbortError') {
    return { text: t('shared.chat.call.media.inUse', { kind }), settings: false };
  }
  if (error === 'NotFoundError' || error === 'DevicesNotFoundError' || error === 'OverconstrainedError') {
    return { text: t('shared.chat.call.media.notFound', { kind }), settings: false };
  }
  return { text: t('shared.chat.call.media.other', { kind }), settings: false };
}

// How long a call that was answered may take to connect, and how long a dropped call tries to
// come back, before it ends with a few words.
const CONNECT_SECONDS = 45;
const RECONNECT_SECONDS = 30;
const COULD_NOT_CONNECT: Key = 'shared.chat.call.end.couldNotConnect';
const DROPPED: Key = 'shared.chat.call.end.dropped';

// Call screens open now, so a second one (a double tap on the call button) closes itself instead
// of cutting off the first call.
let openScreens = 0;

// The same login can be open on two devices (a phone and a computer): both ring, and
// whichever answers first takes the call.
const ANSWERED_ELSEWHERE: Key = 'shared.chat.call.end.elsewhere';

// Keeps the screen on, so a voice call doesn't go quiet or drop when the screen would
// turn off. Shown only while the call rings or is going. A browser may say no to keeping
// the screen on; that is not an error worth showing.
function StayAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

// A voice or video call, like WhatsApp: calling someone, or someone calling you.
export default function CallScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    chat?: string;
    video?: string;
    incoming?: string;
    name?: string;
    avatar?: string;
  }>();
  const incoming = params.incoming === '1';
  const insets = useSafeAreaInsets();
  const { chats } = useChat();

  const [call, setCall] = useState<Call | CallRow | null>(() => (params.id ? knownCall(params.id) : null));
  const [phase, setPhase] = useState<Phase>(incoming ? 'ringing-in' : 'starting');
  const [endText, setEndText] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [pageOn, setPageOn] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  // A short note in place of the call time, like "Couldn't switch camera."
  const [notice, setNotice] = useState<string | null>(null);
  // The call ended because the microphone or camera isn't allowed: an Open settings button shows.
  const [fixInSettings, setFixInSettings] = useState(false);
  const navigation = useNavigation();
  const route = useRoute();

  const page = useRef<CallViewHandle>(null);
  const channel = useRef<RealtimeChannel | null>(null);
  const callId = useRef<string | null>(params.id ?? null);
  const phaseNow = useRef<Phase>(phase);
  const joined = useRef(false);
  const outbox = useRef<{ event: string; payload: object }[]>([]);
  const pageLoaded = useRef(false);
  const pageStarted = useRef(false);
  const mediaReady = useRef(false);
  const wantOffer = useRef(false);
  const gotOffer = useRef(false);
  const hangingUp = useRef(false);
  const connectedAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const helloTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const dropTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const everConnected = useRef(false);
  const heardHello = useRef(false);
  // The servers for this call (STUN, and the relay's short-lived pass when it is set up), asked for
  // once, before the call page connects. Dropped when the call ends.
  const relay = useRef<Promise<RTCIceServer[]> | null>(null);

  const chatId = call?.chat_id ?? params.chat;
  const summary = chats.find((c) => c.chat_id === chatId);
  const video = call ? call.video : params.video === '1';
  const named = call && 'caller_name' in call ? call : null;
  // The name as the server gives it (it may be a stand-in such as "Your trainer", lib/stand-ins.ts); otherName is how
  // it shows on its own, and sentences about the other person take aboutThem(). The person menu takes the name as the
  // server gave it and words a stand-in itself.
  const otherRaw =
    (named ? (incoming ? named.caller_name : named.callee_name) : null) ?? summary?.other_name ?? params.name ?? null;
  const otherName = shownName(otherRaw, 'shared.chat.person.call');
  const them = aboutThem(otherRaw);
  const otherAvatar =
    (named ? (incoming ? named.caller_avatar : named.callee_avatar) : null) ??
    summary?.other_avatar ??
    (params.avatar || null);
  // Who is on the other end, for Report.
  const otherId = summary?.other_id ?? (call ? (incoming ? call.caller_id : call.callee_id) : null);
  const [menu, setMenu] = useState(false);

  // The phase lives in a ref too, because channel and timer callbacks need it right away.
  function go(next: Phase) {
    phaseNow.current = next;
    setPhase(next);
  }

  // A function, so TypeScript doesn't assume the phase stayed the same across an await.
  function ended() {
    return phaseNow.current === 'ended';
  }

  // Closes this screen only: by now another one may be on top of it (a call that rang while this one
  // was ending), and going back would close that one instead.
  function close() {
    const state = navigation.getState();
    const index = state ? state.routes.findIndex((r) => r.key === route.key) : -1;
    if (state && index > 0 && index !== state.index) {
      navigation.dispatch({ type: 'POP', payload: { count: 1 }, source: route.key, target: state.key });
    } else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }

  function stopHello() {
    if (helloTimer.current) clearInterval(helloTimer.current);
    helloTimer.current = null;
  }

  function leaveChannel() {
    const current = channel.current;
    channel.current = null;
    joined.current = false;
    // Give a last "bye" a moment to go out first.
    if (current) setTimeout(() => supabase.removeChannel(current), 800);
  }

  function clearConnectTimers() {
    if (dropTimer.current) clearTimeout(dropTimer.current);
    if (connectTimer.current) clearTimeout(connectTimer.current);
    dropTimer.current = null;
    connectTimer.current = null;
  }

  // Ends the call on this phone and closes the screen shortly after (or not at all when closeAfter is
  // null: the person has something to do first, like opening the phone's settings).
  function finish(text: string, closeAfter: number | null = 1800) {
    if (phaseNow.current === 'ended') return;
    go('ended');
    setEndText(text);
    stopTone();
    stopHello();
    if (tickTimer.current) clearInterval(tickTimer.current);
    clearConnectTimers();
    relay.current = null;
    page.current?.send({ type: 'stop' });
    leaveChannel();
    setCurrentCall(null);
    if (closeAfter !== null) later(close, closeAfter);
  }

  // A call that was answered must connect in time; it ends with words instead of "Connecting…" for ever.
  function waitForConnection() {
    if (connectTimer.current) clearTimeout(connectTimer.current);
    connectTimer.current = setTimeout(() => {
      connectTimer.current = null;
      if (phaseNow.current === 'connecting') hangUp(t(COULD_NOT_CONNECT));
    }, CONNECT_SECONDS * 1000);
  }

  function send(event: string, payload: object) {
    if (channel.current && joined.current) {
      channel.current.send({ type: 'broadcast', event, payload }).catch(() => {});
    } else {
      outbox.current.push({ event, payload });
    }
  }

  // The person being called says "ready" until the caller's offer arrives.
  function sayHello() {
    if (helloTimer.current || !mediaReady.current || !joined.current) return;
    let tries = 0;
    send('hello', {});
    helloTimer.current = setInterval(() => {
      tries++;
      if (gotOffer.current || tries > 20 || phaseNow.current === 'ended') stopHello();
      else send('hello', {});
    }, 1500);
  }

  // Asks for this call's servers once (the relay's pass takes at most 2.5 seconds; without it, STUN only).
  function askServers(id: string) {
    if (!relay.current) relay.current = iceServersFor(id);
    return relay.current;
  }

  async function startPage() {
    if (pageStarted.current || !pageLoaded.current || !page.current) return;
    pageStarted.current = true;
    const id = callId.current;
    const iceServers = id ? await askServers(id) : STUN_SERVERS;
    if (ended()) return;
    page.current?.send({
      type: 'start',
      role: incoming ? 'callee' : 'caller',
      video,
      iceServers,
      previewTop: insets.top + 96,
    });
  }

  function onHello() {
    if (incoming || ended()) return;
    // The other phone answered, even if the "answered" update hasn't arrived yet.
    if (phaseNow.current === 'ringing-out') {
      stopTone();
      go('connecting');
    }
    // It is ready now (it may have spent a while allowing the camera): the time to connect starts again.
    if (!heardHello.current && phaseNow.current === 'connecting') {
      heardHello.current = true;
      waitForConnection();
    }
    if (mediaReady.current) page.current?.send({ type: 'offer' });
    else wantOffer.current = true;
  }

  function onSignal(data: CallSignal) {
    if (data.description?.type === 'offer') {
      gotOffer.current = true;
      stopHello();
    }
    page.current?.send({ type: 'signal', data });
  }

  async function join(id: string) {
    await supabase.realtime.setAuth();
    if (phaseNow.current === 'ended') return;
    channel.current = supabase
      .channel(`call:${id}`, { config: { private: true } })
      .on('broadcast', { event: 'hello' }, () => onHello())
      .on('broadcast', { event: 'signal' }, ({ payload }) => onSignal(payload as CallSignal))
      .on('broadcast', { event: 'bye' }, () => onBye())
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        joined.current = true;
        const waiting = outbox.current;
        outbox.current = [];
        for (const item of waiting) send(item.event, item.payload);
        if (incoming) sayHello();
      });
  }

  // The other phone hung up, or its page closed (web). It normally ends the call in the database itself; ending
  // it from here too (nothing happens to a call already over) makes sure it doesn't stay "on" there, which would
  // make both people look busy, when that phone couldn't (a reload, a closed tab).
  function onBye() {
    const id = callId.current;
    if (!id || ended()) return;
    hangingUp.current = true;
    updateCall(id, 'end').catch(() => {});
    finish(t('shared.chat.call.end.ended'));
  }

  // Hangs up for both people. A reason is shown a little longer than a plain "Call ended".
  function hangUp(reason?: string, closeAfter?: number | null) {
    const id = callId.current;
    hangingUp.current = true;
    if (id) {
      send('bye', {});
      // 'end' even while it rings here: the other phone may have answered a moment ago (the news of it is still on
      // its way), and only 'end' ends an answered call on every database. A call still ringing is cancelled by it.
      updateCall(id, 'end').catch(() => {});
    }
    const plain =
      phaseNow.current === 'ringing-out' || phaseNow.current === 'starting'
        ? t('shared.chat.call.end.cancelled')
        : t('shared.chat.call.end.ended');
    finish(reason ?? plain, closeAfter !== undefined ? closeAfter : reason ? 3500 : 900);
  }

  function onPageEvent(event: CallPageEvent) {
    if (event.type === 'loaded') {
      pageLoaded.current = true;
      startPage();
    } else if (event.type === 'media') {
      if (!event.ok) {
        const problem = mediaProblem(event.error, video);
        if (problem.settings) setFixInSettings(true);
        hangUp(problem.text, problem.settings ? null : undefined);
        return;
      }
      mediaReady.current = true;
      if (incoming) {
        if (phaseNow.current === 'connecting') waitForConnection();
        sayHello();
      } else if (wantOffer.current) page.current?.send({ type: 'offer' });
    } else if (event.type === 'signal') {
      send('signal', event.data);
    } else if (event.type === 'remote') {
      setRemoteVideo(event.video);
    } else if (event.type === 'flip') {
      if (!event.ok) {
        setNotice(t('shared.chat.call.flipFailed'));
        later(() => setNotice(null), 3000);
      }
    } else if (event.type === 'state') {
      if (ended()) return;
      if (event.state === 'connected') {
        stopHello();
        setReconnecting(false);
        everConnected.current = true;
        clearConnectTimers();
        if (phaseNow.current !== 'connected') {
          stopTone();
          go('connected');
          connectedAt.current = Date.now();
          tickTimer.current = setInterval(
            () => setSeconds(Math.round((Date.now() - connectedAt.current) / 1000)),
            1000,
          );
        }
      } else if (event.state === 'disconnected' || (event.state === 'failed' && everConnected.current)) {
        // The call page tries a fresh route meanwhile. The other person may have hung up while this
        // phone was offline: then it says so.
        setReconnecting(true);
        checkCall();
        if (!dropTimer.current) {
          dropTimer.current = setTimeout(() => {
            dropTimer.current = null;
            hangUp(t(DROPPED));
          }, RECONNECT_SECONDS * 1000);
        }
      } else if (event.state === 'failed') {
        hangUp(t(COULD_NOT_CONNECT));
      }
    }
  }

  // A call that rang here and ended without being answered here.
  function missedText() {
    const id = callId.current;
    return id && knownCall(id)?.answered_at ? t(ANSWERED_ELSEWHERE) : t('shared.chat.call.end.missed');
  }

  // The call as the database has it now (answered, declined, ended on the other phone...), from a live
  // update, a check after the connection came back, or the answer to this phone's own request.
  function applyState(next: Call | CallRow) {
    if (next.id !== callId.current || ended()) return;
    setCall((c) => (c ? ({ ...c, ...next } as Call | CallRow) : next));
    if (next.status === 'accepted') {
      if (!incoming && phaseNow.current === 'ringing-out') {
        stopTone();
        go('connecting');
        waitForConnection();
      } else if (incoming && phaseNow.current === 'ringing-in') {
        // Answered on this person's other device: stop ringing here.
        finish(t(ANSWERED_ELSEWHERE));
      }
      return;
    }
    if (!isOver(next.status) || hangingUp.current) return;
    if (incoming && phaseNow.current === 'ringing-in') {
      finish(next.answered_at ? t(ANSWERED_ELSEWHERE) : t('shared.chat.call.end.missed'));
    } else if (next.status === 'declined') finish(t('shared.chat.call.end.declined', them));
    else if (next.status === 'busy') finish(t('shared.chat.call.end.busy', them), 3000);
    else if (next.status === 'missed') {
      finish(incoming ? t('shared.chat.call.end.missed') : t('shared.chat.call.end.noAnswer'), 2500);
    } else finish(t('shared.chat.call.end.ended'));
  }

  // Asks the database how the call stands, for when live updates may have been missed (this phone
  // was offline for a moment).
  async function checkCall() {
    const id = callId.current;
    if (!id || ended()) return;
    const row = await fetchCall(id).catch(() => null);
    if (!row) return;
    const before = knownCall(id);
    applyState(before ? rememberCall({ ...before, ...row }) : row);
  }

  // The other person called this phone at the same moment it called them: both calls ring and neither
  // phone shows the other's. Both phones see the same two calls and keep the older one (the smaller
  // id): the phone whose call is newer stops it, and the other's call rings there instead.
  function crossed(other: Call | CallRow) {
    const mine = callId.current;
    if (!mine || incoming || phaseNow.current !== 'ringing-out' || other.id >= mine) return false;
    const me = knownCall(mine);
    return (
      !!me &&
      other.status === 'ringing' &&
      other.chat_id === me.chat_id &&
      other.caller_id === me.callee_id &&
      other.callee_id === me.caller_id
    );
  }

  // Gives way only when the database says their call still rings. A call to this phone that was ringing
  // before this phone started its own was ended by that start (start_call), and the news of it may still
  // be on its way here: then this phone's call goes on and theirs is the one that stopped.
  async function checkCrossed(other: Call | CallRow) {
    if (!crossed(other)) return;
    const row = await fetchCall(other.id).catch(() => null);
    if (!row) return;
    const before = knownCall(other.id);
    if (crossed(before ? rememberCall({ ...before, ...row }) : row)) giveWay();
  }

  function giveWay() {
    const id = callId.current;
    hangingUp.current = true;
    if (id) {
      send('bye', {});
      // 'end', not 'cancel': if they answered this phone's call a moment ago, only 'end' ends it on every database.
      updateCall(id, 'end').catch(() => {});
    }
    // The phone is free now, so their call opens on top of this screen (chat-live), which then closes.
    finish(t('shared.chat.call.end.callingYou', them), 900);
  }

  useChatEvents((event) => {
    if (event.type === 'reconnected') {
      checkCall();
      return;
    }
    if (event.type !== 'call') return;
    if (event.call.id === callId.current) applyState(event.call);
    else checkCrossed(event.call);
  });

  async function begin() {
    // On the web, a reload, a restored tab or the browser's back and forward buttons open this screen again from
    // its address: it never calls by itself, and a call this page was on has ended (the page that ran it is gone).
    // Once a call starts, its id goes into the address (below), so such an address is never a new call.
    const fromBrowser = callScreenFromBrowser();
    if (incoming) {
      const id = params.id!;
      setCurrentCall(id);
      let current: Call | CallRow | null = knownCall(id);
      if (!current) {
        current = await fetchCall(id);
        if (current) setCall((c) => c ?? current);
      }
      if (fromBrowser && current?.answered_at) return finish(t('shared.chat.call.end.ended'));
      if (!current || isOver(current.status)) {
        if (!current) return finish(t('shared.chat.call.end.over'));
        return finish(current.answered_at ? t(ANSWERED_ELSEWHERE) : t('shared.chat.call.end.missed'));
      }
      if (current.status === 'accepted') return finish(t(ANSWERED_ELSEWHERE));
      playTone('incoming');
      later(
        () => {
          if (phaseNow.current === 'ringing-in') finish(missedText());
        },
        (RING_SECONDS + 10) * 1000,
      );
      return;
    }

    // A second call screen on top of a call that is on (a double tap on the call button): it closes
    // and the call goes on.
    if (openScreens > 1 && currentCall()) {
      phaseNow.current = 'ended';
      close();
      return;
    }
    if (fromBrowser || params.id) return finish(t('shared.chat.call.end.ended'));
    setCurrentCall('starting');
    const problem = await askPermissions(video);
    if (problem) {
      setFixInSettings(true);
      return finish(problem, null);
    }
    if (ended()) return;
    let started: Call;
    try {
      started = await startCall(params.chat!, video);
    } catch (e) {
      // start_call's refusal is matched by its key, not its English (lib/stand-ins.ts, tests/call-keys.test.ts).
      return finish(t(startFailedKey(e, errorMap)), 3000);
    }
    callId.current = started.id;
    setCall(started);
    navigation.dispatch({ type: 'SET_PARAMS', payload: { params: { id: started.id } }, source: route.key });
    if (hangingUp.current || ended()) {
      // Hung up while the call was starting: 'end' cancels it while it rings, and ends it if it was answered already.
      updateCall(started.id, 'end').catch(() => {});
      return;
    }
    setCurrentCall(started.id);
    if (started.status === 'busy') return finish(t('shared.chat.call.end.busy', aboutThem(started.callee_name)), 3000);
    // News of this call may have come before the answer to starting it (the other person called at the
    // same moment and their call ended this one): the latest state counts (rememberCall keeps it).
    if (isOver(started.status)) return applyState(started);
    go('ringing-out');
    // Their call to this phone rang while this one was starting.
    const theirs = ringingFrom(started.chat_id, started.callee_id, started.id);
    if (theirs) checkCrossed(theirs);
    if (started.status === 'accepted') applyState(started);
    else playTone('outgoing');
    // The relay's pass is asked for now, while it rings, so it is ready when the other phone answers.
    askServers(started.id);
    join(started.id);
    setPageOn(true);
    later(() => noAnswer(started.id), RING_SECONDS * 1000);
  }

  // Rang out without an answer here. The other phone may have answered just now (the news of it still on its way):
  // the database says so in its answer, and then the call connects instead.
  async function noAnswer(id: string) {
    if (phaseNow.current !== 'ringing-out') return;
    const now = await updateCall(id, 'missed').catch(() => null);
    if (phaseNow.current !== 'ringing-out') return;
    if (now?.status === 'accepted') applyState(now);
    else finish(t('shared.chat.call.end.noAnswer'), 2500);
  }

  function leave() {
    // Leaving the screen (the back button) hangs up.
    if (phaseNow.current !== 'ended') {
      const id = callId.current;
      if (id) {
        send('bye', {});
        updateCall(id, phaseNow.current === 'ringing-in' ? 'decline' : 'end').catch(() => {});
      }
      phaseNow.current = 'ended';
      stopTone();
      page.current?.send({ type: 'stop' });
      leaveChannel();
      setCurrentCall(null);
    }
    stopHello();
    if (tickTimer.current) clearInterval(tickTimer.current);
    clearConnectTimers();
    relay.current = null;
    for (const timer of timers.current) clearTimeout(timer);
    timers.current.clear();
  }

  const onOpen = useEffectEvent(() => begin());
  const onClose = useEffectEvent(() => leave());

  // Android's back button (or the edge swipe) asks first while the call is ringing or on, so a
  // brush of the thumb doesn't hang up for both people.
  const onBack = useEffectEvent(() => {
    if (phaseNow.current === 'ended') return false;
    const ringing = phaseNow.current === 'ringing-in';
    Alert.alert(ringing ? t('shared.chat.call.leave.declineTitle') : t('shared.chat.call.leave.endTitle'), undefined, [
      { text: t('shared.chat.call.leave.stay'), style: 'cancel' },
      {
        text: ringing ? t('shared.chat.call.leave.decline') : t('shared.chat.call.leave.end'),
        style: 'destructive',
        onPress: () => (ringing ? decline() : hangUp()),
      },
    ]);
    return true;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack());
    return () => sub.remove();
  }, []);
  // The page is closing or reloading (web): the call ends in the database at once, and the other phone hears it
  // from there instead of waiting for the line to drop. By now the live connection is already closed (the browser
  // closes it first), so the goodbye goes with a request the browser still sends. A call still ringing here is
  // left to ring: the reloaded page rings again.
  const onPageHide = useEffectEvent(() => {
    const id = callId.current;
    if (!id || ended() || phaseNow.current === 'ringing-in') return;
    hangingUp.current = true;
    endCallAsPageCloses(id);
    // The screen ends too, for a page the browser keeps in memory and shows again (its back button).
    finish(t('shared.chat.call.end.ended'));
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const hide = () => onPageHide();
    window.addEventListener('pagehide', hide);
    return () => window.removeEventListener('pagehide', hide);
  }, []);
  useEffect(() => {
    openScreens++;
    // Start right after the screen appears, so it shows before the ringing and permission prompts.
    const timer = setTimeout(onOpen, 0);
    return () => {
      openScreens--;
      clearTimeout(timer);
      onClose();
    };
  }, []);

  async function accept() {
    const id = callId.current;
    if (!id || phaseNow.current !== 'ringing-in') return;
    stopTone();
    go('connecting');
    // The relay's pass is asked for at once, alongside the rest.
    askServers(id);
    const problem = await askPermissions(video);
    if (ended()) return;
    if (problem) {
      hangingUp.current = true;
      updateCall(id, 'decline').catch(() => {});
      setFixInSettings(true);
      return finish(problem, null);
    }
    // Already answered on another device (that news can arrive while this one asks).
    if (knownCall(id)?.status === 'accepted') return finish(t(ANSWERED_ELSEWHERE));
    try {
      const answered = await updateCall(id, 'accept');
      if (ended()) return;
      setCall(answered);
      if (answered.status !== 'accepted') {
        if (answered.status !== 'ended') return finish(t('shared.chat.call.end.missed'));
        return finish(answered.answered_at ? t(ANSWERED_ELSEWHERE) : t('shared.chat.call.end.ended'));
      }
      // The database says whether this tap is what answered it. Joining as well would
      // add a third device to the call, and hanging up there would end it for everyone.
      if (answered.answered_here === false) return finish(t(ANSWERED_ELSEWHERE));
    } catch {
      return finish(t('shared.chat.call.end.answerFailed'), 3000);
    }
    waitForConnection();
    join(id);
    setPageOn(true);
  }

  function decline() {
    const id = callId.current;
    hangingUp.current = true;
    if (id) {
      updateCall(id, 'decline')
        .then((now) => {
          // Answered on this person's other device a moment before: it goes on there.
          if (now.status === 'accepted') setEndText(t(ANSWERED_ELSEWHERE));
        })
        .catch(() => {});
    }
    finish(t('shared.chat.call.end.declinedHere'), 600);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    page.current?.send({ type: 'mute', on: next });
  }

  function toggleCamera() {
    const next = !cameraOn;
    setCameraOn(next);
    page.current?.send({ type: 'camera', on: next });
  }

  const status =
    phase === 'starting'
      ? t('shared.chat.call.status.calling')
      : phase === 'ringing-out'
        ? t('shared.chat.call.status.ringing')
        : phase === 'ringing-in'
          ? t('shared.chat.call.status.incoming', { kind: video ? 'video' : 'voice' })
          : phase === 'connecting'
            ? t('shared.chat.call.status.connecting')
            : phase === 'connected'
              ? reconnecting
                ? t('shared.chat.call.status.reconnecting')
                : (notice ?? formatSeconds(seconds))
              : (endText ?? t('shared.chat.call.end.ended'));

  // Video calls show the cameras; voice calls (and video before it connects) show the person's photo.
  const showFace = !video || !pageOn || phase === 'ended' || (phase === 'connected' && !remoteVideo && !cameraOn);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="light" />
      {phase !== 'ended' ? <StayAwake /> : null}
      {pageOn ? <CallView ref={page} onEvent={onPageEvent} /> : null}

      <View style={[styles.top, { paddingTop: insets.top + Spacing.five }, !showFace && styles.topOverVideo]}>
        {/* Clear of the "..." button in the corner. A name is cut short as before; the app's own words for someone
            with none may take a second line. */}
        <Text
          style={[styles.name, otherId ? { marginHorizontal: Spacing.five } : null]}
          numberOfLines={them.who === 'named' ? 1 : 2}>
          {otherName}
        </Text>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
        {otherId ? (
          <Pressable
            onPress={() => setMenu(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.more, { top: insets.top + Spacing.two, opacity: pressed ? 0.6 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={t('shared.chat.person.more', them)}
            testID="call-more">
            <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>

      {showFace ? (
        <View style={styles.face} pointerEvents="none">
          <Avatar url={otherAvatar} name={them.who === 'named' ? otherName : null} size={132} />
        </View>
      ) : (
        <View style={{ flex: 1 }} pointerEvents="none" />
      )}

      <View style={[styles.controls, { paddingBottom: insets.bottom + Spacing.five }]}>
        {phase === 'ringing-in' ? (
          <>
            <RoundButton
              icon="call"
              color={RED}
              rotate
              label={t('shared.chat.call.control.decline')}
              onPress={decline}
            />
            <RoundButton
              icon={video ? 'videocam' : 'call'}
              color={GREEN}
              label={t('shared.chat.call.control.answer')}
              onPress={accept}
            />
          </>
        ) : phase === 'ended' ? (
          <>
            {fixInSettings && Platform.OS !== 'web' ? (
              <RoundButton
                icon="settings-outline"
                color="#FFFFFF"
                iconColor="#0E0E0F"
                label={t('shared.chat.call.control.openSettings')}
                onPress={() => Linking.openSettings().catch(() => {})}
              />
            ) : null}
            <RoundButton
              icon="close"
              color="rgba(255,255,255,0.18)"
              label={t('shared.chat.call.control.close')}
              onPress={close}
            />
          </>
        ) : (
          <>
            <RoundButton
              icon={muted ? 'mic-off' : 'mic'}
              color={muted ? '#FFFFFF' : 'rgba(255,255,255,0.18)'}
              iconColor={muted ? '#0E0E0F' : '#FFFFFF'}
              label={muted ? t('shared.chat.call.control.unmute') : t('shared.chat.call.control.mute')}
              onPress={toggleMute}
            />
            {video ? (
              <RoundButton
                icon={cameraOn ? 'videocam' : 'videocam-off'}
                color={cameraOn ? 'rgba(255,255,255,0.18)' : '#FFFFFF'}
                iconColor={cameraOn ? '#FFFFFF' : '#0E0E0F'}
                label={cameraOn ? t('shared.chat.call.control.cameraOff') : t('shared.chat.call.control.cameraOn')}
                onPress={toggleCamera}
              />
            ) : null}
            {video && Platform.OS !== 'web' ? (
              <RoundButton
                icon="camera-reverse"
                color="rgba(255,255,255,0.18)"
                label={t('shared.chat.call.control.flip')}
                onPress={() => page.current?.send({ type: 'flip' })}
              />
            ) : null}
            <RoundButton
              icon="call"
              color={RED}
              rotate
              label={t('shared.chat.call.control.end')}
              onPress={() => hangUp()}
            />
          </>
        )}
      </View>
      <PersonMenu person={menu && otherId ? { id: otherId, name: otherRaw ?? '' } : null} onClose={() => setMenu(false)} />
    </View>
  );
}

function RoundButton({
  icon,
  color,
  iconColor = '#FFFFFF',
  label,
  rotate,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
  iconColor?: string;
  label: string;
  rotate?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.buttonWrap}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.button, { backgroundColor: color, opacity: pressed ? 0.75 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={label}>
        <Ionicons
          name={icon}
          size={30}
          color={iconColor}
          style={rotate ? { transform: [{ rotate: '135deg' }] } : undefined}
        />
      </Pressable>
      <Text style={styles.buttonLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B0F1A',
  },
  top: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  more: {
    position: 'absolute',
    end: Spacing.three,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  topOverVideo: {
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  name: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  status: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 16,
    textAlign: 'center',
  },
  face: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
  },
  buttonWrap: {
    alignItems: 'center',
    gap: Spacing.two,
    width: 80,
  },
  button: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    textAlign: 'center',
  },
});
