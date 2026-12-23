import { ProfileForm, ProfilePhoto, ProfileWait, SettingsPage } from '@/components/settings-parts';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';

// Your photo and name, as trainers and other members see them.
export default function ProfileSettings() {
  const { session, profile, refreshProfile } = useAuth();
  // Without the profile the page would offer "Add a photo" and an empty name to someone who has both.
  if (!profile)
    return (
      <SettingsPage>
        <ProfileWait message={t('client.settings.wait.profile')} />
      </SettingsPage>
    );
  return (
    <SettingsPage>
      <ProfilePhoto
        userId={session?.user.id}
        name={profile.full_name ?? null}
        url={profile.avatar_url ?? null}
        onSaved={refreshProfile}
      />
      <ProfileForm
        key={profile.id}
        initialName={profile.full_name ?? ''}
        userId={session?.user.id}
        onSaved={refreshProfile}
      />
    </SettingsPage>
  );
}
