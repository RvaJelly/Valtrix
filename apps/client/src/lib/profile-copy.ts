import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { PROFILE_COPY_PREFIX, profileCopy, profileCopyKey, readProfileCopy } from '@/lib/start-rules';

// The phone's copy of the signed-in person's own profile, so the app can open on weak or no signal without
// waiting for it (lib/auth.tsx). One person's copy at most: keeping a copy removes anyone else's, and signing out
// (also after deleting the account, or when the server ends the login) removes it. The steps run one after
// another, so a copy kept just before a sign-out can't land after it.

// No storage on the web's server render.
const usable = !(Platform.OS === 'web' && typeof window === 'undefined');
let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(step: () => Promise<T>): Promise<T> {
  const run = queue.then(step, step);
  queue = run.catch(() => {});
  return run;
}

async function copyKeys(): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PROFILE_COPY_PREFIX));
}

// This person's copy read with these columns, or null.
export function readCopy<P extends { id: string }>(userId: string, columns: string): Promise<P | null> {
  if (!usable) return Promise.resolve(null);
  return inTurn(async () =>
    readProfileCopy<P>(await AsyncStorage.getItem(profileCopyKey(userId)), userId, columns),
  ).catch(() => null);
}

export function keepCopy(profile: { id: string }, columns: string): Promise<void> {
  if (!usable) return Promise.resolve();
  return inTurn(async () => {
    const others = (await copyKeys()).filter((key) => key !== profileCopyKey(profile.id));
    if (others.length) await AsyncStorage.multiRemove(others);
    await AsyncStorage.setItem(profileCopyKey(profile.id), profileCopy(profile, columns));
  }).catch(() => {});
}

export function forgetCopies(): Promise<void> {
  if (!usable) return Promise.resolve();
  return inTurn(async () => {
    const keys = await copyKeys();
    if (keys.length) await AsyncStorage.multiRemove(keys);
  }).catch(() => {});
}
