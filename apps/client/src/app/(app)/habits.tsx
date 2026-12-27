import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Chips } from '@/components/chips';
import { DaySwitcher } from '@/components/day-switcher';
import { HealthConsentSheet } from '@/components/health-consent-sheet';
import { SeenBy, useHasTrainer } from '@/components/seen-by';
import { Sheet } from '@/components/sheet';
import {
  Button,
  Card,
  ErrorText,
  IconTile,
  Notice,
  ProgressBar,
  Section,
  Skeleton,
  Text,
  TextField,
  useDelayed,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { T, t } from '@/i18n';
import { useChatEvents } from '@/lib/chat-live';
import { weekdayLetter } from '@/lib/days';
import { saveError } from '@/lib/errors';
import { signedNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { shiftDay } from '@/lib/food';
import {
  DEFAULT_TARGETS,
  emptyDay,
  HABIT_DAYS_BACK,
  loadHabitDays,
  loadTargets,
  logHabit,
  newer,
  saveTargets,
  TARGET_LIMITS,
  type Habit,
  type HabitDay,
  type HabitTargets,
} from '@/lib/habits';
import type { SavedSteps } from '@/lib/health/days';
import { getHealthConnect } from '@/lib/health/health-connect';
import { isConnected, useHealthPrefs } from '@/lib/health/prefs';
import { ageOf, stepsCard, type StepsCard } from '@/lib/health/state';
import { connectSteps, onStepsSynced, syncSteps, useHealthStatus } from '@/lib/health/sync';
import { Ionicons } from '@/lib/ionicons';
import { serial } from '@/lib/serial';
import { dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import {
  formatSleep,
  formatSteps,
  formatWater,
  parseNumber,
  trim,
  waterStep,
  waterToMl,
  waterUnit,
  waterValue,
  ML_PER_FL_OZ,
  type WeightUnit,
} from '@/lib/units';

// The night's sleep the chips offer, in minutes: 6 h to 9 h by half hours.
const SLEEP_CHIPS = [360, 390, 420, 450, 480, 510, 540] as const;

// The chips' labels, "6 h" and "6 h 30", by the chip's minutes.
function sleepChips(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of SLEEP_CHIPS) {
    const minutes = m % 60;
    out[String(m)] = t('client.progress.habits.sleepChip', { part: minutes ? 'some' : 'none', hours: Math.floor(m / 60), minutes });
  }
  return out;
}

const MAX_STEPS = 200000;

const MAX_SLEEP = 24 * 60;

// The steps one tap on the Steps card adds.
const STEPS_STEP = 1000;

// Water as it is read out ("2.1 litres", "750 millilitres", "25 ounces"): the amount the message reads, and its unit.
function spokenWater(ml: number, unit: WeightUnit): { amount: number; unit: 'oz' | 'ml' | 'l' } {
  if (unit === 'lb') return { amount: Math.round(ml / ML_PER_FL_OZ), unit: 'oz' };
  return ml < 1000 ? { amount: Math.round(ml), unit: 'ml' } : { amount: Math.round(ml / 100) / 10, unit: 'l' };
}

function amountOf(habit: Habit, day: HabitDay) {
  return habit === 'water' ? day.water_ml : habit === 'steps' ? day.steps : (day.sleep_minutes ?? 0);
}

function targetOf(habit: Habit, targets: HabitTargets) {
  return habit === 'water' ? targets.water_ml : habit === 'steps' ? targets.steps : targets.sleep_minutes;
}

// Sleep as it is read out ("7 hours 30 minutes"): the hours and minutes the message reads.
function spokenSleep(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: Math.round(minutes % 60) };
}

// Water, steps and last night's sleep, day by day, against the person's own targets.
export default function Habits() {
  // Who sees what's logged here: the person's trainers, or only them until they have one.
  const trainer = useHasTrainer();
  const { settings } = useSettings();
  const unit = settings.units;
  const [day, setDay] = useState(() => dayKey(new Date()));
  const [days, setDays] = useState<Record<string, HabitDay> | null>(null);
  const [targets, setTargets] = useState<HabitTargets | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<{ open: 'steps' | 'sleep' | 'targets' | null; key: number }>({
    open: null,
    key: 0,
  });
  // Steps from the phone (PLAN H1): Health Connect on this phone, looked at again each time the screen shows; whether
  // this phone counts the steps; the consent sheet; a no on Health Connect's screen.
  const [healthLook, setHealthLook] = useState(0);
  const healthStatus = useHealthStatus(healthLook);
  const healthPrefs = useHealthPrefs();
  const counting = isConnected(healthPrefs);
  const [consent, setConsent] = useState(false);
  const [refused, setRefused] = useState(false);
  const [stepsBusy, setStepsBusy] = useState<'connect' | 'retry' | 'phone' | null>(null);

  // Keeps whichever copy of each day was saved later.
  const merge = useCallback((found: HabitDay[]) => {
    setDays((old) => {
      const next = { ...(old ?? {}) };
      for (const d of found) next[d.day] = newer(next[d.day], d) ?? d;
      return next;
    });
  }, []);

  const load = useMemo(
    () =>
      serial(async (current) => {
        const today = dayKey(new Date());
        const [found, saved] = await Promise.all([
          loadHabitDays(shiftDay(today, -HABIT_DAYS_BACK), shiftDay(today, 1)).catch(() => null),
          loadTargets().catch(() => null),
        ]);
        if (!current()) return;
        if (found) merge(found);
        if (saved) setTargets(saved);
        setError(found && saved ? null : t('client.progress.habits.loadFailed'));
      }),
    [merge],
  );

  // What the screen has of each day's steps, so a sync leaves typed days alone.
  const daysRef = useRef(days);
  useEffect(() => {
    daysRef.current = days;
  }, [days]);
  const savedSteps = useCallback(() => {
    const out: Record<string, SavedSteps> = {};
    for (const d of Object.values(daysRef.current ?? {})) out[d.day] = d;
    return out;
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      setHealthLook((n) => n + 1);
      syncSteps('focus', { saved: savedSteps() }).catch(() => {});
    }, [load, savedSteps]),
  );

  // The days a sync saved show at once, whichever screen started it.
  useEffect(() => onStepsSynced(merge), [merge]);

  useChatEvents((event) => {
    if (event.type === 'reconnected') load();
  });

  async function refresh() {
    setRefreshing(true);
    await Promise.all([load(true), counting ? syncSteps('pull', { saved: savedSteps() }).catch(() => false) : null]);
    setRefreshing(false);
  }

  // "Count my steps automatically" (or "Get Health Connect" first), "Agree and continue", "Try again" and "Use my
  // phone's count".
  function startCounting() {
    setRefused(false);
    if (healthStatus === 'available') setConsent(true);
    else getHealthConnect();
  }

  async function agree() {
    setStepsBusy('connect');
    const allowed = await connectSteps().catch(() => false);
    setStepsBusy(null);
    setConsent(false);
    setRefused(!allowed);
  }

  async function readAgain(which: 'retry' | 'phone') {
    setStepsBusy(which);
    await syncSteps(which, { saved: savedSteps(), force: which === 'phone' ? [day] : [] }).catch(() => false);
    setStepsBusy(null);
  }

  const goals = targets ?? DEFAULT_TARGETS;

  // Two quick taps both count: the adding happens on the server. Gives the message when it
  // didn't save, for the sheet it came from to show. Reaching the day's target answers with a
  // success buzz on a phone.
  async function log(habit: Habit, amount: number, add = true): Promise<string | null> {
    setProblem(null);
    const before = amountOf(habit, days?.[day] ?? emptyDay(day));
    try {
      const saved = await logHabit(day, habit, amount, add);
      merge([saved]);
      const target = targetOf(habit, goals);
      if (before < target && amountOf(habit, saved) >= target) haptic.success();
      return null;
    } catch (e) {
      return saveError(e);
    }
  }

  async function quickAdd(habit: Habit, amount: number) {
    const failed = await log(habit, amount);
    if (failed) setProblem(failed);
  }

  function open(which: 'steps' | 'sleep' | 'targets') {
    setSheet((s) => ({ open: which, key: s.key + 1 }));
  }

  function close() {
    setSheet((s) => ({ ...s, open: null }));
  }

  const loaded = days !== null && targets !== null;
  const current = days?.[day] ?? emptyDay(day);
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(day, i - 6)).map((d) => days?.[d] ?? emptyDay(d));
  const step = waterStep(unit);
  const wUnit = waterUnit(unit);
  const water = { amount: waterValue(current.water_ml, unit), target: waterValue(goals.water_ml, unit), unit: wUnit };
  const stepWater = waterValue(step, unit);
  const card = stepsCard({
    status: healthStatus,
    connected: counting,
    problem: healthPrefs?.lastError ?? null,
    day: days?.[day],
  });
  const steps = captionOf(card, healthPrefs?.lastSyncAt ?? null, current.steps, goals.steps);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}>
      {error ? (
        <Notice tone="danger" action={{ label: t('client.progress.tryAgain'), onPress: refresh, loading: refreshing }}>
          {error}
        </Notice>
      ) : null}
      <DaySwitcher
        day={day}
        onChange={(d) => {
          setDay(d);
          setProblem(null);
        }}
        daysBack={HABIT_DAYS_BACK}
        testIDPrefix="habit-day"
      />
      <ErrorText>{problem}</ErrorText>
      {/* The cards wait for both: no "0 / 2 500 ml" or goals that aren't the person's own. */}
      {!loaded ? (
        error ? null : (
          <Loading />
        )
      ) : (
        <>
          <HabitCard
            icon="water-outline"
            title={t('client.progress.habits.water')}
            value={<T k="client.progress.habits.waterValue" args={water} tags={{ goal: Goal }} />}
            share={current.water_ml / goals.water_ml}
            label={t('client.progress.habits.waterLabel', water)}>
            <View style={styles.buttons}>
              <SmallButton
                title={t('client.progress.habits.waterChange', { change: signedNumber(stepWater, 0, 'always'), unit: wUnit })}
                label={t('client.progress.habits.waterChangeSpoken', { action: 'add', amount: stepWater, unit: wUnit })}
                onPress={() => quickAdd('water', step)}
                testID="water-add-small"
              />
              <SmallButton
                title={t('client.progress.habits.waterChange', {
                  change: signedNumber(waterValue(step * 2, unit), 0, 'always'),
                  unit: wUnit,
                })}
                label={t('client.progress.habits.waterChangeSpoken', {
                  action: 'add',
                  amount: waterValue(step * 2, unit),
                  unit: wUnit,
                })}
                onPress={() => quickAdd('water', step * 2)}
                testID="water-add-large"
              />
              <SmallButton
                title={t('client.progress.habits.waterChange', { change: signedNumber(-stepWater, 0, 'always'), unit: wUnit })}
                label={t('client.progress.habits.waterChangeSpoken', { action: 'takeOff', amount: stepWater, unit: wUnit })}
                onPress={() => quickAdd('water', -step)}
                disabled={current.water_ml <= 0}
                testID="water-take-off"
              />
            </View>
          </HabitCard>

          <HabitCard
            icon="footsteps-outline"
            title={t('client.progress.habits.steps')}
            subtitle={steps?.caption}
            value={
              <T k="client.progress.habits.stepsValue" args={{ steps: current.steps, target: goals.steps }} tags={{ goal: Goal }} />
            }
            share={current.steps / goals.steps}
            label={steps?.label ?? t('client.progress.habits.stepsLabel', { steps: current.steps, target: goals.steps })}>
            {card === 'offer' || card === 'install' ? (
              <View style={{ gap: Spacing.tight }}>
                <Button
                  title={t(card === 'offer' ? 'client.health.card.connect' : 'client.health.card.getHealthConnect')}
                  size="small"
                  onPress={startCounting}
                  testID="steps-connect"
                />
                <Text variant="footnote" tone="secondary">
                  {t(
                    refused
                      ? 'client.health.card.refused'
                      : card === 'offer'
                        ? 'client.health.card.connectNote'
                        : 'client.health.card.getHealthConnectNote',
                  )}
                </Text>
              </View>
            ) : null}
            {card === 'none' || card === 'offer' || card === 'install' ? (
              <View style={styles.buttons}>
                <SmallButton
                  title={signedNumber(STEPS_STEP, 0, 'always')}
                  label={t('client.progress.habits.addSteps', { steps: STEPS_STEP })}
                  onPress={() => quickAdd('steps', STEPS_STEP)}
                />
                <SmallButton title={t('client.progress.habits.setSteps')} onPress={() => open('steps')} testID="set-steps" />
              </View>
            ) : (
              <View style={styles.buttons}>
                {card === 'gone' ? (
                  <Button
                    title={t('client.health.card.getHealthConnect')}
                    variant="secondary"
                    size="small"
                    onPress={getHealthConnect}
                    testID="steps-get-health-connect"
                    style={styles.smallButton}
                  />
                ) : null}
                {card === 'failed' ? (
                  <Button
                    title={t('client.health.card.tryAgain')}
                    variant="secondary"
                    size="small"
                    onPress={() => readAgain('retry')}
                    loading={stepsBusy === 'retry'}
                    testID="steps-retry"
                    style={styles.smallButton}
                  />
                ) : null}
                {card === 'typed' ? (
                  <Button
                    title={t('client.health.card.usePhone')}
                    variant="secondary"
                    size="small"
                    onPress={() => readAgain('phone')}
                    loading={stepsBusy === 'phone'}
                    testID="steps-use-phone"
                    style={styles.smallButton}
                  />
                ) : null}
                <SmallButton
                  title={t('client.health.card.correct', { day: day === dayKey(new Date()) ? 'today' : 'earlier' })}
                  onPress={() => open('steps')}
                  testID="steps-correct"
                />
              </View>
            )}
          </HabitCard>

          <HabitCard
            icon="moon-outline"
            title={t('client.progress.habits.sleep')}
            subtitle={t('client.progress.habits.lastNight')}
            value={
              <T
                k="client.progress.habits.sleepValue"
                args={{ sleep: formatSleep(current.sleep_minutes), target: formatSleep(goals.sleep_minutes) }}
                tags={{ goal: Goal }}
              />
            }
            share={(current.sleep_minutes ?? 0) / goals.sleep_minutes}
            label={t('client.progress.habits.sleepLabel', {
              logged: current.sleep_minutes === null ? 'no' : 'yes',
              ...spokenSleep(current.sleep_minutes ?? 0),
            })}>
            <View style={styles.buttons}>
              <SmallButton title={t('client.progress.habits.setSleep')} onPress={() => open('sleep')} testID="set-sleep" />
            </View>
          </HabitCard>

          <Section title={t('client.progress.habits.lastWeek', { days: 7 })}>
            <Card style={{ gap: Spacing.four }}>
              <WeekBars
                title={t('client.progress.habits.water')}
                days={week}
                chosen={day}
                value={(d) => d.water_ml}
                target={goals.water_ml}
                average={(avg) => formatWater(avg, unit)}
                spoken={(met, avg) =>
                  avg === null
                    ? t('client.progress.habits.weekNone', { habit: 'water', met, days: 7 })
                    : t('client.progress.habits.weekWater', { met, days: 7, ...spokenWater(avg, unit) })
                }
              />
              <WeekBars
                title={t('client.progress.habits.steps')}
                days={week}
                chosen={day}
                value={(d) => d.steps}
                target={goals.steps}
                average={(avg) => formatSteps(Math.round(avg / 100) * 100)}
                spoken={(met, avg) =>
                  avg === null
                    ? t('client.progress.habits.weekNone', { habit: 'steps', met, days: 7 })
                    : t('client.progress.habits.weekSteps', { met, days: 7, steps: Math.round(avg / 100) * 100 })
                }
              />
              <WeekBars
                title={t('client.progress.habits.sleep')}
                days={week}
                chosen={day}
                value={(d) => d.sleep_minutes}
                target={goals.sleep_minutes}
                average={(avg) => formatSleep(Math.round(avg / 10) * 10)}
                spoken={(met, avg) =>
                  avg === null
                    ? t('client.progress.habits.weekNone', { habit: 'sleep', met, days: 7 })
                    : t('client.progress.habits.weekSleep', { met, days: 7, ...spokenSleep(Math.round(avg / 10) * 10) })
                }
              />
            </Card>
          </Section>
        </>
      )}

      {/* Not before the person's own targets are known: the form would start from the defaults and save them. */}
      <Button
        title={t('client.progress.habits.targets')}
        variant="secondary"
        icon="options-outline"
        onPress={() => open('targets')}
        disabled={!targets}
        testID="habit-targets"
      />
      <SeenBy trainer={trainer} />

      <Sheet visible={sheet.open === 'steps'} onClose={close} title={t('client.progress.habits.setSteps')}>
        <StepsForm
          key={sheet.key}
          steps={current.steps}
          onSave={async (n) => {
            const failed = await log('steps', n, false);
            if (!failed) close();
            return failed;
          }}
        />
      </Sheet>
      <Sheet visible={sheet.open === 'sleep'} onClose={close} title={t('client.progress.habits.sleepTitle')}>
        <SleepForm
          key={sheet.key}
          minutes={current.sleep_minutes}
          onSave={async (n) => {
            const failed = await log('sleep', n, false);
            if (!failed) close();
            return failed;
          }}
        />
      </Sheet>
      <HealthConsentSheet
        visible={consent}
        busy={stepsBusy === 'connect'}
        onAgree={agree}
        onClose={() => setConsent(false)}
      />
      <Sheet visible={sheet.open === 'targets'} onClose={close} title={t('client.progress.habits.targets')}>
        <TargetsForm
          key={sheet.key}
          targets={goals}
          unit={unit}
          onSaved={(saved) => {
            setTargets(saved);
            close();
          }}
        />
      </Sheet>
    </ScrollView>
  );
}

