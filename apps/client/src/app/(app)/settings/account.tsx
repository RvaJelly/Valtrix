import { EmailRow } from '@/components/change-email';
import { BiometricRow, PasswordForm, SettingsPage } from '@/components/settings-parts';
import { SignOutOthersRow } from '@/components/sign-out-others';
import { Section, Text } from '@/components/ui';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';

// The email the client signs in with (changed by code once email codes are on), the app lock and a new password.
export default function AccountSettings() {
  const { profile } = useAuth();
  return (
    <SettingsPage>
      <Section title={t('client.settings.account.signIn')}>
        <EmailRow />
        <BiometricRow />
        <SignOutOthersRow />
        {/* Left out until the profile says whether this is a trainer. */}
        {profile ? (
          <Text variant="footnote" tone="secondary">
            {profile.role === 'trainer' ? t('client.settings.account.trainerNote') : t('client.settings.account.note')}
          </Text>
        ) : null}
      </Section>
      <Section title={t('client.settings.account.password')}>
        <PasswordForm />
      </Section>
    </SettingsPage>
  );
}
