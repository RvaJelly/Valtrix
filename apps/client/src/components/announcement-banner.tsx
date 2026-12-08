import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Card, IconButton, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { langProps, t } from '@/i18n';
import { supabase } from '@/lib/supabase';

// News from Voltrix to everyone (planned maintenance, a new feature), at the top of Home (design 8.15). Up
// to two show, newest first, in the quiet tint, never orange. Closing one hides it on this phone. Identical
// in both apps. The frame's words are keys; the title and body are the owner's own words as the database gives them.

type Announcement = { id: string; title: string; body: string; starts_at: string; ends_at: string };

const KEY = 'voltrix.closed-announcements';

async function readClosed(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const curly = (text: string) => text.replace(/'/g, '’');

export function AnnouncementBanner({ app }: { app: 'coach' | 'client' }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [closed, setClosed] = useState<string[] | null>(null);

  useEffect(() => {
    readClosed().then(setClosed);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      supabase.rpc('current_announcements', { p_app: app }).then(
        ({ data, error }) => {
          // An older database, or offline: nothing new to show.
          if (!live || error) return;
          setItems(((data ?? []) as Announcement[]).slice().sort((a, b) => b.starts_at.localeCompare(a.starts_at)));
        },
        () => {},
      );
      return () => {
        live = false;
      };
    }, [app]),
  );

  if (closed === null) return null;
  const shown = items.filter((a) => !closed.includes(a.id)).slice(0, 2);
  if (!shown.length) return null;

  function close(id: string) {
    // Only ids still showing are kept, so the list never grows.
    const next = [...(closed ?? []).filter((x) => items.some((a) => a.id === x)), id];
    setClosed(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }

  return (
    <View style={{ gap: Spacing.two }} testID="announcements">
      {shown.map((a) => (
        <AnnouncementCard key={a.id} title={a.title} body={a.body} onClose={() => close(a.id)} />
      ))}
    </View>
  );
}

// One message as everyone sees it (also the Owner centre's live preview, where closing does nothing). Its title and
// body are the owner's own words, in `lang` (English unless a translation says otherwise, design-worldwide 7.6).
export function AnnouncementCard({
  title,
  body,
  onClose,
  lang = 'en',
}: {
  title: string;
  body: string;
  onClose?: () => void;
  lang?: string;
}) {
  return (
    <Card style={{ backgroundColor: Colors.tint, paddingEnd: Spacing.two }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two }}>
        <View style={{ flex: 1, gap: Spacing.one }}>
          <Text variant="rowTitle" {...langProps(lang)}>
            {curly(title)}
          </Text>
          <Text variant="callout" tone="secondary" {...langProps(lang)}>
            {curly(body)}
          </Text>
        </View>
        <IconButton
          icon="close"
          label={t('shared.notify.announcement.close')}
          onPress={onClose ?? (() => {})}
          style={{ marginTop: -10 }}
        />
      </View>
    </Card>
  );
}
