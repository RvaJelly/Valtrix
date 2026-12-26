import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Sheet } from '@/components/sheet';
import { Button, EmptyState, Group, IconTile, ListRow, Notice, Section, SkeletonRows, Text } from '@/components/ui';
import { Colors, Radius, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import errorMap from '@/i18n/generated/data/error-map.json';
import type { ChatSummary } from '@/lib/chat';
import { useChat } from '@/lib/chat-live';
import { Ionicons } from '@/lib/ionicons';
import { mediaUrl, type Reel } from '@/lib/posts';
import { canShareLink, CopyFailedError, shareReelToApps } from '@/lib/share-reel';
import { sendFailedKey, sendReelInChat, whoOf } from '@/lib/social';

type SendState = 'sending' | 'sent' | 'failed';
// What the sheet says under its rows, by key. link: shown so it can be copied by hand. Browsers don't always say when
// copying didn't work.
type StatusKey = Extract<
  Key,
  | 'shared.social.share.opening'
  | 'shared.social.share.preparing'
  | 'shared.social.share.copied'
  | 'shared.social.share.copyFailed'
  | 'shared.social.share.shareFailed'
  | 'shared.social.share.refused'
  | 'shared.social.share.sendFailed'
>;
type Status = { kind: 'busy' | 'done' | 'error'; key: StatusKey; link?: string };

// Share a reel: send it to someone you chat with, or to other apps like WhatsApp.
export function ShareSheet({ reel, onClose }: { reel: Reel | null; onClose: () => void }) {
  const { chats, ready, refresh } = useChat();
  const [sent, setSent] = useState<Record<string, SendState>>({});
  const [status, setStatus] = useState<Status | null>(null);
  const [chatsFailed, setChatsFailed] = useState(false);
  const [shownFor, setShownFor] = useState<string | null>(null);
  // Counts share attempts; closing the sheet bumps it so a video still downloading isn't shared.
  const shareAttempt = useRef(0);
  const open = !!reel;

  // Start fresh each time the sheet opens for a reel. (Closing keeps what was shown, so the sheet
  // doesn't change while it slides away.)
  if (reel && reel.id !== shownFor) {
    setShownFor(reel.id);
    setSent({});
    setStatus(null);
    setChatsFailed(false);
  }
  if (!reel && shownFor !== null) setShownFor(null);

  // The chat list may never have loaded (for example the phone was offline when the app
  // opened). Try again now, and say so if it still can't.
  useEffect(() => {
    if (!open || ready) return;
    let stale = false;
    refresh().then((list) => {
      if (!stale && !list) setChatsFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [open, ready, refresh]);

  function retryChats() {
    setChatsFailed(false);
    refresh().then((list) => {
      if (!list) setChatsFailed(true);
    });
  }

  function close() {
    shareAttempt.current += 1;
    onClose();
  }

  async function send(chat: ChatSummary) {
    if (!reel) return;
    setSent((s) => ({ ...s, [chat.chat_id]: 'sending' }));
    try {
      await sendReelInChat(chat.chat_id, reel.id);
      setSent((s) => ({ ...s, [chat.chat_id]: 'sent' }));
    } catch (e) {
      setSent((s) => ({ ...s, [chat.chat_id]: 'failed' }));
      // The database's refusal by its key; any other failure, the general sentence.
      setStatus({ kind: 'error', key: sendFailedKey(e, errorMap) });
    }
  }

  async function shareOut() {
    if (!reel || status?.kind === 'busy') return;
    shareAttempt.current += 1;
    const attempt = shareAttempt.current;
    const stillWanted = () => shareAttempt.current === attempt;
    setStatus({
      kind: 'busy',
      key: Platform.OS === 'web' ? 'shared.social.share.opening' : 'shared.social.share.preparing',
    });
    try {
      const result = await shareReelToApps(reel, stillWanted);
      if (!stillWanted()) return;
      setStatus(
        result === 'copied'
          ? { kind: 'done', key: 'shared.social.share.copied', link: mediaUrl(reel.media_path) }
          : null,
      );
    } catch (e) {
      if (!stillWanted()) return;
      setStatus(
        e instanceof CopyFailedError
          ? { kind: 'error', key: 'shared.social.share.copyFailed', link: e.url }
          : { kind: 'error', key: 'shared.social.share.shareFailed' },
      );
    }
  }

  const linkOnly = !canShareLink();
  const outLabel = linkOnly ? t('shared.social.share.copyLink') : t('shared.social.share.toApps');

  return (
    <Sheet visible={open} onClose={close} title={t('shared.social.share.title')}>
      <Section title={t('shared.social.share.inChat')}>
        {!ready && chatsFailed ? (
          <Notice tone="danger" action={{ label: t('shared.social.tryAgain'), onPress: retryChats }}>
            {t('shared.social.share.chatsFailed')}
          </Notice>
        ) : !ready ? (
          <SkeletonRows count={2} avatar />
        ) : chats.length ? (
          <Group>
            {chats.map((chat, i) => (
              <ChatRow
                key={chat.chat_id}
                chat={chat}
                state={sent[chat.chat_id]}
                onSend={() => send(chat)}
                last={i === chats.length - 1}
              />
            ))}
          </Group>
        ) : (
          <EmptyState
            compact
            icon="chatbubbles-outline"
            title={t('shared.social.share.empty.title')}
            message={t('shared.social.share.empty.message')}
          />
        )}
      </Section>

      <Group>
        <ListRow
          title={outLabel}
          subtitle={linkOnly ? t('shared.social.share.copyHint') : t('shared.social.share.appsHint')}
          leading={<IconTile icon={linkOnly ? 'link-outline' : 'share-social-outline'} />}
          chevron={false}
          accessibilityLabel={outLabel}
          onPress={shareOut}
          last
        />
      </Group>

      {status ? (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Ionicons
            name={
              status.kind === 'busy' ? 'time-outline' : status.kind === 'done' ? 'checkmark-circle' : 'alert-circle'
            }
            size={18}
            color={
              status.kind === 'busy' ? Colors.textSecondary : status.kind === 'done' ? Colors.success : Colors.danger
            }
          />
          <Text variant="callout" tone={status.kind === 'error' ? 'danger' : 'primary'} style={{ flex: 1 }}>
            {t(status.key)}
          </Text>
        </View>
      ) : null}
      {status?.link ? (
        <Text
          variant="footnote"
          selectable
          style={styles.link}
          accessibilityLabel={t('shared.social.share.link', { link: status.link })}>
          {status.link}
        </Text>
      ) : null}

      <Button title={t('shared.social.done')} variant="secondary" onPress={close} />
    </Sheet>
  );
}

function ChatRow({
  chat,
  state,
  onSend,
  last,
}: {
  chat: ChatSummary;
  state?: SendState;
  onSend: () => void;
  last: boolean;
}) {
  const done = state === 'sent';
  // A chat's name may be the server's stand-in for a trainer or client without one (design-worldwide 7.8).
  const who = whoOf(chat.other_name, true);
  const named = { who, name: who === 'named' ? chat.other_name : '' };
  const title =
    who === 'trainer'
      ? t('shared.social.person.yourTrainer')
      : who === 'client'
        ? t('shared.social.person.client')
        : who === 'named'
          ? chat.other_name
          : t('shared.social.member');
  return (
    <ListRow
      title={title}
      titleLines={0}
      leading={<Avatar url={chat.other_avatar} name={named.name} size={40} />}
      trailing={
        <Button
          title={
            done
              ? t('shared.social.share.sent')
              : state === 'failed'
                ? t('shared.social.tryAgain')
                : t('shared.social.share.send')
          }
          icon={done ? 'checkmark' : undefined}
          variant={done ? 'ghost' : 'secondary'}
          size="medium"
          accessibilityLabel={done ? t('shared.social.share.sentTo', named) : t('shared.social.share.sendTo', named)}
          onPress={onSend}
          loading={state === 'sending'}
          disabled={done}
          style={{ minWidth: 92 }}
        />
      }
      compact
      last={last}
    />
  );
}

const styles = themed(() => ({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  link: {
    padding: Spacing.tight,
    borderRadius: Radius.small,
    backgroundColor: Colors.tint,
  },
}));
