import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

import { t } from '@/i18n';

// The phone's face or fingerprint unlock, as a code, for sentences that need its name in a grammatical form of their
// own (a `select` on it); null when the phone has none set up.
export type BiometricKind = 'faceId' | 'touchId' | 'face' | 'fingerprint' | 'other';

export async function biometricKind(): Promise<BiometricKind | null> {
  const [hasHardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  if (!hasHardware || !enrolled) return null;
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION))
    return Platform.OS === 'ios' ? 'faceId' : 'face';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT))
    return Platform.OS === 'ios' ? 'touchId' : 'fingerprint';
  return 'other';
}

// The name of the phone's face or fingerprint unlock in the person's language, to sit inside a sentence ("Turn on
// Face ID for Voltrix Coach"), or null when it has none set up. Apple's names stay as they are.
export async function biometricName(): Promise<string | null> {
  switch (await biometricKind()) {
    case null:
      return null;
    case 'faceId':
      return 'Face ID'; // i18n-ignore: Apple's name for it, the same in every language
    case 'touchId':
      return 'Touch ID'; // i18n-ignore: Apple's name for it, the same in every language
    case 'face':
      return t('shared.account.biometrics.faceUnlock');
    case 'fingerprint':
      return t('shared.account.biometrics.fingerprint');
    default:
      return t('shared.account.biometrics.other');
  }
}

// Shows the phone's own Face ID or fingerprint prompt. The phone's PIN works as a fallback.
export async function confirmIdentity(reason: string) {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel: t('shared.blocks.cancel'),
  });
  return result.success;
}
