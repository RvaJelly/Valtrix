import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DaySummary } from '@/components/day-summary';
import { FoodSheet } from '@/components/food-sheet';
import { Sheet } from '@/components/sheet';
import {
  Button,
  EmptyState,
  Group,
  IconButton,
  IconTile,
  ListRow,
  Notice,
  PageHeader,
  Skeleton,
  SkeletonRows,
  Text,
  useDelayed,
  type IconName,
} from '@/components/ui';
import { Colors, fontOf, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import {
  dayKey,
  dayTitle,
  foodFromEntry,
  foodName,
  formatKcal,
  fromDayKey,
  mealName,
  MEALS,
  shiftDay,
  totalsOf,
  type DiaryEntry,
  type Meal,
  type Targets,
} from '@/lib/food';
import { longDate } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import { changeAmount, hasTrainer, loadDay, loadPlans, removeFromDiary, type NutritionPlan } from '@/lib/nutrition';
import { whoIs } from '@/lib/stand-ins';

type AddOption = 'scan' | 'search' | 'recent' | 'custom';

const ADD_OPTIONS: { key: AddOption; label: Key; detail: Key; icon: IconName }[] = [
  { key: 'scan', label: 'client.food.add.scan', detail: 'client.food.add.scanDetail', icon: 'barcode-outline' },
  { key: 'search', label: 'client.food.add.search', detail: 'client.food.add.searchDetail', icon: 'search-outline' },
  { key: 'recent', label: 'client.food.add.recent', detail: 'client.food.add.recentDetail', icon: 'time-outline' },
  { key: 'custom', label: 'client.food.add.custom', detail: 'client.food.add.customDetail', icon: 'create-outline' },
];

// A diary day as the title's spoken words name it (they are read only on a day other than today, where a tap goes
// back to today): yesterday and tomorrow in words, as dayTitle shows them, any other day as its date.
function dayWhich(key: string, today: string): 'yesterday' | 'tomorrow' | 'date' {
  if (key === shiftDay(today, -1)) return 'yesterday';
  if (key === shiftDay(today, 1)) return 'tomorrow';
  return 'date';
}

// An amount as the diary keeps it: at most two decimals.
function tidy(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function targetsOf(plan: NutritionPlan | undefined): Targets | null {
  if (!plan || (!plan.kcal && !plan.protein_g && !plan.carbs_g && !plan.fat_g)) return null;
  return { kcal: plan.kcal, protein_g: plan.protein_g, carbs_g: plan.carbs_g, fat_g: plan.fat_g };
}

// The food diary: what the client ate each day against their trainer's targets.
export default function Nutrition() {
  // The date on the phone. It moves on at midnight and when the app comes back the next day.
  const [today, setToday] = useState(() => dayKey(new Date()));
  // The day picked with the arrows; null is today, whichever day that is.
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  // Foods by day, so a slow answer for one day can't take the place of another.
  const [diaries, setDiaries] = useState<Record<string, DiaryEntry[]>>({});
  const [failedDay, setFailedDay] = useState<string | null>(null);
  // Null until loaded: until then the trainer's targets aren't known (never "Not set yet").
  const [plans, setPlans] = useState<NutritionPlan[] | null>(null);
  const [plansFailed, setPlansFailed] = useState(false);
  const [retryingPlans, setRetryingPlans] = useState(false);
  const [trainer, setTrainer] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // The newest request for each day; older answers for that day are out of date.
  const requests = useRef({ count: 0, latest: new Map<string, number>() });
  // The meal stays set while the sheet slides away, so its title doesn't change.
  const [adding, setAdding] = useState<{ meal: Meal; open: boolean; next?: AddOption } | null>(null);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  // Plans start folded, so logging food stays near the top.
  const [openPlans, setOpenPlans] = useState<string[]>([]);
  const showSkeleton = useDelayed(300);

  const loadDiary = useCallback(async (key: string) => {
    const r = requests.current;
    const ask = ++r.count;
    r.latest.set(key, ask);
    try {
      const entries = await loadDay(key);
      if (r.latest.get(key) !== ask) return;
      setDiaries((d) => ({ ...d, [key]: entries }));
      setFailedDay((f) => (f === key ? null : f));
    } catch {
      if (r.latest.get(key) === ask) setFailedDay(key);
    }
  }, []);

  const loadMore = useCallback(async () => {
    const [loaded, linked] = await Promise.all([loadPlans().catch(() => null), hasTrainer().catch(() => false)]);
    // A failed load keeps the plans shown.
    if (loaded) setPlans(loaded);
    setPlansFailed(!loaded);
    setTrainer(linked);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDiary(day);
    }, [loadDiary, day]),
  );

  useFocusEffect(
    useCallback(() => {
      loadMore();
    }, [loadMore]),
  );

  // Tabs stay open in the background, so check the date while this one shows and
  // whenever the app comes back.
  useFocusEffect(
    useCallback(() => {
      const check = () => setToday(dayKey(new Date()));
      check();
      const timer = setInterval(check, 60000);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') check();
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, []),
  );

  async function refresh() {
    setRefreshing(true);
    await Promise.all([loadDiary(day), loadMore()]);
    setRefreshing(false);
  }

  async function retry() {
    setRetrying(true);
    await loadDiary(day);
    setRetrying(false);
  }

  async function retryPlans() {
    setRetryingPlans(true);
    await loadMore();
    setRetryingPlans(false);
  }

  // Going back to today's date follows today from then on.
  function go(key: string) {
    setPicked(key === today ? null : key);
  }

  const entries = diaries[day] ?? null;
  const failed = failedDay === day;
  const targets = plans ? targetsOf(plans.find((p) => targetsOf(p))) : undefined;
  const title = dayTitle(day, fromDayKey(today));

  function openAdd(option: AddOption, meal: Meal) {
    const params = { meal, day };
    if (option === 'scan') router.push({ pathname: '/nutrition/scan', params });
    else if (option === 'custom') router.push({ pathname: '/nutrition/custom', params });
    else router.push({ pathname: '/nutrition/search', params: { ...params, mode: option } });
  }

  function addWith(option: AddOption) {
    const meal = adding?.meal ?? 'snacks';
    // In a browser a closing sheet keeps hold of the keyboard focus until it has slid away,
    // which would take it from the next screen's text box. So open that screen afterwards.
    if (Platform.OS === 'web') return setAdding({ meal, open: false, next: option });
    setAdding({ meal, open: false });
    openAdd(option, meal);
  }

  async function saveAmount(entry: DiaryEntry, amount: number) {
    const updated = await changeAmount(entry, amount);
    setDiaries((d) => ({ ...d, [entry.day]: (d[entry.day] ?? []).map((e) => (e.id === updated.id ? updated : e)) }));
    setEditing(null);
  }

  async function remove(entry: DiaryEntry) {
    await removeFromDiary(entry.id);
    setDiaries((d) => ({ ...d, [entry.day]: (d[entry.day] ?? []).filter((e) => e.id !== entry.id) }));
    setEditing(null);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />
        }>
        <View style={{ gap: Spacing.two }}>
          <PageHeader
            eyebrow={longDate(fromDayKey(day), fromDayKey(today))}
            title={title}
            onTitlePress={day === today ? undefined : () => setPicked(null)}
            titleAccessibilityLabel={
              day === today
                ? undefined
                : t('client.food.diary.goToToday', { which: dayWhich(day, today), day: fromDayKey(day) })
            }
            actions={
              <>
                <IconButton
                  variant="tonal"
                  icon="chevron-back"
                  label={t('client.food.diary.dayBefore')}
                  onPress={() => go(shiftDay(day, -1))}
                  testID="food-day-prev"
                />
                <IconButton
                  variant="tonal"
                  icon="chevron-forward"
                  label={t('client.food.diary.dayAfter')}
                  onPress={() => go(shiftDay(day, 1))}
                  testID="food-day-next"
                  style={{ marginEnd: Spacing.two }} // filled circles sit on the edge, not past it
                />
              </>
            }
          />
          {day !== today ? (
            <Button
              title={t('client.food.diary.backToToday')}
              variant="ghost"
              size="small"
              onPress={() => setPicked(null)}
              style={{ alignSelf: 'flex-start', marginStart: -14 }}
            />
          ) : null}
        </View>

        {/* A web page can't be pulled down to refresh, so there's always a button. */}
        {failed && entries ? (
          <Notice tone="danger" action={{ label: t('client.food.tryAgain'), onPress: retry, loading: retrying }}>
            {t('client.food.diary.refreshFailed')}
          </Notice>
        ) : null}
        {plansFailed && !plans ? (
          <Notice
            tone="danger"
            action={{
              label: t('client.food.tryAgain'),
              onPress: retryPlans,
              loading: retryingPlans,
              testID: 'nutrition-plans-retry',
            }}>
            {t('client.food.diary.targetsFailed')}
          </Notice>
        ) : null}
        {entries ? (
          <DaySummary totals={totalsOf(entries)} targets={targets} failed={plansFailed && !plans} />
        ) : failed ? (
          <EmptyState
            icon="cloud-offline-outline"
            title={t('client.food.diary.loadFailed')}
            message={t('client.food.diary.loadFailedHint')}
            action={<Button title={t('client.food.tryAgain')} variant="secondary" onPress={retry} loading={retrying} />}
          />
        ) : showSkeleton ? (
          <Skeleton height={260} radius={Radius.large} />
        ) : (
          <View style={{ height: 260 }} />
        )}

        {/* The first time, a trainer's plan is kept a place (most people with targets have one), so the food below
            doesn't move down when it comes; with no plan the place closes once. */}
        {!plans && !plansFailed ? (
          <View style={{ minHeight: 64 }} testID="nutrition-plan-loading">
            {showSkeleton ? <SkeletonRows count={1} icon /> : null}
          </View>
        ) : null}
        {(plans ?? []).map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            open={openPlans.includes(plan.id)}
            onToggle={() =>
              setOpenPlans((ids) => (ids.includes(plan.id) ? ids.filter((id) => id !== plan.id) : [...ids, plan.id]))
            }
          />
        ))}

        {entries
          ? MEALS.map((meal) => (
              <MealCard
                key={meal.key}
                meal={meal.key}
                label={meal.label}
                entries={entries.filter((e) => e.meal === meal.key)}
                onAdd={() => setAdding({ meal: meal.key, open: true })}
                onEdit={setEditing}
              />
            ))
          : null}

        {entries && trainer ? (
          <View style={styles.note}>
            <Ionicons name="eye-outline" size={14} color={Colors.textTertiary} />
            <Text variant="footnote" tone="tertiary">
              {t('client.food.diary.trainerSees')}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <Sheet
        visible={!!adding?.open}
        onClose={() => setAdding((a) => a && { ...a, open: false })}
        onClosed={() => {
          if (adding?.next) openAdd(adding.next, adding.meal);
          setAdding(null);
        }}
        title={t('client.food.add.title', { meal: adding?.meal ?? 'snacks' })}>
        <Group style={{ backgroundColor: 'transparent' }}>
          {ADD_OPTIONS.map((option, i) => (
            <ListRow
              key={option.key}
              title={t(option.label)}
              subtitle={t(option.detail)}
              titleLines={2}
              subtitleLines={2}
              leading={<IconTile icon={option.icon} />}
              onPress={() => addWith(option.key)}
              accessibilityLabel={t(option.label)}
              accessibilityHint={t(option.detail)}
              last={i === ADD_OPTIONS.length - 1}
            />
          ))}
        </Group>
      </Sheet>

      <FoodSheet
        mode="edit"
        food={editing ? foodFromEntry(editing) : null}
        initial={editing ? { amount: editing.amount, unit: editing.unit } : undefined}
        actionLabel={t('client.food.diary.save')}
        onClose={() => setEditing(null)}
        onSubmit={async (amount) => {
          if (editing) await saveAmount(editing, amount);
        }}
        onRemove={async () => {
          if (editing) await remove(editing);
        }}
      />
    </SafeAreaView>
  );
}

// A meal: its name and total, the foods as rows, and a quiet "Add food" row.
function MealCard({
  meal,
  label,
  entries,
  onAdd,
  onEdit,
}: {
  meal: Meal;
  label: string;
  entries: DiaryEntry[];
  onAdd: () => void;
  onEdit: (entry: DiaryEntry) => void;
}) {
  const kcal = entries.reduce((sum, e) => sum + e.kcal, 0);
  return (
    <View style={{ gap: Spacing.tight }}>
      <View style={styles.mealHeader}>
        <Text variant="label" tone="secondary" style={{ flex: 1 }} accessibilityRole="header">
          {label}
        </Text>
        {entries.length ? (
          <Text variant="footnote" style={[Tabular, { ...fontOf('textSemi') }]}>
            {formatKcal(kcal)}
          </Text>
        ) : null}
      </View>
      <Group>
        {entries.map((entry) => (
          <ListRow
            key={entry.id}
            title={foodName(entry.name)}
            titleLines={2}
            subtitle={t('client.food.diary.row', {
              branded: entry.brand ? 'yes' : 'no',
              brand: entry.brand ?? '',
              unit: entry.unit,
              amount: tidy(entry.amount),
            })}
            trailing={
              <Text variant="callout" tone="secondary" style={Tabular}>
                {t('client.food.diary.kcal', { kcal: Math.round(entry.kcal) })}
              </Text>
            }
            subtitleLines={2}
            chevron={false}
            onPress={() => onEdit(entry)}
            accessibilityLabel={t('client.food.diary.rowSpoken', {
              name: foodName(entry.name),
              unit: entry.unit,
              amount: tidy(entry.amount),
              kcal: Math.round(entry.kcal),
            })}
            accessibilityHint={t('client.food.diary.rowHint')}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('client.food.diary.addFoodTo', { meal })}
          onPress={onAdd}
          testID={`food-add-${meal}`}
          style={({ pressed }) => [
            styles.addRow,
            Platform.OS === 'web' && { cursor: 'pointer' },
            pressed && { backgroundColor: Colors.tint },
          ]}>
          <Ionicons name="add" size={20} color={Colors.text} />
          <Text variant="callout" style={{ ...fontOf('textSemi') }}>
            {t('client.food.diary.addFood')}
          </Text>
        </Pressable>
      </Group>
    </View>
  );
}

type Macro = 'kcal' | 'protein' | 'carbs' | 'fat';

// What a plan holds beyond its targets, which opens in place: null when there is nothing more.
function planMore(plan: NutritionPlan): 'both' | 'meals' | 'notes' | null {
  const meals = plan.meals.length > 0;
  if (meals && plan.notes) return 'both';
  if (meals) return 'meals';
  if (plan.notes) return 'notes';
  return null;
}

// The trainer's plan as one row that opens in place to show the meals and notes.
function PlanCard({ plan, open, onToggle }: { plan: NutritionPlan; open: boolean; onToggle: () => void }) {
  // Each figure is one message with no-break spaces, so it stays together when the line wraps.
  const figures: [Macro, number | null][] = [
    ['kcal', plan.kcal || null],
    ['protein', plan.protein_g],
    ['carbs', plan.carbs_g],
    ['fat', plan.fat_g],
  ];
  const targets = figures
    .filter((figure): figure is [Macro, number] => figure[1] !== null)
    .map(([macro, n]) => t('client.food.plan.figure', { macro, n }));
  const more = planMore(plan);
  const hasMore = more !== null;
  const parts = [
    ...plan.meals.map((m) => ({ name: mealName(m.name), text: m.food })),
    ...(plan.notes ? [{ name: t('client.food.plan.notes'), text: plan.notes }] : []),
  ];
  // The server writes "Your trainer" for a trainer with no name (my_nutrition_plans): that plan has its own words.
  const named = whoIs(plan.trainer_name) === 'named';
  return (
    <Group>
      <ListRow
        title={t('client.food.plan.title', { named: named ? 'yes' : 'no', name: named ? plan.trainer_name : '' })}
        titleLines={2}
        subtitle={
          targets.length ? (
            <Text variant="footnote" tone="secondary">
              {targets.join(t('client.food.plan.separator'))}
            </Text>
          ) : undefined
        }
        leading={<IconTile icon="restaurant-outline" />}
        trailing={
          hasMore ? (
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textTertiary} />
          ) : null
        }
        chevron={false}
        onPress={hasMore ? onToggle : undefined}
        accessibilityState={{ expanded: open }}
        testID={`food-plan-${plan.id}`}
        accessibilityHint={more === null ? undefined : t('client.food.plan.hint', { open: open ? 'yes' : 'no', more })}
        last={!(open && hasMore)}
      />
      {open && hasMore
        ? parts.map((part, i) => (
            <View key={i} style={[styles.planPart, i < parts.length - 1 && styles.planLine]}>
              <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }}>
                {part.name}
              </Text>
              {part.text ? <Text variant="callout">{part.text}</Text> : null}
            </View>
          ))
        : null}
    </Group>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Platform.OS === 'web' ? Spacing.four : Spacing.tight,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: -Spacing.three,
  },
  planPart: {
    gap: 2,
    marginStart: Spacing.three,
    paddingVertical: Spacing.tight,
    paddingEnd: Spacing.three,
  },
  planLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
}));