// The line under the Steps card's title while the phone counts the steps (PLAN H1, decision 6), and what a screen
// reader says for the card then: one message each, the steps and the target as numbers. Null otherwise.
function captionOf(
  card: StepsCard,
  lastSyncAt: string | null,
  steps: number,
  target: number,
): { caption: string; label: string } | null {
  if (card === 'typed') {
    return { caption: t('client.health.card.setByYou'), label: t('client.health.card.labelSetByYou', { steps, target }) };
  }
  if (card === 'phone') {
    return lastSyncAt
      ? {
          caption: t('client.health.card.fromPhone', { age: ageOf(lastSyncAt), when: lastSyncAt }),
          label: t('client.health.card.labelPhone', { age: ageOf(lastSyncAt), when: lastSyncAt, steps, target }),
        }
      : { caption: t('client.health.card.notSynced'), label: t('client.health.card.labelNotSynced', { steps, target }) };
  }
  if (card === 'failed' || card === 'gone') {
    return lastSyncAt
      ? {
          caption: t('client.health.card.failed', { age: ageOf(lastSyncAt), when: lastSyncAt }),
          label: t('client.health.card.labelFailed', { age: ageOf(lastSyncAt), when: lastSyncAt, steps, target }),
        }
      : {
          caption: t('client.health.card.failedNever'),
          label: t('client.health.card.labelFailedNever', { steps, target }),
        };
  }
  return null;
}

