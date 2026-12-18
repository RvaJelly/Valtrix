import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useToast } from '@/components/toast';
import { ErrorText, Group, IconTile, ListRow, Text, Toggle } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, themed } from '@/constants/theme';
import { t, T } from '@/i18n';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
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
      setError(plainError(e, t('coach.settings.visibility.saveFailed')));
    }
  }

  return (
    <View style={{ gap: Spacing.two }} testID="visibility-settings">
      <Group>
        <ListRow
          title={t('coach.settings.visibility.ghost.title')}
          titleLines={0}
          subtitle={
            <Text variant="footnote" tone="secondary">
              {t('coach.settings.visibility.ghost.subtitle')}
            </Text>
          }
          leading={<IconTile icon="eye-off-outline" />}
          trailing={
            <Toggle
              accessibilityLabel={t('coach.settings.visibility.ghost.spoken')}
              value={value.ghost}
              onValueChange={(on) =>
                save(
                  { ghost: on },
                  on ? t('coach.settings.visibility.ghost.on') : t('coach.settings.visibility.ghost.off'),
                )
              }
              testID="visibility-ghost"
            />
          }
        />
        <ListRow
          title={t('coach.settings.visibility.week.title')}
          titleLines={0}
          subtitle={
            <Text variant="footnote" tone="secondary">
              {t('coach.settings.visibility.week.subtitle')}
            </Text>
          }
          leading={<IconTile icon="calendar-clear-outline" />}
          trailing={
            <Toggle
              accessibilityLabel={t('coach.settings.visibility.week.title')}
              value={value.showWeek}
              onValueChange={(on) =>
                save(
                  { showWeek: on },
                  on ? t('coach.settings.visibility.week.on') : t('coach.settings.visibility.week.off'),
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
      accessibilityLabel={t('coach.settings.visibility.ghost.on')}
      accessibilityHint={t('coach.settings.visibility.ghost.noteHint')}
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
        <T
          k="coach.settings.visibility.ghost.note"
          tags={{
            b: (words) => (
              <Text variant="footnote" style={{ ...fontOf('textMedium') }}>
                {words}
              </Text>
            ),
          }}
        />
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
    paddingStart: Spacing.tight,
    paddingEnd: Spacing.three,
    borderRadius: Radius.large,
    backgroundColor: Colors.tint,
  },
  words: {
    flexShrink: 1,
  },
}));
