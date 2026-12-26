import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import {
  Button,
  EmptyState,
  groupedItem,
  PageHeader,
  SearchField,
  SkeletonRows,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Spacing, Tabular, themed } from '@/constants/theme';
import { searchMatches, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { aboutThem, previewIsTyped, previewOf, shortWhen, shownName, type ChatSummary } from '@/lib/chat';
import { useChat } from '@/lib/chat-live';
import { Ionicons } from '@/lib/ionicons';
import { whoIs } from '@/lib/stand-ins';

// Everyone this person can chat with, newest conversation first, like WhatsApp's Chats tab.
// Unread chats are marked in the text colour (bold time, filled count), never in orange.
export function ChatList({
  title,
  maxWidth,
  empty,
}: {
  title: string;
  maxWidth: number;
  empty: { title: string; message: string; action?: ReactNode };
}) {
  const { chats, ready, refresh } = useChat();
  const { session } = useAuth();
  const me = session?.user.id ?? '';
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const showSkeleton = useDelayed(300);
  const [query, setQuery] = useState('');

  const reload = useCallback(async () => {
    const list = await refresh();
    setFailed(!list);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  async function pull() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  // A search box once the list is long enough to need one. Names match as they show, with case, accents, width and
  // digits folded the language's way (searchMatches).
  const searchable = ready && chats.length >= SEARCH_FROM;
  const needle = searchable ? query.trim() : '';
  const rows = ready ? (needle ? chats.filter((c) => searchMatches(needle, shownName(c.other_name))) : chats) : [];
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(chat) => chat.chat_id}
        contentContainerStyle={[styles.list, { maxWidth }]}
        refreshControl={
          ready ? (
            <RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={Colors.textSecondary} />
          ) : undefined
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <PageHeader title={title} />
            {searchable ? (
              <SearchField value={query} onChangeText={setQuery} placeholder={t('shared.chat.list.search')} />
            ) : null}
            {!ready && !failed && showSkeleton ? <SkeletonRows count={4} avatar /> : null}
          </View>
        }
        ListEmptyComponent={
          !ready && failed ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('shared.chat.list.failed.title')}
              message={t('shared.chat.list.failed.message')}
              action={
                <Button title={t('shared.chat.tryAgain')} variant="secondary" onPress={pull} loading={refreshing} />
              }
            />
          ) : ready && needle ? (
            <EmptyState
              compact
              icon="search-outline"
              title={t('shared.chat.list.noMatch.title')}
              message={t('shared.chat.list.noMatch.message')}
            />
          ) : ready ? (
            <EmptyState icon="chatbubbles-outline" title={empty.title} message={empty.message} action={empty.action} />
          ) : null
        }
        renderItem={({ item, index }) => (
          <View style={groupedItem(index, rows.length)}>
            <ChatRow chat={item} me={me} last={index === rows.length - 1} />
          </View>
        )}
      />
    </SafeAreaView>
  );
}

function ChatRow({ chat, me, last }: { chat: ChatSummary; me: string; last: boolean }) {
  const mine = chat.last_sender_id === me && chat.last_kind !== 'call';
  const missed =
    chat.last_kind === 'call' &&
    chat.last_sender_id !== me &&
    ['missed', 'cancelled', 'busy'].includes(chat.last_call_status ?? '');
  const preview = previewOf(chat, me);
  // A person's own words stay on one line, cut short as in every chat list; the app's words (a call, a photo, "Say
  // hi") take the lines they need, so no language's words are cut.
  const typed = previewIsTyped(chat);
  const unread = chat.unread > 0;
  const shown = chat.unread > MOST ? 'more' : 'all';
  // The server's stand-in for a missing name ("Your trainer") shows in the person's language (lib/stand-ins.ts).
  const name = shownName(chat.other_name);
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/chat/[id]',
          params: { id: chat.chat_id, name: chat.other_name, avatar: chat.other_avatar ?? '' },
        })
      }
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        (pressed || hovered) && { backgroundColor: Colors.tint },
      ]}
      accessibilityRole="button"
      accessibilityLabel={t('shared.chat.list.row', { ...aboutThem(chat.other_name), preview, unread: chat.unread })}>
      <Avatar url={chat.other_avatar} name={whoIs(chat.other_name) === 'named' ? name : null} size={52} />
      <View style={[styles.body, !last && styles.line]}>
        <View style={styles.top}>
          <Text
            variant="rowTitle"
            numberOfLines={whoIs(chat.other_name) === 'named' ? 1 : 2}
            style={[styles.name, unread && { ...fontOf('textSemi') }]}>
            {name}
          </Text>
          {chat.last_at ? (
            <Text
              variant="footnote"
              tone={unread ? 'primary' : 'secondary'}
              numberOfLines={1}
              style={[Tabular, styles.when, unread && { ...fontOf('textSemi') }]}>
              {shortWhen(chat.last_at)}
            </Text>
          ) : null}
        </View>
        <View style={styles.bottom}>
          {mine ? (
            <Ionicons
              name={chat.last_read_at ? 'checkmark-done' : 'checkmark'}
              size={16}
              color={chat.last_read_at ? Colors.text : Colors.textTertiary}
              accessibilityLabel={chat.last_read_at ? t('shared.chat.list.read') : t('shared.chat.list.sent')}
            />
          ) : null}
          {chat.last_kind === 'call' ? (
            <Ionicons
              name={chat.last_call_video ? 'videocam-outline' : 'call-outline'}
              size={14}
              color={missed ? Colors.danger : Colors.textSecondary}
            />
          ) : null}
          <Text
            variant="callout"
            tone={missed ? 'danger' : unread ? 'primary' : 'secondary'}
            style={{ flex: 1 }}
            numberOfLines={typed ? 1 : undefined}>
            {preview}
          </Text>
          {unread ? (
            <View style={styles.badge}>
              <Text variant="footnote" style={[styles.badgeText, Tabular]}>
                {t('shared.chat.list.unread', { shown, count: Math.min(chat.unread, MOST) })}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const SEARCH_FROM = 5;
// The most the unread count shows; above it, "99+".
const MOST = 99;

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
  },
  header: {
    gap: Spacing.section,
    marginBottom: Spacing.section,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    paddingStart: Spacing.gutter,
  },
  // The hairline starts where the name starts.
  body: {
    flex: 1,
    minWidth: 0,
    minHeight: 76,
    justifyContent: 'center',
    gap: 2,
    paddingVertical: Spacing.tight,
    paddingEnd: Spacing.gutter,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Spacing.two,
  },
  // The name gives way to the time beside it down to half the line; with less, the time goes under it.
  name: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '50%',
    minWidth: 0,
  },
  // When the last message was ("Yesterday", a weekday): whole on its line.
  when: {
    flexShrink: 0,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    marginStart: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.text,
  },
  badgeText: {
    color: Colors.background,
    ...fontOf('textSemi'),
    fontSize: 12,
    lineHeight: 16,
  },
}));
