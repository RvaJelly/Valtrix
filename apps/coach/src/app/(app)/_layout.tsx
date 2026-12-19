import { Stack } from 'expo-router';
import { HeaderBackButton, type HeaderBackButtonProps } from 'expo-router/react-navigation';
import { useEffect } from 'react';
import { AppState, Platform, useWindowDimensions } from 'react-native';

import { readerTitle } from '@/components/legal/legal-reader';
import { PushAskHost, PushNotes } from '@/components/push-ask';
import { Colors, fontOf, Layout } from '@/constants/theme';
import { t } from '@/i18n';
import { STORE_BUILD } from '@/lib/access';
import { ChatProvider } from '@/lib/chat-live';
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
  return <HeaderBackButton {...props} accessibilityLabel={t('coach.frame.backSpoken')} testID="header-back" />;
}

export default function AppLayout() {
  // On a wide window the header's back button and actions line up with the centred column below
  // them, instead of sitting at the window's far edges. (The web header takes these container
  // styles; the phones' own headers are as wide as the screen anyway.)
  const { width } = useWindowDimensions();
  const columnHeader = (max: number) => {
    const inset = Platform.OS === 'web' && width >= Layout.wide ? Math.max(0, Math.round((width - max) / 2)) : 0;
    return inset
      ? ({
          headerLeftContainerStyle: { paddingStart: inset },
          headerRightContainerStyle: { paddingEnd: inset },
        } as object)
      : {};
  };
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
              // screen's title below is set to 'Back' for the same reason.
              headerBackTitle: t('coach.frame.back'),
              ...(Platform.OS === 'web' ? { headerLeft: webBack } : {}),
              ...columnHeader(Layout.maxCoach),
              // On a wide window every pushed screen is a centred column, so nothing stretches across a PC
              // screen. The tabs keep the full width for their sidebar.
              contentStyle: {
                backgroundColor: Colors.background,
                width: '100%',
                maxWidth: Layout.maxCoach,
                alignSelf: 'center',
              },
            }}>
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: false,
                title: t('coach.frame.back'),
                contentStyle: { backgroundColor: Colors.background },
              }}
            />
            <Stack.Screen name="clients/new" options={{ title: t('coach.frame.title.newClient'), presentation: 'modal' }} />
            {/* A client's page has two columns on a wide window, so its column is wider. */}
            <Stack.Screen
              name="clients/[id]/index"
              options={{
                title: t('coach.frame.title.client'),
                headerTitle: '',
                ...columnHeader(Layout.maxCoachWide),
                contentStyle: {
                  backgroundColor: Colors.background,
                  width: '100%',
                  maxWidth: Layout.maxCoachWide,
                  alignSelf: 'center',
                },
              }}
            />
            <Stack.Screen name="clients/[id]/sessions" options={{ title: t('coach.frame.title.sessions') }} />
            <Stack.Screen name="clients/[id]/money" options={{ title: t('coach.frame.title.money') }} />
            <Stack.Screen name="clients/[id]/health" options={{ title: t('coach.frame.title.healthForm') }} />
            <Stack.Screen
              name="sessions/new"
              options={{ title: t('coach.frame.title.bookSession'), presentation: 'modal' }}
            />
            <Stack.Screen name="sessions/[id]" options={{ title: t('coach.frame.title.session') }} />
            <Stack.Screen name="settings/index" options={{ title: t('coach.frame.title.settings') }} />
            <Stack.Screen name="settings/profile" options={{ title: t('coach.frame.title.profile') }} />
            <Stack.Screen name="settings/notifications" options={{ title: t('coach.frame.title.notifications') }} />
            <Stack.Screen name="settings/units" options={{ title: t('coach.frame.title.units') }} />
            <Stack.Screen name="settings/language" options={{ title: t('language.settings.title') }} />
            <Stack.Screen name="settings/prices" options={{ title: t('coach.frame.title.prices') }} />
            <Stack.Screen name="settings/appearance" options={{ title: t('coach.frame.title.appearance') }} />
            <Stack.Screen name="settings/privacy" options={{ title: t('coach.frame.title.privacy') }} />
            <Stack.Screen name="settings/account" options={{ title: t('coach.frame.title.account') }} />
            <Stack.Screen name="settings/messages" options={{ title: t('coach.frame.title.messages') }} />
            <Stack.Screen name="settings/help" options={{ title: t('coach.frame.title.help') }} />
            <Stack.Screen name="settings/booking" options={{ title: t('coach.frame.title.booking') }} />
            <Stack.Screen name="settings/calendar" options={{ title: t('coach.frame.title.calendarLink') }} />
            {/* The legal pages name themselves (legal-reader.tsx), so their titles always match the documents'. */}
            <Stack.Screen name="settings/privacy-policy" options={{ title: readerTitle('privacy') }} />
            <Stack.Screen name="admin" options={{ title: t('coach.frame.title.allTrainers') }} />
            <Stack.Screen name="needs-you" options={{ title: t('coach.frame.title.needsYou') }} />
            <Stack.Screen name="earnings" options={{ title: t('coach.frame.title.earnings') }} />
            <Stack.Screen name="owed" options={{ title: t('coach.frame.title.owed') }} />
            <Stack.Screen name="requests" options={{ title: t('coach.frame.title.requests') }} />
            <Stack.Screen name="news" options={{ title: t('coach.frame.title.updates') }} />
            <Stack.Screen
              name="subscribe"
              options={{
                title: t('coach.frame.title.subscription', { build: STORE_BUILD ? 'store' : 'direct' }),
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="workouts/new"
              options={{ title: t('coach.frame.title.newWorkout'), presentation: 'modal' }}
            />
            <Stack.Screen name="workouts/[id]" options={{ title: t('coach.frame.title.workout'), headerTitle: '' }} />
            <Stack.Screen
              name="programs/new"
              options={{ title: t('coach.frame.title.newProgram'), presentation: 'modal' }}
            />
            <Stack.Screen name="programs/[id]" options={{ title: t('coach.frame.title.program'), headerTitle: '' }} />
            <Stack.Screen
              name="templates/[slug]"
              options={{ title: t('coach.frame.title.template'), headerTitle: '' }}
            />
            <Stack.Screen name="exercises/index" options={{ title: t('coach.frame.title.exercises') }} />
            <Stack.Screen
              name="exercises/new"
              options={{ title: t('coach.frame.title.newExercise'), presentation: 'modal' }}
            />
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
            <Stack.Screen name="posts/new" options={{ title: t('coach.frame.title.newPost'), presentation: 'modal' }} />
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

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshReminders();
    });
    return () => sub.remove();
  }, []);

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
