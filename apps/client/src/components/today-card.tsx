import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  ProgressBar,
  Section,
  Shortcuts,
  StatusPill,
  Text,
} from '@/components/ui';
import { Colors, fontOf, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import {
  canStillSave,
  clearActiveWorkout,
  FinishError,
  finishPayload,
  isUnderway,
  setCounts,
  type ActiveWorkout,
} from '@/lib/active-workout';
import { confirm } from '@/lib/confirm';
import { saveError } from '@/lib/errors';
import { signedNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { logHabit, newer, type HabitDay } from '@/lib/habits';
import { Ionicons } from '@/lib/ionicons';
import { isoWeekday, type PlanItem } from '@/lib/plan';
import { dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import type { TodayData } from '@/lib/today';
import { formatNumber, formatSleep, waterStep, waterUnit, waterValue } from '@/lib/units';
import { finishWorkout } from '@/lib/workout-log';

type IconName = ComponentProps<typeof Ionicons>['name'];

type TodayCardProps = {
  today: TodayData;
  // Save now and Discard clear the workout on the phone.
  userId: string;
  // The check-in prompt shows only with a trainer.
  hasTrainers: boolean;
  // Loads Today again (only Today, not the rest of Home).
  onChanged: () => void;
};

const MAX_ROWS = 3;

// The top of Home: what's on today. Today's workouts with Start, calories left, habits with a
// quick add for water and the weekly check-in. (The next session is Home's own hero card, so it
// isn't repeated here.)
export function TodayCard({ today, userId, hasTrainers, onChanged }: TodayCardProps) {
  const { settings } = useSettings();
  const unit = settings.units;
  // At large text sizes the habit tiles go two to a row.
  const large = useWindowDimensions().fontScale > 1.15;
  // The newest water quick add, shown until Today loads again with it.
  const [added, setAdded] = useState<HabitDay | null>(null);
  const [waterError, setWaterError] = useState<string | null>(null);

  const habits = added && added.day === today.day ? newer(today.habits, added) : today.habits;
  // Null when the person's own targets couldn't be loaded: the tiles then show no goal (never the defaults).
  const targets = today.targets;
  const active = today.active;
  const due = today.plan?.due ?? [];
  const weekday = isoWeekday(new Date());
  const underway = !!active && isUnderway(active);
  // A lone Start is the card's one main action; next to other workouts, or a workout already
  // going, each Start is a quiet one.
  const open = due.filter((item) => !item.done_on.includes(today.day));
  const startIsMain = !underway && due.length === 1 && open.length === 1;

  // Taken at tap time, so Home left open past midnight logs on the right day. The adding
  // happens on the server, so the button never waits and two quick taps both count.
  function addWater() {
    const day = dayKey(new Date());
    const before = day === today.day ? (habits?.water_ml ?? 0) : 0;
    setWaterError(null);
    logHabit(day, 'water', waterStep(unit)).then(
      (row) => {
        setAdded((prev) => (prev && prev.day === row.day ? newer(prev, row) : row));
        if (targets && before < targets.water_ml && row.water_ml >= targets.water_ml) haptic.success();
        if (day !== today.day) onChanged();
      },
      () => setWaterError(t('client.home.today.water.failed')),
    );
  }

  const water = habits ? formatNumber(waterValue(habits.water_ml, unit)) : '–';
  const ml = waterUnit(unit);
  const waterGoal = targets
    ? t('client.home.today.water.goal', { amount: waterValue(targets.water_ml, unit), unit: ml })
    : null;
  const steps = habits ? formatNumber(habits.steps) : '–';
  // A dash rather than "Not logged", which doesn't fit a narrow tile on a phone's browser.
  const sleepMinutes = habits?.sleep_minutes ?? null;
  const sleep = sleepMinutes === null ? '–' : formatSleep(sleepMinutes);
  const sleepGoal = targets ? formatSleep(targets.sleep_minutes) : null;
  const stepsGoal = targets ? formatNumber(targets.steps) : null;
  // What one tap of the quick add says it adds: 8 oz, or 250 ml.
  const step = { amount: unit === 'lb' ? 8 : waterStep(unit), unit: ml };
  // Whether the tile has a number and a goal, as its spoken label says them.
  const spoken = (logged: boolean) => ({ logged: logged ? ('yes' as const) : ('no' as const), goal: targets ? ('set' as const) : ('none' as const) });
  const waterTile = (
    <HabitTile
      icon="water-outline"
      title={t('client.home.today.water.title')}
      value={water}
      goal={waterGoal}
      share={habits && targets ? habits.water_ml / targets.water_ml : 0}
      label={t('client.home.today.water.spoken', {
        ...spoken(!!habits),
        value: habits ? waterValue(habits.water_ml, unit) : 0,
        target: targets ? waterValue(targets.water_ml, unit) : 0,
        unit: ml,
      })}>
      <Button
        title={t('client.home.today.water.add', { change: signedNumber(step.amount, 0, 'always'), unit: ml })}
        variant="secondary"
        size="small"
        oneLine
        onPress={addWater}
        accessibilityLabel={t('client.home.today.water.addSpoken', step)}
        testID="water-quick-add"
      />
    </HabitTile>
  );
  const stepsTile = (
    <HabitTile
      icon="footsteps-outline"
      title={t('client.home.today.steps.title')}
      value={steps}
      goal={stepsGoal}
      share={habits && targets ? habits.steps / targets.steps : 0}
      label={t('client.home.today.steps.spoken', {
        ...spoken(!!habits),
        value: habits?.steps ?? 0,
        target: targets?.steps ?? 0,
      })}
    />
  );
  const sleepTile = (
    <HabitTile
      icon="moon-outline"
      title={t('client.home.today.sleep.title')}
      value={sleep}
      goal={sleepGoal}
      share={sleepMinutes && targets ? sleepMinutes / targets.sleep_minutes : 0}
      label={t('client.home.today.sleep.spoken', {
        ...spoken(sleepMinutes !== null),
        sleep,
        target: sleepGoal ?? '',
      })}
    />
  );
  const checkIn = hasTrainers && today.checkIns?.checkedIn === false && (weekday >= 5 || weekday === 1);
  const reply = today.checkIns?.newReply ?? null;

  return (
    <View testID="today-card">
      <Section title={t('client.home.today.title')}>
        {active ? <ActiveWorkoutBlock workout={active} userId={userId} onChanged={onChanged} /> : null}

        {today.plan === null ? (
          <Notice>{t('client.home.today.workoutsFailed')}</Notice>
        ) : due.length ? (
          <Group>
            {due.slice(0, MAX_ROWS).map((item, i) => (
              <WorkoutRow
                key={item.plan_item_id}
                item={item}
                done={item.done_on.includes(today.day)}
                inProgress={underway && active?.planItemId === item.plan_item_id}
                main={startIsMain}
                last={i === Math.min(due.length, MAX_ROWS) - 1 && due.length <= MAX_ROWS}
              />
            ))}
            {due.length > MAX_ROWS ? (
              <ListRow
                title={t('client.home.today.seeAll', { count: due.length })}
                compact
                titleTone="secondary"
                onPress={() => router.navigate('/plan')}
                last
              />
            ) : null}
          </Group>
        ) : today.plan.hasPlan ? (
          <EmptyState
            compact
            icon="cafe-outline"
            title={t('client.home.today.rest.title')}
            message={t('client.home.today.rest.text')}
          />
        ) : null}

        <Card style={styles.numbers}>
          {today.nutrition?.target ? <Calories target={today.nutrition.target} eaten={today.nutrition.eaten} /> : null}
          {large ? (
            // Two to a row with larger text, so sleep keeps its "7 h 30 min" and nothing is cut.
            <View style={{ gap: Spacing.gutter }}>
              <View style={styles.tiles}>
                {waterTile}
                {stepsTile}
              </View>
              <View style={styles.tiles}>
                {sleepTile}
                <View style={styles.tile} />
              </View>
            </View>
          ) : (
            <View style={styles.tiles}>
              {waterTile}
              {stepsTile}
              {sleepTile}
            </View>
          )}
          <ErrorText>{waterError}</ErrorText>
        </Card>

        {checkIn || reply ? (
          <Group>
            {checkIn ? (
              <ListRow
                title={t('client.home.today.checkIn.title')}
                titleLines={2}
                subtitle={t('client.home.today.checkIn.text')}
                subtitleLines={2}
                leading={<IconTile icon="clipboard-outline" />}
                onPress={() => router.push('/progress/check-in')}
                last={!reply}
              />
            ) : null}
            {reply ? (
              <ListRow
                title={t('client.home.today.reply.title', {
                  person: reply.trainer_name ? 'named' : 'unknown',
                  name: reply.trainer_name,
                })}
                titleLines={0}
                subtitle={t('client.home.today.reply.text')}
                subtitleLines={2}
                leading={<IconTile icon="chatbubble-ellipses-outline" />}
                onPress={() => router.push('/progress/check-in')}
                last
              />
            ) : null}
          </Group>
        ) : null}

        <View style={styles.shortcuts}>
          <Shortcuts
            items={[
              {
                icon: 'trending-up-outline',
                label: t('client.home.today.shortcut.progress'),
                onPress: () => router.push('/progress'),
              },
              { icon: 'water-outline', label: t('client.home.today.shortcut.habits'), onPress: () => router.push('/habits') },
              {
                icon: 'time-outline',
                label: t('client.home.today.shortcut.history'),
                onPress: () => router.push('/workouts/history'),
              },
            ]}
          />
        </View>
      </Section>
    </View>
  );
}

// A workout on the phone: still going, or finished but not saved yet.
function ActiveWorkoutBlock({
  workout,
  userId,
  onChanged,
}: {
  workout: ActiveWorkout;
  userId: string;
  onChanged: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  if (saved === workout.id) return <Notice tone="success">{t('client.home.today.saved')}</Notice>;
  // Opened and left untouched: nothing to continue.
  if (!isUnderway(workout)) return null;
  const { done, total } = setCounts(workout);

  async function discard() {
    const sure = await confirm(
      t('client.home.today.discard.title'),
      t('client.home.today.discard.body'),
      t('client.home.today.discard.confirm'),
    );
    if (!sure) return;
    await clearActiveWorkout(userId, workout.id);
    onChanged();
  }

  // The same id and finish time as the first try, so it can't be saved twice.
  async function saveNow() {
    setSaving(true);
    setProblem(null);
    try {
      await finishWorkout(finishPayload(workout));
      await clearActiveWorkout(userId, workout.id);
      haptic.success();
      setSaved(workout.id);
      setTimeout(onChanged, 4000);
    } catch (e) {
      setProblem(e instanceof FinishError ? e.message : saveError(e));
    }
    setSaving(false);
  }

  if (!canStillSave(workout)) {
    return (
      <Card style={styles.block}>
        <Text variant="headline">{t('client.home.today.tooOld.title')}</Text>
        <Text variant="callout" tone="secondary">
          {t('client.home.today.tooOld.text', { day: workout.day })}
        </Text>
        <Button
          title={t('client.home.today.discard.confirm')}
          variant="destructive"
          onPress={discard}
          style={styles.blockAction}
          testID="today-discard"
        />
      </Card>
    );
  }

  if (workout.finishedAt !== null) {
    return (
      <Card style={styles.block}>
        <Text variant="headline">{t('client.home.today.unsaved.title')}</Text>
        <Text variant="callout" tone="secondary">
          {t('client.home.today.unsaved.text', { workout: workout.name, sets: done })}
        </Text>
        <Button
          title={t('client.home.today.unsaved.save')}
          onPress={saveNow}
          loading={saving}
          testID="today-save-now"
          style={styles.blockAction}
        />
        <ErrorText>{problem}</ErrorText>
      </Card>
    );
  }

  return (
    <Card
      hero
      footer={
        <Button
          title={t('client.home.today.going.continue')}
          onPress={() => router.push('/workouts/live')}
          testID="today-continue"
        />
      }>
      <Text variant="label" tone="secondary">
        {t('client.home.today.going.label')}
      </Text>
      <Text variant="title" numberOfLines={2} style={{ marginTop: Spacing.two }}>
        {workout.name}
      </Text>
      <Text variant="footnote" tone="secondary" style={[Tabular, { marginTop: Spacing.one }]}>
        {t('client.home.today.going.sets', { done, total })}
      </Text>
    </Card>
  );
}

// The name opens the workout and Start sits beside it, not inside it: a button inside a
// button can't be reached with VoiceOver on iPhone.
function WorkoutRow({
  item,
  done,
  inProgress,
  main,
  last,
}: {
  item: PlanItem;
  done: boolean;
  inProgress: boolean;
  main: boolean;
  last: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  // The trainer's name, or "your trainer" in the sentence when they have none.
  const name = item.trainer_name || item.business_name || '';
  const from = { person: name ? ('named' as const) : ('unknown' as const), name };
  return (
    <View style={[styles.row, pressed && { backgroundColor: Colors.tint }]}>
      <View style={[styles.rowBody, !last && styles.rowLine]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('client.home.today.workoutSpoken', {
            workout: item.workout_name,
            done: done ? 'yes' : 'no',
            ...from,
          })}
          onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: item.plan_item_id } })}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          style={styles.rowName}>
          <Text variant="rowTitle" numberOfLines={1}>
            {item.workout_name}
          </Text>
          <Text variant="footnote" tone="secondary" numberOfLines={2}>
            {t('client.home.today.from', from)}
          </Text>
        </Pressable>
        {inProgress ? (
          <StatusPill tone="neutral" label={t('client.home.today.inProgress')} />
        ) : done ? (
          <StatusPill tone="success" label={t('client.home.today.done')} />
        ) : (
          <Button
            title={t('client.home.today.start')}
            size="small"
            variant={main ? 'primary' : 'secondary'}
            accessibilityLabel={t('client.home.today.startSpoken', { workout: item.workout_name })}
            testID={`today-start-${item.plan_item_id}`}
            onPress={() => router.push({ pathname: '/workouts/live', params: { plan: item.plan_item_id } })}
          />
        )}
      </View>
    </View>
  );
}

// Calories left today against the trainer's plan. Neutral either way: no red, no shaming. The bar
// is in the text colour; the orange ring belongs to Nutrition.
function Calories({ target, eaten }: { target: number; eaten: number }) {
  const left = Math.round(target - eaten);
  const kcal = { state: left >= 0 ? ('left' as const) : ('over' as const), amount: Math.abs(left) };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('client.home.today.kcalSpoken', { ...kcal, target: Math.round(target) })}
      testID="today-kcal"
      onPress={() => router.navigate('/nutrition')}
      style={({ pressed }) => [styles.kcal, pressed && { opacity: 0.6 }]}>
      <View style={styles.kcalTop}>
        <Ionicons name="restaurant-outline" size={16} color={Colors.textSecondary} />
        <Text variant="rowTitle" style={[Tabular, { flex: 1 }]} numberOfLines={2}>
          {t('client.home.today.kcal', kcal)}
        </Text>
        <Text variant="footnote" tone="secondary" style={Tabular}>
          {t('client.home.today.kcalTarget', { target: Math.round(target) })}
        </Text>
      </View>
      <ProgressBar progress={target > 0 ? eaten / target : 0} color={left < 0 ? Colors.warning : undefined} />
    </Pressable>
  );
}

