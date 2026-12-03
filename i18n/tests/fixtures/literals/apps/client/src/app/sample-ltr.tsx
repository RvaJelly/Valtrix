// voltrix: ltr-only, a chart axis drawn inside <LtrOnly>
// Sample 4 of the literal-guard tests: the ltr-only first line lets side keys and textAlign through, not I18nManager.
// Hand count (i18n/tests/literals-scanner.test.mjs): no-physical-sides 1 (the import), no-literal-text 1 (counted
// although an eslint-disable comment silences it in ESLint), eslint-disable 1.
import { I18nManager, StyleSheet, View } from 'react-native';

export default function SampleLtr() {
  // eslint-disable-next-line voltrix/no-literal-text -- a sample of a counted disable
  const caption = 'Weekly volume';
  return <View accessibilityLabel={caption} style={[styles.axis, { left: I18nManager.isRTL ? 0 : 4 }]} />;
}

const styles = StyleSheet.create({ axis: { marginLeft: 12, paddingRight: 4, textAlign: 'right' } });
