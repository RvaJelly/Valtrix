import { useCallback } from 'react';
import { View } from 'react-native';

import { Footnote, LoadProblem, OwnerPage, Slow, useOwnerData } from '@/components/owner/parts';
import { Group, ListRow, Section, SkeletonRows, Text } from '@/components/ui';
import { Spacing, Tabular } from '@/constants/theme';
import { inEnglish, time24 } from '@/lib/format';
import { ownerNumbers, type OwnerNumbers } from '@/lib/owner';

// Numbers (design 8.3): plain rows in three groups, with the time they were counted. Identical in both apps.

type Row = [label: string, key: keyof OwnerNumbers];

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'People',
    rows: [
      ['Trainers', 'trainers'],
      ['Clients', 'clients'],
      ['Client records', 'client_records'],
      ['New in 7 days', 'new_7d'],
      ['New in 30 days', 'new_30d'],
      ['Active in 7 days', 'active_7d'],
      ['Active in 30 days', 'active_30d'],
    ],
  },
  {
    title: 'Plans',
    rows: [
      ['Paying', 'paying'],
      ['Trial', 'trial'],
      ['Free access', 'free'],
      ['Plan ended', 'lapsed'],
    ],
  },
  {
    title: 'Safety',
    rows: [
      ['Open reports', 'open_reports'],
      ['Urgent reports', 'urgent_reports'],
      ['Suspended', 'suspended'],
      ['Blocked', 'blocked'],
      ['Reels this week', 'reels_7d'],
      ['Stories showing', 'stories_live'],
      ['Comments this week', 'comments_7d'],
      ['Announcements showing', 'announcements_live'],
    ],
  },
];

export function OwnerNumbersView() {
  const load = useCallback(() => ownerNumbers(), []);
  const { data: n, error, reload } = useOwnerData(load);
  return (
    <OwnerPage onRefresh={reload} testID="owner-numbers">
      {error && !n ? (
        <LoadProblem words="Couldn’t load the numbers. Check your connection." error={error} onRetry={reload} />
      ) : null}
      {n ? (
        <>
          {GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <Group>
                {group.rows.map(([label, key], i) => (
                  <ListRow
                    key={key}
                    title={label}
                    compact
                    status={
                      <Text variant="callout" style={Tabular}>
                        {String(n[key] ?? 0)}
                      </Text>
                    }
                    last={i === group.rows.length - 1}
                  />
                ))}
              </Group>
            </Section>
          ))}
          <Footnote>{`As of ${inEnglish(() => time24(new Date(n.as_of)))}`}</Footnote>
        </>
      ) : !error ? (
        <Slow>
          <View style={{ gap: Spacing.section }}>
            <SkeletonRows count={7} />
            <SkeletonRows count={4} />
          </View>
        </Slow>
      ) : null}
    </OwnerPage>
  );
}
