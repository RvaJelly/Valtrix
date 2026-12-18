import { View } from 'react-native';

import { IconButton, Text } from '@/components/ui';
import { fontOf, Spacing, Tabular } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';

// A label, then − value + on one line: a program's weeks, or the weeks a workout runs in. The words a screen reader
// says for the buttons and the value are whole messages when the caller gives them (lessLabel, moreLabel,
// valueLabel); without them, the label goes into a general message as text ("Less, Weeks", "Weeks: 4 weeks").
export function Stepper({
  label,
  value,
  spoken,
  lessLabel,
  moreLabel,
  valueLabel,
  onLess,
  onMore,
  lessDisabled,
  moreDisabled,
  testID,
}: {
  label: string;
  value: string;
  // What a screen reader says for the value, when the shown one is short.
  spoken?: string;
  // What a screen reader says for −, + and the value, as whole sentences ("Less, Weeks", "Weeks: 4 weeks").
  lessLabel?: string;
  moreLabel?: string;
  valueLabel?: string;
  onLess: () => void;
  onMore: () => void;
  lessDisabled?: boolean;
  moreDisabled?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }} testID={testID}>
      <Text variant="rowTitle" style={{ flex: 1 }}>
        {label}
      </Text>
      <IconButton
        icon="remove"
        variant="tonal"
        label={lessLabel ?? t('coach.programs.stepper.less', { label })}
        onPress={() => {
          haptic.select();
          onLess();
        }}
        disabled={lessDisabled}
        testID={testID ? `${testID}-less` : undefined}
      />
      <Text
        variant="body"
        accessibilityLabel={valueLabel ?? t('coach.programs.stepper.value', { label, value: spoken ?? value })}
        accessibilityLiveRegion="polite"
        style={[Tabular, { minWidth: 92, textAlign: 'center', ...fontOf('textSemi') }]}>
        {value}
      </Text>
      <IconButton
        icon="add"
        variant="tonal"
        label={moreLabel ?? t('coach.programs.stepper.more', { label })}
        onPress={() => {
          haptic.select();
          onMore();
        }}
        disabled={moreDisabled}
        testID={testID ? `${testID}-more` : undefined}
      />
    </View>
  );
}
