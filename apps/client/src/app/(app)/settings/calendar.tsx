import { View } from 'react-native';

import { CalendarLinkPage } from '@/components/calendar-link-page';
import { ProfileWait, SettingsPage } from '@/components/settings-parts';
import { Notice } from '@/components/ui';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';

// Settings › Calendar link: the person's sessions in their own calendar app, as "Training with {first}".
// A trainer signed in here has one link, the one in Voltrix Coach (it holds their clients' sessions and
// their own training), so it is managed there: a new link or Turn off here would change it in Coach too.
export default function CalendarLinkSettings() {
  const { profile } = useAuth();
  // Until the profile says who this is, neither page shows: a trainer must never get the client one.
  if (!profile)
    return (
      <SettingsPage>
        <ProfileWait message={t('client.settings.wait.calendar')} />
      </SettingsPage>
    );
  if (profile.role === 'trainer') {
    return (
      <SettingsPage>
        <View testID="calendar-in-coach">
          <Notice>{t('client.settings.calendar.inCoach')}</Notice>
        </View>
      </SettingsPage>
    );
  }
  return <CalendarLinkPage app="client" />;
}
