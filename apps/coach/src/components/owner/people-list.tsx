import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
import { activeWords, LoadProblem, ownerProblem, planWords } from '@/components/owner/parts';
import { Sheet } from '@/components/sheet';
import {
  Button,
  EmptyState,
  groupedItem,
  ListRow,
  SearchField,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { dayMonthShort } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { ownerPeople, type PeopleFilter, type PersonRow } from '@/lib/owner';

// People (design 8.4): search, a few filter chips (the rest behind More), 50 at a time. Identical in both
// apps.

const MAIN: Partial<Record<PeopleFilter, string>> = {
  trainers: 'Trainers',
  clients: 'Clients',
  suspended: 'Suspended',
  reported: 'Reported',
  new: 'New',
};
const MORE: Partial<Record<PeopleFilter, string>> = {
  trial: 'Trial',
  free: 'Free access',
  paying: 'Paying',
  hidden: 'Hidden',
  verified: 'Verified',
};
const EMPTY: Partial<Record<PeopleFilter, string>> = {
  trainers: 'No trainers yet',
  clients: 'No clients yet',
  suspended: 'No one is suspended',
  reported: 'No open reports about anyone',
  new: 'No one new this week',
  trial: 'No one is on a trial',
  free: 'No one has free access',
  paying: 'No one is paying yet',
  hidden: 'No one is hidden',
  verified: 'No one is verified yet',
};

const isFilter = (v: unknown): v is PeopleFilter => typeof v === 'string' && (v === 'all' || v in MAIN || v in MORE);

type Page = { rows: PersonRow[]; done: boolean };

export function PeopleList() {
  const params = useLocalSearchParams<{ filter?: string; q?: string }>();
  const [search, setSearch] = useState(params.q ?? '');
  const [query, setQuery] = useState((params.q ?? '').trim());
  const [filter, setFilter] = useState<PeopleFilter>(isFilter(params.filter) ? params.filter : 'all');
  const [more, setMore] = useState(false);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // The answer for the latest search and filter wins; an older one that arrives late is dropped.
  const asked = useRef(0);

  // Searches 300 ms after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const n = ++asked.current;
    await ownerPeople({ search: query, filter }).then(
      (rows) => {
        if (n !== asked.current) return;
        setPage({ rows, done: rows.length < 50 });
        setError(null);
      },
      (e) => {
        if (n !== asked.current) return;
        haptic.error();
        setError(ownerProblem(e));
      },
    );
  }, [query, filter]);

  // Again on every visit, so someone suspended a moment ago shows as suspended, and for each new search or
  // filter. The first load doesn't wait for focus, which a page opened straight from a link may never get.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      load();
    }, [load]),
  );
  useEffect(() => {
    if (!focused.current) load();
  }, [load]);

  async function loadMore() {
    if (!page || page.done || loadingMore) return;
    const last = page.rows[page.rows.length - 1];
    setLoadingMore(true);
    const n = asked.current;
    try {
      const rows = await ownerPeople({ search: query, filter, after: { joined_at: last.joined_at, id: last.id } });
      if (n === asked.current) setPage({ rows: [...page.rows, ...rows], done: rows.length < 50 });
    } catch (e) {
      setError(ownerProblem(e));
    }
    setLoadingMore(false);
  }

  const choose = (next: PeopleFilter) => {
    setFilter(next);
    setPage(null);
  };

  // The More filter in use shows as a chip of its own, before More.
  const chips: Record<string, string> = { ...MAIN };
  if (filter in MORE) chips[filter] = MORE[filter] as string;
  chips.more = 'More';

  const rows = page?.rows ?? [];
  const header = (
    <View style={styles.header}>
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Name, email or business"
        accessibilityLabel="Search by name, email or business"
        autoCapitalize="none"
        autoCorrect={false}
        testID="people-search"
      />
      <Chips<string>
        options={chips}
        value={filter === 'all' ? null : filter}
        all="All"
        onChange={(v) => {
          if (v === 'more') setMore(true);
          else choose(v ? (v as PeopleFilter) : 'all');
        }}
        testIDPrefix="people-filter-"
      />
      {error ? <LoadProblem words="Couldn’t load people. Check your connection." error={error} onRetry={load} /> : null}
    </View>
  );

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={rows}
        keyExtractor={(r) => r.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        renderItem={({ item, index }) => (
          <View style={groupedItem(index, rows.length + (loadingMore ? 1 : 0))}>
            <PersonRowView row={item} last={index === rows.length - 1 && !loadingMore} />
          </View>
        )}
        ListFooterComponent={
          loadingMore ? (
            <View style={[groupedItem(1, 2), styles.moreRow]}>
              <Skeleton width={40} height={40} radius={20} />
              <Skeleton width="50%" height={12} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          page ? (
            query ? (
              <EmptyState
                icon="search-outline"
                title={`No one matches “${query}”`}
                message="Try a full email address or another name."
                action={<Button title="Clear search" variant="secondary" size="medium" onPress={() => setSearch('')} />}
                testID="people-empty"
              />
            ) : (
              <EmptyState
                icon="people-outline"
                title={EMPTY[filter] ?? 'No one yet'}
                message="People show here as they join Voltrix."
                testID="people-empty"
              />
            )
          ) : error ? null : (
            <DelayedRows />
          )
        }
      />
      <Sheet visible={more} onClose={() => setMore(false)} title="More filters">
        <Chips
          options={MORE as Record<string, string>}
          value={filter in MORE ? filter : null}
          onChange={(v) => {
            setMore(false);
            choose(v ? (v as PeopleFilter) : 'all');
          }}
          allowClear
          wrap
          background={Colors.surfaceHigh}
          testIDPrefix="people-more-"
        />
      </Sheet>
    </>
  );
}

function DelayedRows() {
  const slow = useDelayed();
  return slow ? <SkeletonRows count={6} avatar /> : null;
}

function PersonRowView({ row, last }: { row: PersonRow; last: boolean }) {
  const name = row.name?.trim() || row.email || 'No name';
  const detail =
    row.role === 'trainer'
      ? `Trainer · ${planWords(row.plan, row.trial_ends_at)}`
      : `Client · Joined ${dayMonthShort(new Date(row.joined_at))}`;
  const pill =
    row.status === 'suspended' ? (
      <StatusPill tone="danger" label="Suspended" />
    ) : row.open_reports > 0 ? (
      <StatusPill tone="warning" label={`Reported ${row.open_reports}`} />
    ) : row.is_owner ? (
      <StatusPill tone="neutral" label="Owner" />
    ) : row.hidden ? (
      <StatusPill tone="muted" label="Hidden" />
    ) : row.last_active_at ? (
      <Text variant="footnote" tone="secondary">
        {activeWords(row.last_active_at)}
      </Text>
    ) : undefined;
  return (
    <ListRow
      title={name}
      subtitle={detail}
      subtitleLines={2}
      leading={<Avatar url={row.avatar_url} name={name} size={40} />}
      status={pill}
      onPress={() => {
        haptic.select();
        router.push({ pathname: '/owner/person/[id]', params: { id: row.id } });
      }}
      last={last}
      testID={`person-${row.id}`}
    />
  );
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
  },
  header: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
}));
