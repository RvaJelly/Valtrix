import { StyleSheet, View } from 'react-native';

import { Notice, Skeleton, Text, useDelayed } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { useClientData } from '@/lib/client-data';
import type { Client } from '@/lib/clients';
import { weekdayOf } from '@/lib/days';
import { shiftDay } from '@/lib/food';
import { Ionicons } from '@/lib/ionicons';
import { loadClientHabits, loadClientHabitTargets, type HabitDay, type HabitTargets } from '@/lib/progress';
import { addDays, dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { formatSleep, formatSteps, formatWater, ML_PER_FL_OZ, type WeightUnit } from '@/lib/units';

type Data = { days: HabitDay[]; targets: HabitTargets | null };

// The client's defaults, for the moment the targets can't be read.
const DEFAULT_TARGETS: HabitTargets = { water_ml: 2500, steps: 8000, sleep_minutes: 480 };
// The days shown: the last week.
const DAYS = 7;

function load(clientId: string): Promise<Data> {
  const today = new Date();
  return Promise.all([
    // A day either side of the trainer's week, since the client may be in another time zone.
    loadClientHabits(clientId, dayKey(addDays(today, -7)), dayKey(addDays(today, 1))),
    loadClientHabitTargets(clientId),
  ]).then(([days, targets]) => ({ days, targets }));
}

// Habits send no news (they change with every tap), so this part reloads when the page
// shows, the app comes back or the connection is back.
const KINDS = [] as const;

// How habits.rowSpoken says an average: the amount as numbers with a code for its unit, so the message chooses the
// words ('2.1 litres', '8 400 steps', '7 hours 30 minutes'). Every argument is given; the message reads the row's.
type Amount = {
  unit: 'oz' | 'ml' | 'l';
  amount: number;
  steps: number;
  shape: 'minutes' | 'hours' | 'both';
  hours: number;
  minutes: number;
};
const NO_AMOUNT: Amount = { unit: 'l', amount: 0, steps: 0, shape: 'minutes', hours: 0, minutes: 0 };

type Row = {
  key: 'water' | 'steps' | 'sleep';
  title: Key;
  // The day's amount, or null when nothing was logged.
  value: (day: HabitDay | undefined) => number | null;
  target: number;
  short: (value: number) => string;
  // For a screen reader, through habits.rowSpoken.
  spoken: (value: number) => Amount;
};

// 7 hours 30 minutes: minutes alone under an hour, whole hours, or hours and minutes.
function spokenSleep(minutes: number): Amount {
  const total = Math.max(0, Math.round(minutes));
  const rest = total % 60;
  return {
    ...NO_AMOUNT,
    shape: total < 60 ? 'minutes' : rest ? 'both' : 'hours',
    hours: Math.floor(total / 60),
    minutes: total < 60 ? total : rest,
  };
}

function rows(targets: HabitTargets, unit: WeightUnit): Row[] {
  return [
    {
      key: 'water',
      title: 'coach.records.habits.water',
      value: (d) => (d && d.water_ml > 0 ? d.water_ml : null),
      target: targets.water_ml,
      short: (ml) => formatWater(ml, unit),
      // Whole ounces or millilitres; litres from 1 000 ml, with one decimal.
      spoken: (ml) => ({
        ...NO_AMOUNT,
        unit: unit === 'lb' ? 'oz' : ml < 1000 ? 'ml' : 'l',
        amount: unit === 'lb' ? Math.round(ml / ML_PER_FL_OZ) : ml < 1000 ? Math.round(ml) : Math.round(ml / 100) / 10,
      }),
    },
    {
      key: 'steps',
      title: 'coach.records.habits.steps',
      value: (d) => (d && d.steps > 0 ? d.steps : null),
      target: targets.steps,
      short: formatSteps,
      spoken: (steps) => ({ ...NO_AMOUNT, steps: Math.round(steps) }),
    },
    {
      key: 'sleep',
      title: 'coach.records.habits.sleep',
      value: (d) => d?.sleep_minutes ?? null,
      target: targets.sleep_minutes,
      short: formatSleep,
      spoken: spokenSleep,
    },
  ];
}

// The client's water, steps and sleep over the last 7 days, against their own targets.
// Read-only. Shown only for a client who accepted the trainer.
export function ClientHabits({ client }: { client: Pick<Client, 'id' | 'first_name' | 'user_id'> }) {
  const { settings } = useSettings();
  const { data, failed, again } = useClientData(client.id, load, KINDS);

  // The 7 days end on the trainer's today, or on the client's newest day when they are ahead.
  const today = dayKey(new Date());
  const newest = data?.days.reduce((max, d) => (d.day > max ? d.day : max), today) ?? today;
  const week = Array.from({ length: DAYS }, (_, i) => shiftDay(newest, i - (DAYS - 1)));
  const byDay = new Map((data?.days ?? []).map((d) => [d.day, d]));
  const logged = week.some((day) => byDay.has(day));

  return (
    <View testID="client-habits" style={styles.part}>
      <Text variant="label" tone="secondary" accessibilityRole="header">
        {t('coach.records.habits.title')}
      </Text>
      {!data && !failed ? <Loading height={300} /> : null}
      {!data && failed ? (
        <Notice tone="danger" action={{ label: t('coach.records.tryAgain'), onPress: again }}>
          {t('coach.records.habits.failed', { first: client.first_name })}
        </Notice>
      ) : null}
      {data && !logged ? (
        <Text variant="callout" tone="secondary">
          {t('coach.records.habits.none', { days: DAYS })}
        </Text>
      ) : null}
      {data && logged ? (
        <View style={styles.card}>
          {rows(data.targets ?? DEFAULT_TARGETS, settings.units).map((row, i) => (
            <HabitRow key={row.key} row={row} week={week} byDay={byDay} first={i === 0} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// A card-shaped placeholder, after a short wait so fast loads show nothing.
function Loading({ height }: { height: number }) {
  const shown = useDelayed();
  return shown ? <Skeleton height={height} radius={Radius.large} /> : null;
}

function HabitRow({
  row,
  week,
  byDay,
  first,
}: {
  row: Row;
  week: string[];
  byDay: Map<string, HabitDay>;
  first: boolean;
}) {
  const values = week.map((day) => row.value(byDay.get(day)));
  const done = values.filter((v): v is number => v !== null);
  const average = done.length ? done.reduce((a, b) => a + b, 0) / done.length : null;
  const onTarget = done.filter((v) => v >= row.target).length;
  const label = t('coach.records.habits.rowSpoken', {
    habit: row.key,
    days: week.length,
    hit: onTarget,
    logged: average !== null ? 'yes' : 'no',
    ...(average !== null ? row.spoken(average) : NO_AMOUNT),
  });

  return (
    <View
      style={[styles.row, !first && styles.rowLine]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <View style={styles.rowHead}>
        <Text style={styles.rowTitle}>{t(row.title)}</Text>
        <Text style={styles.onTarget}>{t('coach.records.habits.onTarget', { hit: onTarget, days: week.length })}</Text>
      </View>
      <View style={styles.bars} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {week.map((day, i) => {
          const value = values[i];
          const share = value !== null && row.target > 0 ? Math.min(1, value / row.target) : 0;
          const met = value !== null && value >= row.target;
          return (
            <View key={day} style={styles.barColumn}>
              <View style={styles.check}>
                {met ? <Ionicons name="checkmark" size={12} color={Colors.success} /> : null}
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { height: `${Math.round(share * 100)}%` }]} />
              </View>
              <Text style={styles.weekday}>{weekdayOf(day)}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.meta}>
        {t('coach.records.habits.meta', {
          logged: average !== null ? 'yes' : 'no',
          average: average !== null ? row.short(average) : '',
          target: row.short(row.target),
        })}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  part: {
    gap: Spacing.tight,
  },
  card: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.three,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  row: {
    gap: Spacing.tight,
    paddingVertical: Spacing.two,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    marginTop: Spacing.two,
    paddingTop: Spacing.three,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowTitle: {
    ...Type.rowTitle,
    color: Colors.text,
  },
  onTarget: {
    ...Type.footnote,
    ...Tabular,
    color: Colors.textSecondary,
  },
  // Phone-sized, also in a wide browser window.
  bars: {
    flexDirection: 'row',
    gap: Spacing.two,
    maxWidth: 420,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  check: {
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    width: '100%',
    maxWidth: 24,
    height: 56,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: Colors.track,
  },
  fill: {
    width: '100%',
    backgroundColor: Colors.text,
  },
  weekday: {
    ...Type.footnote,
    ...fontOf('textMedium'),
    color: Colors.textTertiary,
  },
  meta: {
    ...Type.footnote,
    ...Tabular,
    color: Colors.textSecondary,
  },
}));
