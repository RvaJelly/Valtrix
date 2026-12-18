import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AddToPlanSheet } from '@/components/add-to-plan-sheet';
import { HeaderTextButton } from '@/components/header-button';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  Section,
  Skeleton,
  SkeletonRows,
  Text,
  TextField,
} from '@/components/ui';
import { WorkoutVideo } from '@/components/workout-video';
import { Colors, fontOf, Spacing, Tabular, themed } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { confirm, notice } from '@/lib/confirm';
import { exerciseName } from '@/lib/content';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useGoBack } from '@/lib/nav';
import { duplicateWorkout } from '@/lib/programs';
import { addFailure } from '@/lib/save-error';
import { useSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import { removeUnusedVideos, videoTip } from '@/lib/workout-videos';
import {
  MUSCLE_GROUPS,
  repsArgs,
  saveableReps,
  WORKOUT_COLUMNS,
  WORKOUT_EXERCISE_COLUMNS,
  workoutSummary,
  type Workout,
  type WorkoutExercise,
} from '@/lib/workouts';

type Editable = Pick<WorkoutExercise, 'sets' | 'reps' | 'weight' | 'weight_unit' | 'rest_seconds'>;

// Rest as the line takes it: "2 min rest" for whole minutes, "90 s rest", "No rest", or none set.
function restArgs(seconds: number | null) {
  if (seconds == null) return { rest: 'none', restMinutes: 0, restSeconds: 0 } as const;
  if (seconds === 0) return { rest: 'zero', restMinutes: 0, restSeconds: 0 } as const;
  if (seconds % 60 === 0) return { rest: 'minutes', restMinutes: seconds / 60, restSeconds: 0 } as const;
  return { rest: 'seconds', restMinutes: 0, restSeconds: seconds } as const;
}

// A weight as the line takes it: a plain number ("70", "22.5") as a number, which each language writes its own way;
// anything else ("20–25", "Bodyweight") as written.
function weightArgs(weight: string | null) {
  if (!weight) return { weight: 'none', weightNumber: 0, weightText: '' } as const;
  if (/^(0|[1-9]\d{0,2})(\.\d?[1-9])?$/.test(weight)) {
    return { weight: 'number', weightNumber: Number(weight), weightText: '' } as const;
  }
  return { weight: 'text', weightNumber: 0, weightText: weight } as const;
}

type Owner = { kind: 'client' | 'program'; name: string; direct: 0 } | { kind: 'library'; name: ''; direct: number };

export default function WorkoutEditor() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [name, setName] = useState('');
  const [items, setItems] = useState<WorkoutExercise[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Edit mode: rename, reorder and remove. The rest of the time the page reads like the client's.
  const [editing, setEditing] = useState(false);
  // The exercise whose sets and reps are open, the one whose menu is open, and the videos sheet.
  const [detail, setDetail] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [videos, setVideos] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  // Whose copy it is, or which program it belongs to; and for a library workout, how many clients'
  // plans point at it directly (plans made before copies).
  const [owner, setOwner] = useState<Owner | null>(null);
  const [more, setMore] = useState(false);
  const [giving, setGiving] = useState(false);
  const toast = useToast();
  // What the row menu does once it has slid away: an iPhone shows one sheet or alert at a time.
  const afterMenu = useRef<(() => void) | null>(null);
  const { settings } = useSettings();

  // A weight keeps the unit it was written in, so switching Settings > Weight units
  // doesn't change what clients already see. New weights use the current setting.
  const unitOf = (item: Pick<WorkoutExercise, 'weight' | 'weight_unit'>) =>
    item.weight ? (item.weight_unit ?? settings.units) : settings.units;

  // "4 × 6–8 · 70 kg · 2 min rest"
  const lineArgs = (item: WorkoutExercise) => ({
    sets: item.sets,
    ...repsArgs(item.reps),
    ...weightArgs(item.weight),
    unit: unitOf(item),
    ...restArgs(item.rest_seconds),
  });

  const load = useCallback(async () => {
    const [w, rows] = await Promise.all([
      supabase.from('workouts').select(WORKOUT_COLUMNS).eq('id', id).maybeSingle(),
      supabase.from('workout_exercises').select(WORKOUT_EXERCISE_COLUMNS).eq('workout_id', id).order('position'),
    ]);
    if (w.error || rows.error) return setError(plainError(w.error ?? rows.error));
    if (!w.data) return setError(t('coach.programs.workout.notFoundMessage'));
    const found = w.data as Workout;
    setWorkout(found);
    if (found.client_id) {
      const { data } = await supabase.from('clients').select('first_name').eq('id', found.client_id).maybeSingle();
      setOwner({ kind: 'client', name: (data as { first_name: string } | null)?.first_name ?? '', direct: 0 });
    } else if (found.program_id) {
      const { data } = await supabase.from('programs').select('name').eq('id', found.program_id).maybeSingle();
      setOwner({ kind: 'program', name: (data as { name: string } | null)?.name ?? '', direct: 0 });
    } else {
      // A failed read leaves what was known (nothing on a first load): never "on no plans".
      const direct = await countDirect(id);
      if (direct != null) setOwner({ kind: 'library', name: '', direct });
    }
    setName((current) => current || w.data!.name);
    setItems(rows.data as unknown as WorkoutExercise[]);
  }, [id]);

  // Reload when coming back from the exercise picker.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function saveName() {
    const trimmed = name.trim();
    // An empty name is never saved, and says so, rather than quietly putting the old one back.
    if (workout && !trimmed) return setNameError(t('coach.programs.workoutNameMissing'));
    if (!workout || trimmed === workout.name) return;
    const { error } = await supabase.from('workouts').update({ name: trimmed }).eq('id', id);
    if (error) setError(plainError(error));
    else setWorkout({ ...workout, name: trimmed });
  }

  async function saveWorkoutVideo(path: string | null) {
    const { error } = await supabase.from('workouts').update({ video_path: path }).eq('id', id);
    if (error) return plainError(error);
    setWorkout((w) => (w ? { ...w, video_path: path } : w));
    return null;
  }

  async function saveItemVideo(itemId: string, path: string | null) {
    const { error } = await supabase.from('workout_exercises').update({ video_path: path }).eq('id', itemId);
    if (error) return plainError(error);
    setItems((list) => list?.map((it) => (it.id === itemId ? { ...it, video_path: path } : it)) ?? null);
    return null;
  }

  async function saveItem(itemId: string, changes: Partial<Editable>) {
    const { error } = await supabase.from('workout_exercises').update(changes).eq('id', itemId);
    if (error) return plainError(error);
    setItems((list) => list?.map((it) => (it.id === itemId ? { ...it, ...changes } : it)) ?? null);
    return null;
  }

  async function move(index: number, direction: -1 | 1) {
    if (!items) return;
    const other = index + direction;
    if (other < 0 || other >= items.length) return;
    haptic.select();
    const a = items[index];
    const b = items[other];
    const next = [...items];
    next[index] = { ...b, position: a.position };
    next[other] = { ...a, position: b.position };
    setItems(next);
    const results = await Promise.all([
      supabase.from('workout_exercises').update({ position: b.position }).eq('id', a.id),
      supabase.from('workout_exercises').update({ position: a.position }).eq('id', b.id),
    ]);
    const failed = results.find((r) => r.error);
    if (failed) setError(plainError(failed.error));
  }

  async function remove(itemId: string) {
    const item = items?.find((it) => it.id === itemId);
    const video = item?.video_path;
    const name = item ? exerciseName(item.exercises) : '';
    const message = t('coach.programs.workout.removeItem.message', {
      named: name ? 'yes' : 'no',
      name,
      video: video ? 'yes' : 'no',
    });
    const ok = await confirm(
      t('coach.programs.workout.removeItem.title'),
      message,
      t('coach.programs.workout.removeItem.confirm'),
    );
    if (!ok) return;
    setItems((list) => list?.filter((it) => it.id !== itemId) ?? null);
    const { error } = await supabase.from('workout_exercises').delete().eq('id', itemId);
    if (error) setError(plainError(error));
    else await removeUnusedVideos([video]);
  }

  async function deleteWorkout() {
    let direct = owner?.direct;
    if (!owner && workout && !workout.client_id && !workout.program_id) {
      // Without the plans that use it, the warning could leave out that it comes off them.
      const counted = await countDirect(id);
      if (counted == null) {
        notice(t('coach.programs.workout.checkFailed.title'), t('coach.programs.workout.checkFailed.message'));
        return;
      }
      direct = counted;
      setOwner({ kind: 'library', name: '', direct });
    }
    const named = owner?.name ? 'yes' : 'no';
    const message =
      owner?.kind === 'client'
        ? t('coach.programs.workout.delete.client', { named, name: owner.name })
        : owner?.kind === 'program'
          ? t('coach.programs.workout.delete.program', { named, name: owner.name })
          : t('coach.programs.workout.delete.library', { direct: direct ? 'yes' : 'no' });
    const title = t('coach.programs.workout.delete.title', {
      named: workout?.name ? 'yes' : 'no',
      name: workout?.name ?? '',
    });
    if (!(await confirm(title, message, t('coach.programs.delete')))) return;
    const { error } = await supabase.from('workouts').delete().eq('id', id);
    if (error) return setError(plainError(error));
    await removeUnusedVideos([workout?.video_path, ...(items ?? []).map((it) => it.video_path)]);
    if (workout?.client_id) goBack({ pathname: '/clients/[id]', params: { id: workout.client_id, tab: 'plan' } });
    else if (workout?.program_id) goBack({ pathname: '/programs/[id]', params: { id: workout.program_id } });
    else goBack('/programs');
  }

  async function saveToLibrary() {
    setMore(false);
    try {
      const copy = await duplicateWorkout(id);
      haptic.success();
      toast(workout?.client_id || workout?.program_id ? t('coach.programs.workout.saved') : t('coach.programs.copied'), {
        action: { label: t('coach.programs.view'), onPress: () => router.push({ pathname: '/workouts/[id]', params: { id: copy } }) },
      });
    } catch (e) {
      haptic.warning();
      toast(await addFailure(e));
    }
  }

  if (!workout || !items) {
    return error ? (
      <EmptyState
        icon="barbell-outline"
        title={t('coach.programs.workout.notFound')}
        message={error}
        action={<Button title={t('coach.programs.backToPrograms')} variant="secondary" onPress={() => goBack('/programs')} />}
      />
    ) : (
      <View style={styles.content}>
        <View style={{ gap: Spacing.two }}>
          <Skeleton width="60%" height={26} />
          <Skeleton width={140} height={14} />
        </View>
        <Group>
          <SkeletonRows count={4} />
        </Group>
      </View>
    );
  }

  const addExercise = () => router.push({ pathname: '/exercises', params: { workoutId: id } });
  const hasVideo = (it: (typeof items)[number]) => !!(it.video_path || it.exercises.video_path);
  const withVideo = items.filter(hasVideo).length;
  const anyVideo = !!workout.video_path || items.some(hasVideo);
  const detailItem = items.find((it) => it.id === detail) ?? null;
  const menuIndex = items.findIndex((it) => it.id === menu);
  const menuItem = menuIndex >= 0 ? items[menuIndex] : null;

  function fromMenu(action: () => void) {
    setMenu(null);
    // Android has no "sheet has gone" signal, and shows the next one over it fine.
    if (Platform.OS === 'android') action();
    else afterMenu.current = action;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen
        options={{
          title: workout.name,
          headerTitle: '',
          headerRight: () => (
            <View style={styles.headerActions}>
              <HeaderTextButton
                title={editing ? t('coach.programs.done') : t('coach.programs.edit')}
                accessibilityLabel={editing ? t('coach.programs.doneEditing') : t('coach.programs.workout.editSpoken')}
                testID="workout-edit"
                onPress={() => {
                  if (editing && !name.trim()) return setNameError(t('coach.programs.workoutNameMissing'));
                  if (editing) saveName();
                  setEditing(!editing);
                }}
              />
              {editing ? null : (
                <IconButton
                  icon="ellipsis-horizontal"
                  label={t('coach.programs.moreFor', { name: workout.name })}
                  onPress={() => setMore(true)}
                  testID="workout-more"
                  style={styles.headerMore}
                />
              )}
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {editing ? (
          <TextField
            label={t('coach.programs.workoutNameLabel')}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (text.trim()) setNameError(undefined);
            }}
            error={nameError}
            onBlur={saveName}
            onSubmitEditing={saveName}
            autoCapitalize="words"
            maxLength={120}
          />
        ) : (
          <View style={{ gap: Spacing.one }}>
            {owner && owner.kind !== 'library' ? (
              <Text variant="label" tone="secondary">
                {owner.kind === 'client'
                  ? t('coach.programs.workout.forClient', { named: owner.name ? 'yes' : 'no', name: owner.name })
                  : t('coach.programs.workout.partOf', { named: owner.name ? 'yes' : 'no', name: owner.name })}
              </Text>
            ) : null}
            <Text variant="title" numberOfLines={3} accessibilityRole="header">
              {workout.name}
            </Text>
            {items.length ? (
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {workoutSummary(items)}
              </Text>
            ) : null}
          </View>
        )}
        {owner?.kind === 'client' ? (
          <View testID="workout-home-note">
            <Notice>
              {t('coach.programs.workout.clientNote', { named: owner.name ? 'yes' : 'no', name: owner.name })}
            </Notice>
          </View>
        ) : owner?.direct ? (
          <Notice>{t('coach.programs.workout.directNote', { count: owner.direct })}</Notice>
        ) : null}
        <ErrorText>{error}</ErrorText>

        {items.length === 0 ? (
          <EmptyState
            icon="barbell-outline"
            title={t('coach.programs.workout.empty.title')}
            message={t('coach.programs.workout.empty.message')}
            action={<Button title={t('coach.programs.workout.addExercise')} onPress={addExercise} />}
          />
        ) : (
          <Section title={t('coach.programs.workout.exercises')}>
            <Group>
              {items.map((item, index) => (
                <ListRow
                  key={item.id}
                  title={exerciseName(item.exercises)}
                  titleLines={0}
                  subtitleLines={0}
                  subtitle={
                    <Text variant="footnote" tone="secondary">
                      {t('coach.programs.workout.line', lineArgs(item))}
                    </Text>
                  }
                  leading={
                    <Text variant="headline" tone="tertiary" style={styles.number}>
                      {fmt().digits(String(index + 1).padStart(2, '0'))}
                    </Text>
                  }
                  trailing={
                    // One menu button per row keeps every row the same height; moving is in the menu.
                    editing ? (
                      <IconButton
                        icon="ellipsis-horizontal"
                        tone="secondary"
                        label={t('coach.programs.moreFor', { name: exerciseName(item.exercises) })}
                        onPress={() => setMenu(item.id)}
                        testID={`workout-item-more-${item.id}`}
                      />
                    ) : null
                  }
                  onPress={editing ? undefined : () => setDetail(item.id)}
                  accessibilityLabel={t('coach.programs.workout.itemSpoken', {
                    position: index + 1,
                    name: exerciseName(item.exercises),
                    ...lineArgs(item),
                  })}
                  testID={`workout-item-${item.id}`}
                  last={index === items.length - 1}
                />
              ))}
            </Group>
          </Section>
        )}

        {items.length ? (
          <Section title={t('coach.programs.workout.videos')}>
            <Group>
              <ListRow
                title={anyVideo ? t('coach.programs.workout.videos') : t('coach.programs.workout.addVideos')}
                subtitle={
                  anyVideo
                    ? t('coach.programs.workout.videosLine', {
                        workoutVideo: workout.video_path ? 'yes' : 'no',
                        withVideo,
                        count: items.length,
                      })
                    : t('coach.programs.workout.videosEmpty')
                }
                subtitleLines={0}
                leading={<IconTile icon="videocam-outline" />}
                onPress={() => setVideos(true)}
                testID="workout-videos"
                last
              />
            </Group>
          </Section>
        ) : null}

        {items.length ? (
          <View style={{ gap: Spacing.tight }}>
            <Button title={t('coach.programs.workout.addExercise')} icon="add" variant="secondary" onPress={addExercise} />
            <Button
              title={t('coach.programs.workout.deleteWorkout')}
              variant="destructive"
              onPress={deleteWorkout}
              testID="workout-delete"
            />
          </View>
        ) : (
          <Button
            title={t('coach.programs.workout.deleteWorkout')}
            variant="destructive"
            onPress={deleteWorkout}
            testID="workout-delete"
          />
        )}
      </ScrollView>

      <Sheet
        visible={!!detailItem}
        onClose={() => setDetail(null)}
        title={detailItem ? exerciseName(detailItem.exercises) : undefined}>
        {detailItem ? (
          <ExerciseDetails
            key={detailItem.id}
            item={detailItem}
            unit={unitOf(detailItem)}
            onSave={async (changes) => {
              const problem = await saveItem(detailItem.id, changes);
              if (!problem) setDetail(null);
              return problem;
            }}
          />
        ) : null}
      </Sheet>

      <Sheet
        visible={!!menuItem}
        onClose={() => setMenu(null)}
        onClosed={() => {
          const action = afterMenu.current;
          afterMenu.current = null;
          action?.();
        }}
        title={menuItem ? exerciseName(menuItem.exercises) : undefined}>
        {menuItem ? (
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.programs.workout.menu.change')}
              titleLines={0}
              leading={<IconTile icon="create-outline" />}
              compact
              onPress={() => {
                const itemId = menuItem.id;
                fromMenu(() => setDetail(itemId));
              }}
            />
            {menuIndex > 0 ? (
              <ListRow
                title={t('coach.programs.workout.menu.up')}
                titleLines={0}
                leading={<IconTile icon="arrow-up" />}
                chevron={false}
                compact
                accessibilityLabel={t('coach.programs.workout.menu.upSpoken', { name: exerciseName(menuItem.exercises) })}
                onPress={() => {
                  setMenu(null);
                  move(menuIndex, -1);
                }}
              />
            ) : null}
            {menuIndex < items.length - 1 ? (
              <ListRow
                title={t('coach.programs.workout.menu.down')}
                titleLines={0}
                leading={<IconTile icon="arrow-down" />}
                chevron={false}
                compact
                accessibilityLabel={t('coach.programs.workout.menu.downSpoken', {
                  name: exerciseName(menuItem.exercises),
                })}
                onPress={() => {
                  setMenu(null);
                  move(menuIndex, 1);
                }}
              />
            ) : null}
            <ListRow
              title={t('coach.programs.workout.menu.remove')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="trash-outline" color={Colors.danger} />}
              chevron={false}
              compact
              last
              testID="workout-item-remove"
              onPress={() => {
                const itemId = menuItem.id;
                fromMenu(() => remove(itemId));
              }}
            />
          </Group>
        ) : null}
      </Sheet>

      <Sheet visible={more} onClose={() => setMore(false)} title={workout.name}>
        <Group style={{ backgroundColor: Colors.tint }}>
          {workout.client_id || workout.program_id ? (
            <ListRow
              title={t('coach.programs.workout.saveToLibrary')}
              titleLines={0}
              subtitle={t('coach.programs.workout.saveToLibrarySubtitle')}
              subtitleLines={0}
              leading={<IconTile icon="bookmark-outline" />}
              chevron={false}
              compact
              last
              onPress={saveToLibrary}
              testID="workout-save-to-library"
            />
          ) : (
            <>
              <ListRow
                title={t('coach.programs.giveToClient')}
                titleLines={0}
                subtitle={t('coach.programs.giveToClientSubtitle')}
                subtitleLines={0}
                leading={<IconTile icon="person-add-outline" />}
                compact
                testID="workout-give"
                onPress={() => {
                  setMore(false);
                  setGiving(true);
                }}
              />
              <ListRow
                title={t('coach.programs.duplicate')}
                titleLines={0}
                leading={<IconTile icon="copy-outline" />}
                chevron={false}
                compact
                last
                onPress={saveToLibrary}
              />
            </>
          )}
        </Group>
      </Sheet>

      <AddToPlanSheet
        visible={giving}
        onClose={() => setGiving(false)}
        workout={{ id: workout.id, name: workout.name }}
      />

      <Sheet visible={videos} onClose={() => setVideos(false)} title={t('coach.programs.workout.videos')}>
        <View style={{ gap: Spacing.one }}>
          <Text variant="callout" tone="secondary">
            {t('coach.programs.workout.videosIntro')}
          </Text>
          {/* The size limit, said once for every video below. */}
          <Text variant="footnote" tone="secondary">
            {videoTip()}
          </Text>
        </View>
        <Card style={styles.videoCard}>
          <WorkoutVideo
            label={t('coach.programs.workout.workoutVideo')}
            spoken={t('coach.programs.video.playWorkout')}
            path={workout.video_path}
            onChange={saveWorkoutVideo}
            title={workout.name}
            hint={false}
          />
        </Card>
        <Text variant="label" tone="secondary" accessibilityRole="header" style={{ marginTop: Spacing.two }}>
          {t('coach.programs.workout.demos')}
        </Text>
        <Card style={[styles.videoCard, { gap: Spacing.one }]}>
          {items.map((item, index) => (
            <View key={item.id} style={index > 0 ? styles.videoLine : undefined}>
              <WorkoutVideo
                label={exerciseName(item.exercises)}
                path={item.video_path}
                onChange={(path) => saveItemVideo(item.id, path)}
                fallback={
                  item.exercises.video_path
                    ? { path: item.exercises.video_path, note: t('coach.programs.workout.fromExercise') }
                    : null
                }
                title={exerciseName(item.exercises)}
                hint={false}
              />
            </View>
          ))}
        </Card>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

// Sets, reps, weight and rest for one exercise, saved together.
function ExerciseDetails({
  item,
  unit,
  onSave,
}: {
  item: WorkoutExercise;
  unit: 'kg' | 'lb';
  onSave: (changes: Partial<Editable>) => Promise<string | null>;
}) {
  // Numbers show in the language's digits; what is saved keeps ASCII digits (parseNumber, saveableReps).
  const [sets, setSets] = useState(fmt().digits(String(item.sets)));
  const [reps, setReps] = useState(fmt().digits(item.reps));
  const [weight, setWeight] = useState(fmt().digits(item.weight ?? ''));
  const [rest, setRest] = useState(item.rest_seconds == null ? '' : fmt().digits(String(item.rest_seconds)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    setBusy(true);
    const parsedSets = wholeNumber(sets);
    const parsedRest = wholeNumber(rest);
    const cleanWeight = saveableReps(weight.trim()).slice(0, 30) || null;
    const problem = await onSave({
      sets: Math.min(20, Math.max(1, parsedSets || 1)),
      reps: saveableReps(reps.trim()).slice(0, 30) || '10',
      weight: cleanWeight,
      weight_unit: cleanWeight ? unit : null,
      rest_seconds: parsedRest == null ? null : Math.min(900, Math.max(0, parsedRest)),
    });
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <Text variant="footnote" tone="secondary">
        {MUSCLE_GROUPS[item.exercises.muscle_group] ?? ''}
      </Text>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('coach.programs.workout.details.sets')}
            value={sets}
            onChangeText={setSets}
            keyboardType="number-pad"
            maxLength={2}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('coach.programs.workout.details.reps')}
            value={reps}
            onChangeText={setReps}
            placeholder={t('coach.programs.workout.details.repsPlaceholder', { from: 8, to: 10 })}
            maxLength={30}
          />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('coach.programs.workout.details.weight', { unit })}
            optional
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            maxLength={30}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('coach.programs.workout.details.rest')}
            optional
            value={rest}
            onChangeText={setRest}
            keyboardType="number-pad"
            placeholder={t('coach.programs.workout.details.restPlaceholder', { seconds: 90 })}
            maxLength={3}
          />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button title={t('coach.programs.save')} onPress={save} loading={busy} />
    </View>
  );
}

// A whole number typed in any digits the language reads, or null when there is none: parseInt's reading of "12",
// "12 s" or "١٢" (the digits before anything else).
function wholeNumber(typed: string): number | null {
  const digits = /^\s*(\p{Nd}+)/u.exec(typed);
  if (!digits) return null;
  const value = fmt().parseNumber(digits[1]);
  return value == null ? null : Math.trunc(value);
}

const styles = themed(() => ({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The web header has no inset of its own at its end; the phones' headers do.
  headerMore: {
    marginEnd: Platform.OS === 'web' ? Spacing.tight : 0,
  },
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  number: {
    ...Tabular,
    width: 28,
    ...fontOf('displaySemi'),
  },
  // Two fields side by side; their boxes line up even when one label takes two lines.
  pair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.tight,
  },
  videoCard: {
    paddingVertical: Spacing.two,
    backgroundColor: Colors.tint,
  },
  videoLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
}));

// How many clients have a library workout on their plan directly, or null when that couldn't be read.
async function countDirect(workoutId: string) {
  const { data, error } = await supabase.from('plan_items').select('client_id').eq('workout_id', workoutId);
  if (error) return null;
  return new Set(((data ?? []) as { client_id: string }[]).map((r) => r.client_id)).size;
}