function HabitTile({
  icon,
  title,
  value,
  goal,
  share,
  label,
  children,
}: {
  icon: IconName;
  title: string;
  value: string;
  // Smaller, under the value: "750" over "/ 2 500 ml". Null when the person's goal couldn't be loaded (the tile keeps
  // its height).
  goal: string | null;
  share: number;
  label: string;
  // A button of its own under the tile (the water quick add), outside the tile's button so
  // VoiceOver can reach it.
  children?: ReactNode;
}) {
  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => router.push('/habits')}
        style={({ pressed }) => [styles.tileButton, pressed && { opacity: 0.6 }]}>
        <View style={styles.tileTop}>
          <Ionicons name={icon} size={14} color={Colors.textSecondary} />
          <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }} numberOfLines={2}>
            {title}
          </Text>
        </View>
        {/* The goal goes on its own line, so a narrow tile never breaks a number in two. */}
        <View style={styles.tileNumbers}>
          <Text variant="rowTitle" style={Tabular} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
          {goal ? (
            <Text variant="footnote" tone="secondary" style={Tabular} numberOfLines={2}>
              / {goal}
            </Text>
          ) : null}
        </View>
        <ProgressBar progress={share} />
      </Pressable>
      {children}
    </View>
  );
}

const styles = themed(() => ({
  block: {
    gap: Spacing.two,
  },
  blockAction: {
    marginTop: Spacing.two,
  },
  row: {
    paddingStart: Spacing.gutter,
  },
  rowBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 64,
    paddingVertical: 10,
    paddingEnd: Spacing.gutter,
  },
  rowLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowName: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    justifyContent: 'center',
    minHeight: 44,
  },
  numbers: {
    gap: Spacing.gutter,
  },
  kcal: {
    gap: Spacing.tight,
  },
  kcalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  tiles: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.tight,
  },
  tileButton: {
    gap: Spacing.two,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  // Room for the value and its goal, so the three bars line up.
  tileNumbers: {
    minHeight: 40,
  },
  shortcuts: {
    marginTop: Spacing.two,
  },
}));
