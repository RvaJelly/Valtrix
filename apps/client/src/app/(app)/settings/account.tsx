import { EmailRow } from '@/components/change-email';
import { BiometricRow, PasswordForm, SettingsPage } from '@/components/settings-parts';
import { SignOutOthersRow } from '@/components/sign-out-others';
import { Section, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';

// The email the client signs in with (changed by code once email codes are on), the app lock and a new password.
export default function AccountSettings() {
  const { profile } = useAuth();
  return (
    <SettingsPage>
      <Section title="Sign-in">
        <EmailRow />
        <BiometricRow />
        <SignOutOthersRow />
        {/* Left out until the profile says whether this is a trainer. */}
        {profile ? (
          <Text variant="footnote" tone="secondary">
            {profile.role === 'trainer'
              ? 'These settings stay on this phone, so Voltrix Coach is not changed.'
              : 'Your training and settings are saved to your account, so a new phone brings everything back.'}
          </Text>
        ) : null}
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
    </SettingsPage>
  );
}
