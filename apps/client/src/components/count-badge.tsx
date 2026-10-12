import { View } from 'react-native';

import { Text } from '@/components/ui';
import { Colors, Fonts, Tabular, themed } from '@/constants/theme';

// A small count in the text colour (never orange): unread Messages from Voltrix, the owner's open
// reports. Screen readers hear the row's own words, so the badge itself is hidden from them.
export function CountBadge({ count, testID }: { count: number; testID?: string }) {
  if (count <= 0) return null;
  return (
    <View
      style={styles.badge}
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text variant="footnote" style={[styles.text, Tabular]} maxFontSizeMultiplier={1.3}>
        {count > 99 ? '99+' : count}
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
    fontFamily: Fonts.textSemi,
    fontSize: 12,
    lineHeight: 16,
  },
}));
