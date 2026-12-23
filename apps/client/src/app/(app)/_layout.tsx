import { Stack } from 'expo-router';
import { HeaderBackButton, type HeaderBackButtonProps } from 'expo-router/react-navigation';
import { useEffect, useRef } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { readerTitle } from '@/components/legal/legal-reader';
import { PushAskHost, PushNotes } from '@/components/push-ask';
import { Colors, fontOf, Layout } from '@/constants/theme';
import { t } from '@/i18n';
import { useFresh } from '@/lib/app-active';
import { useAuth } from '@/lib/auth';
import { ChatProvider } from '@/lib/chat-live';
import { startForegroundSync } from '@/lib/health/sync';
import { NoticesProvider } from '@/lib/notices';
import { useOpenFromReminder } from '@/lib/notify';
import { OwnerAlertsProvider } from '@/lib/owner-alerts';
import { usePushStatus, usePushSync, usePushTaps } from '@/lib/push';
import { refreshReminders, setReminderLead } from '@/lib/reminders';
import { useSettings } from '@/lib/settings';

// A screen opened straight from a link, a notification or a page reload on the web still
// has the tabs under it, so it gets a back arrow and the tab bar is one tap away.
export const unstable_settings = { anchor: '(tabs)' };

// The web header's back arrow. React Navigation's own button says "Go back" only when its label is the
// English "Back" and "<label>, back" otherwise, so in every other language a screen reader would hear
// an English "back". This is the same button with its spoken label translated; the phones' native
// headers keep their own.
function webBack(props: HeaderBackButtonProps & { canGoBack?: boolean }) {
  if (!props.canGoBack) return null;
  return <HeaderBackButton {...props} accessibilityLabel={t('client.home.frame.backSpoken')} testID="header-back" />;
}

