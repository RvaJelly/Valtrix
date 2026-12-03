// Direction (design-worldwide §2.6, §5.1, §5.2, §5.3, §9.1, §11): the web root's dir and lang, align(),
// langProps(), the start check and the direction path on phones, and the test builds' switches on the web.
//
// The app's direction follows the app language, never the phone's. Native "allow RTL" is off
// (plugins/with-app-direction.js), so on a phone only I18nManager.forceRTL decides it, and React Native reads it once
// per JavaScript runtime: a change of direction always writes the flag and reloads at once. On the web the direction
// is the root view's dir, and changes at once. The same file in both apps.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { useNavigationContainerRef } from 'expo-router';
import { useEffect, type PropsWithChildren } from 'react';
import { I18nManager, Platform, View, type TextStyle } from 'react-native';

import type { Dir } from './runtime';
import { NAV_KEY, RELOAD_KEY } from './storage';

const web = Platform.OS === 'web';

// react-native-web flips logical styles only under a View with dir or lang (§5.2), so on the web the whole app sits
// in one, full size. On a phone the native flag does it.
export function DirectionRoot({ dir, lang, children }: PropsWithChildren<{ dir: Dir; lang: string }>) {
  if (!web) return children;
  // react-native-web forwards dir and lang to the element; React Native's types do not list them.
  const props = { dir, lang } as object;
  return (
    <View style={{ flex: 1 }} {...props}>
      {children}
    </View>
  );
}

// <html lang dir>, which the pre-paint script in public/index.html sets from the saved language before the first
// paint (§9.1); this keeps it right after each change.
export function setDocumentLanguage(lang: string, dir: Dir): void {
  if (!web || typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
}

// textAlign at the start or the end of the reading direction (§5.3). On a phone React Native already swaps 'left'
// and 'right' in right-to-left; on the web CSS takes 'start' and 'end'.
export function align(side: 'start' | 'end'): TextStyle['textAlign'] {
  if (web) return side as TextStyle['textAlign'];
  return side === 'start' ? 'left' : 'right';
}

// The props that tell a screen reader or a browser which language a text is in (§2.2): lang on the web,
// accessibilityLanguage on iOS. Android has no such prop.
export function langProps(code: string): { lang?: string; accessibilityLanguage?: string } {
  if (web) return { lang: code };
  if (Platform.OS === 'ios') return { accessibilityLanguage: code };
  return {};
}

// What this JavaScript runtime was started with on a phone. Always left to right on the web (react-native-web's
// I18nManager.isRTL is always false; the root view decides there).
function nativeDir(): Dir {
  return I18nManager.getConstants().isRTL ? 'rtl' : 'ltr';
}

// The direction path on a phone (§2.6): write the native flag, then reload at once, never one without the other.
// `reason` is the one Expo's reload logs.
async function reloadFor(dir: Dir, reason: string): Promise<void> {
  await AsyncStorage.setItem(RELOAD_KEY, dir).catch(() => {});
  I18nManager.forceRTL(dir === 'rtl');
  await reloadAppAsync(reason);
}

// The start check (§2.6 step 2), before the splash hides: the direction of the language about to show against the
// one this runtime has. 'ok': they agree (always on the web). 'reloading': the flag was written and the app is
// reloading. 'restart': a reload for this direction already happened and the phone still has the other one, so the
// restart screen shows instead of reloading again.
export async function startCheck(dir: Dir): Promise<'ok' | 'reloading' | 'restart'> {
  if (web) return 'ok';
  const last = await AsyncStorage.getItem(RELOAD_KEY).catch(() => null);
  if (nativeDir() === dir) {
    if (last !== null) AsyncStorage.removeItem(RELOAD_KEY).catch(() => {});
    return 'ok';
  }
  if (last === dir) return 'restart';
  try {
    await reloadFor(dir, 'direction');
    return 'reloading';
  } catch {
    return 'restart';
  }
}

// A language change on a phone whose direction differs from this runtime's (§2.6 step 4). The caller has already saved
// the language and the open screens. false: the reload failed, so the restart screen shows.
export async function switchDirection(dir: Dir): Promise<boolean> {
  if (web || nativeDir() === dir) return true;
  try {
    await reloadFor(dir, 'language');
    return true;
  } catch {
    return false;
  }
}

// A change of direction needs a reload here: only on a phone, and only when it differs from this runtime's.
export function needsReload(dir: Dir): boolean {
  return !web && nativeDir() !== dir;
}

// Test builds only (EXPO_PUBLIC_I18N_PSEUDO=1, §11): on the web, ?locale=<code> shows that language for this page
// load without saving it (and preselects it on the gate), and ?i18n=keys shows every message as its key's number.
export function urlSwitches(): { locale: string | null; keys: boolean } {
  if (!web || process.env.EXPO_PUBLIC_I18N_PSEUDO !== '1' || typeof window === 'undefined') {
    return { locale: null, keys: false };
  }
  const query = new URLSearchParams(window.location.search);
  return { locale: query.get('locale'), keys: query.get('i18n') === 'keys' };
}

// After a reload that changed the direction (§2.6 step 4), the screens that were open come back once, so the person
// stays on the Language page, as after a theme change. The root layout calls this; `ready` is when its navigator is
// drawn.
let restored = false;
export function useNavAfterReload(ready: boolean): void {
  const navigation = useNavigationContainerRef();
  useEffect(() => {
    if (!ready || restored || web) return;
    restored = true;
    AsyncStorage.getItem(NAV_KEY)
      .then((raw) => {
        if (!raw) return;
        AsyncStorage.removeItem(NAV_KEY).catch(() => {});
        const state = JSON.parse(raw);
        if (state && navigation.isReady()) navigation.resetRoot(state);
      })
      .catch(() => {});
  }, [ready, navigation]);
}
