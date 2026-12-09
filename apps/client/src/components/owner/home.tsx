import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { CountBadge } from '@/components/count-badge';
import { Footnote, LoadProblem, OwnerPage, ownerProblem, Slow, useOwnerData } from '@/components/owner/parts';
import { useToast } from '@/components/toast';
import {
  Group,
  IconTile,
  ListRow,
  Notice,
  PageHeader,
  SearchField,
  Skeleton,
  SkeletonRows,
  StatStrip,
  Text,
  type IconName,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { ownerNumbers, ownerSetAppControls } from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';
import { useOwnerAlerts } from '@/lib/owner-alerts';

// The Owner centre's first page (design 8.3): what needs looking at, the four numbers that matter, and the
// way into each part. Identical in both apps.
export function OwnerHome() {
  const toast = useToast();
  const alerts = useOwnerAlerts();
  const load = useCallback(() => ownerNumbers(), []);
  const { data: n, error, reload } = useOwnerData(load);
  const [search, setSearch] = useState('');
  const [turningOff, setTurningOff] = useState(false);

  async function maintenanceOff() {
    if (!(await ownerConfirm('action', 'Turn off maintenance'))) return;
    setTurningOff(true);
    try {
      await ownerSetAppControls({ maintenance: false });
      haptic.success();
      toast('Maintenance is off');
      await reload();
      alerts.refresh();
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setTurningOff(false);
  }

  const people = n ? n.trainers + n.clients : null;
  const rows: { icon: IconName; title: string; value?: string; badge?: number; href: string; testID: string }[] = [
    {
      icon: 'flag-outline',
      title: 'Reports',
      badge: n?.open_reports ?? 0,
      href: '/owner/reports',
      testID: 'owner-reports',
    },
    { icon: 'people-outline', title: 'People', href: '/owner/people', testID: 'owner-people' },
    {
      icon: 'ban-outline',
      title: 'Blocked',
      value: n ? String(n.blocked) : undefined,
      href: '/owner/blocked',
      testID: 'owner-blocked',
    },
    {
      icon: 'megaphone-outline',
      title: 'Announcements',
      value: n?.announcements_live ? `${n.announcements_live} showing` : undefined,
      href: '/owner/announcements',
      testID: 'owner-announcements',
    },
    {
      icon: 'construct-outline',
      title: 'Controls',
      value: n ? (n.maintenance ? 'Maintenance on' : 'Normal') : undefined,
      href: '/owner/controls',
      testID: 'owner-controls',
    },
    { icon: 'time-outline', title: 'Activity log', href: '/owner/activity', testID: 'owner-activity' },
  ];

  return (
    <OwnerPage onRefresh={reload} testID="owner-home">
      <View style={{ gap: Spacing.two }}>
        <PageHeader title="Owner centre" />
        <Footnote>Only you can see this.</Footnote>
      </View>

      {error && !n ? (
        <LoadProblem words="Couldn’t load the Owner centre. Check your connection." error={error} onRetry={reload} />
      ) : null}

      {n && (n.urgent_reports > 0 || n.maintenance) ? (
        <View style={{ gap: Spacing.tight }}>
          {n.urgent_reports > 0 ? (
            <Notice
              tone="danger"
              action={{ label: 'Open', onPress: () => router.push('/owner/reports'), testID: 'owner-urgent-open' }}>
              {n.urgent_reports === 1 ? '1 urgent report' : `${n.urgent_reports} urgent reports`}
            </Notice>
          ) : null}
          {n.maintenance ? (
            <Notice
              tone="warning"
              action={{
                label: 'Turn off',
                onPress: maintenanceOff,
                loading: turningOff,
                testID: 'owner-maintenance-off',
              }}>
              Maintenance is on. Everyone but you sees the maintenance screen.
            </Notice>
          ) : null}
        </View>
      ) : null}

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Name, email or business"
        accessibilityLabel="Find anyone by name, email or business"
        returnKeyType="search"
        onSubmitEditing={() => {
          const q = search.trim();
          if (q) router.push({ pathname: '/owner/people', params: { q } });
        }}
        testID="owner-search"
      />

      {n ? (
        // Two rows of two (design 8.3), so each label keeps its room at 390 points.
        <View style={{ gap: Spacing.two }} testID="owner-stats">
          <StatStrip
            items={[
              { value: String(people), label: 'People', onPress: () => router.push('/owner/numbers') },
              { value: String(n.active_7d), label: 'Active this week', onPress: () => router.push('/owner/numbers') },
            ]}
          />
          <StatStrip
            items={[
              { value: String(n.paying), label: 'Paying trainers', onPress: () => router.push('/owner/numbers') },
              {
                value: String(n.open_reports),
                label: 'Open reports',
                onPress: () => router.push('/owner/reports'),
                testID: 'owner-stat-reports',
              },
            ]}
          />
        </View>
      ) : !error ? (
        <Slow>
          <Skeleton height={184} radius={16} />
        </Slow>
      ) : null}

      <View style={{ gap: Spacing.tight }}>
        <Text variant="label" tone="secondary" accessibilityRole="header">
          Look after
        </Text>
        {n || error ? (
          <Group>
            {rows.map((row, i) => (
              <ListRow
                key={row.title}
                title={row.title}
                leading={<IconTile icon={row.icon} />}
                status={
                  row.badge ? (
                    <CountBadge count={row.badge} english />
                  ) : row.value ? (
                    <Text variant="footnote" tone="secondary">
                      {row.value}
                    </Text>
                  ) : undefined
                }
                accessibilityLabel={
                  row.badge ? `${row.title}, ${row.badge} open` : row.value ? `${row.title}, ${row.value}` : row.title
                }
                onPress={() => {
                  haptic.select();
                  router.push(row.href as never);
                }}
                last={i === rows.length - 1}
                testID={row.testID}
              />
            ))}
          </Group>
        ) : (
          <Slow>
            <SkeletonRows count={6} />
          </Slow>
        )}
      </View>

      <Footnote>Everything you do here is recorded in the activity log.</Footnote>
    </OwnerPage>
  );
}
