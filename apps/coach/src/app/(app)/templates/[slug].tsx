import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GiveProgramSheet, type ProgramChoice } from '@/components/give-program-sheet';
import { StickyFooter } from '@/components/sticky-footer';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  Skeleton,
  SkeletonRows,
  StatStrip,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { templateExerciseName, type TemplateWorkoutTexts } from '@/lib/content';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { useGoBack } from '@/lib/nav';
import { weekRanges } from '@/lib/plan-dates';
import { daysArgs, rangeLabel } from '@/lib/programs';
import { addFailure } from '@/lib/save-error';
import {
  exerciseLine,
  levelCode,
  loadTemplate,
  shownTexts,
  startFromTemplate,
  type Template,
  type TemplateSlot,
  type TemplateWorkout,
} from '@/lib/templates';
import { workoutMinutes } from '@/lib/workouts';

type Span = { week_from: number; week_to: number | null };

function spanOf(s: TemplateSlot): Span {
  return { week_from: s.from ?? 1, week_to: s.to ?? null };
}

// A Voltrix template as it will be: its weeks and workouts, each opening to its exercises. Using it
// makes the trainer's own program or workout to change.
export default function TemplatePreview() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const goBack = useGoBack();
  const toast = useToast();
  const [template, setTemplate] = useState<Template | null>(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const [busy, setBusy] = useState<'use' | 'give' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The program this preview already made, so a second tap doesn't make another.
  const [made, setMade] = useState<ProgramChoice | null>(null);
  const [giving, setGiving] = useState(false);
  const given = useRef(false);
  const showSkeleton = useDelayed(300);

  const load = useCallback(
    () =>
      loadTemplate(slug).then(
        (tpl) => {
          setFailed(false);
          if (tpl) setTemplate(tpl);
          else setMissing(true);
        },
        () => setFailed(true),
      ),
    [slug],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  async function makeProgram(tpl: Template): Promise<ProgramChoice | null> {
    if (made) return made;
    const id = await startFromTemplate(tpl);
    // use_voltrix_template_v2 names the program as the template is named in the app's language.
    const program = { id, name: shownTexts(tpl)?.name ?? tpl.name, weeks: tpl.weeks, days: tpl.days_per_week };
    setMade(program);
    return program;
  }

  async function use(tpl: Template) {
    setBusy('use');
    setError(null);
    try {
      if (tpl.kind === 'workout') {
        const id = await startFromTemplate(tpl);
        haptic.success();
        router.replace({ pathname: '/workouts/[id]', params: { id } });
        toast(t('coach.programs.template.addedWorkout'));
        return;
      }
      const fresh = !made;
      const program = await makeProgram(tpl);
      if (!program) return;
      if (fresh) haptic.success();
      router.replace({ pathname: '/programs/[id]', params: { id: program.id } });
      toast(t('coach.programs.template.addedProgram'));
    } catch (e) {
      haptic.warning();
      setError(await addFailure(e));
    } finally {
      setBusy(null);
    }
  }

  async function give(tpl: Template) {
    setBusy('give');
    setError(null);
    try {
      const fresh = !made;
      await makeProgram(tpl);
      if (fresh) haptic.success();
      given.current = false;
      setGiving(true);
    } catch (e) {
      haptic.warning();
      setError(await addFailure(e));
    }
    setBusy(null);
  }

  function closeGive() {
    setGiving(false);
    // Closed without giving: the program is still the trainer's now.
    if (!given.current && made) {
      const id = made.id;
      toast(t('coach.programs.template.addedProgramShort'), {
        action: { label: t('coach.programs.view'), onPress: () => router.push({ pathname: '/programs/[id]', params: { id } }) },
      });
    }
  }

  function toggle(key: string) {
    setOpen((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  }

  if (missing) {
    return (
      <EmptyState
        icon="albums-outline"
        title={t('coach.programs.template.missing.title')}
        message={t('coach.programs.template.missing.message')}
        action={
          <Button
            title={t('coach.programs.template.missing.back')}
            variant="secondary"
            onPress={() => goBack({ pathname: '/programs', params: { tab: 'templates' } })}
          />
        }
      />
    );
  }

  if (!template) {
    return (
      <View style={styles.content}>
        <Stack.Screen options={{ title: t('coach.programs.template.headerTitle'), headerTitle: '' }} />
        {failed ? (
          <Notice tone="danger" action={{ label: t('coach.programs.tryAgain'), onPress: retry, loading: retrying }}>
            {t('coach.programs.template.loadFailed')}
          </Notice>
        ) : showSkeleton ? (
          <>
            <View style={{ gap: Spacing.two }}>
              <Skeleton width={180} height={12} />
              <Skeleton width="70%" height={30} />
              <Skeleton width="100%" height={40} />
            </View>
            <Skeleton width="100%" height={72} />
            <Group>
              <SkeletonRows count={4} />
            </Group>
          </>
        ) : null}
      </View>
    );
  }

  const tpl = template;
  // The template's words in the app's language (content.templates.<slug>.*), the workouts and their exercises by
  // position; a template this build does not know shows the English the database sent.
  const texts = shownTexts(tpl);
  const schedule = tpl.body.schedule ?? [];
  const workouts = new Map((tpl.body.workouts ?? []).map((w, i) => [w.key, { workout: w, texts: texts?.workouts[i] }]));
  const program = tpl.kind === 'program';
  const exercises = tpl.body.workouts?.[0]?.exercises ?? [];
  const firstTexts = texts?.workouts[0];
  // How long its workouts take, worked out the way the program page and workout editor do, so the
  // numbers agree once the trainer has their copy: "45", or "35–55" when they differ.
  const minutes = (tpl.body.workouts ?? []).map((w) =>
    workoutMinutes(w.exercises.map((e) => ({ sets: e.sets, rest_seconds: e.rest ?? null }))),
  );
  const fewest = minutes.length ? Math.min(...minutes) : tpl.minutes;
  const most = minutes.length ? Math.max(...minutes) : tpl.minutes;
  const length = {
    value: fewest === most ? fewest : t('coach.programs.template.minutesRange', { from: fewest, to: most }),
    label: t('coach.programs.template.stat.minutes'),
    spoken:
      fewest === most
        ? t('coach.programs.template.minutesSpoken', { minutes: fewest })
        : t('coach.programs.template.minutesRangeSpoken', { from: fewest, to: most }),
  };
  const ranges = weekRanges(schedule.map(spanOf), tpl.weeks);

  const workoutRows = (
    list: {
      key: string;
      workout: TemplateWorkout;
      texts?: TemplateWorkoutTexts;
      line: string;
      note?: string | null;
    }[],
  ) => (
    <Group>
      {list.map((row, i) => {
        const shown = open.includes(row.key);
        return (
          <View key={row.key}>
            <ListRow
              title={row.texts?.name ?? row.workout.name}
              titleLines={0}
              subtitleLines={0}
              subtitle={
                <View style={{ gap: 2 }}>
                  <Text variant="footnote" tone="secondary" style={Tabular}>
                    {row.line}
                  </Text>
                  {row.note ? (
                    <Text variant="footnote" tone="tertiary" numberOfLines={2}>
                      {row.note}
                    </Text>
                  ) : null}
                </View>
              }
              leading={<IconTile icon="barbell-outline" />}
              chevron={false}
              trailing={<Ionicons name={shown ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textTertiary} />}
              onPress={() => toggle(row.key)}
              accessibilityState={{ expanded: shown }}
              accessibilityHint={
                shown ? t('coach.programs.template.hideExercises') : t('coach.programs.template.showExercises')
              }
              last={shown || i === list.length - 1}
              testID={`template-workout-${row.key}`}
            />
            {shown ? <ExerciseList workout={row.workout} texts={row.texts} last={i === list.length - 1} /> : null}
          </View>
        );
      })}
    </Group>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: texts?.name ?? tpl.name, headerTitle: '' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: Spacing.tight }}>
          {/* PageHeader's eyebrow and title, drawn here so that both wrap: the eyebrow carries the level, which some
              languages make too long for one line, and a template's name is a translation too. */}
          <View style={{ gap: Spacing.one }}>
            <View style={styles.eyebrow}>
              <Text variant="label" tone="secondary" style={{ flex: 1 }}>
                {t('coach.programs.template.eyebrow', { level: levelCode(tpl.level) })}
              </Text>
            </View>
            <Text variant="largeTitle" accessibilityRole="header">
              {texts?.name ?? tpl.name}
            </Text>
          </View>
          <Text variant="callout" tone="secondary">
            {texts?.summary ?? tpl.summary}
          </Text>
        </View>
        <StatStrip
          items={
            program
              ? [
                  { value: tpl.weeks, label: t('coach.programs.template.stat.weeks') },
                  { value: tpl.days_per_week, label: t('coach.programs.template.stat.days') },
                  length,
                ]
              : [
                  { value: exercises.length, label: t('coach.programs.template.stat.exercises') },
                  length,
                  // The level is in the eyebrow; a word this size doesn't fit a third of a phone.
                  { value: exercises.reduce((n, e) => n + e.sets, 0), label: t('coach.programs.template.stat.sets') },
                ]
          }
        />

        {program ? (
          ranges.map((range) => {
            const list = schedule
              .map((s, i) => ({ s, i }))
              .filter(({ s }) => {
                const span = spanOf(s);
                return span.week_from === range[0] && Math.min(span.week_to ?? tpl.weeks, tpl.weeks) === range[1];
              })
              .flatMap(({ s, i }) => {
                const found = workouts.get(s.workout);
                if (!found) return [];
                const { workout } = found;
                const line = t('coach.programs.template.workoutLine', {
                  ...daysArgs(s.weekdays),
                  count: workout.exercises.length,
                });
                return [{ key: `${range.join('-')}-${i}`, workout, texts: found.texts, line, note: s.note }];
              });
            return (
              <Section key={range.join('-')} title={rangeLabel(range)}>
                {workoutRows(list)}
              </Section>
            );
          })
        ) : (
          <Section title={t('coach.programs.template.exercises')}>
            <Group>
              {exercises.map((e, i) => (
                <ExerciseRow
                  key={`${e.name}-${i}`}
                  exercise={e}
                  reps={firstTexts?.exercises?.[i]?.reps}
                  notes={firstTexts?.exercises?.[i]?.notes ?? e.notes}
                  last={i === exercises.length - 1}
                />
              ))}
            </Group>
          </Section>
        )}
        <Text variant="footnote" tone="tertiary">
          {t('coach.programs.template.ownCopy')}
        </Text>
      </ScrollView>

      <StickyFooter>
        <ErrorText>{error}</ErrorText>
        <Button
          title={program ? t('coach.programs.template.use') : t('coach.programs.template.addWorkout')}
          onPress={() => use(tpl)}
          loading={busy === 'use'}
          disabled={busy === 'give'}
          testID="template-use"
        />
        {program ? (
          <Button
            title={t('coach.programs.template.give')}
            variant="secondary"
            onPress={() => give(tpl)}
            loading={busy === 'give'}
            disabled={busy === 'use'}
            testID="template-give"
          />
        ) : null}
      </StickyFooter>

      <GiveProgramSheet
        visible={giving}
        onClose={closeGive}
        program={made}
        onGiven={() => {
          given.current = true;
        }}
      />
    </View>
  );
}

// A template workout's exercises: names from the library in the app's language (templateExerciseName), and the
// notes and worded reps from the template's texts, by position.
function ExerciseList({
  workout,
  texts,
  last,
}: {
  workout: TemplateWorkout;
  texts?: TemplateWorkoutTexts;
  last: boolean;
}) {
  const notes = texts?.notes ?? workout.notes;
  return (
    <View style={[styles.exercises, !last && styles.exercisesLine]}>
      {notes ? (
        <Text variant="footnote" tone="secondary">
          {notes}
        </Text>
      ) : null}
      {workout.exercises.map((e, i) => {
        const words = texts?.exercises?.[i];
        const note = words?.notes ?? e.notes;
        return (
          <View key={`${e.name}-${i}`} style={styles.exercise}>
            <Text variant="footnote" tone="tertiary" style={[Tabular, styles.number]}>
              {fmt().digits(String(i + 1).padStart(2, '0'))}
            </Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="callout">{templateExerciseName(e.name)}</Text>
              <Text variant="footnote" tone="secondary" style={Tabular}>
                {exerciseLine(e, words?.reps)}
              </Text>
              {note ? (
                <Text variant="footnote" tone="tertiary">
                  {note}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ExerciseRow({
  exercise,
  reps,
  notes,
  last,
}: {
  exercise: Template['body']['workouts'][number]['exercises'][number];
  reps?: string;
  notes?: string | null;
  last: boolean;
}) {
  return (
    <ListRow
      title={templateExerciseName(exercise.name)}
      titleLines={0}
      subtitleLines={0}
      subtitle={
        <View style={{ gap: 2 }}>
          <Text variant="footnote" tone="secondary" style={Tabular}>
            {exerciseLine(exercise, reps)}
          </Text>
          {notes ? (
            <Text variant="footnote" tone="tertiary">
              {notes}
            </Text>
          ) : null}
        </View>
      }
      last={last}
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
    gap: Spacing.section,
  },
  // As PageHeader's eyebrow line (components/ui.tsx).
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 32,
  },
  // Lined up with the row's title: the row's inset, the 36 tile and its gap.
  exercises: {
    marginStart: Spacing.gutter + 36 + Spacing.tight,
    paddingEnd: Spacing.gutter,
    paddingBottom: Spacing.three,
    gap: Spacing.tight,
  },
  exercisesLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  exercise: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  number: {
    width: 20,
    paddingTop: 2,
    ...fontOf('textMedium'),
  },
}));
