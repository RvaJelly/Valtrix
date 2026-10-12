import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Card, EmptyState, Notice, SkeletonRows, StatusPill, Text, useDelayed } from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { ago } from '@/lib/format';
import { useNotices } from '@/lib/notices';

// Messages from Voltrix (design 8.15): the list on its own page, and the one line on Home when a warning or
// a removal hasn't been read yet. Identical in both apps.

const curly = (text: string) => text.replace(/'/g, '’');

export function NoticesList() {
  const { notices, ready, failed, refresh, markSeen } = useNotices();
  const [pulling, setPulling] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const slow = useDelayed();
  // The ones that were new when the page opened keep their "New" while it's open.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());

  // Not loaded yet (the first try failed): try again each time the page shows.
  useFocusEffect(
    useCallback(() => {
      if (!ready) refresh();
    }, [ready, refresh]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      const unseen = notices.filter((n) => !n.seen_at).map((n) => n.id);
      if (!unseen.length) return;
      // Seen once the page has been open for a moment.
      const timer = setTimeout(() => {
        setOpened((was) => new Set([...was, ...unseen]));
        markSeen(unseen);
      }, 1500);
      return () => clearTimeout(timer);
    }, [ready, notices, markSeen]),
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={Colors.textSecondary}
          onRefresh={async () => {
            setPulling(true);
            await refresh();
            setPulling(false);
          }}
        />
      }>
      {!ready && failed ? (
        <Notice
          tone="danger"
          action={{
            label: 'Try again',
            loading: retrying,
            onPress: async () => {
              setRetrying(true);
              await refresh();
              setRetrying(false);
            },
            testID: 'notices-retry',
          }}>
          Couldn’t load your messages. Check your connection.
        </Notice>
      ) : !ready ? (
        slow ? (
          <SkeletonRows count={3} />
        ) : null
      ) : notices.length === 0 ? (
        <EmptyState
          icon="mail-outline"
          title="No messages from Voltrix"
          message="When Voltrix writes to you about your account, like a warning or an answer to a report, it shows here."
          testID="notices-empty"
        />
      ) : (
        notices.map((n) => (
          <Card key={n.id} testID={`notice-${n.id}`}>
            <View style={styles.head}>
              <Text variant="rowTitle" style={{ flex: 1 }}>
                {curly(n.title)}
              </Text>
              {!n.seen_at || opened.has(n.id) ? <StatusPill tone="neutral" label="New" /> : null}
            </View>
            <Text variant="callout" style={{ marginTop: Spacing.two }}>
              {curly(n.body)}
            </Text>
            <Text variant="footnote" tone="secondary" style={{ marginTop: Spacing.tight }}>
              {ago(new Date(n.created_at))}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

// Home's line for an unread warning or removal.
export function NoticeLine() {
  const { important } = useNotices();
  if (!important) return null;
  return (
    <Notice action={{ label: 'Read', onPress: () => router.push('/settings/messages'), testID: 'home-notice-read' }}>
      You have a message from Voltrix
    </Notice>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.tight,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
}));
