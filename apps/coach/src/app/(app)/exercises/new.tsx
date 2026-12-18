import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { Chips } from '@/components/chips';
import { ExerciseUsageSheet } from '@/components/exercise-usage-sheet';
import { Button, Card, EmptyState, ErrorText, Skeleton, Text, TextField } from '@/components/ui';
import { WorkoutVideo } from '@/components/workout-video';
import { fontOf, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { T, t, type Key } from '@/i18n';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { useGoBack } from '@/lib/nav';
import { addError, saveError } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';
import { removeUnusedVideos, removeWorkoutVideos } from '@/lib/workout-videos';
import { EXERCISE_COLUMNS, type Equipment, type Exercise, type MuscleGroup } from '@/lib/workouts';

// The choices of muscle group and equipment, as the library names them (exercises/index.tsx). lib/workouts.ts keeps
// their English for the other pages until the programs' package words them.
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
const EQUIPMENT_KEYS: Record<Equipment, Key> = {
  none: 'coach.exercises.equipment.none',
  barbell: 'coach.exercises.equipment.barbell',
  dumbbell: 'coach.exercises.equipment.dumbbell',
  kettlebell: 'coach.exercises.equipment.kettlebell',
  machine: 'coach.exercises.equipment.machine',
  cable: 'coach.exercises.equipment.cable',
  band: 'coach.exercises.equipment.band',
  other: 'coach.exercises.equipment.other',
};

function wordsOf<C extends string>(keys: Record<C, Key>): Record<C, string> {
  return Object.fromEntries(Object.entries(keys).map(([code, key]) => [code, t(key as Key)])) as Record<C, string>;
}

// Create a custom exercise, or edit one when an id is passed.
export default function ExerciseForm() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState(!id);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>('none');
  const [instructions, setInstructions] = useState('');
  const [video, setVideo] = useState<string | null>(null);
  // A video added to a new exercise is only kept once the exercise is saved.
  const unsaved = useRef<{ path: string | null }>({ path: null });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Deleting was refused because workouts still use it: where.
  const [usage, setUsage] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('exercises')
      .select(EXERCISE_COLUMNS)
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) return setError(error ? plainError(error) : t('coach.exercises.form.notFound'));
        const e = data as Exercise;
        setName(e.name);
        setGroup(e.muscle_group);
        setEquipment(e.equipment);
        setInstructions(e.instructions ?? '');
        setVideo(e.video_path);
        setLoaded(true);
      });
  }, [id]);

  // Leaving without saving a new exercise removes the video uploaded for it.
  useEffect(() => {
    const pending = unsaved.current;
    return () => {
      if (pending.path) removeWorkoutVideos([pending.path]);
    };
  }, []);

  // An existing exercise saves its video straight away; a new one with the exercise.
  async function changeVideo(path: string | null) {
    if (id) {
      const { error } = await supabase.from('exercises').update({ video_path: path }).eq('id', id);
      if (error) return plainError(error);
    } else {
      unsaved.current.path = path;
    }
    setVideo(path);
    return null;
  }

  async function save() {
    setError(null);
    if (!name.trim()) return setError(t('coach.exercises.form.nameMissing'));
    if (!group) return setError(t('coach.exercises.form.muscleMissing'));
    setBusy(true);
    const values = {
      name: name.trim(),
      muscle_group: group,
      equipment: equipment ?? 'none',
      instructions: instructions.trim() || null,
    };
    const { error } = id
      ? await supabase.from('exercises').update(values).eq('id', id)
      : await supabase.from('exercises').insert({ ...values, video_path: video });
    const problem = error ? (id ? saveError(error) : await addError(error)) : null;
    setBusy(false);
    if (error) return setError(problem);
    unsaved.current.path = null;
    goBack('/exercises');
  }

  async function remove() {
    if (
      !id ||
      !(await confirm(
        t('coach.exercises.form.deleteTitle'),
        t('coach.exercises.form.deleteBody'),
        t('coach.exercises.form.deleteConfirm'),
      ))
    )
      return;
    const { error } = await supabase.from('exercises').delete().eq('id', id);
    // 23503: still used in a workout (foreign key).
    if (error) {
      setError(saveError(error, { inUse: true }));
      if (error.code === '23503') setUsage(true);
      return;
    }
    await removeUnusedVideos([video]);
    goBack('/exercises');
  }

  if (!loaded) {
    return error ? (
      <EmptyState
        icon="barbell-outline"
        title={t('coach.exercises.form.notFoundTitle')}
        message={error}
        action={
          <Button title={t('coach.exercises.form.back')} variant="secondary" onPress={() => goBack('/exercises')} />
        }
      />
    ) : (
      <View style={styles.content}>
        <Skeleton height={52} radius={Radius.medium} />
        <Skeleton width="70%" height={36} radius={Radius.pill} />
        <Skeleton width="80%" height={36} radius={Radius.pill} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Stack.Screen options={{ title: id ? t('coach.exercises.form.editTitle') : t('coach.exercises.form.newTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label={t('coach.exercises.form.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('coach.exercises.form.namePlaceholder')}
          autoCapitalize="words"
          maxLength={120}
          testID="exercise-name"
        />
        <View style={styles.field}>
          <Text variant="footnote" tone="secondary" style={styles.label}>
            {t('coach.exercises.form.muscle')}
          </Text>
          <Chips options={wordsOf(MUSCLE_KEYS)} value={group} onChange={setGroup} testIDPrefix="exercise-group-" />
        </View>
        <View style={styles.field}>
          <Text variant="footnote" tone="secondary" style={styles.label}>
            {t('coach.exercises.form.equipment')}
          </Text>
          <Chips
            options={wordsOf(EQUIPMENT_KEYS)}
            value={equipment}
            onChange={setEquipment}
            testIDPrefix="exercise-equipment-"
          />
        </View>
        <TextField
          label={t('coach.exercises.form.how')}
          optional
          value={instructions}
          onChangeText={setInstructions}
          autoCapitalize="sentences"
          multiline
          placeholder={t('coach.exercises.form.howPlaceholder')}
          style={styles.multiline}
        />
        <View style={styles.field}>
          <Text variant="footnote" tone="secondary" style={styles.label}>
            <T k="coach.exercises.form.videoLabel" tags={{ optional: (s) => <Text tone="tertiary">{s}</Text> }} />
          </Text>
          <Card style={styles.video}>
            <WorkoutVideo
              label={t('coach.exercises.form.video')}
              spoken={t('coach.exercises.form.videoPlay')}
              path={video}
              onChange={changeVideo}
              title={name.trim() || t('coach.exercises.form.video')}
            />
          </Card>
        </View>
        <ErrorText>{error}</ErrorText>
        <View style={{ gap: Spacing.tight }}>
          <Button
            title={id ? t('coach.exercises.form.saveChanges') : t('coach.exercises.form.add')}
            onPress={save}
            loading={busy}
            testID="exercise-save"
          />
          {id ? (
            <Button
              title={t('coach.exercises.form.delete')}
              variant="destructive"
              onPress={remove}
              testID="exercise-delete"
            />
          ) : null}
        </View>
      </ScrollView>
      <ExerciseUsageSheet exerciseId={id ?? null} visible={usage} onClose={() => setUsage(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.hero,
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    ...fontOf('textMedium'),
  },
  multiline: {
    minHeight: 100,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  video: {
    paddingVertical: Spacing.two,
  },
}));
