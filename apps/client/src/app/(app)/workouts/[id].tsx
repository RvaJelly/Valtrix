import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { PlanVideo } from "@/components/plan-video";
import {
  Body,
  Button,
  Card,
  EmptyState,
  ErrorText,
  Group,
  Section,
  Skeleton,
  SkeletonRows,
  Text,
  useDelayed,
} from "@/components/ui";
import { t } from "@/i18n";
import {
  Colors,
  fontOf,
  Layout,
  Radius,
  Spacing,
  Tabular,
  themed,
} from "@/constants/theme";
import {
  isUnderway,
  readActiveWorkout,
  rememberPlanWorkout,
  saveActiveWorkout,
  startWorkout,
  type ActiveWorkout,
} from "@/lib/active-workout";
import { useAuth } from "@/lib/auth";
import { confirm } from "@/lib/confirm";
import { exerciseName } from "@/lib/content";
import { plainError, saveError } from "@/lib/errors";
import { Ionicons } from "@/lib/ionicons";
import {
  daysArgs,
  firstNameOf,
  kindArgs,
  loadPlan,
  loadPlanWorkout,
  markDone,
  personArgs,
  repsArgs,
  trainerLabel,
  trainerNameOf,
  undoDone,
  weightArgs,
  type PlanExercise,
  type PlanItem,
} from "@/lib/plan";
import { within } from "@/lib/serial";
import { dayKey } from "@/lib/sessions";
import { useSettings } from "@/lib/settings";
import { restLabel, type WeightUnit } from "@/lib/units";
import {
  loadLastSets,
  loadPersonalBests,
  loggedOn,
  type PersonalBest,
} from "@/lib/workout-log";

// How long Start waits for last time's numbers and the bests before starting without them.
const EXTRAS_MS = 4_000;

