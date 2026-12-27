import type { RealtimeChannel } from '@supabase/supabase-js';
import { Image } from 'expo-image';
import { router, Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { ReelCard } from '@/components/reel-card';
import { PersonMenu } from '@/components/report-sheet';
import { IconButton, Notice, Skeleton, Text, useFieldDir } from '@/components/ui';
import { BRAND, Colors, fontOf, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import {
  aboutThem,
  callLabel,
  dayLabel,
  deleteMessage,
  isMissedCall,
  loadMessages,
  markRead,
  MESSAGES_PER_PAGE,
  newId,
  photoUrls,
  sameDay,
  sendPhoto,
  sendText,
  shownName,
  timeOf,
  type Message,
} from '@/lib/chat';
import { useChat, useChatEvents } from '@/lib/chat-live';
import { ChatPhotoError, pickChatPhoto, type ChatPhoto } from '@/lib/chat-photo';
import { confirm } from '@/lib/confirm';
import { Ionicons } from '@/lib/ionicons';
import { chatPhotoKey } from '@/lib/media-cache';
import type { Reel } from '@/lib/posts';
import { askForPush, dismissPush, setOpenChat } from '@/lib/push';
import { isReelMessage, loadReelsByIds } from '@/lib/social';
import { supabase } from '@/lib/supabase';

type Row = { type: 'message'; message: Message } | { type: 'day'; key: string; label: string };
type PhotoSource = { uri: string; cacheKey?: string };

// A photo this phone has just sent is already on it: keep it under the photo's name (chatPhotoKey), so showing
// it in the chat needs no download. If this doesn't work, the photo downloads once, as before. (The web keeps
// photos the browser's way, by link.)
function keepSentPhoto(uri: string, message: { sender_id: string; id: string; media_path: string }) {
  if (Platform.OS === 'web') return;
  Image.writeToCacheAsync(uri, chatPhotoKey(message)).catch(() => {});
}

// Newest first, one copy of each message; a saved copy replaces the one shown while sending.
function merge(list: Message[], incoming: Message[]) {
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const message of incoming) {
    const before = byId.get(message.id);
    byId.set(message.id, before ? { ...before, ...message, pending: undefined, local_uri: before.local_uri } : message);
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

// A chat with one person: messages, photos, and buttons to call them.
export default function ChatScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string; avatar?: string }>();
  const chatId = params.id;
  const { session } = useAuth();
  const me = session?.user.id ?? '';
  const { chats, live } = useChat();
  const summary = chats.find((c) => c.chat_id === chatId);
  // The name as the server gives it (it may be a stand-in such as "Your trainer", lib/stand-ins.ts); otherName is how
  // it shows on its own, and sentences about the other person take aboutThem(). The person menu takes the name as the
  // server gave it and words a stand-in itself.
  const otherRaw = summary?.other_name ?? params.name ?? null;
  const otherName = shownName(otherRaw);
  const them = aboutThem(otherRaw);
  const themFirst = aboutThem(otherRaw, true);
  const otherAvatar = summary?.other_avatar ?? (params.avatar || null);
  const canCall = !!summary && summary.other_id !== me;
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  // The messages have loaded once: until then an empty list says nothing about the chat (never "Say hi").
  const [loaded, setLoaded] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  // Reels sent in this chat, by id; null when one can't be shown any more.
  const [reels, setReels] = useState<Record<string, Reel | null>>({});
  const [text, setText] = useState('');
  const fieldDir = useFieldDir(text);
  // On the web the message box is a one-row text area that grows with what is typed (up to 140).
  const [webHeight, setWebHeight] = useState(INPUT_MIN);
  const [photo, setPhoto] = useState<ChatPhoto | null>(null);
  const [viewing, setViewing] = useState<PhotoSource | null>(null);
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  // While the keyboard is up it covers the phone's bottom bar, so the message box needs no room for it.
  const [keyboardUp, setKeyboardUp] = useState(false);

  const typingChannel = useRef<RealtimeChannel | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const marking = useRef(false);
  // Photos that failed to send, kept so "try again" can send them.
  const unsentPhotos = useRef(new Map<string, ChatPhoto>());

  const loadLatest = useCallback(
    () =>
      loadMessages(chatId).then(
        (page) => {
          setMessages((current) => merge(current, page));
          setHasMore((more) => more || page.length === MESSAGES_PER_PAGE);
          setError(null);
          setLoaded(true);
          setLoading(false);
        },
        () => {
          setError(t('shared.chat.chat.error.load'));
          setLoading(false);
        },
      ),
    [chatId],
  );

  useEffect(() => {
    loadLatest();
  }, [loadLatest]);

  async function retryLoad() {
    setRetrying(true);
    await loadLatest();
    setRetrying(false);
  }

  // Someone Voltrix has suspended can't use the app for now: a line above the message box says so,
  // without saying why (paused_people only answers for people this person is linked to).
  const otherId = summary && summary.other_id !== me ? summary.other_id : null;
  const [paused, setPaused] = useState<{ id: string; paused: boolean } | null>(null);
  useEffect(() => {
    if (!otherId || !active) return;
    let live = true;
    Promise.resolve(supabase.rpc('paused_people', { p_ids: [otherId] })).then(
      ({ data, error }) => {
        if (!live || error) return;
        setPaused({ id: otherId, paused: ((data ?? []) as { id: string }[]).some((row) => row.id === otherId) });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [otherId, active]);
  const isPaused = !!otherId && paused?.id === otherId && paused.paused;
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  async function loadOlder() {
    const oldest = messages.at(-1);
    if (!hasMore || loadingMore || !oldest || oldest.pending) return;
    setLoadingMore(true);
    try {
      const page = await loadMessages(chatId, oldest.created_at);
      setMessages((current) => merge(current, page));
      setHasMore(page.length === MESSAGES_PER_PAGE);
    } catch {
      // Scrolling up again tries again.
    }
    setLoadingMore(false);
  }

  // Live updates for this chat.
  useChatEvents((event) => {
    if (event.type === 'message' && event.message.chat_id === chatId) {
      setMessages((current) => merge(current, [event.message]));
    } else if (event.type === 'message_deleted' && event.chat_id === chatId) {
      setMessages((current) => current.filter((m) => m.id !== event.id));
    } else if (event.type === 'read' && event.chat_id === chatId && event.reader_id !== me) {
      const seen = Date.parse(event.read_at);
      setMessages((current) =>
        current.map((m) =>
          m.sender_id === me && !m.read_at && !m.pending && Date.parse(m.created_at) <= seen
            ? { ...m, read_at: event.read_at }
            : m,
        ),
      );
    } else if (event.type === 'reconnected') {
      loadLatest();
    }
  });

  // Without live updates (a weak connection), look for new messages every few seconds.
  const poll = useEffectEvent(() => loadLatest());
  useEffect(() => {
    if (live || !focused) return;
    const timer = setInterval(poll, 10_000);
    return () => clearInterval(timer);
  }, [live, focused]);

  // Messages from the other person count as read while this chat is open on screen.
  const unreadFromThem = messages.some((m) => m.sender_id !== me && !m.read_at && m.kind !== 'call');
  const markSeen = useEffectEvent(() => {
    if (marking.current) return;
    marking.current = true;
    const seenAt = new Date().toISOString();
    markRead(chatId).then(
      () => {
        marking.current = false;
        setMessages((current) =>
          current.map((m) => (m.sender_id !== me && !m.read_at ? { ...m, read_at: seenAt } : m)),
        );
      },
      () => {
        // Tried again with the next message.
        marking.current = false;
      },
    );
  });
  useEffect(() => {
    if (focused && active && (unreadFromThem || (summary?.unread ?? 0) > 0)) markSeen();
  }, [focused, active, unreadFromThem, summary?.unread]);

  // While this chat is on screen, its notifications leave the tray.
  useEffect(() => {
    if (!focused || !active) return;
    setOpenChat(chatId);
    dismissPush('chat:' + chatId);
    return () => setOpenChat(null);
  }, [focused, active, chatId]);

  // Private photo links for the photos on screen.
  const missingPhotos = useMemo(
    () => messages.filter((m) => m.media_path && !urls[m.media_path] && !m.pending).map((m) => m.media_path!),
    [messages, urls],
  );
  useEffect(() => {
    if (!missingPhotos.length) return;
    let stale = false;
    photoUrls(missingPhotos).then((found) => {
      if (!stale && Object.keys(found).length) setUrls((current) => ({ ...current, ...found }));
    });
    return () => {
      stale = true;
    };
  }, [missingPhotos]);

  // Who posted each reel sent here, and its caption, for the cards in the chat.
  const missingReels = useMemo(
    () => [...new Set(messages.filter((m) => m.post_id && !(m.post_id in reels)).map((m) => m.post_id!))],
    [messages, reels],
  );
  useEffect(() => {
    if (!missingReels.length) return;
    let stale = false;
    loadReelsByIds(missingReels).then(
      (found) => {
        if (stale) return;
        const next: Record<string, Reel | null> = {};
        for (const id of missingReels) next[id] = found.find((r) => r.id === id) ?? null;
        setReels((current) => ({ ...current, ...next }));
      },
      () => {
        // Shown as loading; the next change in the chat tries again.
      },
    );
    return () => {
      stale = true;
    };
  }, [missingReels]);

  // "typing…" in the header, shared on the chat's own private channel.
  const showTyping = useEffectEvent(() => {
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 4000);
  });
  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let stopped = false;
    (async () => {
      await supabase.realtime.setAuth();
      if (stopped) return;
      channel = supabase
        .channel(`chat:${chatId}`, { config: { private: true } })
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.user_id !== me) showTyping();
        })
        .subscribe();
      typingChannel.current = channel;
    })();
    return () => {
      stopped = true;
      typingChannel.current = null;
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (channel) supabase.removeChannel(channel);
    };
  }, [chatId, me]);

  function onType(value: string) {
    setText(value);
    const now = Date.now();
    if (value.trim() && now - lastTypingSent.current > 2500 && typingChannel.current) {
      lastTypingSent.current = now;
      typingChannel.current.send({ type: 'broadcast', event: 'typing', payload: { user_id: me } }).catch(() => {});
    }
  }

  async function deliver(message: Message, picked: ChatPhoto | null) {
    const path = picked ? `${chatId}/${message.id}.${picked.extension}` : null;
    try {
      if (picked && path) {
        await sendPhoto(chatId, message.id, picked, message.body);
        keepSentPhoto(picked.uri, { sender_id: message.sender_id, id: message.id, media_path: path });
      } else await sendText(chatId, message.id, message.body ?? '');
      unsentPhotos.current.delete(message.id);
      setMessages((current) =>
        current.map((m) => (m.id === message.id && m.pending ? { ...m, pending: undefined, media_path: path } : m)),
      );
      if (!live) loadLatest();
      // Just sent a message: the moment a reply notification makes sense.
      askForPush('message');
    } catch {
      if (picked) unsentPhotos.current.set(message.id, picked);
      setMessages((current) => current.map((m) => (m.id === message.id ? { ...m, pending: 'failed' } : m)));
    }
  }

  // On a computer, Enter sends like WhatsApp Web and Shift+Enter starts a new line.
  function onKey(e: NativeSyntheticEvent<TextInputKeyPressEventData & { shiftKey?: boolean; isComposing?: boolean }>) {
    const { key, shiftKey, isComposing } = e.nativeEvent;
    if (key !== 'Enter' || shiftKey || isComposing) return;
    e.preventDefault();
    send();
  }

  function send() {
    const body = text.trim();
    if ((!body && !photo) || !me) return;
    const message: Message = {
      id: newId(),
      chat_id: chatId,
      sender_id: me,
      kind: photo ? 'image' : 'text',
      body: body || null,
      media_path: null,
      call_id: null,
      created_at: new Date().toISOString(),
      read_at: null,
      pending: 'sending',
      local_uri: photo?.uri,
    };
    setMessages((current) => merge(current, [message]));
    setText('');
    setPhoto(null);
    deliver(message, photo);
  }

  function retry(message: Message) {
    const picked = unsentPhotos.current.get(message.id) ?? null;
    if (message.kind === 'image' && !picked) {
      setMessages((current) => current.filter((m) => m.id !== message.id));
      return;
    }
    setMessages((current) => current.map((m) => (m.id === message.id ? { ...m, pending: 'sending' } : m)));
    deliver(message, picked);
  }

  async function remove(message: Message) {
    if (message.pending === 'failed') {
      unsentPhotos.current.delete(message.id);
      setMessages((current) => current.filter((m) => m.id !== message.id));
      return;
    }
    if (message.pending || message.sender_id !== me || message.kind === 'call') return;
    const sure = await confirm(
      t('shared.chat.chat.delete.title'),
      t('shared.chat.chat.delete.message', them),
      t('shared.chat.chat.delete.action'),
    );
    if (!sure) return;
    try {
      await deleteMessage(message);
      setMessages((current) => current.filter((m) => m.id !== message.id));
    } catch {
      setError(t('shared.chat.chat.error.delete'));
    }
  }

  async function choosePhoto(from: 'camera' | 'library') {
    try {
      const picked = await pickChatPhoto(from);
      if (picked) setPhoto(picked);
    } catch (e) {
      setError(e instanceof ChatPhotoError ? e.message : t('shared.chat.chat.error.photo'));
    }
  }

  function askPhoto() {
    if (Platform.OS === 'web') return choosePhoto('library');
    Alert.alert(t('shared.chat.chat.sendPhoto'), undefined, [
      { text: t('shared.chat.chat.takePhoto'), onPress: () => choosePhoto('camera') },
      { text: t('shared.chat.chat.choosePhoto'), onPress: () => choosePhoto('library') },
      { text: t('shared.chat.chat.cancel'), style: 'cancel' },
    ]);
  }

  // The call screen gets the name as the server gave it, and recognises a stand-in itself.
  function call(video: boolean) {
    router.push({
      pathname: '/call',
      params: { chat: chatId, video: video ? '1' : '0', name: otherRaw ?? '', avatar: otherAvatar ?? '' },
    });
  }

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // Messages with a date above each day, for a list that starts at the bottom. Days are compared as days, not by
  // their words.
  const rows = useMemo(() => {
    const list: Row[] = [];
    const now = new Date();
    messages.forEach((message, i) => {
      list.push({ type: 'message', message });
      const older = messages[i + 1];
      if (!older || !sameDay(older.created_at, message.created_at))
        list.push({ type: 'day', key: `day-${message.id}`, label: dayLabel(message.created_at, now) });
    });
    return list;
  }, [messages]);

  const canSend = !!text.trim() || !!photo;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        {/* The same back icon as the native header on every other screen: an arrow, a chevron on iPhone. */}
        <IconButton
          icon={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'}
          label={t('shared.chat.chat.back')}
          onPress={back}
        />
        <Avatar url={otherAvatar} name={them.who === 'named' ? otherName : null} size={36} />
        <View style={{ flex: 1 }}>
          {/* A name is cut short as before; the app's own words for someone with none may take a second line. */}
          <Text style={styles.headerName} numberOfLines={them.who === 'named' ? 1 : 2}>
            {otherName}
          </Text>
          {typing ? <Text style={styles.typing}>{t('shared.chat.chat.typing')}</Text> : null}
        </View>
        {canCall ? (
          <>
            <IconButton
              icon="videocam-outline"
              label={t('shared.chat.chat.videoCall', them)}
              onPress={() => call(true)}
            />
            <IconButton icon="call-outline" label={t('shared.chat.chat.voiceCall', them)} onPress={() => call(false)} />
          </>
        ) : null}
        {otherId ? (
          <IconButton
            icon="ellipsis-horizontal"
            label={t('shared.chat.person.more', them)}
            onPress={() => setMenu(true)}
            testID="chat-more"
          />
        ) : null}
      </View>

      {/* 'padding' on Android too: the app draws edge to edge, so Android doesn't make the
          screen smaller for the keyboard, and the message box would sit behind it. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {loading ? (
          <LoadingBubbles />
        ) : (
          <FlatList
            inverted={messages.length > 0}
            data={rows}
            keyExtractor={(row) => (row.type === 'day' ? row.key : row.message.id)}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              loadingMore ? (
                <View style={styles.older}>
                  <Skeleton width={180} height={40} radius={18} />
                </View>
              ) : null
            }
            ListEmptyComponent={
              !loaded ? (
                <View style={styles.loadFailed} testID="chat-load-failed">
                  <Notice
                    tone="danger"
                    action={{
                      label: t('shared.chat.tryAgain'),
                      onPress: retryLoad,
                      loading: retrying,
                      testID: 'chat-load-retry',
                    }}>
                    {t('shared.chat.chat.loadFailed')}
                  </Notice>
                </View>
              ) : (
                <View style={styles.empty}>
                  <Avatar url={otherAvatar} name={them.who === 'named' ? otherName : null} size={72} />
                  <Text style={styles.emptyTitle}>{t('shared.chat.chat.empty.title', themFirst)}</Text>
                  <Text style={styles.emptyText}>
                    {canCall ? t('shared.chat.chat.empty.privateCall') : t('shared.chat.chat.empty.private')}
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) =>
              item.type === 'day' ? (
                <View style={styles.dayRow}>
                  <Text style={styles.day}>{item.label}</Text>
                </View>
              ) : item.message.kind === 'call' && item.message.call ? (
                <CallRow message={item.message} me={me} onCall={canCall ? call : undefined} />
              ) : (
                <Bubble
                  message={item.message}
                  mine={item.message.sender_id === me}
                  url={item.message.media_path ? urls[item.message.media_path] : undefined}
                  reel={item.message.post_id ? reels[item.message.post_id] : null}
                  onPress={(source) => {
                    if (item.message.pending === 'failed') retry(item.message);
                    else if (source) setViewing(source);
                    else if (item.message.post_id && reels[item.message.post_id])
                      router.push({ pathname: '/reel/[id]', params: { id: item.message.post_id } });
                  }}
                  onLongPress={() => remove(item.message)}
                />
              )
            }
          />
        )}

        {/* Before the first load the notice above says it; a tap on the bar loads the messages again. */}
        {error && (loaded || messages.length > 0) ? (
          <Pressable
            onPress={() => {
              setError(null);
              loadLatest();
            }}
            style={styles.errorBar}
            accessibilityRole="button">
            <Text style={styles.errorText}>{error}</Text>
          </Pressable>
        ) : null}

        <View
          style={[styles.composer, { paddingBottom: keyboardUp ? Spacing.two : Math.max(insets.bottom, Spacing.two) }]}>
          {isPaused ? (
            <Text variant="footnote" tone="secondary" style={styles.paused} testID="chat-paused">
              {t('shared.chat.chat.paused', themFirst)}
            </Text>
          ) : null}
          {photo ? (
            <View style={styles.photoReady}>
              <Image source={{ uri: photo.uri }} style={styles.photoThumb} contentFit="cover" />
              <Text style={styles.photoReadyText}>{t('shared.chat.chat.photoReady')}</Text>
              <Pressable
                onPress={() => setPhoto(null)}
                style={styles.removePhoto}
                accessibilityRole="button"
                accessibilityLabel={t('shared.chat.chat.removePhoto')}>
                <Ionicons name="close-circle" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.inputRow}>
            <Pressable
              onPress={askPhoto}
              style={styles.attach}
              accessibilityRole="button"
              accessibilityLabel={t('shared.chat.chat.sendPhoto')}>
              <Ionicons name="image-outline" size={26} color={Colors.textSecondary} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={onType}
              placeholder={photo ? t('shared.chat.chat.caption') : t('shared.chat.chat.message')}
              placeholderTextColor={Colors.textSecondary}
              selectionColor={Colors.accent}
              multiline
              {...WEB_ONE_ROW}
              {...fieldDir.props}
              onContentSizeChange={
                Platform.OS === 'web'
                  ? (e) => setWebHeight(Math.min(INPUT_MAX, Math.max(INPUT_MIN, e.nativeEvent.contentSize.height)))
                  : undefined
              }
              maxLength={4000}
              style={[styles.input, Platform.OS === 'web' && { height: text ? webHeight : INPUT_MIN }, fieldDir.edge]}
              accessibilityLabel={t('shared.chat.chat.message')}
              onKeyPress={Platform.OS === 'web' ? onKey : undefined}
            />
            {/* Orange only once there is something to send. The circle is 36; the button around it 44. */}
            <Pressable
              onPress={send}
              disabled={!canSend}
              style={styles.sendTarget}
              accessibilityRole="button"
              accessibilityLabel={t('shared.chat.chat.send')}
              accessibilityState={{ disabled: !canSend }}>
              <View style={[styles.send, { backgroundColor: canSend ? Colors.accent : Colors.tint }]}>
                <Ionicons name="arrow-up" size={20} color={canSend ? Colors.onAccent : Colors.textTertiary} />
              </View>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <PersonMenu person={menu && otherId ? { id: otherId, name: otherRaw ?? '' } : null} onClose={() => setMenu(false)} />

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={styles.viewer}>
          {viewing ? (
            <Image
              source={viewing}
              style={{ flex: 1 }}
              contentFit="contain"
              accessibilityLabel={t('shared.chat.chat.photo')}
            />
          ) : null}
          <Pressable
            onPress={() => setViewing(null)}
            style={[styles.viewerClose, { top: insets.top + Spacing.three }]}
            accessibilityRole="button"
            accessibilityLabel={t('shared.chat.chat.closePhoto')}>
            <Ionicons name="close" size={30} color={BRAND.white} />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

// While the first messages load: a few quiet bubble shapes on both sides, no spinner.
function LoadingBubbles() {
  return (
    <View style={styles.loading} accessible accessibilityLabel={t('shared.chat.chat.loading')} testID="loading">
      <Skeleton width="55%" height={40} radius={18} style={{ alignSelf: 'flex-start' }} />
      <Skeleton width="40%" height={40} radius={18} style={{ alignSelf: 'flex-end' }} />
      <Skeleton width="62%" height={60} radius={18} style={{ alignSelf: 'flex-start' }} />
      <Skeleton width="35%" height={40} radius={18} style={{ alignSelf: 'flex-end' }} />
    </View>
  );
}

function Bubble({
  message,
  mine,
  url,
  reel,
  onPress,
  onLongPress,
}: {
  message: Message;
  mine: boolean;
  url?: string;
  // For a reel sent in the chat: undefined while it loads, null when it is gone.
  reel?: Reel | null;
  onPress: (photo: PhotoSource | undefined) => void;
  onLongPress: () => void;
}) {
  const uri = message.kind === 'image' ? (url ?? message.local_uri) : undefined;
  // The photo behind a private link is kept on the phone under its own name; one still on this phone needs none.
  const photo = uri
    ? {
        uri,
        cacheKey: url && message.media_path ? chatPhotoKey({ ...message, media_path: message.media_path }) : undefined,
      }
    : undefined;
  const sharedReel = isReelMessage(message);
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
      <Pressable
        onPress={() => onPress(photo)}
        onLongPress={onLongPress}
        delayLongPress={350}
        style={[
          styles.bubble,
          mine ? styles.mine : styles.theirs,
          photo || (sharedReel && reel !== null) ? styles.photoBubble : null,
        ]}
        accessibilityLabel={spokenMessage(message, mine, reel)}>
        {message.kind === 'image' ? (
          photo ? (
            <Image source={photo} style={styles.photo} contentFit="cover" transition={150} />
          ) : (
            <View style={[styles.photo, styles.photoLoading]}>
              <Ionicons name="image-outline" size={28} color={Colors.textTertiary} />
            </View>
          )
        ) : null}
        {sharedReel ? <ReelCard reel={message.post_id ? reel : null} mine={mine} /> : null}
        {message.body && !sharedReel ? (
          <Text style={[styles.body, mine && styles.bodyMine, photo ? { paddingHorizontal: Spacing.one } : null]}>
            {message.body}
          </Text>
        ) : null}
        <View style={[styles.meta, photo || (sharedReel && reel !== null) ? { paddingHorizontal: Spacing.one } : null]}>
          <Text style={[styles.time, mine && styles.timeMine]}>{timeOf(message.created_at)}</Text>
          {mine ? (
            <Ionicons
              name={
                message.pending === 'sending'
                  ? 'time-outline'
                  : message.pending === 'failed'
                    ? 'alert-circle'
                    : message.read_at
                      ? 'checkmark-done'
                      : 'checkmark'
              }
              size={15}
              color={Colors.onBubble}
              style={{ opacity: message.read_at || message.pending === 'failed' ? 1 : 0.72 }}
            />
          ) : null}
        </View>
      </Pressable>
      {message.pending === 'failed' ? <Text style={styles.failed}>{t('shared.chat.bubble.notSent')}</Text> : null}
    </View>
  );
}

// What screen readers say for a message: who sent it, what it is (its words, a photo, a shared reel and who posted it),
// when, and for one's own message how it stands. `reel`: undefined while a shared reel loads, null once it is gone.
function spokenMessage(message: Message, mine: boolean, reel: Reel | null | undefined) {
  const at = message.created_at;
  const words = message.body ?? '';
  const status = message.pending ?? (message.read_at ? 'read' : 'sent');
  if (isReelMessage(message)) {
    // A reel's author with no name shows no stand-in inside the sentence.
    const author = reel?.author_name;
    if (author) {
      return mine
        ? t('shared.chat.bubble.mine.reel', { author, at, status })
        : t('shared.chat.bubble.theirs.reel', { author, at });
    }
    if (reel === null) {
      return mine
        ? t('shared.chat.bubble.mine.reelGone', { at, status })
        : t('shared.chat.bubble.theirs.reelGone', { at });
    }
    return mine
      ? t('shared.chat.bubble.mine.reelPlain', { at, status })
      : t('shared.chat.bubble.theirs.reelPlain', { at });
  }
  if (message.kind === 'image') {
    if (words) {
      return mine
        ? t('shared.chat.bubble.mine.photoCaption', { caption: words, at, status })
        : t('shared.chat.bubble.theirs.photoCaption', { caption: words, at });
    }
    return mine ? t('shared.chat.bubble.mine.photo', { at, status }) : t('shared.chat.bubble.theirs.photo', { at });
  }
  return mine
    ? t('shared.chat.bubble.mine.text', { body: words, at, status })
    : t('shared.chat.bubble.theirs.text', { body: words, at });
}

function CallRow({ message, me, onCall }: { message: Message; me: string; onCall?: (video: boolean) => void }) {
  const call = message.call!;
  const missed = isMissedCall(call, me);
  const label = callLabel(call, me);
  const at = message.created_at;
  return (
    <View style={styles.callRow}>
      <Pressable
        onPress={onCall ? () => onCall(call.video) : undefined}
        style={styles.callPill}
        accessibilityRole={onCall ? 'button' : undefined}
        accessibilityLabel={
          onCall
            ? t('shared.chat.line.spokenCallBack', { line: label, at })
            : t('shared.chat.line.spoken', { line: label, at })
        }>
        <Ionicons
          name={call.video ? 'videocam-outline' : 'call-outline'}
          size={16}
          color={missed ? Colors.danger : Colors.textSecondary}
        />
        <Text style={[styles.callText, missed && { color: Colors.danger }]}>{label}</Text>
        <Text style={styles.callTime}>{timeOf(message.created_at)}</Text>
      </Pressable>
    </View>
  );
}

// The message box: one line high (44) at rest, growing to 140 before it scrolls.
const INPUT_MIN = 44;
const INPUT_MAX = 140;
// On the web a multiline box is a <textarea>, which the browser makes two rows high unless told.
const WEB_ONE_ROW = Platform.OS === 'web' ? { rows: 1 } : {};

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  headerName: {
    ...Type.headline,
    color: Colors.text,
  },
  typing: {
    ...Type.footnote,
    color: Colors.textSecondary,
  },
  loading: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    gap: Spacing.tight,
    padding: Spacing.three,
  },
  list: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  loadFailed: {
    padding: Spacing.gutter,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.five,
  },
  emptyTitle: {
    ...Type.headline,
    color: Colors.text,
    textAlign: 'center',
    marginTop: Spacing.two,
  },
  emptyText: {
    ...Type.callout,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  older: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  dayRow: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  day: {
    ...Type.footnote,
    ...fontOf('textMedium'),
    color: Colors.textSecondary,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.large,
    overflow: 'hidden',
  },
  bubbleRow: {
    maxWidth: '75%',
    marginVertical: 2,
  },
  rowMine: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  rowTheirs: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubble: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
    borderRadius: 18,
    // The row allows 75% of the width; on a wide window a bubble stops at 520.
    maxWidth: 520,
  },
  mine: {
    backgroundColor: Colors.bubble,
    borderBottomEndRadius: 6,
  },
  theirs: {
    backgroundColor: Colors.surface,
    borderBottomStartRadius: 6,
  },
  photoBubble: {
    padding: 4,
  },
  photo: {
    width: 220,
    height: 260,
    borderRadius: 14,
  },
  photoLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceRaised,
  },
  body: {
    ...Type.body,
    lineHeight: 22,
    color: Colors.text,
    paddingTop: 2,
  },
  bodyMine: {
    color: Colors.onBubble,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  time: {
    ...Tabular,
    ...fontOf('text'),
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 14,
  },
  // Fully opaque, so the time stays readable on the bubble.
  timeMine: {
    color: 'rgba(255,255,255,0.72)',
  },
  failed: {
    ...Type.footnote,
    color: Colors.danger,
    marginTop: 2,
  },
  callRow: {
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.large,
    backgroundColor: Colors.surface,
  },
  callText: {
    ...Type.footnote,
    ...fontOf('textMedium'),
    color: Colors.text,
  },
  callTime: {
    ...Type.footnote,
    ...Tabular,
    color: Colors.textSecondary,
  },
  errorBar: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.two,
  },
  errorText: {
    ...Type.callout,
    color: Colors.danger,
  },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.two,
    gap: Spacing.two,
    backgroundColor: Colors.background,
  },
  paused: {
    textAlign: 'center',
    paddingHorizontal: Spacing.three,
  },
  photoReady: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
  photoThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  photoReadyText: {
    ...Type.footnote,
    flex: 1,
    color: Colors.textSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  attach: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: INPUT_MIN,
    maxHeight: INPUT_MAX,
    paddingHorizontal: Spacing.three,
    paddingTop: 11,
    paddingBottom: 11,
    borderRadius: 22,
    backgroundColor: Colors.tint,
    color: Colors.text,
    ...Type.body,
    lineHeight: 22,
    // The pill itself is the box; the browser's square outline would sit inside it.
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  sendTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhoto: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  viewerClose: {
    position: 'absolute',
    end: Spacing.three,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
