import { View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Button, Text } from '@/components/ui';
import { Colors, Spacing, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';

// What the person agrees to before Voltrix reads their steps (PLAN H1, decision 6), and before Health Connect's own
// permission screen: what is read, who sees it, where it is kept and how to stop. Google Play counts sending the
// steps to the trainer as sharing, which needs this consent first.
const POINTS: readonly { icon: 'footsteps-outline' | 'people-outline' | 'shield-checkmark-outline'; key: Key }[] = [
  { icon: 'footsteps-outline', key: 'client.health.consent.read' },
  { icon: 'people-outline', key: 'client.health.consent.seen' },
  { icon: 'shield-checkmark-outline', key: 'client.health.consent.stop' },
];

export function HealthConsentSheet({
  visible,
  busy,
  onAgree,
  onClose,
}: {
  visible: boolean;
  busy?: boolean;
  onAgree: () => void;
  onClose: () => void;
}) {
  return (
    // The title is part of the sheet's words, not its one-line header, so a longer language wraps it.
    <Sheet visible={visible} onClose={onClose}>
      <Text variant="title" accessibilityRole="header">
        {t('client.health.consent.title')}
      </Text>
      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.key} style={styles.point}>
            <Ionicons name={p.icon} size={20} color={Colors.textSecondary} />
            <Text variant="body" style={{ flex: 1 }}>
              {t(p.key)}
            </Text>
          </View>
        ))}
      </View>
      <Button
        title={t('client.health.consent.agree')}
        onPress={onAgree}
        loading={busy}
        testID="health-consent-agree"
      />
      <Button
        title={t('client.health.consent.notNow')}
        variant="ghost"
        onPress={onClose}
        disabled={busy}
        testID="health-consent-not-now"
      />
    </Sheet>
  );
}

const styles = themed(() => ({
  points: {
    gap: Spacing.three,
    paddingBottom: Spacing.two,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.tight,
  },
}));
