// Sample 3 of the literal-guard tests: physical sides, I18nManager and fonts inside StyleSheet.create. Hand count
// (i18n/tests/literals-scanner.test.mjs): no-physical-sides 9 (S1-S9), no-static-fonts 2 (F1, F2), no-literal-text 1.
import * as RN from 'react-native';
import { I18nManager, StyleSheet, Text } from 'react-native'; // S1
import { Fonts, Type } from '@/constants/theme';

RN.I18nManager.allowRTL(true); // S2

const styles = StyleSheet.create({
  title: { fontFamily: Fonts.heading, marginLeft: 8, textAlign: 'left' }, // F1 S3 S4
  body: { ...Type.body, paddingRight: 4 }, // F2 S5
  badge: { position: 'absolute', right: 0, borderTopLeftRadius: 4 }, // S6 S7
  centre: { textAlign: 'center', marginStart: 8 },
});

const status = { left: 'Left' }; // a word, not a side: no-literal-text only

export function SampleSides() {
  return <Text style={[styles.title, { textAlign: I18nManager.isRTL ? 'right' : 'left' }]}>{status.left}</Text>; // S8 S9
}

export const fixedFont = { fontFamily: Fonts.body };
