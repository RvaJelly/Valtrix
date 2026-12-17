import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { DaysForm } from '@/components/days-form';
import { ClientPicker, GiveProgramFlow, type ClientChoice } from '@/components/give-program-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  SearchField,
  Section,
  SkeletonRows,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { duplicateWorkout, giveWorkout } from '@/lib/programs';
import { readFailed } from '@/lib/rpc';
import { addFailure } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';
import { startFromTemplate, templateName, templateSubtitle, type Template } from '@/lib/templates';
import { libraryOnly, workoutSummary } from '@/lib/workouts';

export type WorkoutChoice = { id: string; name: string };

type Step = 'choose' | 'client' | 'program' | 'workout' | 'days';

// Add to a client's plan: a program (the Give a program steps) or one workout on chosen days.
// Without a client (Programs › Workouts › Give to a client) the client comes first; with a
// workout, the days step follows.
export function AddToPlanSheet({
  visible,
  onClose,
  client,
  workout,
  onAdded,
}: {
  visible: boolean;
  onClose: () => void;
  client?: ClientChoice | null;
  workout?: WorkoutChoice | null;
  onAdded?: () => void;
}) {
  const [opened, setOpened] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpened((n) => n + 1);
  }
  return (
    <AddBody
      key={opened}
      visible={visible}
      onClose={onClose}
      client={client ?? null}
      workout={workout ?? null}
      onAdded={onAdded}
    />
  );
}

function AddBody({
  visible,
  onClose,
  client: knownClient,
  workout: knownWorkout,
  onAdded,
}: {
  visible: boolean;
  onClose: () => void;
  client: ClientChoice | null;
  workout: WorkoutChoice | null;
  onAdded?: () => void;
}) {
  const toast = useToast();
  const [client, setClient] = useState(knownClient);
  const [workout, setWorkout] = useState(knownWorkout);
  const [step, setStep] = useState<Step>(!knownClient ? 'client' : knownWorkout ? 'days' : 'choose');

  async function add(weekdays: number[], note: string | null) {
    if (!client || !workout) return null;
    try {
      await giveWorkout(workout.id, client.id, weekdays, note);
    } catch (e) {
      return addFailure(e);
    }
    haptic.success();
    onClose();
    onAdded?.();
    toast(t('coach.programs.addToPlan.added', { workout: workout.name, name: client.first_name }), {
      action: {
        label: t('coach.programs.view'),
        onPress: () => router.push({ pathname: '/clients/[id]', params: { id: client.id, tab: 'plan' } }),
      },
    });
    return null;
  }

  const title =
    step === 'client'
      ? workout
        ? t('coach.programs.addToPlan.giveWorkout', { workout: workout.name })
        : t('coach.programs.addToPlan.chooseClient')
      : step === 'program'
        ? t('coach.programs.addToPlan.giveProgram')
        : step === 'workout'
          ? t('coach.programs.addToPlan.addWorkout')
          : step === 'days' && workout
            ? workout.name
            : t('coach.programs.addToPlan.title', { named: client ? 'yes' : 'no', name: client?.first_name ?? '' });

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {step === 'client' ? (
        <ClientPicker
          title={workout ? t('coach.programs.addToPlan.whoGets', { workout: workout.name }) : undefined}
          onPick={(c) => {
            setClient(c);
            setStep(workout ? 'days' : 'choose');
          }}
        />
      ) : null}
      {step === 'choose' && client ? (
        <View style={{ gap: Spacing.three }}>
          <Group style={{ backgroundColor: Colors.tint }}>
            <ListRow
              title={t('coach.programs.addToPlan.program')}
              titleLines={0}
              subtitleLines={0}
              subtitle={t('coach.programs.addToPlan.programSubtitle')}
              leading={<IconTile icon="layers-outline" />}
              onPress={() => setStep('program')}
              testID="add-plan-program"
            />
            <ListRow
              title={t('coach.programs.addToPlan.workout')}
              titleLines={0}
              subtitleLines={0}
              subtitle={t('coach.programs.addToPlan.workoutSubtitle')}
              leading={<IconTile icon="barbell-outline" />}
              onPress={() => setStep('workout')}
              testID="add-plan-workout"
              last
            />
          </Group>
        </View>
      ) : null}
      {step === 'program' && client ? (
        <GiveProgramFlow program={null} client={client} onClose={onClose} onGiven={onAdded} />
      ) : null}
      {step === 'workout' ? (
        <WorkoutPicker
          onPick={(w) => {
            setWorkout(w);
            setStep('days');
          }}
          onClose={onClose}
        />
      ) : null}
      {step === 'days' && client && workout ? (
        <DaysForm
          clientName={client.first_name}
          submitLabel={t('coach.programs.addToPlan.submit')}
          onSubmit={add}
          backLabel={t('coach.programs.days.back')}
          onBack={knownWorkout ? undefined : () => setStep('workout')}
          testID="add-plan-confirm"
        />
      ) : null}
    </Sheet>
  );
}

type LibraryWorkout = { id: string; name: string; workout_exercises: { sets: number; rest_seconds: number | null }[] };

