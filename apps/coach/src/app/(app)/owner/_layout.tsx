import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { LtrOnly } from '@/components/dir';
import { Button, EmptyState, IconButton } from '@/components/ui';
import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { useAccountStatus } from '@/lib/account-status';
import { ownerConfirm } from '@/lib/owner-confirm';

// The Owner centre: only for the Voltrix owner (the server refuses everyone else anyway). Opening it asks
// for Face ID or a fingerprint, unless that was done in the last 5 minutes; cancelling goes back to where
// the owner was. Identical in both apps.

// A link straight to a person or a report still has the Owner centre's first page under it.
export const unstable_settings = { initialRouteName: 'index' };

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function OwnerLayout() {
  // Settled: this account's own answer, so the owner never meets "This page isn't available" on the way in.
  const { owner, settled } = useAccountStatus();
  const [confirmed, setConfirmed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!owner) return;
    let live = true;
    ownerConfirm('open', 'Open the Owner centre').then((ok) => {
      if (!live) return;
      setConfirmed(ok);
      if (!ok) leave();
    });
    return () => {
      live = false;
    };
  }, [owner]);

  if (!settled) return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
  if (!owner) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, padding: Spacing.gutter }}>
        <EmptyState
          icon="lock-closed-outline"
          title="This page isn’t available"
          message="It’s only for the people who run Voltrix."
          action={<Button title="Go back" variant="secondary" size="medium" onPress={leave} />}
          testID="owner-not-available"
        />
      </View>
    );
  }
  if (!confirmed) return <View style={{ flex: 1, backgroundColor: Colors.background }} />;

  // The Owner centre is English only (decision 19), so it stays left to right in every language, its headers and
  // back arrows too (DESIGN 5.4).
  return (
    <LtrOnly style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Colors.background },
          headerTintColor: Colors.text,
          headerTitleStyle: { fontFamily: Fonts.textSemi, fontSize: 17 },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerBackTitle: 'Back',
          contentStyle: {
            backgroundColor: Colors.background,
            width: '100%',
            maxWidth: Layout.maxCoach,
            alignSelf: 'center',
          },
        }}>
        <Stack.Screen
          name="index"
          options={{
            title: '',
            // The first page of this stack has nothing under it in the stack, so it brings its own way back.
            headerLeft: () => (
              <IconButton
                icon={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'}
                label="Back"
                onPress={leave}
                testID="owner-back"
              />
            ),
          }}
        />
        <Stack.Screen name="numbers" options={{ title: 'Numbers' }} />
        <Stack.Screen name="people" options={{ title: 'People' }} />
        <Stack.Screen name="person/[id]" options={{ title: '' }} />
        <Stack.Screen name="content/[id]" options={{ title: 'Content' }} />
        <Stack.Screen name="reports" options={{ title: 'Reports' }} />
        <Stack.Screen name="report/[id]" options={{ title: 'Report' }} />
        <Stack.Screen name="blocked" options={{ title: 'Blocked' }} />
        <Stack.Screen name="announcements" options={{ title: 'Announcements' }} />
        <Stack.Screen name="controls" options={{ title: 'Controls' }} />
        <Stack.Screen name="activity" options={{ title: 'Activity log' }} />
      </Stack>
    </LtrOnly>
  );
}
