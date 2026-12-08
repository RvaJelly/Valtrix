import { Alert, Platform } from 'react-native';

import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';

// Ask before a destructive action, with a short warning buzz on a phone. Alert.alert has no
// buttons on web. `destructive` false for an action that only puts something back (Restore).
export function confirm(title: string, message: string, action: string, destructive = true): Promise<boolean> {
  haptic.warning();
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: t('shared.blocks.cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  );
}

// Tell the person something that needs no answer.
export function notice(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}
