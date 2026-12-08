import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { sha256Hex } from '@/lib/sha256';

// Which phone this is, for keeping suspended people out (Privacy Policy, "Your phones"). The ids are hashed
// on the phone before they leave it; the server adds its own secret and never sees them. Never the IMEI
// or the advertising id. The web has its own file (device.web.ts) with the same answers for a browser.
const KEY = 'voltrix.install-id';
const PREFIX = 'voltrix-device|'; // i18n-ignore: part of the hashed id, never shown

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Made once on this phone and kept until the app is removed.
export async function installId(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) return saved;
  } catch {}
  const made = randomId();
  try {
    await AsyncStorage.setItem(KEY, made);
  } catch {}
  return made;
}

// The Android ID (the same for both Voltrix apps signed with the same key) or the iPhone's id for vendor
// (shared by both Voltrix apps).
async function hardwareId(): Promise<string | null> {
  try {
    if (Platform.OS === 'android') return Application.getAndroidId() || null;
    if (Platform.OS === 'ios') return await Application.getIosIdForVendorAsync();
  } catch {}
  return null;
}

const hash = (id: string) => sha256Hex(PREFIX + id);

export async function deviceHashes(): Promise<{ install: string; hardware: string | null }> {
  const [install, hardware] = await Promise.all([installId(), hardwareId()]);
  return { install: hash(install), hardware: hardware ? hash(hardware) : null };
}

export const platformName = (): 'android' | 'ios' | 'web' =>
  Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';

// The store build number (versionCode on Android, CFBundleVersion on an iPhone).
export function buildNumber(): number | null {
  const n = Number(Application.nativeBuildVersion);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export const appVersion = (): string | null => Application.nativeApplicationVersion ?? null;

// "voltrix-coach/android/24": check_request() reads it from X-Client-Info. A build that doesn't know its
// number says nothing, and counts as an older build only when the owner asks for that.
export function clientInfo(app: 'coach' | 'client'): string {
  const build = buildNumber();
  return build ? `voltrix-${app}/${platformName()}/${build}` : `voltrix-${app}/${platformName()}`;
}

export const deviceLabel = () => ({
  model: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 80) || null,
  os: [Device.osName, Device.osVersion].filter(Boolean).join(' ').slice(0, 40) || null,
});
