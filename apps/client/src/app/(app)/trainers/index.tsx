import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react';
import { AppState, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
import { PickerSheet, type PickerOption } from '@/components/picker-sheet';
import { Button, Card, EmptyState, Group, IconTile, ListRow, Notice, SearchField, Skeleton, StatusPill, Text } from '@/components/ui';
import { TrainerFootnote, useIsVerified, VerifiedMark } from '@/components/verified-badge';
import { Colors, fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { collator, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';
import { locale, searchMatches, t, type Key } from '@/i18n';
import { personOf } from '@/lib/book-times';
import { plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { findMe } from '@/lib/location';
import { useSettings } from '@/lib/settings';
import {
  displayName,
  distanceParts,
  fullNameOf,
  listTrainersForMe,
  loadTrainers,
  sortTrainers,
  specialtyName,
  townKey,
  trainerDistances,
  trainerTowns,
  type ListedTrainer,
  type TrainerSort,
} from '@/lib/trainers';

// The orders, each with its words' keys and icon.
const SORTS: { value: TrainerSort; label: Key; detail: Key; icon: PickerOption<TrainerSort>['icon'] }[] = [
  {
    value: 'default',
    label: 'client.trainers.list.sort.az',
    detail: 'client.trainers.list.sort.azDetail',
    icon: 'text-outline',
  },
  {
    value: 'nearest',
    label: 'client.trainers.list.sort.nearest',
    detail: 'client.trainers.list.sort.nearestDetail',
    icon: 'navigate-outline',
  },
  {
    value: 'experience',
    label: 'client.trainers.list.sort.experience',
    detail: 'client.trainers.list.sort.experienceDetail',
    icon: 'ribbon-outline',
  },
];

// Why the list fell back to A to Z: the browser or phone didn't share the location, or the distances couldn't be
// worked out.
const DENIED: Key = Platform.OS === 'web' ? 'client.trainers.list.deniedWeb' : 'client.trainers.list.denied';
const NOT_FOUND: Key = 'client.trainers.list.notFound';

// After this long the client may have moved, so Nearest finds them again.
const FRESH_FOR = 10 * 60_000;

// How far each trainer is from the client, by trainer id, and when that was worked out.
type Nearby = { distances: Map<string, number>; at: number };

// Finds the client and how far away each trainer is, or says what went wrong.
async function measure(): Promise<Nearby | 'denied' | 'failed'> {
  const found = await findMe();
  if ('problem' in found) return found.problem;
  const distances = await trainerDistances(found.coords).catch(() => null);
  return distances ? { distances, at: Date.now() } : 'failed';
}

export default function Trainers() {
  const [trainers, setTrainers] = useState<ListedTrainer[] | null>(null);
  // The client's own trainers, marked on their cards. Left out when they can't be loaded.
  const [mine, setMine] = useState<Set<string>>(() => new Set());
  // The first name of the trainer the person trains with: the list is for finding one.
  const [ownTrainer, setOwnTrainer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState<string | null>(null);
  // '' is all towns.
  const [town, setTown] = useState('');
  const [sort, setSort] = useState<TrainerSort>('default');
  const [nearby, setNearby] = useState<Nearby | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<Key | null>(null);
  const [picker, setPicker] = useState<'sort' | 'town' | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const latestSort = useRef(0);

  const load = useCallback(async () => {
    try {
      const [all, linked] = await Promise.all([listTrainersForMe(), loadTrainers().catch(() => null)]);
      setTrainers(all);
      if (linked) {
        setMine(new Set(linked.map((one) => one.trainer_id)));
        // Their first name for the sentence, or '' for a trainer with no name (the sentence words that itself).
        const own = linked[0] ? linked[0].trainer_name || linked[0].business_name || '' : null;
        setOwnTrainer(own == null ? null : own.split(' ')[0] || own);
      }
      setError(null);
    } catch (e) {
      setError(plainError(e, t('client.trainers.list.failed')));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function fallBack(problem: 'denied' | 'failed') {
    setSort('default');
    setNotice(problem === 'denied' ? DENIED : NOT_FOUND);
  }

  // Nearest asks for the phone's location the first time. If that doesn't work,
  // say why and go back to A to Z. Distances from the last few minutes are reused,
  // so switching back to Nearest is quick.
  async function chooseSort(next: TrainerSort) {
    const request = ++latestSort.current;
    setNotice(null);
    setLocating(false);
    setSort(next);
    if (next !== 'nearest' || (nearby && Date.now() - nearby.at < FRESH_FOR)) return;
    setLocating(true);
    const result = await measure();
    // They may have picked another order while we were looking.
    if (request !== latestSort.current) return;
    setLocating(false);
    if (typeof result === 'object') setNearby(result);
    else fallBack(result);
  }

  // Finds the client again while sorted by distance, in case they have moved. If the
  // phone can't get a fix this time the old distances stay, unless location was turned off.
  async function remeasure() {
    const request = latestSort.current;
    const result = await measure();
    if (typeof result === 'object') setNearby(result);
    else if (result === 'denied' && request === latestSort.current) {
      setNearby(null);
      fallBack(result);
    }
  }

  async function refresh() {
    setRefreshing(true);
    // Away from Nearest, forget the distances so Nearest finds the client afresh next time.
    if (sort !== 'nearest') setNearby(null);
    await Promise.all([load(), sort === 'nearest' && nearby && !locating ? remeasure() : null]);
    setRefreshing(false);
  }

  // Phones keep the app open in the background for days, so coming back to an old
  // Nearest list finds the client again.
  const onAppActive = useEffectEvent(() => {
    if (sort === 'nearest' && nearby && !locating && Date.now() - nearby.at >= FRESH_FOR) remeasure();
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onAppActive();
    });
    return () => sub.remove();
  }, []);

  // The specialties trainers actually offer, most common first, then in the order of their names as shown.
  const counts = new Map<string, number>();
  for (const one of trainers ?? []) for (const s of one.specialties) counts.set(s, (counts.get(s) ?? 0) + 1);
  const order = collator(locale(), undefined, tables as unknown as TextTables);
  const offered = [...counts.keys()].sort(
    (a, b) => counts.get(b)! - counts.get(a)! || order.compare(specialtyName(a), specialtyName(b)),
  );

  const towns = trainerTowns(trainers ?? []);
  const activeTown = towns.find((one) => one.key === town) ?? null;
  const townOptions: PickerOption<string>[] = [
    { value: '', label: t('client.trainers.list.allTowns'), icon: 'globe-outline' },
    ...towns.map((one) => ({
      value: one.key,
      label: one.name,
      detail: t('client.trainers.list.townCount', { count: one.count }),
      icon: 'location-outline' as const,
    })),
  ];
  const sortOptions: PickerOption<TrainerSort>[] = SORTS.map((s) => ({
    value: s.value,
    label: t(s.label),
    detail: t(s.detail),
    icon: s.icon,
  }));

  // A search finds a trainer by the name shown, their business, town, or a specialty in the reader's words or as
  // saved, folded as the app language folds (DESIGN 4.9).
  const query = search.trim();
  const nearest = sort === 'nearest' && nearby && !locating ? nearby.distances : null;
  const sorted = sortTrainers(
    (trainers ?? []).filter(
      (one) =>
        (!specialty || one.specialties.includes(specialty)) &&
        (!activeTown || townKey(one.city) === activeTown.key) &&
        (!query ||
          [displayName(one), one.business_name, one.city, ...one.specialties, ...one.specialties.map(specialtyName)].some(
            (v) => !!v && searchMatches(query, v),
          )),
    ),
    sort,
    nearest,
  );
  // Trainers not taking new clients come after the others, in the same order.
  const shown = [...sorted.filter((one) => one.accepting_clients), ...sorted.filter((one) => !one.accepting_clients)];
  const noneNearby = nearest && shown.length > 0 && !shown.some((one) => nearest.has(one.id));

  // Each chip's key is the saved specialty (its test id is specialty-<saved>), its words the reader's.
  const specialties = Object.fromEntries(offered.map((o) => [o, specialtyName(o)]));
  const filtered = !!(query || specialty || activeTown);
  const rows: ListedTrainer[][] = [];
  for (let i = 0; i < shown.length; i += 2) rows.push(shown.slice(i, i + 2));

  // Someone with a trainer doesn't browse for another: a calm page says where to go instead.
  if (ownTrainer != null) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          icon="people-outline"
          title={t('client.trainers.list.hasTrainerTitle')}
          message={t('client.trainers.list.hasTrainer', { person: personOf(ownTrainer), name: ownTrainer })}
          action={
            <Button
              title={t('client.trainers.list.openSettings')}
              variant="secondary"
              size="medium"
              onPress={() => router.push('/settings')}
            />
          }
          testID="trainers-has-trainer"
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}>
      <View style={styles.searchRow}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder={t('client.trainers.list.searchPlaceholder')}
          accessibilityLabel={t('client.trainers.list.search')}
          style={{ flex: 1 }}
          testID="trainers-search"
        />
        {trainers?.length ? (
          <FilterButton
            icon="swap-vertical"
            active={sort !== 'default'}
            accessibilityLabel={t('client.trainers.list.sortSpoken', { sort })}
            onPress={() => setPicker('sort')}
            testID="trainers-sort"
          />
        ) : null}
        {trainers?.length && towns.length ? (
          <FilterButton
            icon="location-outline"
            active={!!activeTown}
            accessibilityLabel={
              activeTown
                ? t('client.trainers.list.townSpoken', { town: activeTown.name })
                : t('client.trainers.list.allTownsSpoken')
            }
            onPress={() => setPicker('town')}
            testID="trainers-town"
          />
        ) : null}
      </View>
      {offered.length ? (
        // Chips runs the row to the screen edges itself, so a chip cut by the edge reads as "scroll for more".
        <Chips
          options={specialties}
          value={specialty}
          onChange={setSpecialty}
          all={t('client.trainers.list.all')}
          testIDPrefix="specialty-"
        />
      ) : null}
      {sort !== 'default' || activeTown ? (
        <Text variant="footnote" tone="secondary">
          {t('client.trainers.list.filters', {
            sort,
            inTown: activeTown ? 'yes' : 'no',
            town: activeTown?.name ?? '',
          })}
        </Text>
      ) : null}

      {locating ? <Notice>{t('client.trainers.list.locating')}</Notice> : null}
      {notice || noneNearby ? <Notice>{t(notice ?? 'client.trainers.list.noLocations')}</Notice> : null}

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {!trainers && !error ? (
        <View style={styles.grid} accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading">
          {[0, 1].map((row) => (
            <View key={row} style={styles.gridRow}>
              {[0, 1].map((cell) => (
                <View key={cell} style={[styles.card, styles.cardSkeleton]}>
                  <Skeleton width={72} height={72} radius={36} />
                  <Skeleton width="70%" height={14} radius={7} />
                  <Skeleton width="45%" height={10} radius={5} />
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {trainers && shown.length === 0 && trainers.length ? (
        // As EmptyState's compact row, with the message on as many lines as it needs (no "…" in longer languages).
        <Group>
          <ListRow
            title={t('client.trainers.list.emptyTitle', { list: 'noMatch' })}
            titleLines={0}
            subtitle={
              <Text variant="footnote" tone="secondary">
                {t('client.trainers.list.empty', { list: 'noMatch' })}
              </Text>
            }
            leading={<IconTile icon="people-outline" />}
            trailing={
              filtered ? (
                <Button
                  title={t('client.trainers.list.clear')}
                  variant="ghost"
                  size="medium"
                  onPress={() => {
                    setSearch('');
                    setSpecialty(null);
                    setTown('');
                  }}
                />
              ) : undefined
            }
            last
          />
        </Group>
      ) : null}
      {trainers && trainers.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title={t('client.trainers.list.emptyTitle', { list: 'none' })}
          message={t('client.trainers.list.empty', { list: 'none' })}
        />
      ) : null}
      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row[0].id} style={styles.gridRow}>
            {row.map((one) => (
              <TrainerCard key={one.id} trainer={one} mine={mine.has(one.id)} distanceKm={nearest?.get(one.id)} />
            ))}
            {/* The empty half takes the card's padding too, so a lone last card is as wide as the ones above. */}
            {row.length === 1 ? <View style={styles.card} /> : null}
          </View>
        ))}
      </View>
      {shown.length ? <TrainerFootnote /> : null}

      <PickerSheet
        visible={picker === 'sort'}
        title={t('client.trainers.list.sortTitle')}
        options={sortOptions}
        value={sort}
        onChange={chooseSort}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === 'town'}
        title={t('client.trainers.list.townTitle')}
        options={townOptions}
        value={activeTown?.key ?? ''}
        onChange={setTown}
        onClose={() => setPicker(null)}
      />
    </ScrollView>
  );
}

// A trainer as a card: photo, full name on up to two lines, town and years. Opens their profile.
function TrainerCard({ trainer, mine, distanceKm }: { trainer: ListedTrainer; mine: boolean; distanceKm?: number }) {
  const { settings } = useSettings();
  const name = displayName(trainer);
  const verified = useIsVerified(trainer.id);
  // Where (how far, or the town) and how many years: either may be missing.
  const near = distanceKm != null ? distanceParts(distanceKm, settings.units) : null;
  const place = trainer.city ?? '';
  const years = trainer.years_experience;
  const facts = {
    where: near ? near.size : place ? 'town' : 'no',
    distance: near?.distance ?? '',
    place,
    experience: years != null ? 'yes' : 'no',
    years: years ?? 0,
  } as const;
  const hasFacts = !!near || !!place || years != null;
  return (
    <Card
      style={styles.card}
      accessibilityLabel={t('client.trainers.list.cardSpoken', {
        person: personOf(fullNameOf(trainer)),
        name: fullNameOf(trainer),
        verified: verified ? 'yes' : 'no',
        status: mine ? 'mine' : !trainer.accepting_clients ? 'notTaking' : 'open',
        ...facts,
      })}
      onPress={() =>
        router.push({
          pathname: '/trainers/[id]',
          params: distanceKm != null ? { id: trainer.id, km: String(distanceKm) } : { id: trainer.id },
        })
      }>
      <View style={styles.cardInner}>
        <Avatar url={trainer.avatar_url} name={fullNameOf(trainer) || null} size={72} />
        <Text variant="rowTitle" numberOfLines={2} style={styles.cardName}>
          {name}
          <VerifiedMark id={trainer.id} />
        </Text>
        {hasFacts ? (
          <Text variant="footnote" tone="secondary" numberOfLines={3} style={{ textAlign: 'center' }}>
            {t('client.trainers.list.cardFacts', facts)}
          </Text>
        ) : null}
        {mine ? (
          <View style={styles.cardStatus}>
            <StatusPill tone="success" label={t('client.trainers.list.mine')} />
          </View>
        ) : !trainer.accepting_clients ? (
          <View style={styles.cardStatus}>
            <StatusPill
              tone="neutral"
              label={t('client.trainers.list.notTaking')}
              testID={`trainer-not-taking-${trainer.id}`}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

// A round button that opens a list of choices, filled in when it is set to something other than
// the default.
function FilterButton({
  icon,
  active,
  accessibilityLabel,
  onPress,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  active: boolean;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.filter,
        { backgroundColor: active ? Colors.text : pressed ? Colors.tintPressed : Colors.tint },
      ]}>
      <Ionicons name={icon} size={20} color={active ? Colors.background : Colors.text} />
    </Pressable>
  );
}

const styles = themed(() => ({
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.three,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  filter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    gap: Spacing.tight,
    marginTop: Spacing.one,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.tight,
  },
  // Narrower side padding than other cards: two fit side by side and long names need the room.
  card: {
    flex: 1,
    paddingHorizontal: Spacing.tight,
  },
  cardSkeleton: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.gutter,
    borderRadius: Radius.large,
    backgroundColor: Colors.surface,
  },
  cardInner: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  // Never wider than the card, so a long status wraps in its pill.
  cardStatus: {
    maxWidth: '100%',
    marginTop: Spacing.one,
  },
  cardName: {
    textAlign: 'center',
    ...fontOf('textSemi'),
    marginTop: Spacing.two,
  },
}));