export default function AppLayout() {
  // On a wide window the header's back button and actions line up with the centred column below
  // them, instead of sitting at the window's far edges. (The web header takes these container
  // styles; the phones' own headers are as wide as the screen anyway.) The back button's container is
  // the header's start, so each pads its outer edge in either direction.
  const { width } = useWindowDimensions();
  // The phone's steps are read when the app starts or comes back to the front while signed in, on an Android phone
  // with step counting on (lib/health/sync.ts). Once for the signed-in app; signing out stops it.
  useEffect(() => startForegroundSync(), []);
  const inset = Platform.OS === 'web' && width >= Layout.wide ? Math.round((width - Layout.maxClient) / 2) : 0;
  const columnHeader = inset
    ? ({
        headerLeftContainerStyle: { paddingStart: inset },
        headerRightContainerStyle: { paddingEnd: inset },
      } as object)
    : {};
  return (
    <ChatProvider>
      <NoticesProvider>
        <OwnerAlertsProvider>
          <ReminderSync />
          <PushSync />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: Colors.background },
              headerTintColor: Colors.text,
              headerTitleStyle: { ...fontOf('textSemi'), fontSize: 17 },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              // Screen readers say "Back", not "(tabs), back" (the tabs group's name). The (tabs)
              // screen's title below is set to Back for the same reason.
              headerBackTitle: t('client.home.frame.back'),
              ...(Platform.OS === 'web' ? { headerLeft: webBack } : {}),
              ...columnHeader,
              // On a wide window every pushed screen is a centred column, so nothing stretches across a PC
              // screen. The tabs keep the full width for their sidebar.
              contentStyle: {
                backgroundColor: Colors.background,
                width: '100%',
                maxWidth: Layout.maxClient,
                alignSelf: 'center',
              },
            }}>
            <Stack.Screen
              name="(tabs)"
              options={{ headerShown: false, title: t('client.home.frame.back'), contentStyle: { backgroundColor: Colors.background } }}
            />
            <Stack.Screen name="trainers/index" options={{ title: t('client.home.frame.title.trainers') }} />
            <Stack.Screen name="trainers/[id]" options={{ title: t('client.home.frame.title.trainer') }} />
            <Stack.Screen name="settings/index" options={{ title: t('client.home.frame.title.settings') }} />
            <Stack.Screen name="settings/profile" options={{ title: t('client.home.frame.title.profile') }} />
            <Stack.Screen name="settings/notifications" options={{ title: t('client.home.frame.title.notifications') }} />
            <Stack.Screen name="settings/units" options={{ title: t('client.home.frame.title.units') }} />
            <Stack.Screen name="settings/language" options={{ title: t('language.settings.title') }} />
            <Stack.Screen name="settings/appearance" options={{ title: t('client.home.frame.title.appearance') }} />
            <Stack.Screen name="settings/privacy" options={{ title: t('client.home.frame.title.privacy') }} />
            <Stack.Screen name="settings/account" options={{ title: t('client.home.frame.title.account') }} />
            <Stack.Screen name="settings/messages" options={{ title: t('client.home.frame.title.messages') }} />
            <Stack.Screen name="settings/help" options={{ title: t('client.home.frame.title.help') }} />
            <Stack.Screen name="settings/calendar" options={{ title: t('client.home.frame.title.calendarLink') }} />
            <Stack.Screen name="book" options={{ title: t('client.home.frame.title.book') }} />
            <Stack.Screen name="health" options={{ title: t('client.home.frame.title.healthForm') }} />
            <Stack.Screen name="settings/trainer/[id]" options={{ title: '' }} />
            <Stack.Screen name="workouts/[id]" options={{ title: t('client.home.frame.title.workout') }} />
            {/* No swipe back by mistake mid-workout; the workout stays on the phone anyway. */}
            <Stack.Screen name="workouts/live" options={{ title: t('client.home.frame.title.workout'), gestureEnabled: false }} />
            <Stack.Screen name="workouts/history" options={{ title: t('client.home.frame.title.history') }} />
            <Stack.Screen name="workouts/log/[id]" options={{ title: t('client.home.frame.title.workout') }} />
            <Stack.Screen name="progress/index" options={{ title: t('client.home.frame.title.progress') }} />
            <Stack.Screen name="progress/photos" options={{ title: t('client.home.frame.title.photos') }} />
            <Stack.Screen name="progress/check-in" options={{ title: t('client.home.frame.title.checkIn') }} />
            <Stack.Screen name="habits" options={{ title: t('client.home.frame.title.habits') }} />
            <Stack.Screen
              name="stories/[author]"
              options={{
                headerShown: false,
                presentation: 'fullScreenModal',
                animation: 'fade',
                contentStyle: { backgroundColor: '#000000' },
              }}
            />
            <Stack.Screen
              name="reel/[id]"
              options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#000000' } }}
            />
            <Stack.Screen name="posts/new" options={{ title: t('client.home.frame.title.newPost'), presentation: 'modal' }} />
            <Stack.Screen name="rules" options={{ title: readerTitle('community') }} />
            {/* The Owner centre has its own stack, only for the Voltrix owner (owner/_layout.tsx). */}
            <Stack.Screen name="owner" options={{ headerShown: false }} />
            <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
            <Stack.Screen
              name="call"
              options={{
                headerShown: false,
                presentation: 'fullScreenModal',
                animation: 'fade',
                gestureEnabled: false,
                contentStyle: { backgroundColor: '#0B0F1A' },
              }}
            />
          </Stack>
        </OwnerAlertsProvider>
      </NoticesProvider>
    </ChatProvider>
  );
}

// Keeps session reminders in step with the calendar and the chosen reminder time.
function ReminderSync() {
  const { settings, ready } = useSettings();
  // Allowed from the notifications sheet or the phone's settings: reminders are set again, and Home's
  // reminder card goes.
  const allowed = usePushStatus() === 'on';
  useOpenFromReminder();

  useEffect(() => {
    if (ready) setReminderLead(settings.reminder);
  }, [ready, settings.reminder, allowed]);

  // Coming back to the app after 30 seconds or more away sets the reminders again, as does news of a session or
  // a link missed while the live connection was down, and any return while live updates are down
  // (lib/app-active.ts). A quicker return, or the live connection coming back with nothing missed, sets them
  // only when they are more than ten minutes old: news that comes while the app is open sets them already
  // (lib/chat-live.tsx). At the start Home's first load sets them, so the first call here only counts as done.
  const { session } = useAuth();
  const started = useRef(false);
  useFresh(
    async () => {
      if (!started.current) {
        started.current = true;
        return true;
      }
      await refreshReminders();
      return true;
    },
    { maxAge: 600, kinds: ['session', 'link'], key: session?.user.id ?? null },
  );

  return null;
}

// Phone notifications: keeps this phone registered, opens what a tapped notification is about,
// and hosts the "Turn on notifications" sheet and the notes shown while the app is open.
function PushSync() {
  usePushSync();
  usePushTaps();
  return (
    <>
      <PushAskHost />
      <PushNotes />
    </>
  );
}
