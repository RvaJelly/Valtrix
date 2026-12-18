import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Group, IconTile, ListRow, Notice, SkeletonRows, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { supabase } from '@/lib/supabase';

type Use = {
  workout_id: string;
  workouts: {
    name: string;
    client_id: string | null;
    program_id: string | null;
    clients: { first_name: string } | null;
    programs: { name: string } | null;
  } | null;
};

// Where an exercise is still used, after deleting it was refused: one row per workout, which opens it.
export function ExerciseUsageSheet({
  exerciseId,
  visible,
  onClose,
}: {
  exerciseId: string | null;
  visible: boolean;
  onClose: () => void;
}) {
  const [uses, setUses] = useState<Use[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Each opening looks again: the list from last time may have changed since.
  const [wasOpen, setWasOpen] = useState(visible);
  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) {
      setUses(null);
      setFailed(false);
    }
  }

  useEffect(() => {
    if (!visible || !exerciseId) return;
    let alive = true;
    supabase
      .from('workout_exercises')
      .select('workout_id, workouts(name, client_id, program_id, clients(first_name), programs(name))')
      .eq('exercise_id', exerciseId)
      .limit(20)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) return setFailed(true);
        const seen = new Set<string>();
        setUses(
          ((data ?? []) as unknown as Use[]).filter((u) => {
            if (seen.has(u.workout_id)) return false;
            seen.add(u.workout_id);
            return true;
          }),
        );
      });
    return () => {
      alive = false;
    };
  }, [visible, exerciseId, attempt]);

  function where(u: Use) {
    const w = u.workouts;
    if (w?.client_id) {
      const first = w.clients?.first_name ?? '';
      return t('coach.exercises.usage.clientPlan', { person: first.trim() ? 'named' : 'unknown', first });
    }
    if (w?.program_id) return w.programs?.name ?? t('coach.exercises.usage.program');
    return t('coach.exercises.usage.yours');
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('coach.exercises.usage.title')}>
      <View testID="exercise-usage" style={{ gap: Spacing.three }}>
        {/* Only above a list it can point at: kept while the rows load (it was refused for being in use), gone
            when the list couldn't be loaded or came back empty. */}
        {failed ? null : uses && !uses.length ? (
          <Text variant="callout" tone="secondary" testID="exercise-usage-none">
            {t('coach.exercises.usage.none')}
          </Text>
        ) : (
          <Text variant="callout" tone="secondary" testID="exercise-usage-lead">
            {t('coach.exercises.usage.lead')}
          </Text>
        )}
        {failed ? (
          <Notice
            tone="danger"
            onCard
            action={{
              label: t('coach.exercises.usage.tryAgain'),
              onPress: () => {
                setFailed(false);
                setAttempt((n) => n + 1);
              },
              testID: 'exercise-usage-retry',
            }}>
            {t('coach.exercises.usage.failed')}
          </Notice>
        ) : !uses ? (
          <SkeletonRows count={3} icon onCard />
        ) : !uses.length ? null : (
          <Group style={{ backgroundColor: Colors.tint }}>
            {uses.map((u, i) => (
              <ListRow
                key={u.workout_id}
                title={u.workouts?.name ?? t('coach.exercises.usage.workout')}
                titleLines={0}
                subtitle={where(u)}
                subtitleLines={2}
                leading={<IconTile icon="barbell-outline" />}
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/workouts/[id]', params: { id: u.workout_id } });
                }}
                last={i === uses.length - 1}
              />
            ))}
          </Group>
        )}
      </View>
    </Sheet>
  );
}
