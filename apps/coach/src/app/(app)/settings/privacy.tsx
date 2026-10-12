import { router } from 'expo-router';

import { BlockedList, SettingsPage } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Section, Text } from '@/components/ui';
import { useVisibility } from '@/lib/visibility';

// What clients see of the trainer, and the people the trainer blocked.
export default function PrivacySettings() {
  const { value } = useVisibility();
  return (
    <SettingsPage>
      <Section title="Clients see">
        <Text variant="callout" tone="secondary">
          {value?.showWeek
            ? 'Your profile, how far away you are, and when you’re free or booked (never who you’re with).'
            : 'Your profile, and how far away you are.'}
        </Text>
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