function HabitCard({
  icon,
  title,
  subtitle,
  value,
  share,
  label,
  children,
}: {
  icon: 'water-outline' | 'footsteps-outline' | 'moon-outline';
  title: string;
  subtitle?: string;
  value: ReactNode;
  share: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <Card style={{ gap: Spacing.gutter }}>
      <View style={{ gap: Spacing.tight }} accessible accessibilityLabel={label}>
        <View style={styles.cardTop}>
          <IconTile icon={icon} color={Colors.text} />
          <View style={{ flex: 1 }}>
            <Text variant="headline">{title}</Text>
            {subtitle ? (
              <Text variant="footnote" tone="secondary">
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        <Text variant="stat" style={Tabular} maxFontSizeMultiplier={1.3}>
          {value}
        </Text>
        <ProgressBar progress={share} />
      </View>
      {children}
    </Card>
  );
}

// "750 / 2 500 ml": the amount large, the target (the message's <goal> part) quieter beside it.
function Goal(chunk: ReactNode) {
  return (
    <Text variant="callout" tone="secondary" style={[Tabular, { ...fontOf('textMedium') }]}>
      {chunk}
    </Text>
  );
}

function SmallButton({
  title,
  label,
  onPress,
  disabled,
  testID,
}: {
  title: string;
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Button
      title={title}
      variant="secondary"
      size="small"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={styles.smallButton}
    />
  );
}

// Placeholders shaped like the three habit cards, after a short wait so fast loads show nothing.
function Loading() {
  const shown = useDelayed();
  if (!shown) return null;
  return (
    <View accessible accessibilityLabel={t('shared.blocks.loading')} testID="loading" style={{ gap: Spacing.three }}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={168} radius={Radius.large} />
      ))}
    </View>
  );
}

