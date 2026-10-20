import { router } from 'expo-router';
import { View } from 'react-native';

import { BlockedList, SettingsPage } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Notice, Section, Skeleton, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useVisibility } from '@/lib/visibility';

// What clients see of the trainer, and the people the trainer blocked.
export default function PrivacySettings() {
  const { value, failed, retry } = useVisibility();
  return (
    <SettingsPage>
      <Section title="Clients see">
        {value === undefined && failed ? (
          <Notice tone="danger" action={{ label: 'Try again', onPress: retry, testID: 'privacy-clients-see-retry' }}>
            What clients see couldn’t be loaded.
          </Notice>
        ) : value === undefined ? (
          // Until the switches are known: "when you're free or booked" depends on one.
          <View
            testID="privacy-clients-see-loading"
            accessible
            accessibilityLabel="Loading"
            style={{ gap: Spacing.two, paddingVertical: Spacing.one }}>
            <Skeleton width="92%" height={13} />
            <Skeleton width="60%" height={13} />
          </View>
        ) : (
          <Text variant="callout" tone="secondary" testID="privacy-clients-see">
            {value?.showWeek
              ? 'Your profile, how far away you are, and when you’re free or booked (never who you’re with).'
              : 'Your profile, and how far away you are.'}
          </Text>
        )}
      </Section>
      <Section title="Blocked people">
        <BlockedList />
      </Section>
      <Group>
        <ListRow
          title="Privacy Policy"
          subtitle="How Voltrix uses your information"
          subtitleLines={2}
          leading={<IconTile icon="shield-checkmark-outline" />}
          onPress={() => router.push('/settings/privacy-policy')}
          testID="privacy-policy-row"
          last
        />
      </Group>
    </SettingsPage>
  );
}