// The trainer's own workouts, then the Voltrix workout templates (one picked is saved to their
// workouts first). For a program (`program`), what is picked becomes the program's own copy, and a
// new workout can be built for it.
export function WorkoutPicker({
  onPick,
  onClose,
  program,
}: {
  onPick: (workout: WorkoutChoice) => void;
  onClose: () => void;
  program?: string;
}) {
  // Null until loaded; a failed read keeps what was there (nothing on a first load) and says so.
  const [workouts, setWorkouts] = useState<LibraryWorkout[] | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [using, setUsing] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);

  useEffect(() => {
    let alive = true;
    Promise.all([
      libraryOnly(supabase.from('workouts').select('id, name, workout_exercises(sets, rest_seconds)')).order('name'),
      supabase
        .from('voltrix_templates')
        .select('id, slug, kind, name, summary, level, equipment, weeks, days_per_week, minutes, position')
        .eq('kind', 'workout')
        .order('position'),
    ]).then(([own, voltrix]) => {
      if (!alive) return;
      if (!own.error) setWorkouts((own.data ?? []) as unknown as LibraryWorkout[]);
      // An older database has no Voltrix templates yet (no such table): none show.
      if (!readFailed(voltrix.error)) setTemplates((voltrix.data ?? []) as Template[]);
      setFailed(!!own.error || readFailed(voltrix.error));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function pickTemplate(tpl: Template) {
    setUsing(tpl.id);
    setError(null);
    try {
      const id = await startFromTemplate(tpl, program);
      haptic.success();
      onPick({ id, name: templateName(tpl) });
    } catch (e) {
      setError(await addFailure(e));
    }
    setUsing(null);
  }

  // A program gets its own copy of one of the trainer's workouts.
  async function pickOwn(w: LibraryWorkout) {
    if (!program) return onPick({ id: w.id, name: w.name });
    setUsing(w.id);
    setError(null);
    try {
      const id = await duplicateWorkout(w.id, program);
      onPick({ id, name: w.name });
    } catch (e) {
      setError(await addFailure(e));
    }
    setUsing(null);
  }

  function build() {
    onClose();
    router.push(program ? { pathname: '/workouts/new', params: { program } } : '/workouts/new');
  }

  const term = search.trim().toLowerCase();
  const mine = (workouts ?? []).filter((w) => !term || w.name.toLowerCase().includes(term));
  const theirs = (templates ?? []).filter((tpl) => !term || templateName(tpl).toLowerCase().includes(term));
  return (
    <View style={{ gap: Spacing.three }}>
      {program ? (
        <Group style={{ backgroundColor: Colors.tint }}>
          <ListRow
            title={t('coach.programs.pick.newWorkout')}
            titleLines={0}
            subtitleLines={0}
            subtitle={t('coach.programs.pick.newWorkoutSubtitle')}
            leading={<IconTile icon="add" />}
            onPress={build}
            testID="add-workout-new"
            last
          />
        </Group>
      ) : null}
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('coach.programs.pick.searchWorkouts')}
        testID="workout-search"
      />
      <ErrorText>{error}</ErrorText>
      {failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.programs.tryAgain'),
            onPress: () => {
              setLoading(true);
              setAttempt((n) => n + 1);
            },
            loading,
            testID: 'add-workouts-retry',
          }}>
          {workouts ? t('coach.programs.pick.templatesFailed') : t('coach.programs.pick.workoutsFailed')}
        </Notice>
      ) : null}
      {!workouts ? (
        showSkeleton && !failed ? (
          <SkeletonRows count={4} icon onCard />
        ) : null
      ) : (
        <>
          {workouts.length === 0 && templates && !theirs.length && !program ? (
            <EmptyState
              compact
              icon="barbell-outline"
              title={t('coach.programs.pick.noWorkouts.title')}
              message={t('coach.programs.pick.noWorkouts.message')}
              action={<Button title={t('coach.programs.pick.noWorkouts.build')} variant="secondary" size="small" onPress={build} />}
            />
          ) : null}
          {mine.length ? (
            <Section title={t('coach.programs.pick.yourWorkouts')}>
              <Group style={{ backgroundColor: Colors.tint }}>
                {mine.map((w, i) => (
                  <ListRow
                    key={w.id}
                    title={w.name}
                    subtitleLines={0}
                    subtitle={using === w.id ? t('coach.programs.pick.addingToProgram') : workoutSummary(w.workout_exercises ?? [])}
                    leading={<IconTile icon="barbell-outline" />}
                    onPress={() => {
                      if (!using) pickOwn(w);
                    }}
                    testID={`add-plan-workout-${w.id}`}
                    last={i === mine.length - 1}
                  />
                ))}
              </Group>
            </Section>
          ) : null}
          {theirs.length ? (
            <Section title={t('coach.programs.pick.templates')}>
              <Group style={{ backgroundColor: Colors.tint }}>
                {theirs.map((tpl, i) => (
                  <ListRow
                    key={tpl.id}
                    title={templateName(tpl)}
                    subtitle={
                      using === tpl.id
                        ? program
                          ? t('coach.programs.pick.addingToProgram')
                          : t('coach.programs.pick.addingToWorkouts')
                        : templateSubtitle(tpl)
                    }
                    subtitleLines={0}
                    leading={<IconTile icon="barbell-outline" />}
                    onPress={() => {
                      if (!using) pickTemplate(tpl);
                    }}
                    testID={`add-plan-workout-${tpl.slug}`}
                    last={i === theirs.length - 1}
                  />
                ))}
              </Group>
            </Section>
          ) : null}
          {workouts.length && !mine.length && !theirs.length ? (
            <Text variant="callout" tone="secondary">
              {t('coach.programs.pick.noMatch')}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}
