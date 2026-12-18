import { router } from 'expo-router';
import { View } from 'react-native';

import { readerTitle } from '@/components/legal/legal-reader';
import { BlockedList, SettingsPage } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Notice, Section, Skeleton, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useVisibility } from '@/lib/visibility';

// What clients see of the trainer, and the people the trainer blocked.
export default function PrivacySettings() {
  const { value, failed, retry } = useVisibility();
  return (
    <SettingsPage>
      <Section title={t('coach.settings.privacy.clientsSee')}>
        {value === undefined && failed ? (
          <Notice
            tone="danger"
            action={{
              label: t('coach.settings.privacy.tryAgain'),
              onPress: retry,
              testID: 'privacy-clients-see-retry',
            }}>
            {t('coach.settings.privacy.loadFailed')}
          </Notice>
        ) : value === undefined ? (
          // Until the switches are known: "when you're free or booked" depends on one.
          <View
            testID="loading"
            accessible
            accessibilityLabel={t('shared.blocks.loading')}
            style={{ gap: Spacing.two, paddingVertical: Spacing.one }}>
            <Skeleton width="92%" height={13} />
            <Skeleton width="60%" height={13} />
          </View>
        ) : (
          <Text variant="callout" tone="secondary" testID="privacy-clients-see">
            {value?.showWeek ? t('coach.settings.privacy.all') : t('coach.settings.privacy.noWeek')}
          </Text>
        )}
      </Section>
      <Section title={t('coach.settings.blocked.title')}>
        <BlockedList />
      </Section>
      <Group>
        <ListRow
          title={readerTitle('privacy')}
          subtitle={t('coach.settings.privacy.policy')}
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
