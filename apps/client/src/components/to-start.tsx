import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { Colors } from '@/constants/theme';

// Leaves a screen that a link opened (app/i/) for the app's start: the first screen app/_layout.tsx opens now
// (lib/root-gates.ts), so Welcome when signed out, Home when signed in, and the Terms or the hold screen first
// when they apply. A Redirect to "/" can't be used: "/" is Home's address as well as Welcome's, and while Home
// is closed a move there goes nowhere.
export function ToStart() {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      const start = navigation.getState()?.routeNames[0];
      if (start) navigation.reset({ index: 0, routes: [{ name: start as never }] });
    }, [navigation]),
  );
  return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
}
