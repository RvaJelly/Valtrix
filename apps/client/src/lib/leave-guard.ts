import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';

import { t } from '@/i18n';
import { confirm } from '@/lib/confirm';

// While `active`, leaving the screen (back, swipe, header button) asks first. On the web a reload or
// the browser's own back button isn't asked about. `message`, in the person's language, says what isn't saved
// when the page knows better than "Your changes aren’t saved."
export function useLeaveGuard(active: boolean, message?: string) {
  const navigation = useNavigation();
  usePreventRemove(active, ({ data }) => {
    confirm(
      t('shared.blocks.leave.title'),
      message ?? t('shared.blocks.leave.unsaved'),
      t('shared.blocks.leave.leave'),
    ).then((ok) => {
      if (ok) navigation.dispatch(data.action);
    });
  });
}
