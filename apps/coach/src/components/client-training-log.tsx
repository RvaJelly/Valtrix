import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Body, Button, ErrorText, Notice, SkeletonRows, StatusPill, Text, useDelayed } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed, Type } from '@/constants/theme';
import { t, T } from '@/i18n';
import { useClientData } from '@/lib/client-data';
import type { Client } from '@/lib/clients';
import { dayMonth } from '@/lib/days';
import { Ionicons } from '@/lib/ionicons';
import {
  durationLabel,
  exerciseKey,
  loadClientPersonalBests,
  loadClientRecords,
  loadClientWorkoutLogs,
  recordLabel,
  topRecords,
  type LoggedSet,
  type PersonalBest,
  type RecordRow,
  type WorkoutLog,
} from '@/lib/progress';
import { addDays, dayKey } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { formatEstimate, formatWeight, type WeightUnit } from '@/lib/units';

type Data = {
  logs: WorkoutLog[];
  // The last page was full, so there may be older workouts.
  more: boolean;
  bests: PersonalBest[];
  records: RecordRow[];
};

const FIRST_PAGE = 5;
const NEXT_PAGE = 10;
// The most one request brings back.
const MOST_PER_REQUEST = 100;
const BESTS_SHOWN = 5;
// New bests from the last two weeks.
const RECENT_DAYS = 14;

// The newest `count` workouts, a page at a time.
async function loadLogs(clientId: string, count: number): Promise<WorkoutLog[]> {
  const logs: WorkoutLog[] = [];
  while (logs.length < count) {
    const want = Math.min(MOST_PER_REQUEST, count - logs.length);
    const page = await loadClientWorkoutLogs(clientId, logs.at(-1)?.finished_at ?? null, want);
    logs.push(...page);
    if (page.length < want) break;
  }
  return logs;
}

// Every reload brings back as many workouts as are shown (more after "Show more"), so the
// list doesn't shrink while the trainer reads it, and one the client deleted goes away.
function load(clientId: string, count: number): Promise<Data> {
  return Promise.all([
    loadLogs(clientId, count),
    loadClientPersonalBests(clientId),
    loadClientRecords(clientId, 50),
  ]).then(([logs, bests, records]) => ({ logs, more: logs.length === count, bests, records }));
}

const KINDS = ['workout'] as const;