function WeekBars({
  title,
  days,
  chosen,
  value,
  target,
  average,
  spoken,
}: {
  title: string;
  days: HabitDay[];
  chosen: string;
  value: (day: HabitDay) => number | null;
  target: number;
  average: (avg: number) => string;
  spoken: (met: number, avg: number | null) => string;
}) {
  // The average of the days with something logged.
  const logged = days.map(value).filter((v): v is number => v !== null && v > 0);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
  const met = days.filter((d) => (value(d) ?? 0) >= target).length;
  return (
    <View style={{ gap: Spacing.two }} accessible accessibilityLabel={spoken(met, avg)}>
      <View style={styles.weekTop}>
        <Text variant="rowTitle">{title}</Text>
        <Text variant="footnote" tone="secondary" style={Tabular}>
          {avg === null ? t('client.progress.habits.nothingLogged') : t('client.progress.habits.average', { amount: average(avg) })}
        </Text>
      </View>
      <View style={styles.bars} importantForAccessibility="no-hide-descendants">
        {days.map((d) => {
          const v = value(d) ?? 0;
          const share = target > 0 ? Math.min(1, Math.max(0, v / target)) : 0;
          const hit = v >= target;
          const height = `${Math.round(share * 100)}%` as const;
          return (
            <View key={d.day} style={styles.barColumn}>
              <View style={styles.check}>
                {hit ? <Ionicons name="checkmark" size={14} color={Colors.success} /> : null}
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height }]} />
              </View>
              <Text
                variant="footnote"
                tone={d.day === chosen ? 'primary' : 'tertiary'}
                style={d.day === chosen && { ...fontOf('textSemi') }}>
                {weekdayLetter(d.day)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// onSave gives the message when it didn't save.
function StepsForm({ steps, onSave }: { steps: number; onSave: (n: number) => Promise<string | null> }) {
  const [text, setText] = useState(steps > 0 ? String(steps) : '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    const n = parseNumber(text);
    if (n === null || n < 0 || n > MAX_STEPS) {
      return setProblem(t('client.progress.habits.stepsRange', { min: 0, max: MAX_STEPS }));
    }
    setProblem(null);
    setBusy(true);
    setProblem(await onSave(Math.round(n)));
    setBusy(false);
  }

  return (
    <>
      <TextField
        label={t('client.progress.habits.steps')}
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        placeholder={trim(8000)}
        onSubmitEditing={save}
      />
      <ErrorText>{problem}</ErrorText>
      <Button title={t('client.progress.habits.save')} onPress={save} loading={busy} />
    </>
  );
}

function SleepForm({ minutes, onSave }: { minutes: number | null; onSave: (n: number) => Promise<string | null> }) {
  const [hours, setHours] = useState(minutes === null ? '' : String(Math.floor(minutes / 60)));
  const [mins, setMins] = useState(minutes === null ? '' : String(minutes % 60));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const h = parseNumber(hours);
  const m = parseNumber(mins || '0');
  const total = h === null || m === null ? null : Math.round(h * 60 + m);
  const chips = sleepChips();
  const chip = total !== null && String(total) in chips ? String(total) : null;

  async function save() {
    if (h === null || m === null || h < 0 || m < 0 || m >= 60 || total === null || total > MAX_SLEEP) {
      return setProblem(t('client.progress.habits.sleepRange', { low: 0, hours: 24, minutes: 59 }));
    }
    setProblem(null);
    setBusy(true);
    setProblem(await onSave(total));
    setBusy(false);
  }

  return (
    <>
      <Chips
        options={chips}
        value={chip}
        wrap
        onChange={(c) => {
          if (!c) return;
          const n = Number(c);
          setHours(String(Math.floor(n / 60)));
          setMins(String(n % 60));
        }}
      />
      <View style={styles.fields}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('client.progress.habits.hours')}
            value={hours}
            onChangeText={setHours}
            keyboardType="number-pad"
            placeholder={trim(7)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('client.progress.habits.minutes')}
            value={mins}
            onChangeText={setMins}
            keyboardType="number-pad"
            placeholder={trim(30)}
          />
        </View>
      </View>
      <ErrorText>{problem}</ErrorText>
      <Button title={t('client.progress.habits.save')} onPress={save} loading={busy} />
    </>
  );
}

function TargetsForm({
  targets,
  unit,
  onSaved,
}: {
  targets: HabitTargets;
  unit: WeightUnit;
  onSaved: (targets: HabitTargets) => void;
}) {
  const start = {
    water: String(waterValue(targets.water_ml, unit)),
    steps: String(targets.steps),
    sleep: trim(targets.sleep_minutes / 60),
  };
  const [water, setWater] = useState(start.water);
  const [steps, setSteps] = useState(start.steps);
  const [sleep, setSleep] = useState(start.sleep);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wUnit = waterUnit(unit);

  async function save() {
    setProblem(null);
    const limits = TARGET_LIMITS;
    // A value left as it was keeps its exact amount.
    const w = water.trim() === start.water ? targets.water_ml : waterToMl(parseNumber(water) ?? NaN, unit);
    if (!(w >= limits.water.min && w <= limits.water.max)) {
      const factor = unit === 'lb' ? 1 / ML_PER_FL_OZ : 1;
      return setProblem(t('client.progress.habits.waterTargetRange', { ...inwards(limits.water, factor), unit: wUnit }));
    }
    const s = parseNumber(steps) ?? NaN;
    if (!(s >= limits.steps.min && s <= limits.steps.max)) {
      return setProblem(t('client.progress.habits.stepsTargetRange', inwards(limits.steps, 1)));
    }
    const hoursTyped = parseNumber(sleep) ?? NaN;
    const minutes = sleep.trim() === start.sleep ? targets.sleep_minutes : Math.round(hoursTyped * 60);
    if (!(minutes >= limits.sleep.min && minutes <= limits.sleep.max)) {
      return setProblem(t('client.progress.habits.sleepTargetRange', inwards(limits.sleep, 1 / 60)));
    }
    const next = { water_ml: w, steps: Math.round(s), sleep_minutes: minutes };
    setBusy(true);
    try {
      await saveTargets(next);
      onSaved(next);
    } catch (e) {
      setProblem(saveError(e));
      setBusy(false);
    }
  }

  return (
    <>
      <TextField
        label={t('client.progress.habits.waterTarget', { unit: wUnit })}
        value={water}
        onChangeText={setWater}
        keyboardType="number-pad"
      />
      <TextField
        label={t('client.progress.habits.stepsTarget')}
        value={steps}
        onChangeText={setSteps}
        keyboardType="number-pad"
      />
      <TextField
        label={t('client.progress.habits.sleepTarget')}
        value={sleep}
        onChangeText={setSleep}
        keyboardType="decimal-pad"
      />
      <ErrorText>{problem}</ErrorText>
      <Button title={t('client.progress.habits.save')} onPress={save} loading={busy} />
    </>
  );
}

// A target's limits in the units the form shows, rounded inwards so both ends are allowed (as rangeLabel rounds them).
function inwards(limits: { min: number; max: number }, factor: number): { min: number; max: number } {
  // The small nudge keeps floating point noise (78.69999…) from rounding the wrong way.
  return { min: Math.ceil(limits.min * factor - 1e-9), max: Math.floor(limits.max * factor + 1e-9) };
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.gutter,
    paddingBottom: Spacing.hero,
    gap: Spacing.three,
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  smallButton: {
    flexGrow: 1,
    minWidth: 88,
  },
  weekTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  bars: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  check: {
    height: 14,
  },
  barTrack: {
    width: '100%',
    maxWidth: 24,
    height: 64,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: Colors.track,
  },
  barFill: {
    width: '100%',
    backgroundColor: Colors.text,
  },
  fields: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
}));
