import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Card, EmptyState, Notice, SkeletonRows, StatusPill, Text, useDelayed } from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { langProps, t } from '@/i18n';
import { dayOffset } from '@/lib/format';
import { useNotices, wordsOf, type VoltrixNotice } from '@/lib/notices';

// Messages from Voltrix (design 8.15): the list on its own page, and the one line on Home when a warning or
// a removal hasn't been read yet. Identical in both apps. Each message shows its title and standard sentence in the
// language on screen, then the owner's own words as written, in English; a removal's under "Note from Voltrix"
// (design-worldwide 7.5).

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
            label: t('shared.notices.tryAgain'),
            loading: retrying,
            onPress: async () => {
              setRetrying(true);
              await refresh();
              setRetrying(false);
            },
            testID: 'notices-retry',
          }}>
          {t('shared.notices.failed')}
        </Notice>
      ) : !ready ? (
        slow ? (
          <SkeletonRows count={3} />
        ) : null
      ) : notices.length === 0 ? (
        <EmptyState
          icon="mail-outline"
          title={t('shared.notices.empty.title')}
          message={t('shared.notices.empty.message')}
          testID="notices-empty"
        />
      ) : (
        notices.map((n) => <NoticeCard key={n.id} notice={n} fresh={!n.seen_at || opened.has(n.id)} />)
      )}
    </ScrollView>
  );
}

function NoticeCard({ notice, fresh }: { notice: VoltrixNotice; fresh: boolean }) {
  const words = wordsOf(notice);
  return (
    <Card testID={`notice-${notice.id}`}>
      <View style={styles.head}>
        <Text variant="rowTitle" style={{ flex: 1 }} {...(words.ownTitle ? langProps('en') : null)}>
          {words.ownTitle ? curly(words.title) : words.title}
        </Text>
        {fresh ? <StatusPill tone="neutral" label={t('shared.notices.new')} /> : null}
      </View>
      {words.standard ? (
        <Text variant="callout" style={{ marginTop: Spacing.two }}>
          {words.standard}
        </Text>
      ) : null}
      {words.own && words.note ? (
        <Text variant="label" tone="secondary" style={{ marginTop: Spacing.three }}>
          {t('shared.notices.noteFromVoltrix')}
        </Text>
      ) : null}
      {words.own ? (
        <Text
          variant="callout"
          style={{ marginTop: words.standard && !words.note ? Spacing.tight : Spacing.two }}
          {...langProps('en')}>
          {curly(words.own)}
        </Text>
      ) : null}
      <Text variant="footnote" tone="secondary" style={{ marginTop: Spacing.tight }}>
        {sent(new Date(notice.created_at))}
      </Text>
    </Card>
  );
}

// When it was sent: "just now", then "25 min ago" or "yesterday" for a week, then the day. The relative time is a
// message of its own, so it is written as a phrase on its own line (design-worldwide 4.3, `standalone`).
function sent(when: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - when.getTime()) / 60_000);
  if (!(minutes >= 1)) return t('shared.notices.sentNow');
  if (dayOffset(when, now) <= -7) return t('shared.notices.sentOn', { when });
  return t('shared.notices.sentRecent', { when });
}

// Home's line for an unread warning or removal.
export function NoticeLine() {
  const { important } = useNotices();
  if (!important) return null;
  return (
    <Notice
      action={{
        label: t('shared.notices.home.read'),
        onPress: () => router.push('/settings/messages'),
        testID: 'home-notice-read',
      }}>
      {t('shared.notices.home.line')}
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
