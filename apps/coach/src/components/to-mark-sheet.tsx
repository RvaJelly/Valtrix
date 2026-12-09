import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, StatusPill, Text } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { plainError } from '@/lib/errors';
import { timeRange } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { refreshReminders } from '@/lib/reminders';
import { endOf, ownName, sessionName, sessionWho, STATUS_KEYS, type Session } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';

type Mark = 'completed' | 'no_show';

// Sessions that have ended and are still Booked: Done or No-show for each, with Undo. Opened from
// Home, the calendar (one week) and a client's Overview (one client), with the list already loaded.
// `onChanged` lets the opener load again; it runs once the sheet closes after a change.
export function ToMarkSheet({
  visible,
  sessions,
  onClose,
  onChanged,
}: {
  visible: boolean;
  sessions: Session[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const large = largeText(useWindowDimensions().fontScale);
  // What each row was marked as here, and a row whose save failed.
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [changed, setChanged] = useState(false);
  // The rows stay as they were when the sheet opened, so a marked one shows its pill instead of
  // jumping away.
  const [rows, setRows] = useState<Session[]>(sessions);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setRows(sessions);
      setMarks({});
      setErrors({});
    }
  }

  function close() {
    onClose();
    if (changed) {
      setChanged(false);
      onChanged();
    }
  }

  async function save(id: string, status: Mark | 'scheduled') {
    const { error } = await supabase.from('sessions').update({ status }).eq('id', id);
    if (!error) refreshReminders();
    return error;
  }

  async function mark(session: Session, status: Mark) {
    const id = session.id;
    if (status === 'completed') haptic.success();
    else haptic.select();
    setErrors((e) => ({ ...e, [id]: null }));
    const next = { ...marks, [id]: status };
    setMarks(next);
    const error = await save(id, status);
    if (error) {
      haptic.warning();
      setMarks((m) => {
        const rest = { ...m };
        delete rest[id];
        return rest;
      });
      setErrors((e) => ({ ...e, [id]: plainError(error, t('coach.calendar.toMark.saveFailed')) }));
      return;
    }
    setChanged(true);
    toast(status === 'completed' ? t('coach.calendar.toMark.markedDone') : t('coach.calendar.toMark.markedNoShow'), {
      action: {
        label: t('coach.calendar.toMark.undo'),
        onPress: async () => {
          haptic.select();
          const failed = await save(id, 'scheduled');
          if (failed) return toast(plainError(failed, t('coach.calendar.toMark.undoFailed')));
          setMarks((m) => {
            const rest = { ...m };
            delete rest[id];
            return rest;
          });
          onChanged();
        },
      },
    });
    // The last one: the sheet goes and the opener shows what is left.
    if (rows.every((s) => next[s.id])) {
      setTimeout(() => {
        onClose();
        setChanged(false);
        onChanged();
      }, 600);
    }
  }

  function open(session: Session) {
    close();
    router.push({ pathname: '/sessions/[id]', params: { id: session.id } });
  }

  return (
    <Sheet visible={visible} onClose={close} title={t('coach.calendar.toMark.title')}>
      <View testID="to-mark-sheet" style={{ gap: Spacing.three }}>
        <Text variant="callout" tone="secondary">
          {t('coach.calendar.toMark.explain')}
        </Text>
        <Group style={{ backgroundColor: Colors.tint }}>
          {rows.map((s, i) => {
            const start = new Date(s.starts_at);
            const name = sessionName(s);
            const said = { person: sessionWho(s), name: ownName(s), start, range: timeRange(start, endOf(s)) };
            const when = t('coach.calendar.toMark.whenRange', said);
            // The start is enough to tell sessions apart, and it leaves room for both buttons.
            const shown = t('coach.calendar.toMark.when', { start });
            const marked = marks[s.id];
            const buttons = marked ? (
              <StatusPill tone={marked === 'completed' ? 'success' : 'warning'} label={t(STATUS_KEYS[marked])} />
            ) : (
              <View style={styles.buttons}>
                <Button
                  title={t('coach.calendar.toMark.done')}
                  variant="secondary"
                  size="small"
                  accessibilityLabel={t('coach.calendar.toMark.doneSpoken', said)}
                  testID={`mark-done-${s.id}`}
                  onPress={() => mark(s, 'completed')}
                />
                <Button
                  title={t('coach.calendar.toMark.noShow')}
                  variant="secondary"
                  size="small"
                  accessibilityLabel={t('coach.calendar.toMark.noShowSpoken', said)}
                  testID={`mark-noshow-${s.id}`}
                  onPress={() => mark(s, 'no_show')}
                />
              </View>
            );
            return (
              <View key={s.id} style={[styles.row, i < rows.length - 1 && styles.line]}>
                <View style={[styles.rowInner, large && styles.rowStacked]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('coach.calendar.toMark.openSpoken', said)}
                    onPress={() => open(s)}
                    style={({ pressed }) => [styles.who, pressed && { opacity: 0.6 }]}>
                    <Text variant="rowTitle" numberOfLines={2}>
                      {name}
                    </Text>
                    {/* On a narrow phone the day and time wrap beside the buttons. */}
                    <Text variant="footnote" tone="secondary" style={Tabular}>
                      {large ? when : shown}
                    </Text>
                  </Pressable>
                  {buttons}
                </View>
                <ErrorText>{errors[s.id]}</ErrorText>
              </View>
            );
          })}
        </Group>
      </View>
    </Sheet>
  );
}

// Whether the person's text size stacks a row's parts (above 115%).
function largeText(scale: number) {
  return scale > 1.15;
}

const styles = themed(() => ({
  row: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.tight,
    gap: Spacing.two,
  },
  line: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  // When the buttons' words leave the name less than a third of the row, the buttons go under it.
  rowInner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 44,
  },
  rowStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  who: {
    flex: 1,
    minWidth: '30%',
    gap: 2,
    minHeight: 44,
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
}));
