import { router, useFocusEffect } from 'expo-router';
import { Children, cloneElement, isValidElement, useCallback, useMemo, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { SeenBy, useHasTrainer } from '@/components/seen-by';
import {
  Button,
  EmptyState,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  Segmented,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
} from '@/components/ui';
import { T, t, type Key } from '@/i18n';
import { Colors, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { useChatEvents } from '@/lib/chat-live';
import { dateText } from '@/lib/format';
import { serial } from '@/lib/serial';
import { useSettings } from '@/lib/settings';
import { formatEstimate, formatWeight } from '@/lib/units';
import {
  durationLabel,
  loadPersonalBests,
  loadRecords,
  loadWorkoutLogs,
  recordLabel,
  topRecords,
  type PersonalBest,
  type RecordRow,
  type WorkoutLog,
} from '@/lib/workout-log';

type Tab = 'workouts' | 'bests';

const VIEWS: { value: Tab; label: Key }[] = [
  { value: 'workouts', label: 'client.workouts.history.view.workouts' },
  { value: 'bests', label: 'client.workouts.history.view.bests' },
];
const PAGE = 20;

// The client's saved workouts, newest first, and their personal bests.
export default function WorkoutHistory() {
  // Who sees what's logged here: the person's trainers, or only them until they have one.
  const trainer = useHasTrainer();
  const { settings } = useSettings();
  const unit = settings.units;
  const [view, setView] = useState<Tab>('workouts');
  const [logs, setLogs] = useState<WorkoutLog[] | null>(null);
  const [bests, setBests] = useState<PersonalBest[] | null>(null);
  const [records, setRecords] = useState<RecordRow[] | null>(null);
  // False once a page came back short: there are no older workouts.
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // A failed refresh keeps what is on screen.
  const load = useMemo(
    () =>
      serial(async (current) => {
        const [first, allBests, allRecords] = await Promise.all([
          loadWorkoutLogs(null, PAGE).catch(() => null),
          loadPersonalBests().catch(() => null),
          loadRecords(200).catch(() => null),
        ]);
        if (!current()) return;
        if (first) {
          setLogs(first);
          setMore(first.length === PAGE);
        }
        if (allBests) setBests(allBests);
        if (allRecords) setRecords(allRecords);
        setError(first && allBests && allRecords ? null : t('client.workouts.history.loadFailed'));
      }),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useChatEvents((event) => {
    if (event.type === 'reconnected') load();
  });

  async function refresh() {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }

  async function loadMore() {
    const last = logs?.at(-1);
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await loadWorkoutLogs(last.finished_at, PAGE);
      setLogs((old) => {
        const seen = new Set((old ?? []).map((l) => l.id));
        return [...(old ?? []), ...page.filter((l) => !seen.has(l.id))];
      });
      setMore(page.length === PAGE);
    } catch {
      setError(t('client.workouts.history.moreFailed'));
    }
    setLoadingMore(false);
  }

  // At most one new best per exercise in each workout.
  const top = records ? topRecords(records) : [];
  const bestsPerLog = new Map<string, number>();
  for (const r of top) bestsPerLog.set(r.log_id, (bestsPerLog.get(r.log_id) ?? 0) + 1);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.textSecondary} />}>
      <Segmented
        options={VIEWS.map((v) => ({ value: v.value, label: t(v.label) }))}
        value={view}
        onChange={setView}
        testID="history-view"
      />
      {error ? (
        <Notice
          tone="danger"
          action={{
            label: t('client.workouts.history.tryAgain'),
            onPress: refresh,
            loading: refreshing,
          }}>
          {error}
        </Notice>
      ) : null}

      {view === 'workouts' ? (
        logs === null ? (
          !error ? (
            <Loading />
          ) : null
        ) : logs.length === 0 ? (
          <EmptyState
            icon="time-outline"
            title={t('client.workouts.history.empty.title')}
            message={t('client.workouts.history.empty.message')}
          />
        ) : (
          <View style={{ gap: Spacing.tight }}>
            <Group>
              {logs.map((log, i) => (
                <LogRow key={log.id} log={log} newBests={bestsPerLog.get(log.id) ?? 0} last={i === logs.length - 1} />
              ))}
            </Group>
            {more ? (
              <Button
                title={t('client.workouts.history.loadMore')}
                variant="secondary"
                onPress={loadMore}
                loading={loadingMore}
              />
            ) : null}
          </View>
        )
      ) : bests === null ? (
        !error ? (
          <Loading />
        ) : null
      ) : bests.length === 0 ? (
        <EmptyState
          icon="trophy-outline"
          title={t('client.workouts.history.bestsEmpty.title')}
          message={t('client.workouts.history.bestsEmpty.message')}
        />
      ) : (
        <>
          {top.length ? (
            <Section title={t('client.workouts.history.recent')}>
              <Group>
                {top.slice(0, 10).map((r, i, list) => (
                  <ListRow
                    key={`${r.log_id}-${r.exercise_name}-${r.kind}`}
                    title={r.exercise_name}
                    titleLines={0}
                    subtitle={
                      <Text variant="footnote" tone="secondary">
                        {recordLabel(r, unit)}
                      </Text>
                    }
                    leading={<IconTile icon="trophy-outline" />}
                    trailing={
                      <Text variant="footnote" tone="secondary" style={Tabular}>
                        {dateText(r.day, 'dayMonthShort')}
                      </Text>
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/workouts/log/[id]',
                        params: { id: r.log_id },
                      })
                    }
                    last={i === list.length - 1}
                  />
                ))}
              </Group>
            </Section>
          ) : null}
          <Section title={t('client.workouts.history.every')}>
            <Group>
              {bests.map((b, i) => (
                <ListRow
                  key={b.exercise_name}
                  title={b.exercise_name}
                  titleLines={0}
                  subtitle={
                    <View style={{ gap: 2, paddingTop: 2 }}>
                      {b.best_weight_kg !== null ? (
                        <Text variant="footnote">
                          {t('client.workouts.history.best.heaviest', {
                            weight: formatWeight(b.best_weight_kg, unit),
                            reps: b.best_weight_reps ?? 0,
                            dated: b.best_weight_on ? 'yes' : 'no',
                            day: b.best_weight_on ?? '',
                          })}
                        </Text>
                      ) : null}
                      {b.best_e1rm_kg !== null ? (
                        <Text variant="footnote">
                          {t('client.workouts.history.best.e1rm', {
                            estimate: formatEstimate(b.best_e1rm_kg, unit),
                          })}
                        </Text>
                      ) : null}
                      {b.most_reps !== null ? (
                        <Text variant="footnote">
                          {t('client.workouts.history.best.reps', {
                            count: b.most_reps,
                          })}
                        </Text>
                      ) : null}
                      <Text variant="footnote" tone="secondary">
                        {t('client.workouts.history.best.done', {
                          times: b.times_done,
                          dated: b.last_done_on ? 'yes' : 'no',
                          day: b.last_done_on ?? '',
                        })}
                      </Text>
                    </View>
                  }
                  last={i === bests.length - 1}
                />
              ))}
            </Group>
            <Text variant="footnote" tone="secondary">
              {t('client.workouts.history.e1rmNote')}
            </Text>
          </Section>
        </>
      )}
      <SeenBy trainer={trainer} />
    </ScrollView>
  );
}