// One workout from the client's plan: its exercises with sets, reps, weight, rest,
// notes and demo videos, Start workout to log the sets, and a quick tick for today.
export default function PlanWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  // The workout on the phone, read each time this screen shows.
  const [active, setActive] = useState<ActiveWorkout | null>(null);
  const [starting, setStarting] = useState(false);
  const [item, setItem] = useState<PlanItem | null>(null);
  const [exercises, setExercises] = useState<PlanExercise[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneToday, setDoneToday] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const showSkeleton = useDelayed(300);

  // Loaded each time the screen shows, so coming back from a saved workout shows it done
  // today. A failed reload keeps what is on screen.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      if (userId) {
        readActiveWorkout(userId).then((w) => {
          if (alive) setActive(w);
        });
      }
      Promise.all([loadPlan(), loadPlanWorkout(id)]).then(
        ([plan, list]) => {
          if (!alive) return;
          const found = plan.find((p) => p.plan_item_id === id);
          if (!found) {
            setItem(null);
            setExercises(null);
            return setError(t("client.workouts.workout.gone"));
          }
          setItem(found);
          setExercises(list);
          setDoneToday(found.done_on.includes(dayKey(new Date())));
          // A copy on the phone, so the workout can be started with no signal.
          if (userId) rememberPlanWorkout(userId, found, list);
        },
        (e: unknown) => {
          if (alive)
            setError(plainError(e, t("client.workouts.workout.loadFailed")));
        },
      );
      return () => {
        alive = false;
      };
    }, [id, userId]),
  );

  // Builds the workout from what this screen loaded, so it starts with no signal too.
  async function start() {
    if (!userId || !item || !exercises || starting) return;
    setStarting(true);
    setProblem(null);
    const stored = await readActiveWorkout(userId);
    if (stored && isUnderway(stored)) {
      // This workout is already going and carries on, or a different one is in progress and
      // the live screen asks what to do. Either way the sets on the phone are kept.
      setStarting(false);
      return router.push({ pathname: "/workouts/live", params: { plan: id } });
    }
    // Last time's numbers and the bests are extras: a slow connection doesn't hold up the start.
    const names = exercises.map((e) => e.exercise_name);
    const [last, bests] = await Promise.all([
      within(loadLastSets(names), EXTRAS_MS).catch(() => null),
      within(loadPersonalBests(), EXTRAS_MS).catch((): PersonalBest[] => []),
    ]);
    await saveActiveWorkout(
      startWorkout({
        userId,
        item,
        exercises,
        last,
        bests,
        unit: settings.units,
      }),
    );
    setStarting(false);
    router.push({ pathname: "/workouts/live", params: { plan: id } });
  }

  async function undo() {
    const today = dayKey(new Date());
    setBusy(true);
    const logged = await loggedOn(id, today).catch(() => false);
    setBusy(false);
    if (
      logged &&
      !(await confirm(
        t("client.workouts.workout.undoTitle"),
        t("client.workouts.workout.undoMessage"),
        t("client.workouts.workout.undo"),
      ))
    )
      return;
    await setDone(false);
  }

  async function setDone(done: boolean) {
    const today = dayKey(new Date());
    setBusy(true);
    setProblem(null);
    try {
      if (done) await markDone(id, today);
      else await undoDone(id, today);
      setDoneToday(done);
    } catch (e) {
      // The database's own sentence when the day is outside the plan's dates ("This workout isn't on
      // your plan that day."), else the connection.
      setProblem(saveError(e));
    }
    setBusy(false);
  }

  if (!item || !exercises) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: "" }} />
        {error ? (
          <EmptyState
            icon="barbell-outline"
            title={t("client.workouts.workout.unavailable")}
            message={error}
            action={
              <Button
                title={t("client.workouts.workout.back")}
                variant="secondary"
                size="medium"
                onPress={backToPlan}
              />
            }
          />
        ) : showSkeleton ? (
          <View
            accessible
            accessibilityLabel={t("shared.blocks.loading")}
            testID="loading"
            style={{ gap: Spacing.four }}
          >
            <View style={{ gap: Spacing.tight }}>
              <Skeleton width="70%" height={28} />
              <Skeleton width="45%" height={14} radius={7} />
            </View>
            <SkeletonRows count={3} avatar />
          </View>
        ) : null}
      </ScrollView>
    );
  }

  // The trainer's name in sentences, or '' when they have none: the sentences then say "your trainer".
  const named = trainerNameOf(item);
  const first = personArgs(firstNameOf(named));
  // This workout is on the phone, being done or waiting to be saved.
  const resume = !!active && active.planItemId === id && isUnderway(active);
  return (
    <View style={styles.screen}>
      {/* The name shows once, big, on the page; the bar above it stays empty. */}
      <Stack.Screen options={{ title: "" }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: Spacing.tight }}>
          <Text variant="largeTitle" accessibilityRole="header">
            {item.workout_name}
          </Text>
          <View style={styles.meta}>
            <Avatar
              url={item.trainer_avatar}
              name={trainerLabel(item)}
              size={24}
            />
            <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>
              {t("client.workouts.workout.from", {
                ...personArgs(named),
                ...daysArgs(item.weekdays),
              })}
            </Text>
          </View>
        </View>

        {item.note ? (
          <View style={styles.quote}>
            <Text variant="label" tone="secondary">
              {t("client.workouts.workout.noteFrom", first)}
            </Text>
            <Text variant="callout">{item.note}</Text>
          </View>
        ) : null}
        {item.workout_notes ? (
          <Body secondary>{item.workout_notes}</Body>
        ) : null}

        {item.workout_video_path ? (
          <Card style={{ paddingVertical: Spacing.tight }}>
            <PlanVideo
              path={item.workout_video_path}
              kind="workout"
              title={item.workout_name}
            />
          </Card>
        ) : null}

        <Section
          title={t("client.workouts.workout.count", {
            count: exercises.length,
          })}
        >
          {exercises.length === 0 ? (
            <EmptyState
              compact
              icon="list-outline"
              title={t("client.workouts.workout.empty.title")}
              message={t("client.workouts.workout.empty.message", first)}
            />
          ) : (
            <Group>
              {exercises.map((ex, index) => (
                <ExerciseRow
                  key={ex.id}
                  exercise={ex}
                  number={index + 1}
                  trainerUnits={item.trainer_units}
                  myUnits={settings.units}
                  last={index === exercises.length - 1}
                />
              ))}
            </Group>
          )}
        </Section>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom + Spacing.three },
        ]}
      >
        <View style={styles.footerInner}>
          {problem ? <ErrorText>{problem}</ErrorText> : null}
          {resume ? (
            <Button
              title={t("client.workouts.workout.continue")}
              onPress={() =>
                router.push({
                  pathname: "/workouts/live",
                  params: { plan: id },
                })
              }
              testID="start-workout"
            />
          ) : doneToday ? (
            <View style={styles.done}>
              <Ionicons
                name="checkmark-circle"
                size={28}
                color={Colors.success}
              />
              <View style={{ flex: 1 }}>
                <Text variant="headline">
                  {t("client.workouts.workout.doneToday")}
                </Text>
                <Text variant="footnote" tone="secondary">
                  {t("client.workouts.workout.niceWork", first)}
                </Text>
              </View>
              <Button
                title={t("client.workouts.workout.undo")}
                variant="secondary"
                size="small"
                onPress={undo}
                loading={busy}
                testID="workout-undo"
              />
            </View>
          ) : (
            <>
              <Button
                title={t("client.workouts.workout.start")}
                icon="play"
                onPress={start}
                loading={starting}
                testID="start-workout"
                accessibilityLabel={t("client.workouts.startSpoken", {
                  name: item.workout_name,
                })}
              />
              <Button
                title={t("client.workouts.workout.tickOff")}
                variant="ghost"
                onPress={() => setDone(true)}
                loading={busy}
                testID="workout-tick-off"
              />
            </>
          )}
          {doneToday && !resume ? (
            <Button
              title={t("client.workouts.workout.logSets")}
              variant="ghost"
              onPress={start}
              loading={starting}
              testID="log-your-sets"
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function backToPlan() {
  if (router.canGoBack()) router.back();
  else router.replace("/plan");
}

// "4 × 6–8 · 70 kg · 2 min rest": the whole prescription as one message, on one line (two on a small phone).
function prescription(
  ex: PlanExercise,
  trainerUnits: WeightUnit,
  myUnits: WeightUnit,
) {
  return t("client.workouts.workout.line", {
    sets: ex.reps ? "reps" : "none",
    setCount: ex.sets,
    ...repsArgs(ex.reps ?? ""),
    ...weightArgs(ex.weight, ex.weight_unit ?? trainerUnits, myUnits),
    rest: ex.rest_seconds != null ? "yes" : "no",
    restTime: ex.rest_seconds != null ? restLabel(ex.rest_seconds) : "",
  });
}

function ExerciseRow({
  exercise: ex,
  number,
  trainerUnits,
  myUnits,
  last,
}: {
  exercise: PlanExercise;
  number: number;
  trainerUnits: WeightUnit;
  myUnits: WeightUnit;
  last: boolean;
}) {
  const kind = kindArgs(ex.muscle_group, ex.equipment);
  // The library's name in the reader's language when the plan sent its key, else as the trainer wrote it.
  const name = exerciseName({ name: ex.exercise_name, key: ex.key });
  return (
    <View style={styles.exercise}>
      <View style={styles.thumb}>
        <Text variant="title" tone="secondary" style={Tabular}>
          {number}
        </Text>
      </View>
      <View style={[styles.exerciseBody, !last && styles.line]}>
        <Text variant="rowTitle">{name}</Text>
        {kind ? (
          <Text variant="footnote" tone="secondary">
            {t("client.workouts.workout.kind", kind)}
          </Text>
        ) : null}
        <Text
          variant="callout"
          style={[Tabular, { ...fontOf("textMedium"), marginTop: Spacing.one }]}
        >
          {prescription(ex, trainerUnits, myUnits)}
        </Text>
        {ex.notes ? (
          <Text variant="footnote" style={{ marginTop: Spacing.one }}>
            {ex.notes}
          </Text>
        ) : null}
        {ex.instructions ? (
          <Text variant="footnote" tone="secondary">
            {ex.instructions}
          </Text>
        ) : null}
        {ex.video_path ? (
          <PlanVideo path={ex.video_path} kind="demo" title={name} />
        ) : null}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: "100%",
    maxWidth: Layout.maxClient,
    alignSelf: "center",
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.section,
    gap: Spacing.four,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  quote: {
    gap: Spacing.one,
    paddingStart: Spacing.tight,
    borderStartWidth: 2,
    borderStartColor: Colors.borderStrong,
  },
  exercise: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingStart: Spacing.gutter,
  },
  thumb: {
    width: 56,
    height: 56,
    marginTop: Spacing.tight,
    marginEnd: Spacing.tight,
    borderRadius: Radius.medium,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.tint,
  },
  exerciseBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingVertical: Spacing.tight,
    paddingEnd: Spacing.gutter,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  footer: {
    paddingTop: Spacing.tight,
    paddingHorizontal: Spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  footerInner: {
    width: "100%",
    maxWidth: Layout.maxClient - Spacing.gutter * 2,
    alignSelf: "center",
    gap: Spacing.two,
  },
  done: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.tight,
    minHeight: 52,
  },
}));