// The workouts a client logged in Voltrix, newest first, with their new and personal bests.
// Read-only. Shown only for a client who accepted the trainer.
export function ClientTrainingLog({ client }: { client: Pick<Client, 'id' | 'first_name' | 'user_id'> }) {
  const { settings } = useSettings();
  const unit = settings.units;
  // How many workouts to show. "Show more" raises it, and the part loads again with more.
  const [count, setCount] = useState(FIRST_PAGE);
  const loadShown = useCallback((clientId: string) => load(clientId, count), [count]);
  const { data, failed, again } = useClientData(client.id, loadShown, KINDS);
  // Workouts opened to show their sets.
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [allBests, setAllBests] = useState(false);

  // Asked for more than is on screen and still waiting (or it failed).
  const waitingForMore = !!data && data.more && data.logs.length < count;
  const loadingMore = waitingForMore && !failed;
  const moreError = waitingForMore && failed ? t('coach.records.log.moreFailed') : null;

  function showMore() {
    if (waitingForMore) again();
    else setCount((c) => c + NEXT_PAGE);
  }

  const since = dayKey(addDays(new Date(), -RECENT_DAYS));
  const records = data?.records ?? [];
  const recent = topRecords(records.filter((r) => r.day >= since));
  // Exercises with a new best, in each workout.
  const bestIn = new Set(records.map((r) => `${r.log_id}|${exerciseKey(r.exercise_name)}`));
  const newBests = (logId: string) => topRecords(records.filter((r) => r.log_id === logId)).length;

  return (
    <View testID="client-training-log" style={styles.part}>
      <Text variant="label" tone="secondary" accessibilityRole="header">
        {t('coach.records.log.title')}
      </Text>
      {!data && !failed ? <Loading /> : null}
      {!data && failed ? (
        <Notice tone="danger" action={{ label: t('coach.records.tryAgain'), onPress: again }}>
          {t('coach.records.log.failed', { first: client.first_name })}
        </Notice>
      ) : null}

      {data && !data.logs.length && !data.bests.length ? (
        <Body secondary style={styles.small}>
          {t('coach.records.log.empty', { first: client.first_name })}
        </Body>
      ) : null}

      {data?.logs.map((log) => (
        <LogCard
          key={log.id}
          log={log}
          unit={unit}
          open={!!open[log.id]}
          bests={newBests(log.id)}
          bestIn={bestIn}
          onToggle={() => setOpen((o) => ({ ...o, [log.id]: !o[log.id] }))}
        />
      ))}
      {data?.more ? (
        <Button
          title={t('coach.records.log.showMore')}
          variant="secondary"
          onPress={showMore}
          loading={loadingMore}
          accessibilityLabel={t('coach.records.log.showMoreLabel', { first: client.first_name })}
        />
      ) : null}
      <ErrorText>{moreError}</ErrorText>

      {recent.length ? (
        <View style={styles.card}>
          <Text style={styles.subhead}>{t('coach.records.log.newBests')}</Text>
          {recent.map((r) => (
            <View
              key={`${r.log_id}-${r.exercise_name}-${r.kind}`}
              style={styles.recordRow}
              accessible
              accessibilityLabel={t('coach.records.log.recordSpoken', {
                exercise: r.exercise_name,
                record: recordLabel(r, unit),
                day: r.day,
              })}>
              <Ionicons name="trophy-outline" size={18} color={Colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recordText}>
                  {t('coach.records.log.recordLine', { exercise: r.exercise_name, record: recordLabel(r, unit) })}
                </Text>
                <Text style={styles.meta}>{dayMonth(r.day)}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {data?.bests.length ? (
        <View style={styles.card}>
          <Text style={styles.subhead}>{t('coach.records.log.personalBests')}</Text>
          {(allBests ? data.bests : data.bests.slice(0, BESTS_SHOWN)).map((best) => (
            <BestRow key={exerciseKey(best.exercise_name)} best={best} unit={unit} />
          ))}
          {data.bests.length > BESTS_SHOWN ? (
            <Button
              title={allBests ? t('coach.records.log.showFewer') : t('coach.records.log.showAll')}
              variant="ghost"
              onPress={() => setAllBests((a) => !a)}
              accessibilityLabel={
                allBests ? t('coach.records.log.showFewerLabel') : t('coach.records.log.showAllLabel')
              }
            />
          ) : null}
          {data.bests.some((b) => b.best_e1rm_kg !== null) ? (
            <Body secondary style={styles.small}>
              {t('coach.records.log.e1rmNote', { first: client.first_name })}
            </Body>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// What a set holds, for coach.records.log.setLine: "Set 1  62.5 kg × 8", "Set 2  15 reps", or
// "Set 1 ✓" for a set that was just done.
function setParts(set: LoggedSet, unit: WeightUnit) {
  const weighed = set.weight_kg !== null && set.weight_kg > 0;
  const kind: 'both' | 'weight' | 'reps' | 'done' = weighed
    ? set.reps !== null
      ? 'both'
      : 'weight'
    : set.reps !== null
      ? 'reps'
      : 'done';
  return { kind, weight: weighed ? formatWeight(set.weight_kg, unit) : '', reps: set.reps ?? 0 };
}

// The sets grouped by exercise, in the order they were done.
function byExercise(sets: LoggedSet[]) {
  const groups: { position: number; name: string; sets: LoggedSet[] }[] = [];
  for (const set of sets) {
    const group = groups[groups.length - 1];
    if (group && group.position === set.position) group.sets.push(set);
    else groups.push({ position: set.position, name: set.exercise_name, sets: [set] });
  }
  return groups;
}

function LogCard({
  log,
  unit,
  open,
  bests,
  bestIn,
  onToggle,
}: {
  log: WorkoutLog;
  unit: WeightUnit;
  open: boolean;
  bests: number;
  bestIn: Set<string>;
  onToggle: () => void;
}) {
  const duration = durationLabel(log.started_at, log.finished_at);
  const summary = t('coach.records.log.summary', { day: log.day, duration, sets: log.sets.length });
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t('coach.records.log.cardSpoken', {
          name: log.workout_name,
          day: log.day,
          duration,
          sets: log.sets.length,
          bests,
          open: open ? 'yes' : 'no',
        })}
        onPress={onToggle}
        style={({ pressed }) => [styles.logHeader, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1, gap: Spacing.one }}>
          <View style={styles.titleRow}>
            <Text style={styles.logName} numberOfLines={2}>
              {log.workout_name}
            </Text>
            {log.from_my_plan ? <StatusPill tone="neutral" label={t('coach.records.log.yourPlan')} /> : null}
          </View>
          <Text style={styles.meta}>{summary}</Text>
          {bests ? (
            <View style={styles.bestsLine}>
              <StatusPill tone="success" label={t('coach.records.log.newBestsCount', { count: bests })} />
            </View>
          ) : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={Colors.textSecondary} />
      </Pressable>
      {open ? (
        <View style={styles.sets}>
          {byExercise(log.sets).map((group) => (
            <View key={group.position} style={{ gap: 2 }}>
              <View style={styles.exerciseRow}>
                <Text style={styles.exercise}>{group.name}</Text>
                {bestIn.has(`${log.id}|${exerciseKey(group.name)}`) ? (
                  <Ionicons
                    name="trophy-outline"
                    size={14}
                    color={Colors.text}
                    accessibilityLabel={t('coach.records.log.newBest')}
                  />
                ) : null}
              </View>
              {group.sets.map((set) => (
                <Text key={set.set_number} style={styles.setLine}>
                  <T
                    k="coach.records.log.setLine"
                    args={{ set: set.set_number, ...setParts(set, unit) }}
                    tags={{ number: (chunk) => <Text style={styles.setNumber}>{chunk}</Text> }}
                  />
                </Text>
              ))}
            </View>
          ))}
          {log.note ? <Text style={styles.note}>{t('coach.records.log.note', { note: log.note })}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

// Rows shaped like the workout cards, after a short wait so fast loads show nothing.
function Loading() {
  const shown = useDelayed();
  return shown ? <SkeletonRows count={3} /> : null;
}

function BestRow({ best, unit }: { best: PersonalBest; unit: WeightUnit }) {
  const weight = best.best_weight_kg !== null ? formatWeight(best.best_weight_kg, unit) : '';
  const estimate = best.best_e1rm_kg !== null ? formatEstimate(best.best_e1rm_kg, unit) : '';
  const reps = best.best_weight_reps ?? 0;
  const heavyDay = best.best_weight_on ?? '';
  const last = best.last_done_on ?? '';
  const spoken = t('coach.records.log.bestSpoken', {
    exercise: best.exercise_name,
    heavy: best.best_weight_kg !== null ? 'yes' : 'no',
    weight,
    reps,
    heavyDated: heavyDay ? 'yes' : 'no',
    heavyDay,
    e1rm: best.best_e1rm_kg !== null ? 'yes' : 'no',
    estimate,
    most: best.most_reps !== null ? 'yes' : 'no',
    mostReps: best.most_reps ?? 0,
    times: best.times_done,
    dated: last ? 'yes' : 'no',
    day: last,
  });
  return (
    <View style={styles.best} accessible accessibilityLabel={spoken}>
      <Text style={styles.exercise}>{best.exercise_name}</Text>
      {best.best_weight_kg !== null ? (
        <Text style={styles.bestLine}>
          {t('coach.records.log.best.heaviest', { weight, reps, dated: heavyDay ? 'yes' : 'no', day: heavyDay })}
        </Text>
      ) : null}
      {best.best_e1rm_kg !== null ? (
        <Text style={styles.bestLine}>{t('coach.records.log.best.e1rm', { estimate })}</Text>
      ) : null}
      {best.most_reps !== null ? (
        <Text style={styles.bestLine}>{t('coach.records.log.best.mostReps', { reps: best.most_reps })}</Text>
      ) : null}
      <Text style={styles.meta}>
        {t('coach.records.log.best.done', { times: best.times_done, dated: last ? 'yes' : 'no', day: last })}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  part: {
    gap: Spacing.tight,
  },
  small: {
    ...Type.footnote,
  },
  card: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.three,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  subhead: {
    ...Type.headline,
    color: Colors.text,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  logName: {
    ...Type.headline,
    flexShrink: 1,
    color: Colors.text,
  },
  meta: {
    ...Type.footnote,
    color: Colors.textSecondary,
  },
  bestsLine: {
    flexDirection: 'row',
    marginTop: 2,
  },
  sets: {
    gap: Spacing.three,
    paddingTop: Spacing.tight,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  exercise: {
    ...Type.callout,
    ...fontOf('textSemi'),
    color: Colors.text,
  },
  setLine: {
    ...Type.callout,
    ...Tabular,
    color: Colors.text,
  },
  setNumber: {
    color: Colors.textSecondary,
  },
  note: {
    ...Type.callout,
    color: Colors.text,
    fontStyle: 'italic',
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  recordText: {
    ...Type.callout,
    color: Colors.text,
  },
  best: {
    gap: 2,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  bestLine: {
    ...Type.footnote,
    color: Colors.text,
  },
}));