// Rows shaped like the list, after a short wait so fast loads show nothing.
function Loading() {
  const shown = useDelayed();
  return shown ? <SkeletonRows count={4} avatar /> : null;
}

// The part of a message inside <nowrap>: its spaces become no-break spaces, so it stays on one line when the line wraps.
function noBreak(chunk: ReactNode): ReactNode {
  return Children.map(chunk, (part) => {
    if (typeof part === 'string') return part.replace(/ /g, '\u00a0');
    if (isValidElement<{ children?: ReactNode }>(part)) return cloneElement(part, undefined, noBreak(part.props.children));
    return part;
  });
}

function LogRow({ log, newBests, last }: { log: WorkoutLog; newBests: number; last: boolean }) {
  return (
    <ListRow
      title={log.workout_name}
      titleLines={0}
      subtitle={
        // Wraps between the parts, so a new-best pill never cuts off the sets; each part stays whole.
        <Text variant="footnote" tone="secondary">
          <T
            k="client.workouts.history.log.line"
            args={{
              day: log.day,
              time: durationLabel(log.started_at, log.finished_at).replace(/ /g, '\u00a0'),
              sets: log.sets.length,
            }}
            tags={{ nowrap: noBreak }}
          />
        </Text>
      }
      leading={<IconTile icon="barbell-outline" />}
      status={
        newBests ? (
          <StatusPill
            tone="success"
            label={t('client.workouts.history.log.newBests', {
              count: newBests,
            })}
          />
        ) : null
      }
      onPress={() => router.push({ pathname: '/workouts/log/[id]', params: { id: log.id } })}
      last={last}
    />
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.gutter,
    paddingBottom: Spacing.section,
    gap: Spacing.four,
    width: '100%',
    maxWidth: Layout.maxClient,
    alignSelf: 'center',
  },
}));
