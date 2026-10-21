import { Sheet } from '@/components/sheet';
import { Group, IconTile, ListRow, Notice, Text } from '@/components/ui';
import { Colors } from '@/constants/theme';

// A session of a repeat: change or remove only this one, or this and the later ones.
export function ScopeSheet({
  visible,
  title,
  laterSubtitle,
  clashCheck,
  note,
  danger,
  onOnly,
  onLater,
  onClose,
}: {
  visible: boolean;
  title: string;
  // "{n} booked sessions from {day}", and any clashes.
  laterSubtitle: string | null;
  // The later sessions couldn't be checked for clashes: it says so under the choices, with Try again.
  clashCheck?: { failed: boolean; retrying: boolean; onRetry: () => void };
  note?: string;
  // Removing: the rows read in red.
  danger?: boolean;
  onOnly: () => void;
  onLater: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Group style={{ backgroundColor: Colors.tint }}>
        <ListRow
          title="Only this one"
          leading={<IconTile icon="calendar-clear-outline" color={danger ? Colors.danger : undefined} />}
          titleTone={danger ? 'danger' : undefined}
          onPress={onOnly}
          testID="scope-this"
        />
        <ListRow
          title="This and later ones"
          subtitle={laterSubtitle ?? ' '}
          subtitleLines={3}
          leading={<IconTile icon="repeat-outline" color={danger ? Colors.danger : undefined} />}
          titleTone={danger ? 'danger' : undefined}
          onPress={onLater}
          testID="scope-later"
          last
        />
      </Group>
      {clashCheck?.failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: 'Try again',
            onPress: clashCheck.onRetry,
            loading: clashCheck.retrying,
            testID: 'scope-clash-retry',
          }}>
          Couldn’t check the later sessions for clashes.
        </Notice>
      ) : null}
      {note ? (
        <Text variant="footnote" tone="secondary">
          {note}
        </Text>
      ) : null}
    </Sheet>
  );
}
