import { ProfileEditor } from '@/components/profile-editor';
import { ProfileWait, SettingsPage } from '@/components/settings-parts';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';

// The trainer's profile, as clients see it in the Voltrix app.
export default function ProfileSettings() {
  const { profile, profileStatus, refreshProfile } = useAuth();
  // The editor copies the profile once, so it waits for the server's (lib/auth.tsx may show the phone's copy).
  if (!profile || profileStatus !== 'fresh') {
    return (
      <SettingsPage>
        <ProfileWait message={t('coach.settings.profile.loadFailed')} />
      </SettingsPage>
    );
  }
  return <ProfileEditor key={profile.id} profile={profile} onSaved={refreshProfile} />;
}
