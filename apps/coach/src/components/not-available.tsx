import { View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { t } from '@/i18n';

// What someone who isn't an owner meets at the Owner centre's address (an old link, a typed address): a page of its
// own, in their language and their direction, not part of the English, left-to-right Owner centre (design-worldwide
// 5.4). `onBack` returns to where they were. Identical in both apps.
export function NotAvailable({ onBack }: { onBack: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: Colors.background, padding: Spacing.gutter }}>
      <EmptyState
        icon="lock-closed-outline"
        title={t('shared.blocks.notAvailable.title')}
        message={t('shared.blocks.notAvailable.message')}
        action={
          <Button title={t('shared.blocks.notAvailable.back')} variant="secondary" size="medium" onPress={onBack} />
        }
        testID="owner-not-available"
      />
    </View>
  );
}
