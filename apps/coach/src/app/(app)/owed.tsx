import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { MarkPaidSheet } from '@/components/mark-paid-sheet';
import { RowWithAction } from '@/components/row-action';
import { Button, Card, EmptyState, Group, Notice, Skeleton, SkeletonRows, Text, useDelayed } from '@/components/ui';
import { Colors, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { fullName } from '@/lib/clients';
import { formatMoney } from '@/lib/money';
import { loadArchivedOwing, loadOverview, type ClientOverview } from '@/lib/overview';
import { owedLine } from '@/lib/paid';
import { HOME_ZONE, zonedParts } from '@/lib/zones';

// Who owes you: every client with sessions done or packs not marked paid, the longest waiting first.
export default function WhoOwes() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'ZAR';
  const today = zonedParts(new Date(), profile?.time_zone || HOME_ZONE).day;
  const [rows, setRows] = useState<ClientOverview[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [marking, setMarking] = useState<ClientOverview | null>(null);
  const showSkeleton = useDelayed(300);
  const loads = useRef(0);

  const load = useCallback(() => {
    const n = ++loads.current;
    // Archived clients who still owe stay here too, as in Earnings' "Owed to you now".
    return Promise.all([loadOverview(today), loadArchivedOwing(today)]).then(
      ([found, archived]) => {
        if (n !== loads.current) return;
        setFailed(false);
        setRows(
          [...(found ?? []), ...archived]
            .filter((r) => r.owed_cents > 0 || r.owed_other)
            .sort((a, b) => ((a.owed_since ?? '9') < (b.owed_since ?? '9') ? -1 : 1)),
        );
      },
      () => {
        if (n === loads.current) setFailed(true);
      },
    );
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  const total = (rows ?? []).reduce((sum, r) => sum + r.owed_cents, 0);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('coach.money.owed.title') }} />
      <ScrollView contentContainerStyle={styles.content}>
        {failed ? (
          <Notice
            tone="danger"
            action={{ label: t('coach.money.tryAgain'), onPress: retry, loading: retrying, testID: 'owed-retry' }}>
            {rows ? t('coach.money.owed.refreshFailed') : t('coach.money.owed.loadFailed')}
          </Notice>
        ) : null}
        {!rows ? (
          showSkeleton && !failed ? (
            <>
              <Skeleton height={110} radius={20} />
              <SkeletonRows count={4} avatar />
            </>
          ) : null
        ) : rows.length === 0 ? (
          <EmptyState
            icon="checkmark-done-outline"
            title={t('coach.money.owed.empty.title')}
            message={t('coach.money.owed.empty.message')}
          />
        ) : (
          <>
            <Card hero style={{ gap: Spacing.two }}>
              <Text variant="label" tone="secondary">
                {t('coach.money.owed.total')}
              </Text>
              <Text variant="stat" style={Tabular}>
                {formatMoney(total, currency)}
              </Text>
              <Text variant="footnote" tone="secondary">
                {t('coach.money.owed.clients', { count: rows.length })}
              </Text>
            </Card>
            <View testID="owed-list">
              <Group>
                {rows.map((r, i) => {
                  const name = fullName(r);
                  return (
                    <RowWithAction
                      key={r.client_id}
                      title={name}
                      // Count first, as on the client's page; a count never breaks from its word.
                      subtitle={owedLine(r.owed_count, r.owed_since, r.owed_other, r.status === 'archived')}
                      subtitleLines={2}
                      leading={<Avatar name={name} size={40} />}
                      stacked
                      before={
                        <Text variant="callout" style={Tabular}>
                          {formatMoney(r.owed_cents, currency)}
                        </Text>
                      }
                      action={
                        <Button
                          title={t('coach.money.owed.markPaid')}
                          variant="secondary"
                          size="small"
                          onPress={() => setMarking(r)}
                          accessibilityLabel={t('coach.money.owed.markSpoken', { name })}
                          testID={`owed-paid-${r.client_id}`}
                        />
                      }
                      onPress={() => router.push({ pathname: '/clients/[id]/money', params: { id: r.client_id } })}
                      accessibilityLabel={t('coach.money.owed.rowSpoken', {
                        name,
                        amount: formatMoney(r.owed_cents, currency),
                      })}
                      last={i === rows.length - 1}
                    />
                  );
                })}
              </Group>
            </View>
          </>
        )}
      </ScrollView>
      <MarkPaidSheet
        clientId={marking?.client_id ?? null}
        first={marking?.first_name ?? ''}
        expected={marking?.owed_count}
        onClose={() => setMarking(null)}
        onDone={load}
      />
    </View>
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
}));
