// Two small hosts for the signed-in layout, the same file in both apps:
//   PushAskHost: the "Turn on notifications" sheet, shown only by askForPush() right after the
//     person did something a notification would help with. Never at sign-in, never over the app
//     lock or a call, and only after a short pause so it doesn't land while a page is opening.
//   PushNotes: a notification that arrives while the app is open shows as a short note at the
//     bottom with "View" (bookings and updates only; messages and calls already show live). Its words are the
//     notification's own, written by the server in this phone's language (design-worldwide 7.2).
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { useAppLocked } from '@/components/app-lock';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Group, IconTile, ListRow, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { notNow, onAskForPush, onInAppPush, turnOnPush } from '@/lib/push';
import { APP, ASK_SHEET, ASK_TITLES, type AskMoment } from '@/lib/push-app';

export function PushAskHost() {
  const toast = useToast();
  const locked = useAppLocked();
  const pathname = usePathname();
  const [moment, setMoment] = useState<AskMoment | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const off = onAskForPush((m) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setMoment(m), 1200);
    });
    return () => {
      off();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function turnOn() {
    haptic.tap();
    setBusy(true);
    const status = await turnOnPush();
    setBusy(false);
    setMoment(null);
    if (status === 'on') {
      haptic.success();
      toast(t('shared.notify.on'));
    } else if (status === 'ask') {
      // Android's own question was closed without an answer: the same as Not now.
      notNow();
    }
    // Blocked or unavailable: Settings, Notifications explains it calmly; nothing more here.
  }

  function later() {
    notNow();
    setMoment(null);
  }

  // Over the app lock or a call it waits (the sheet shows once they are gone).
  const visible = !!moment && !locked && pathname !== '/call';
  return (
    <Sheet visible={visible} onClose={later} title={moment ? t(ASK_TITLES[moment]) : undefined}>
      <View style={{ gap: Spacing.gutter }} testID="push-ask-sheet">
        <Text variant="callout" tone="secondary">
          {t('shared.notify.ask.intro', { app: APP })}
        </Text>
        <Group>
          {ASK_SHEET.rows.map((r, i) => (
            <ListRow
              key={r.title}
              leading={<IconTile icon={r.icon} />}
              title={t(r.title)}
              titleLines={0}
              subtitle={t(r.subtitle)}
              subtitleLines={4}
              last={i === ASK_SHEET.rows.length - 1}
            />
          ))}
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('shared.notify.ask.where')}
        </Text>
        <View style={{ gap: Spacing.tight }}>
          <Button title={t('shared.notify.turnOn')} onPress={turnOn} loading={busy} testID="push-ask-on" />
          <Button title={t('shared.notify.notNow')} variant="ghost" onPress={later} testID="push-ask-later" />
        </View>
      </View>
    </Sheet>
  );
}

export function PushNotes() {
  const toast = useToast();
  useEffect(
    () =>
      onInAppPush((n) => {
        // The sentence says it all ("Lerato booked Fri 13 Nov at 07:00."); the title is the fallback.
        toast(n.body || n.title, {
          action: { label: t('shared.notify.view'), onPress: () => router.push(n.data.url as Href) },
        });
      }),
    [toast],
  );
  return null;
}
