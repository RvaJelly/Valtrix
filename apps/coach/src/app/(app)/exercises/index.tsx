import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, FlatList, Platform, View } from 'react-native';

import { Chips } from '@/components/chips';
import {
  Button,
  Group,
  groupedItem,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  SearchField,
  SkeletonRows,
  StatusPill,
  Text,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { collator, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';
import { locale, searchMatches } from '@/i18n/runtime';
import { exerciseName } from '@/lib/content';
import { plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { supabase } from '@/lib/supabase';
import { EXERCISE_COLUMNS, type Exercise, type MuscleGroup } from '@/lib/workouts';

// The library's rows with their key, so built-in exercises show in the reader's language (exerciseName).
type Row = Exercise;

// The catalogue's word for each muscle group, in the library's order.
const MUSCLE_KEYS: Record<MuscleGroup, Key> = {
  chest: 'coach.exercises.muscle.chest',
  back: 'coach.exercises.muscle.back',
  shoulders: 'coach.exercises.muscle.shoulders',
  arms: 'coach.exercises.muscle.arms',
  legs: 'coach.exercises.muscle.legs',
  glutes: 'coach.exercises.muscle.glutes',
  core: 'coach.exercises.muscle.core',
  full_body: 'coach.exercises.muscle.fullBody',
  cardio: 'coach.exercises.muscle.cardio',
};

// Chip options from codes to their words in the app's language.
function wordsOf<C extends string>(keys: Record<C, Key>): Record<C, string> {
  return Object.fromEntries(Object.entries(keys).map(([code, key]) => [code, t(key as Key)])) as Record<C, string>;
}

// "Chest · Barbell": the equipment `other` is `otherKind` in the message, whose `other` is its fallback.
function lineOf(e: Exercise) {
  return t('coach.exercises.library.line', {
    group: e.muscle_group,
    equipment: e.equipment === 'other' ? 'otherKind' : e.equipment,
  });
}

// A quiet icon per muscle group; an exercise with a demo video shows a play icon instead.
const ICONS: Record<MuscleGroup, ComponentProps<typeof IconTile>['icon']> = {
  chest: 'barbell-outline',
  back: 'barbell-outline',
  shoulders: 'barbell-outline',
  arms: 'barbell-outline',
  legs: 'walk-outline',
  glutes: 'walk-outline',
  core: 'body-outline',
  full_body: 'body-outline',
  cardio: 'heart-outline',
};

// Browse the exercise library. With a workoutId param it becomes a picker that
// adds the tapped exercise to that workout.
export default function ExerciseLibrary() {
  const { workoutId } = useLocalSearchParams<{ workoutId?: string }>();
  const picking = !!workoutId;
  const [exercises, setExercises] = useState<Row[] | null>(null);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);

  const load = useCallback(() => {
    let live = true;
    supabase
      .from('exercises')
      .select(EXERCISE_COLUMNS)
      .then(({ data, error }) => {
        if (!live) return;
        if (error) return setError(plainError(error));
        setError(null);
        setExercises(data as unknown as Row[]);
      });
    return () => {
      live = false;
    };
  }, []);
  useFocusEffect(load);

  // Sorted by the name shown, with the app language's order and folding (DESIGN 4.9, 7.7). A search finds an exercise
  // by the name shown, by its muscle group's word, and a built-in one also by its stored English name.
  const visible = useMemo(() => {
    const term = search.trim();
    const sorter = collator(locale(), undefined, tables as unknown as TextTables);
    const found = (e: Row & { shown: string }) =>
      searchMatches(term, e.shown) ||
      (!!MUSCLE_KEYS[e.muscle_group] && searchMatches(term, t(MUSCLE_KEYS[e.muscle_group]))) ||
      (!!e.key && searchMatches(term, e.name));
    return (exercises ?? [])
      .map((e) => ({ ...e, shown: exerciseName(e) }))
      .filter((e) => (!group || e.muscle_group === group) && (!term || found(e)))
      .sort((a, b) => sorter.compare(a.shown, b.shown));
  }, [exercises, search, group]);

  async function pick(exercise: Row) {
    if (!workoutId || adding) return;
    setAdding(exercise.id);
    // Put it at the end of the workout.
    const { data: last } = await supabase
      .from('workout_exercises')
      .select('position')
      .eq('workout_id', workoutId)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from('workout_exercises').insert({
      workout_id: workoutId,
      exercise_id: exercise.id,
      position: (last?.position ?? -1) + 1,
    });
    setAdding(null);
    if (error) return setError(plainError(error));
    router.back();
  }

  function open(exercise: Row) {
    if (picking) return pick(exercise);
    // Only a trainer's own exercises can be edited.
    if (exercise.trainer_id) router.push({ pathname: '/exercises/new', params: { id: exercise.id } });
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: picking ? t('coach.exercises.library.pickTitle') : t('coach.exercises.library.title'),
          headerRight: () => (
            // The web header has no inset of its own at its end; the phones' headers do.
            // The circle's edge lines up with the page's 20 gutter (the 44 target is 2 wider each side).
            <IconButton
              variant="tonal"
              icon="add"
              label={t('coach.exercises.library.new')}
              onPress={() => router.push('/exercises/new')}
              style={Platform.OS === 'web' ? { marginEnd: Spacing.gutter - 2 } : undefined}
            />
          ),
        }}
      />
      <FlatList
        data={visible}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <SearchField
              value={search}
              onChangeText={setSearch}
              placeholder={t('coach.exercises.library.search')}
              testID="exercises-search"
            />
            <Chips
              options={wordsOf(MUSCLE_KEYS)}
              value={group}
              onChange={setGroup}
              all={t('coach.exercises.library.all')}
              allowClear
              testIDPrefix="exercises-group-"
            />
            {error ? (
              <Notice
                tone="danger"
                action={
                  exercises
                    ? undefined
                    : {
                        label: t('coach.exercises.library.tryAgain'),
                        onPress: () => {
                          setError(null);
                          load();
                        },
                        testID: 'exercises-retry',
                      }
                }>
                {error}
              </Notice>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          exercises ? (
            // EmptyState's compact row, with a title that wraps however long it is in the reader's language.
            <Group>
              <ListRow
                title={t('coach.exercises.library.empty.title')}
                titleLines={0}
                subtitle={
                  <Text variant="footnote" tone="secondary">
                    {search.trim()
                      ? t('coach.exercises.library.empty.search', { query: search.trim() })
                      : t('coach.exercises.library.empty.group')}
                  </Text>
                }
                leading={<IconTile icon="search-outline" />}
                trailing={
                  <Button
                    title={t('coach.exercises.library.newShort')}
                    icon="add"
                    variant="secondary"
                    size="small"
                    accessibilityLabel={t('coach.exercises.library.new')}
                    onPress={() => router.push('/exercises/new')}
                  />
                }
                last
              />
            </Group>
          ) : error ? null : (
            // While the list loads; after it failed, the notice above says so instead.
            <Group>
              <SkeletonRows count={6} />
            </Group>
          )
        }
        renderItem={({ item, index }) => (
          <View style={groupedItem(index, visible.length)}>
            <ListRow
              title={item.shown}
              titleLines={0}
              subtitle={lineOf(item)}
              subtitleLines={6}
              leading={<IconTile icon={item.video_path ? 'play-circle-outline' : ICONS[item.muscle_group]} />}
              // Built-in exercises open nothing outside the picker, so they don't look tappable.
              onPress={picking || item.trainer_id ? () => open(item) : undefined}
              // Most of the library is built in, so only the trainer's own exercises are marked.
              status={
                item.trainer_id && !picking ? (
                  <StatusPill tone="muted" label={t('coach.exercises.library.yours')} />
                ) : null
              }
              trailing={
                adding === item.id ? (
                  <ActivityIndicator color={Colors.textSecondary} />
                ) : picking ? (
                  <Ionicons name="add" size={22} color={Colors.text} />
                ) : null
              }
              chevron={!picking && !!item.trainer_id}
              accessibilityLabel={picking ? t('coach.exercises.library.addSpoken', { name: item.shown }) : undefined}
              last={index === visible.length - 1}
            />
          </View>
        )}
      />
    </>
  );
}

const styles = themed(() => ({
  list: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
  },
  header: {
    gap: Spacing.tight,
    marginBottom: Spacing.four,
  },
}));
