import { View } from 'react-native';

import { Text, useBlockLanguage } from '@/components/ui';
import { Colors, fontOf, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';

// The most a badge counts; above it, "99+".
const MOST = 99;

// A small count in the text colour (never orange): unread Messages from Voltrix, the owner's open
// reports. Screen readers hear the row's own words, so the badge itself is hidden from them.
export function CountBadge({ count, testID }: { count: number; testID?: string }) {
  const read = useBlockLanguage();
  if (count <= 0) return null;
  const shown = count > MOST ? 'more' : 'all';
  return (
    <View
      style={styles.badge}
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text variant="footnote" style={[styles.text, Tabular]} maxFontSizeMultiplier={1.3}>
        {read(() => t('shared.blocks.badge.count', { shown, count: Math.min(count, MOST) }))}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.text,
  },
  text: {
    color: Colors.background,
    ...fontOf('textSemi'),
    fontSize: 12,
    lineHeight: 16,
  },
}));
