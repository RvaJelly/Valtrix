import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { DaySummary } from '@/components/day-summary';
import {
  Button,
  Card,
  Divider,
  ErrorText,
  Group,
  IconButton,
  Notice,
  Section,
  Skeleton,
  StatStrip,
  Text,
  TextField,
} from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import type { Client } from '@/lib/clients';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import {
  dayKey,
  dayTitle,
  foodName,
  formatKcal,
  formatNumber,
  fromDayKey,
  kcalFromMacros,
  mealName,
  MEALS,
  shiftDay,
  totalsOf,
  type DiaryEntry,
  type Targets,
} from '@/lib/food';
import { unitText, weekdayShort } from '@/lib/format';
import { deletePlan, loadClientDiary, loadPlan, savePlan, type NutritionPlan } from '@/lib/nutrition';
import { parseNumber, trim } from '@/lib/units';

type Draft = {
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  meals: { name: string; food: string }[];
  notes: string;
};

const MAX_MEALS = 12;

// The grams of a day's protein, carbs and fat, each a field of the plan editor.
const MACROS = ['protein', 'carbs', 'fat'] as const;

// What a typed number may hold: digits of any script (lib/units.ts parseNumber reads them).
const NOT_DIGITS = /[^\p{Nd}]/gu;

function draftFrom(plan: NutritionPlan | null): Draft {
  // As a text field holds it: no grouping, in the format locale's digits.
  const text = (n: number | null) => (n === null || n === undefined ? '' : trim(n, 0));
  return {
    kcal: text(plan?.kcal ?? null),
    protein: text(plan?.protein_g ?? null),
    carbs: text(plan?.carbs_g ?? null),
    fat: text(plan?.fat_g ?? null),
    // A new plan starts with the usual meals to fill in, named in the language on screen and saved as they read. A
    // meal saved unnamed ("Meal 2") reads in the language on screen too (storedMealName saves it back as it was).
    meals: plan
      ? plan.meals.map((m) => ({ name: mealName(m.name), food: m.food ?? '' }))
      : MEALS.map((m) => ({ name: m.label, food: '' })),
    notes: plan?.notes ?? '',
  };
}

// Whole numbers, or null when left empty.
function whole(text: string): number | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  const value = /^\p{Nd}+$/u.test(typed) ? parseNumber(typed) : null;
  return value !== null && Number.isInteger(value) ? value : undefined;
}

function targetsOf(plan: NutritionPlan | null | undefined): Targets | null {
  if (!plan || (!plan.kcal && plan.protein_g === null && plan.carbs_g === null && plan.fat_g === null)) return null;
  return { kcal: plan.kcal, protein_g: plan.protein_g, carbs_g: plan.carbs_g, fat_g: plan.fat_g };
}

