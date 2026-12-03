import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform, useWindowDimensions } from 'react-native';

import { PushAskHost, PushNotes } from '@/components/push-ask';
import { Colors, Fonts, Layout } from '@/constants/theme';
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

export default function AppLayout() {
  // On a wide window the header's back button and actions line up with the centred column below
  // them, instead of sitting at the window's far edges. (The web header takes these container
  // styles; the phones' own headers are as wide as the screen anyway.)
  const { width } = useWindowDimensions();
  const columnHeader = (max: number) => {
    const inset = Platform.OS === 'web' && width >= Layout.wide ? Math.max(0, Math.round((width - max) / 2)) : 0;
    return inset
      ? ({
          headerLeftContainerStyle: { paddingLeft: inset },
          headerRightContainerStyle: { paddingRight: inset },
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
              headerTitleStyle: { fontFamily: Fonts.textSemi, fontSize: 17 },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              // Screen readers say "Back", not "(tabs), back" (the tabs group's name). The (tabs)
              // screen's title below is set to 'Back' for the same reason.
              headerBackTitle: 'Back',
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
              options={{ headerShown: false, title: 'Back', contentStyle: { backgroundColor: Colors.background } }}
            />
            <Stack.Screen name="clients/new" options={{ title: 'New client', presentation: 'modal' }} />
            {/* A client's page has two columns on a wide window, so its column is wider. */}
            <Stack.Screen
              name="clients/[id]/index"
              options={{
                title: 'Client',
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
            <Stack.Screen name="clients/[id]/sessions" options={{ title: 'Sessions' }} />
            <Stack.Screen name="clients/[id]/money" options={{ title: 'Money' }} />
            <Stack.Screen name="clients/[id]/health" options={{ title: 'Health form' }} />
            <Stack.Screen name="sessions/new" options={{ title: 'Book a session', presentation: 'modal' }} />
            <Stack.Screen name="sessions/[id]" options={{ title: 'Session' }} />
            <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
            <Stack.Screen name="settings/profile" options={{ title: 'Profile' }} />
            <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
            <Stack.Screen name="settings/units" options={{ title: 'Workouts and units' }} />
            <Stack.Screen name="settings/language" options={{ title: t('language.settings.title') }} />
            <Stack.Screen name="settings/prices" options={{ title: 'Sessions and prices' }} />
            <Stack.Screen name="settings/appearance" options={{ title: 'Appearance' }} />
            <Stack.Screen name="settings/privacy" options={{ title: 'Privacy and blocked people' }} />
            <Stack.Screen name="settings/account" options={{ title: 'Account and password' }} />
            <Stack.Screen name="settings/messages" options={{ title: 'Messages from Voltrix' }} />
            <Stack.Screen name="settings/help" options={{ title: 'Help' }} />
            <Stack.Screen name="settings/booking" options={{ title: 'Online booking' }} />
            <Stack.Screen name="settings/calendar" options={{ title: 'Calendar link' }} />
            <Stack.Screen name="settings/privacy-policy" options={{ title: 'Privacy Policy' }} />
            <Stack.Screen name="admin" options={{ title: 'All trainers' }} />
            <Stack.Screen name="needs-you" options={{ title: 'Needs you' }} />
            <Stack.Screen name="earnings" options={{ title: 'Earnings' }} />
            <Stack.Screen name="owed" options={{ title: 'Who owes you' }} />
            <Stack.Screen name="requests" options={{ title: 'Requests' }} />
            <Stack.Screen name="news" options={{ title: 'Updates' }} />
            <Stack.Screen
              name="subscribe"
              options={{ title: STORE_BUILD ? 'Early access' : 'Subscription', presentation: 'modal' }}
            />
            <Stack.Screen name="workouts/new" options={{ title: 'New workout', presentation: 'modal' }} />
            <Stack.Screen name="workouts/[id]" options={{ title: 'Workout', headerTitle: '' }} />
            <Stack.Screen name="programs/new" options={{ title: 'New program', presentation: 'modal' }} />
            <Stack.Screen name="programs/[id]" options={{ title: 'Program', headerTitle: '' }} />
            <Stack.Screen name="templates/[slug]" options={{ title: 'Voltrix template', headerTitle: '' }} />
            <Stack.Screen name="exercises/index" options={{ title: 'Exercise library' }} />
            <Stack.Screen name="exercises/new" options={{ title: 'New exercise', presentation: 'modal' }} />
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
            <Stack.Screen name="posts/new" options={{ title: 'New post', presentation: 'modal' }} />
            <Stack.Screen name="rules" options={{ title: 'Community Rules' }} />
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
