import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';

import { AppLock } from '@/components/app-lock';
import { ToastProvider } from '@/components/toast';
import { FONT_FILES } from '@/constants/fonts';
import { Colors } from '@/constants/theme';
import { LanguageNotice, LanguageProvider, useI18n, useNavAfterReload } from '@/i18n';
import { Restart } from '@/i18n/restart';
import { coachAccess } from '@/lib/access';
import { AccountStatusProvider, useAccountStatus } from '@/lib/account-status';
import { AuthProvider, useAuth } from '@/lib/auth';
import { finishStoppingPush } from '@/lib/push';
import { gateFacts, rootGates } from '@/lib/root-gates';
import { SettingsProvider, useSettings } from '@/lib/settings';
import { TermsProvider, useTerms } from '@/lib/terms';
import { hideWebSplash } from '@/lib/web-splash';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { loading: authLoading, session, profile, profileStatus, recovering } = useAuth();
  const { ready } = useSettings();
  const language = useI18n();
  const terms = useTerms();
  const status = useAccountStatus();
  // A font that fails to load, or takes more than 3 seconds, falls back to the system font, so it
  // never keeps the app from starting. On the web the fonts load from public/index.html instead.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  const [fontsLate, setFontsLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontsLate(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  const loading =
    authLoading || !ready || terms.status === 'loading' || !status.ready || !(fontsLoaded || fontError || fontsLate);

  useEffect(() => {
    if (fontError) console.warn('Fonts failed to load', fontError);
  }, [fontError]);

  // Signed out while offline: drop this phone's notification token now.
  useEffect(() => {
    if (!authLoading && !session) finishStoppingPush();
  }, [authLoading, session]);

  useEffect(() => {
    if (loading) return;
    SplashScreen.hideAsync();
    hideWebSplash();
  }, [loading]);

  // After a reload that changed the direction, the screens that were open come back (design-worldwide §2.6).
  useNavAfterReload(!loading && !language.restart);

  if (loading) return null;

  // The language's direction needs a fresh start that did not happen by itself (design-worldwide §2.6).
  if (language.restart) return <Restart />;

  // The screens at the root and the rule that opens each: lib/root-gates.ts, in order.
  const facts = gateFacts({
    languageChosen: language.chosen,
    held: status.held,
    terms: terms.status,
    session: !!session,
    recovering,
    profile,
    profileStatus,
    hasAccess: coachAccess(profile).kind !== 'none',
  });
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
      }}>
      {rootGates(facts).map((gate) => (
        <Stack.Protected key={gate.id} guard={gate.guard}>
          <Stack.Screen name={gate.screen} options={gate.options} />
        </Stack.Protected>
      ))}
    </Stack>
  );
}

export default function RootLayout() {
  // The account's standing and the Terms sit above the settings: a theme change redraws everything under
  // the settings, and either loading again there would put the app back on its first screen. The
  // standing wraps the Terms, so a held account never meets the Terms screen. The language sits between
  // them: a change of language redraws everything under the settings too (design-worldwide §2.6).
  return (
    <AuthProvider>
      <AccountStatusProvider app="coach">
        <TermsProvider app="coach">
          <LanguageProvider app="coach">
            <SettingsProvider>
              <ThemedStatusBar />
              <ToastProvider>
                <RootNavigator />
                <LanguageNotice />
              </ToastProvider>
              <AppLock />
            </SettingsProvider>
          </LanguageProvider>
        </TermsProvider>
      </AccountStatusProvider>
    </AuthProvider>
  );
}

// The status bar and the window behind the app follow the theme, so Android never shows a white
// root between screens.
function ThemedStatusBar() {
  const background = Colors.background;
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);
  return <StatusBar style={Colors.scheme === 'light' ? 'dark' : 'light'} />;
}