// A client's nutrition plan (which they see in the Voltrix app) and, once they have
// accepted the invite there, what they logged in their food diary. onUnsavedChange says whether
// the plan editor holds changes that aren't saved yet.
export function ClientNutrition({
  client,
  onUnsavedChange,
}: {
  client: Client;
  onUnsavedChange?: (unsaved: boolean) => void;
}) {
  const [plan, setPlan] = useState<NutritionPlan | null | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraftState] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadPlan(client.id).then(
      (loaded) => {
        if (alive) setPlan(loaded);
      },
      () => {
        if (alive) setLoadFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [client.id, attempt]);

  function setDraft(next: Draft | null) {
    setDraftState(next);
    onUnsavedChange?.(!!next && JSON.stringify(next) !== JSON.stringify(draftFrom(plan ?? null)));
  }

  function edit(next: Partial<Draft>) {
    if (draft) setDraft({ ...draft, ...next });
  }

  function editMeal(index: number, next: Partial<Draft['meals'][number]>) {
    if (draft) setDraft({ ...draft, meals: draft.meals.map((m, i) => (i === index ? { ...m, ...next } : m)) });
  }

  async function save() {
    if (!draft) return;
    const [kcal, protein, carbs, fat] = [draft.kcal, draft.protein, draft.carbs, draft.fat].map(whole);
    if ([kcal, protein, carbs, fat].includes(undefined)) {
      return setError(t('coach.nutrition.plan.wholeNumbers'));
    }
    if (kcal != null && (kcal < KCAL.min || kcal > KCAL.max)) {
      return setError(t('coach.nutrition.plan.kcalRange', KCAL));
    }
    if ((protein ?? 0) > 1000 || (carbs ?? 0) > 2000 || (fat ?? 0) > 1000) {
      return setError(t('coach.nutrition.plan.gramsHigh'));
    }
    const meals = draft.meals
      .map((m, i) => ({
        name: storedMealName(m.name, i + 1).slice(0, 100),
        food: m.food.trim().slice(0, 1000),
      }))
      .filter((m) => m.food);
    const notes = draft.notes.trim().slice(0, 4000) || null;
    if (kcal == null && protein == null && carbs == null && fat == null && !meals.length && !notes) {
      return setError(t('coach.nutrition.plan.nothing'));
    }
    setError(null);
    setSaving(true);
    try {
      const saved = await savePlan(
        client.id,
        { kcal: kcal ?? null, protein_g: protein ?? null, carbs_g: carbs ?? null, fat_g: fat ?? null, meals, notes },
        plan?.id,
      );
      setPlan(saved);
      setDraft(null);
    } catch (e) {
      setError(plainError(e, t('coach.nutrition.plan.saveFailed')));
    }
    setSaving(false);
  }

  async function remove() {
    if (!plan) return;
    const ok = await confirm(
      t('coach.nutrition.plan.removeTitle'),
      t('coach.nutrition.plan.removeBody', { first: client.first_name }),
      t('coach.nutrition.plan.removeConfirm'),
    );
    if (!ok) return;
    try {
      await deletePlan(plan.id);
      setPlan(null);
      setDraft(null);
    } catch (e) {
      setError(plainError(e, t('coach.nutrition.plan.removeFailed')));
    }
  }

  const macroKcal = draft
    ? kcalFromMacros(whole(draft.protein) ?? 0, whole(draft.carbs) ?? 0, whole(draft.fat) ?? 0)
    : 0;
  const draftKcal = draft ? whole(draft.kcal) : null;
  const emptyMeals = draft ? draft.meals.filter((m) => !m.food.trim()).length : 0;
  // How far the grams' calories are from the daily calories typed, under or over; none before any grams are typed.
  const macroDiff = draftKcal ? draftKcal - macroKcal : 0;
  const macroState = !(macroKcal > 0) ? 'none' : Math.abs(macroDiff) < 1 ? 'same' : macroDiff > 0 ? 'under' : 'over';

  return (
    <Section
      title={t('coach.nutrition.plan.title')}
      action={{
        label: t('coach.nutrition.plan.checkFood'),
        onPress: () => router.push('/nutrition/check'),
        accessibilityLabel: t('coach.nutrition.plan.checkFoodSpoken'),
      }}>
      {plan === undefined && !loadFailed ? (
        <Card style={{ gap: Spacing.tight }}>
          <Skeleton width="40%" height={14} />
          <Skeleton width="60%" height={28} />
          <Skeleton width="100%" height={14} />
        </Card>
      ) : null}
      {loadFailed && plan === undefined ? (
        <Notice
          tone="danger"
          action={{
            label: t('coach.records.tryAgain'),
            onPress: () => {
              setLoadFailed(false);
              setAttempt((n) => n + 1);
            },
            testID: 'client-nutrition-retry',
          }}>
          {t('coach.nutrition.plan.loadFailed', { first: client.first_name })}
        </Notice>
      ) : null}

      {draft ? (
        <Card style={{ gap: Spacing.three }}>
          <TextField
            label={t('coach.nutrition.plan.kcalField')}
            value={draft.kcal}
            onChangeText={(text) => edit({ kcal: text.replace(NOT_DIGITS, '') })}
            keyboardType="number-pad"
            placeholder={t('coach.nutrition.plan.kcalExample', { example: trim(2000, 0) })}
            maxLength={5}
          />
          <View style={styles.row}>
            {MACROS.map((key) => (
              <View key={key} style={{ flex: 1 }}>
                <TextField
                  label={t('coach.nutrition.plan.macroField', { macro: key })}
                  value={draft[key]}
                  onChangeText={(text) => edit({ [key]: text.replace(NOT_DIGITS, '') })}
                  keyboardType="number-pad"
                  placeholder={trim(0, 0)}
                  maxLength={4}
                />
              </View>
            ))}
          </View>
          <Text variant="footnote" tone="secondary">
            {t('coach.nutrition.plan.macroSum', {
              state: macroState,
              kcal: Math.round(macroKcal),
              diff: Math.round(Math.abs(macroDiff)),
              carbs: 4,
              fat: 9,
            })}
          </Text>

          <Divider />
          <Text variant="label" tone="secondary" accessibilityRole="header">
            {t('coach.nutrition.plan.meals')}
          </Text>
          {draft.meals.map((meal, i) => (
            <View key={i} style={[styles.mealEditor, i > 0 && styles.mealEditorLine]}>
              <View style={styles.mealEditorTop}>
                <View style={{ flex: 1 }}>
                  <TextField
                    label={t('coach.nutrition.plan.mealField', { n: i + 1 })}
                    value={meal.name}
                    onChangeText={(text) => editMeal(i, { name: text })}
                    placeholder={t('coach.nutrition.plan.mealExample')}
                    maxLength={100}
                  />
                </View>
                <IconButton
                  icon="trash-outline"
                  tone="secondary"
                  label={t('coach.nutrition.plan.removeMeal', {
                    named: meal.name ? 'yes' : 'no',
                    name: meal.name,
                    n: i + 1,
                  })}
                  onPress={() => edit({ meals: draft.meals.filter((_, j) => j !== i) })}
                  // The bin's own room runs into the card's edge, so the field keeps enough for its example.
                  style={{ marginBottom: 4, marginEnd: -Spacing.two }}
                />
              </View>
              <TextField
                label={t('coach.nutrition.plan.whatToEat')}
                value={meal.food}
                onChangeText={(text) => editMeal(i, { food: text })}
                placeholder={t('coach.nutrition.plan.whatToEatExample')}
                multiline
                maxLength={1000}
                style={styles.multiline}
              />
            </View>
          ))}
          {draft.meals.length < MAX_MEALS ? (
            <Button
              title={t('coach.nutrition.plan.addMeal')}
              icon="add"
              variant="ghost"
              size="medium"
              onPress={() => edit({ meals: [...draft.meals, { name: '', food: '' }] })}
              style={{ alignSelf: 'flex-start', marginStart: -Spacing.three }}
            />
          ) : null}

          <Divider />
          <TextField
            label={t('coach.nutrition.plan.notesField')}
            value={draft.notes}
            onChangeText={(text) => edit({ notes: text })}
            placeholder={t('coach.nutrition.plan.notesExample')}
            multiline
            maxLength={4000}
            style={styles.multiline}
          />
          {emptyMeals ? (
            <Text variant="footnote" tone="secondary">
              {t('coach.nutrition.plan.emptyMeals', { count: emptyMeals })}
            </Text>
          ) : null}
          <ErrorText>{error}</ErrorText>
          <View style={{ gap: Spacing.tight }}>
            <Button title={t('coach.nutrition.plan.save')} onPress={save} loading={saving} />
            <Button
              title={t('coach.nutrition.plan.cancel')}
              variant="ghost"
              onPress={() => {
                setDraft(null);
                setError(null);
              }}
              disabled={saving}
            />
            {plan ? (
              <Button
                title={t('coach.nutrition.plan.remove')}
                variant="destructive"
                onPress={remove}
                disabled={saving}
              />
            ) : null}
          </View>
        </Card>
      ) : plan ? (
        <PlanView plan={plan} client={client} onEdit={() => setDraft(draftFrom(plan))} />
      ) : plan === null ? (
        <Card style={{ gap: Spacing.three }}>
          <Text variant="callout" tone="secondary">
            {t('coach.nutrition.plan.intro', { linked: client.user_id ? 'yes' : 'no', first: client.first_name })}
          </Text>
          <Button
            title={t('coach.nutrition.plan.set')}
            icon="add"
            variant="secondary"
            size="medium"
            onPress={() => setDraft(draftFrom(null))}
          />
        </Card>
      ) : null}

      {/* Until the plan is known the ring says nothing about a target. */}
      {client.user_id ? (
        <FoodDiary
          client={client}
          targets={plan === undefined ? undefined : targetsOf(plan)}
          targetsFailed={loadFailed && plan === undefined}
        />
      ) : null}
    </Section>
  );
}

