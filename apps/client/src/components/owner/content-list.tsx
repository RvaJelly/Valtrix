import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Footnote, LoadProblem, OwnerMedia, ownerProblem, useOwnerData } from '@/components/owner/parts';
import { RemoveSheet, type RemoveTarget } from '@/components/owner/remove-sheet';
import { SuspendSheet, type SuspendStart } from '@/components/owner/suspend-sheet';
import { Button, EmptyState, groupedItem, ListRow, SkeletonRows, useDelayed } from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { dayMonthShort, inEnglish, time24 } from '@/lib/format';
import { firstName, ownerPersonContent, type ContentItem, type ContentKind } from '@/lib/owner';

// A person's reels, live stories or comments (design 8.5, group Content), 30 at a time, each with
// Remove…. Identical in both apps.

const TITLES: Record<ContentKind, string> = { reels: 'Reels', stories: 'Stories showing', comments: 'Comments' };
const EMPTY: Record<ContentKind, string> = {
  reels: 'No reels',
  stories: 'No stories showing',
  comments: 'No comments',
};

export function ContentList() {
  const params = useLocalSearchParams<{ id: string; kind?: string; name?: string }>();
  const person = String(params.id);
  const kind: ContentKind = params.kind === 'stories' || params.kind === 'comments' ? params.kind : 'reels';
  const name = params.name ?? null;
  const first = firstName(name);
  const load = useCallback(() => ownerPersonContent(person, kind), [person, kind]);
  const { data, error, reload, set } = useOwnerData(load);
  const [more, setMore] = useState<{ rows: ContentItem[]; done: boolean }>({ rows: [], done: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [remove, setRemove] = useState<RemoveTarget | null>(null);
  const [suspend, setSuspend] = useState<SuspendStart | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);

  // The first page reloads on focus; later pages are kept until then.
  const [firstPage, setFirstPage] = useState(data);
  if (data !== firstPage) {
    setFirstPage(data);
    setMore({ rows: [], done: (data?.length ?? 0) < 30 });
  }
  const rows = [...(data ?? []), ...more.rows];

  async function loadMore() {
    if (!data || more.done || loadingMore || !rows.length) return;
    setLoadingMore(true);
    try {
      const next = await ownerPersonContent(person, kind, rows[rows.length - 1].created_at);
      setMore((m) => ({ rows: [...m.rows, ...next], done: next.length < 30 }));
    } catch (e) {
      setMoreError(ownerProblem(e));
    }
    setLoadingMore(false);
  }

  const removed = (id: string) => {
    set((d) => d?.filter((r) => r.id !== id) ?? d);
    setMore((m) => ({ ...m, rows: m.rows.filter((r) => r.id !== id) }));
  };

  const target = (item: ContentItem): RemoveTarget =>
    kind === 'comments'
      ? { kind: 'comment', id: item.id, personId: person, name, text: item.body, createdAt: item.created_at }
      : {
          kind: kind === 'stories' ? 'story' : 'reel',
          id: item.id,
          personId: person,
          name,
          mediaPath: item.media_path,
          mediaType: item.media_type,
          text: item.caption,
          createdAt: item.created_at,
        };

  return (
    <>
      <Stack.Screen options={{ title: name ? `${TITLES[kind]} by ${first}` : TITLES[kind] }} />
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={rows}
        keyExtractor={(r) => r.id}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          error && !data ? (
            <LoadProblem words="Couldn’t load this. Check your connection." error={error} onRetry={reload} />
          ) : null
        }
        renderItem={({ item, index }) => (
          <View style={groupedItem(index, rows.length)}>
            <ListRow
              title={
                kind === 'comments'
                  ? `“${item.body ?? ''}”`
                  : item.caption?.trim()
                    ? item.caption.trim()
                    : kind === 'stories'
                      ? 'Story'
                      : 'Reel'
              }
              titleLines={kind === 'comments' ? 3 : 2}
              subtitle={`${inEnglish(() => dayMonthShort(new Date(item.created_at)))}, ${inEnglish(() => time24(new Date(item.created_at)))}${item.hidden ? ' · Hidden' : ''}`}
              leading={
                kind === 'comments' ? undefined : (
                  <OwnerMedia path={item.media_path} type={item.media_type} height={72} style={styles.thumb} />
                )
              }
              trailing={
                <Button
                  title="Remove…"
                  variant="secondary"
                  size="small"
                  onPress={() => setRemove(target(item))}
                  testID={`content-remove-${item.id}`}
                />
              }
              chevron={false}
              last={index === rows.length - 1}
            />
          </View>
        )}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ marginTop: Spacing.three }}>
              <SkeletonRows count={1} />
            </View>
          ) : moreError ? (
            <Footnote style={{ marginTop: Spacing.three }}>{moreError}</Footnote>
          ) : null
        }
        ListEmptyComponent={
          data ? (
            <EmptyState
              icon={kind === 'comments' ? 'chatbubble-outline' : 'film-outline'}
              title={EMPTY[kind]}
              message="Anything they post shows here."
              testID="content-empty"
            />
          ) : error ? null : (
            <Delayed />
          )
        }
      />
      <RemoveSheet
        target={remove}
        onClose={() => setRemove(null)}
        onDone={(t) => removed(t.id)}
        onFollowUp={setSuspend}
      />
      <SuspendSheet start={suspend} onClose={() => setSuspend(null)} />
    </>
  );
}

function Delayed() {
  const slow = useDelayed();
  return slow ? <SkeletonRows count={5} /> : null;
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: 0,
  },
  thumb: {
    width: 54,
    height: 72,
    marginVertical: Spacing.tight,
    borderRadius: Radius.small,
  },
}));
