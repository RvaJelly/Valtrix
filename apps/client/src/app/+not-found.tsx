import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';

export default function NotFound() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: Spacing.four }}>
      <Stack.Screen options={{ headerShown: false }} />
      <EmptyState
        icon="compass-outline"
        title={t('shared.blocks.notFound.title')}
        message={t('shared.blocks.notFound.message')}
        action={<Button title={t('shared.blocks.notFound.start')} onPress={() => router.replace('/')} />}
      />
    </View>
  );
}