function PlanView({ plan, client, onEdit }: { plan: NutritionPlan; client: Client; onEdit: () => void }) {
  return (
    <Card style={{ gap: Spacing.three }}>
      <View style={{ gap: 2 }}>
        <Text variant="label" tone="secondary">
          {t('coach.nutrition.plan.dailyCalories')}
        </Text>
        <Text variant="stat" style={Tabular}>
          {plan.kcal ? formatKcal(plan.kcal) : t('coach.nutrition.plan.notSet')}
        </Text>
      </View>
      <StatStrip
        items={[
          { value: grams(plan.protein_g), label: t('shared.food.macro.protein') },
          { value: grams(plan.carbs_g), label: t('shared.food.macro.carbs') },
          { value: grams(plan.fat_g), label: t('shared.food.macro.fat') },
        ]}
      />
      {plan.meals.length || plan.notes ? (
        <View>
          {plan.meals.map((m, i) => (
            <View key={i} style={styles.planMeal}>
              <Text variant="rowTitle">{mealName(m.name)}</Text>
              {m.food ? <Text variant="callout">{m.food}</Text> : null}
            </View>
          ))}
          {plan.notes ? (
            <View style={styles.planMeal}>
              <Text variant="rowTitle">{t('coach.nutrition.plan.notes')}</Text>
              <Text variant="callout">{plan.notes}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text variant="footnote" tone="secondary">
        {t('coach.nutrition.plan.seen', { linked: client.user_id ? 'yes' : 'no', first: client.first_name })}
      </Text>
      <Button
        title={t('coach.nutrition.plan.edit')}
        variant="secondary"
        size="medium"
        icon="create-outline"
        onPress={onEdit}
      />
    </Card>
  );
}
function FoodDiary({
  client,
  targets,
  targetsFailed,
}: {
  client: Client;
  targets: Targets | null | undefined;
  // The plan couldn't be loaded: the ring shows a still dash for the target, not a loading line.
  targetsFailed: boolean;
}) {
  // The date on the phone, checked again when the page shows or the app comes back.
  const [today, setToday] = useState(() => dayKey(new Date()));
  // The day picked with the arrows; null is today, whichever day that is.
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const [data, setData] = useState<{ day: string; entries: DiaryEntry[] } | null>(null);
  const [failedDay, setFailedDay] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const check = () => setToday(dayKey(new Date()));
      check();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') check();
      });
      return () => subscription.remove();
    }, []),
  );

  // The shown day and the six before it, for the week strip. Loaded again each time the
  // page shows, so food the client logged since then appears.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadClientDiary(client.id, shiftDay(day, -6), day).then(
        (entries) => {
          if (alive) setData({ day, entries });
        },
        () => {
          if (alive) setFailedDay(day);
        },
      );
      return () => {
        alive = false;
      };
    }, [client.id, day]),
  );

  // Going back to today's date follows today from then on.
  function go(key: string) {
    setPicked(key === today ? null : key);
  }

  const week = Array.from({ length: 7 }, (_, i) => shiftDay(day, i - 6));
  const shown = data?.day === day ? data.entries : null;
  const onDay = (shown ?? []).filter((e) => e.day === day);

  return (
    <View style={{ gap: Spacing.tight, marginTop: Spacing.three }}>
      <Text variant="label" tone="secondary" accessibilityRole="header">
        {t('coach.nutrition.diary.title')}
      </Text>
      <View style={styles.dayNav}>
        <IconButton
          icon="chevron-back"
          variant="tonal"
          label={t('coach.nutrition.diary.dayBefore')}
          onPress={() => go(shiftDay(day, -1))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('coach.nutrition.diary.dayTitle', { which: dayWhich(day, today), day })}
          onPress={() => setPicked(null)}
          style={styles.dayTitle}>
          <Text variant="headline">{dayTitle(day, fromDayKey(today))}</Text>
        </Pressable>
        <IconButton
          icon="chevron-forward"
          variant="tonal"
          label={t('coach.nutrition.diary.dayAfter')}
          onPress={() => go(shiftDay(day, 1))}
        />
      </View>

      {failedDay === day && !shown ? <ErrorText>{t('coach.nutrition.diary.loadFailed')}</ErrorText> : null}
      {!shown && failedDay !== day ? <Skeleton height={56} radius={Radius.large} /> : null}

      {shown ? (
        <>
          <View style={styles.week}>
            {week.map((key) => {
              const kcal = totalsOf(shown.filter((e) => e.day === key)).kcal;
              const logged = shown.some((e) => e.day === key);
              const selected = key === day;
              const weekday = weekdayShort(fromDayKey(key));
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t('coach.nutrition.diary.daySpoken', {
                    which: dayWhich(key, today),
                    day: key,
                    logged: logged ? 'yes' : 'no',
                    kcal: Math.round(kcal),
                  })}
                  onPress={() => go(key)}
                  style={({ pressed }) => [
                    styles.weekDay,
                    pressed && { backgroundColor: Colors.tint },
                    selected && { backgroundColor: Colors.text },
                  ]}>
                  <Text variant="label" tone="secondary" style={selected && { color: Colors.background }}>
                    {weekday}
                  </Text>
                  <Text
                    variant="footnote"
                    style={[styles.weekKcal, selected && { color: Colors.background }]}
                    numberOfLines={1}>
                    {logged ? formatNumber(kcal) : '–'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <DaySummary totals={totalsOf(onDay)} targets={targets} failed={targetsFailed} />
          {onDay.length === 0 ? (
            <Text variant="callout" tone="secondary">
              {t('coach.nutrition.diary.empty', { first: client.first_name })}
            </Text>
          ) : (
            MEALS.map((meal) => {
              const items = onDay.filter((e) => e.meal === meal.key);
              if (!items.length) return null;
              return (
                <Group key={meal.key}>
                  <View style={styles.mealHeader}>
                    <Text variant="headline" style={{ flex: 1 }}>
                      {meal.label}
                    </Text>
                    <Text variant="footnote" tone="secondary" style={Tabular}>
                      {formatKcal(totalsOf(items).kcal)}
                    </Text>
                  </View>
                  {items.map((e) => (
                    <View
                      key={e.id}
                      style={styles.food}
                      accessible
                      accessibilityLabel={t('coach.nutrition.diary.foodSpoken', {
                        name: foodName(e.name),
                        unit: e.unit,
                        amount: tidy(e.amount),
                        kcal: Math.round(e.kcal),
                      })}>
                      <View style={{ flex: 1 }}>
                        <Text variant="rowTitle" numberOfLines={2}>
                          {foodName(e.name)}
                        </Text>
                        <Text variant="footnote" tone="secondary" numberOfLines={2}>
                          {t('coach.nutrition.diary.foodLine', {
                            branded: e.brand ? 'yes' : 'no',
                            brand: e.brand ?? '',
                            unit: e.unit,
                            amount: tidy(e.amount),
                          })}
                        </Text>
                      </View>
                      <Text variant="callout" style={Tabular}>
                        {formatNumber(e.kcal)}
                      </Text>
                    </View>
                  ))}
                </Group>
              );
            })
          )}
        </>
      ) : null}
    </View>
  );
}

// The daily calories a plan may set.
const KCAL = { min: 500, max: 10000 };

// A diary day as the diary messages name it: today, yesterday and tomorrow in words (as dayTitle shows them), any
// other day as its date. Both are day keys.
function dayWhich(key: string, today: string): 'today' | 'yesterday' | 'tomorrow' | 'date' {
  if (key === today) return 'today';
  if (key === shiftDay(today, -1)) return 'yesterday';
  if (key === shiftDay(today, 1)) return 'tomorrow';
  return 'date';
}

// The name a meal left unnamed is saved with: the English "Meal 1", "Meal 2", which every app shows in the reader's
// language (lib/food.ts mealName, design-worldwide 7.7).
function unnamedMeal(n: number): string {
  return `Meal ${n}`; // i18n-ignore: stored in English, shown by mealName()
}

// What a meal's name field saves: the words as typed; "Meal N" for a field left empty, or one the trainer left reading
// as an unnamed meal does in their language (the field shows a stored "Meal N" through mealName, so the trainer never
// reads English in another language, and saving it unchanged keeps the English the client's app translates).
function storedMealName(typed: string, position: number): string {
  const name = typed.trim();
  if (!name) return unnamedMeal(position);
  for (let n = 1; n <= MAX_MEALS; n += 1) if (name === mealName(unnamedMeal(n))) return unnamedMeal(n);
  return name;
}

// Grams of a plan's protein, carbs or fat; a dash when not set.
function grams(value: number | null): string {
  return value === null ? '–' : unitText(value, 'gram');
}

// An amount as the diary keeps it: at most two decimals.
function tidy(amount: number): number {
  return Math.round(amount * 100) / 100;
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end', // a label on two lines leaves the boxes on one line
    gap: Spacing.two,
  },
  multiline: {
    minHeight: 88,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  mealEditor: {
    gap: Spacing.tight,
  },
  mealEditorLine: {
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  mealEditorTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  planMeal: {
    gap: 2,
    paddingVertical: Spacing.tight,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dayTitle: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  weekDay: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
  },
  weekKcal: {
    ...Tabular,
    ...fontOf('textMedium'),
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one,
  },
  food: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.two,
  },
}));
