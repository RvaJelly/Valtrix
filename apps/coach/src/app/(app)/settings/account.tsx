import { EmailRow } from '@/components/change-email';
import { BiometricRow, PasswordForm, SettingsPage } from '@/components/settings-parts';
import { SignOutOthersRow } from '@/components/sign-out-others';
import { Section, Text } from '@/components/ui';

// The email the trainer signs in with (changed by code once email codes are on), the app lock and a new password.
export default function AccountSettings() {
  return (
    <SettingsPage>
      <Section title="Sign-in">
        <EmailRow />
        <BiometricRow />
        <SignOutOthersRow />
        <Text variant="footnote" tone="secondary">
          Your clients, programs and settings are saved to your account, so a new phone brings everything back.
        </Text>
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
    </SettingsPage>
  );
}
