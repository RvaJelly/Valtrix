import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useToast } from '@/components/toast';
import { ErrorText, Group, IconTile, ListRow, Text, Toggle } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing, themed } from '@/constants/theme';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useVisibility, type Visibility } from '@/lib/visibility';

// Settings: who can find the trainer in Voltrix. Ghost mode takes them out of the Trainers list (only their
// own clients can open their profile; stories and reels still show); "Show my free and booked times" shows
// their week to anyone who can open their profile (never who with). Each switch saves by itself.
// Hidden until the switches have loaded, and on an older database without them.
export function VisibilitySettings() {
  const { value, change } = useVisibility();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  if (!value) return null;

  async function save(patch: Partial<Visibility>, done: string) {
    setError(null);
    try {
      await change(patch);
      toast(done);
    } catch (e) {
      haptic.warning();
      setError(plainError(e, 'That didn’t save. Check your connection and try again.'));
    }
  }

  return (
    <View style={{ gap: Spacing.two }} testID="visibility-settings">
      <Group>
        <ListRow
          title="Ghost mode"
          subtitle={
            <Text variant="footnote" tone="secondary">
              You leave the Trainers list and only your clients can open your profile. Your stories and reels still
              show.
            </Text>
          }
          leading={<IconTile icon="eye-off-outline" />}
          trailing={
            <Toggle
              accessibilityLabel="Ghost mode: leave the Trainers list"
              value={value.ghost}
              onValueChange={(on) =>
                save({ ghost: on }, on ? 'Ghost mode on. You’re out of the Trainers list.' : 'Ghost mode off.')
              }
              testID="visibility-ghost"
            />
          }
        />
        <ListRow
          title="Show my free and booked times"
          titleLines={0}
          subtitle={
            <Text variant="footnote" tone="secondary">
              Anyone who can open your profile sees when you’re free, never who you’re with.
            </Text>
          }
          leading={<IconTile icon="calendar-clear-outline" />}
          trailing={
            <Toggle
              accessibilityLabel="Show my free and booked times"
              value={value.showWeek}
              onValueChange={(on) =>
                save(
                  { showWeek: on },
                  on ? 'Your free and booked times show.' : 'Your free and booked times are hidden.',
                )
              }
              testID="visibility-week"
            />
          }
          last
        />
      </Group>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// Home's quiet note while ghost mode is on: a small soft box that opens Settings, where it turns off. One
// line on a phone at standard text size; it wraps calmly at large text.
export function GhostNote() {
  // Home shows often: what Settings or Home loaded in the last 30 seconds is fresh enough.
  const { value } = useVisibility(30);
  const [hovered, setHovered] = useState(false);
  if (!value?.ghost) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ghost mode on. You’re out of the Trainers list."
      accessibilityHint="Opens Settings"
      onPress={() => router.push('/settings')}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID="home-ghost-note"
      style={({ pressed }) => [
        styles.note,
        Platform.OS === 'web' && { cursor: 'pointer' },
        (pressed || hovered) && { backgroundColor: Colors.tintPressed },
      ]}>
      <Ionicons name="eye-off-outline" size={16} color={Colors.textSecondary} />
      <Text variant="footnote" tone="secondary" style={styles.words}>
        <Text variant="footnote" style={{ fontFamily: Fonts.textMedium }}>
          Ghost mode on.
        </Text>{' '}
        You’re out of the Trainers list.
      </Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  note: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 36,
    paddingVertical: Spacing.one + 2,
    paddingLeft: Spacing.tight,
    paddingRight: Spacing.three,
    borderRadius: Radius.large,
    backgroundColor: Colors.tint,
  },
  words: {
    flexShrink: 1,
  },
}));
