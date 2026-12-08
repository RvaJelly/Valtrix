import { useState } from 'react';
import { Platform, View } from 'react-native';

import { useToast } from '@/components/toast';
import { Button, Card, EnterUp, IconButton, IconTile, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { askPermission } from '@/lib/notify';
import { closeReminderOffer, leadLabel, refreshReminders, useReminderOffer } from '@/lib/reminders';

// Home's offer of session reminders, once there's a session booked to be reminded about. Turn on is
// what shows the phone's own question, so it comes with a reason and never cold at sign-in. The lead time comes
// from leadLabel (lib/reminders.ts) as it words it.
export function ReminderOffer() {
  const lead = useReminderOffer();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  if (lead === null) return null;
  const before = leadLabel(lead);

  async function turnOn() {
    setAsking(true);
    const granted = await askPermission().catch(() => false);
    await closeReminderOffer();
    setAsking(false);
    if (granted) {
      toast(t('shared.notify.reminder.on', { lead: before }));
      refreshReminders();
    } else {
      toast(t('shared.notify.reminder.off'));
    }
  }

  return (
    <EnterUp>
      <Card style={{ gap: Spacing.tight }} testID="reminder-offer">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.tight }}>
          <IconTile icon="notifications-outline" />
          <Text variant="headline" style={{ flex: 1 }}>
            {t('shared.notify.reminder.title')}
          </Text>
          <IconButton
            icon="close"
            label={t('shared.notify.notNow')}
            onPress={closeReminderOffer}
            testID="reminder-offer-later"
          />
        </View>
        <Text variant="callout" tone="secondary">
          {Platform.OS === 'web'
            ? t('shared.notify.reminder.web', { lead: before })
            : t('shared.notify.reminder.phone', { lead: before })}
        </Text>
        <Button
          title={t('shared.notify.reminder.turnOn')}
          variant="secondary"
          size="medium"
          onPress={turnOn}
          loading={asking}
          style={{ marginTop: Spacing.one }}
          testID="reminder-offer-on"
        />
      </Card>
    </EnterUp>
  );
}
