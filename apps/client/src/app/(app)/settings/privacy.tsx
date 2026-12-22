import { router } from 'expo-router';

import { readerTitle } from '@/components/legal/legal-reader';
import { BlockedList, SettingsPage, useMyTrainers } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Section, Text } from '@/components/ui';
import { t, type Args } from '@/i18n';

// What trainers see, and the people the client blocked. Someone with no trainer yet reads what one
// will see when they join.
export default function PrivacySettings() {
  const { trainers } = useMyTrainers();
  // Whether the person has a trainer yet: with none, the page says what one will see.
  const which: PrivacyTrainers = trainers && !trainers.length ? 'none' : 'some';
  return (
    <SettingsPage>
      <Section title={t('client.settings.privacy.trainersSee.title', { trainers: which })}>
        <Text variant="callout" tone="secondary">
          {t('client.settings.privacy.trainersSee.text', { trainers: which })}
        </Text>
      </Section>
      <Section title={t('client.settings.blocked.title')}>
        <BlockedList />
      </Section>
      <Group>
        <ListRow
          title={readerTitle('privacy')}
          subtitle={t('client.settings.privacy.policy')}
          titleLines={0}
          subtitleLines={4}
          leading={<IconTile icon="shield-checkmark-outline" />}
          onPress={() => router.push('/settings/privacy-policy')}
          testID="privacy-policy-row"
          last
        />
      </Group>
    </SettingsPage>
  );
}

type PrivacyTrainers = Args['client.settings.privacy.trainersSee.title']['trainers'];
