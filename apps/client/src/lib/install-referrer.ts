import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

import { INVITE_DAYS, inviteFromReferrer } from '@/lib/invite-link';

// After Voltrix is installed from Google Play through a trainer's invite page, the Play Store hands the app
// what the page put in the store link: the invite code and, when one was picked, the page's language
// (site/src/invite.js, playLink). Nothing else about the person (Privacy Policy, Other companies). So the invite
// is waiting the first time the app opens, without the link being tapped again.
//
// Only on Android, and only in the first 30 days after the install (an invite code lasts that long). Once Play
// answers, or says this phone has no Play Store, it isn't asked again. When Play doesn't answer in time (busy
// just after the install), it is asked again at the next start, within those 30 days.
const CHECKED_KEY = 'voltrix.referrerChecked';
const WAIT_MS = 8000;
// Play's own answer that it can't give a referrer on this phone (expo-application): no Play Store, or one too old.
const NO_PLAY = 'ERR_APPLICATION_INSTALL_REFERRER_UNAVAILABLE';

type Answer<T> = { value: T } | { error: unknown } | null;

// The promise's value or error, or null when it takes longer than `ms`.
function within<T>(promise: Promise<T>, ms: number): Promise<Answer<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve({ value });
      },
      (error: unknown) => {
        clearTimeout(timer);
        resolve({ error });
      },
    );
  });
}

// The invite in the Play install referrer, or null: not Android, Play answered before, installed too long
// ago, an install from anywhere but an invite page, or Play didn't answer.
export async function installReferrerInvite(): Promise<{ code: string; lang: string | null } | null> {
  if (Platform.OS !== 'android') return null;
  try {
    if (await AsyncStorage.getItem(CHECKED_KEY)) return null;
    const installed = await within(Application.getInstallationTimeAsync(), WAIT_MS);
    if (installed && 'value' in installed && Date.now() - installed.value.getTime() > INVITE_DAYS * 86_400_000) {
      await AsyncStorage.setItem(CHECKED_KEY, '1');
      return null;
    }
    const answer = await within(Application.getInstallReferrerAsync(), WAIT_MS);
    if (!answer) return null;
    if ('error' in answer) {
      if ((answer.error as { code?: unknown } | null)?.code === NO_PLAY) await AsyncStorage.setItem(CHECKED_KEY, '1');
      return null;
    }
    await AsyncStorage.setItem(CHECKED_KEY, '1');
    return inviteFromReferrer(answer.value);
  } catch {
    return null;
  }
}
