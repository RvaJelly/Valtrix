import { EmailRow } from '@/components/change-email';
import { BiometricRow, PasswordForm, SettingsPage } from '@/components/settings-parts';
import { SignOutOthersRow } from '@/components/sign-out-others';
import { Section, Text } from '@/components/ui';
import { t } from '@/i18n';

// The email the trainer signs in with (changed by code once email codes are on), the app lock and a new password.
export default function AccountSettings() {
  return (
    <SettingsPage>
      <Section title={t('coach.settings.account.signIn')}>
        <EmailRow />
        <BiometricRow />
        <SignOutOthersRow />
        <Text variant="footnote" tone="secondary">
          {t('coach.settings.account.note')}
        </Text>
      </Section>
      <Section title={t('coach.settings.account.password')}>
        <PasswordForm />
      </Section>
    </SettingsPage>
  );
}
