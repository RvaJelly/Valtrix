import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { BUSINESS } from '@/components/legal/legal-content';
import { readerTitle } from '@/components/legal/legal-reader';
import { TermsAcceptedNote } from '@/components/legal/terms-notes';
import { SettingsPage } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Text } from '@/components/ui';
import { t } from '@/i18n';

// The Terms of Service, the Health and Safety Notice, the Community Rules, the Privacy Policy (the line under each
// fits one line at 360 wide; on a narrower phone or with large text it takes two, never cut short), how to contact
// Voltrix (the email address from BUSINESS, or, while Voltrix is in private testing, a plain line saying the details
// will be shown here), which version of the Terms the person accepted, and the app version.
export default function HelpSettings() {
  return (
    <SettingsPage>
      <Group>
        <ListRow
          title={readerTitle('terms')}
          subtitle={t('client.settings.help.terms')}
          leading={<IconTile icon="document-text-outline" />}
          onPress={() => router.push({ pathname: '/settings/legal/[doc]', params: { doc: 'terms' } })}
          subtitleLines={2}
          testID="help-terms"
        />
        <ListRow
          title={readerTitle('health')}
          subtitle={t('client.settings.help.health')}
          leading={<IconTile icon="fitness-outline" />}
          onPress={() => router.push({ pathname: '/settings/legal/[doc]', params: { doc: 'health' } })}
          subtitleLines={2}
          testID="help-health"
        />
        <ListRow
          title={readerTitle('community')}
          subtitle={t('client.settings.help.community')}
          leading={<IconTile icon="people-outline" />}
          onPress={() => router.push('/rules')}
          subtitleLines={2}
          testID="help-community"
        />
        <ListRow
          title={readerTitle('privacy')}
          subtitle={t('client.settings.help.privacy')}
          leading={<IconTile icon="shield-checkmark-outline" />}
          onPress={() => router.push('/settings/privacy-policy')}
          subtitleLines={2}
          testID="help-privacy"
          last
        />
      </Group>
      <Group>
        <ListRow
          title={t('client.settings.help.contact')}
          subtitle={BUSINESS.email ?? t('client.settings.help.contactSoon')}
          subtitleLines={BUSINESS.email ? 1 : 6}
          leading={<IconTile icon="mail-outline" />}
          onPress={BUSINESS.email ? () => Linking.openURL(`mailto:${BUSINESS.email}`).catch(() => {}) : undefined}
          testID="help-contact"
          last
        />
      </Group>
      <TermsAcceptedNote />
      <Text variant="footnote" tone="tertiary" style={{ textAlign: 'center' }}>
        {t('client.settings.version', { version: Constants.expoConfig?.version ?? '' })}
      </Text>
    </SettingsPage>
  );
}
