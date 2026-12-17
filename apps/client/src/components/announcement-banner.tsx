import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Card, IconButton, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { accountLocale, langProps, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// News from Voltrix to everyone (planned maintenance, a new feature), at the top of Home (design 8.15). Up
// to two show, newest first, in the quiet tint, never orange. Closing one hides it on this phone. Identical
// in both apps. The frame's words are keys; the title and body are the owner's own words as the database gives them,
// in the account's language when the owner translated them (design-worldwide 7.6), with that language.

// `locale`: the language of the title and body (current_announcements_v2); 'en' for current_announcements' rows.
type Announcement = { id: string; title: string; body: string; starts_at: string; ends_at: string; locale?: string | null };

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

// Whether the database could answer this account in another language: current_announcements_v2 gives a row in the
// account's language (profiles.locale) when the owner translated it into exactly that language, and never in English
// variants (the owner's English is the message itself). For an account in English, or with no language yet, it
// answers what current_announcements does. The account's language as this phone last read it, or the one chosen here
// since (set_my_language changes the account at once).
function translated(code: string | null | undefined): boolean {
  return !!code && code !== 'en' && !code.startsWith('en-');
}

// The messages for this app; null when they couldn't be read (offline). current_announcements first, as before: most
// of the time there is no message, and then nothing needs a translation, so the usual read stays one call on every
// database. When there are messages and the account is in another language, current_announcements_v2 gives them in
// it where the owner translated them. A database from before Release C has no current_announcements_v2 (PostgREST's
// PGRST202): the English stays, as it does when that second read fails.
async function readAnnouncements(app: 'coach' | 'client', inLanguage: boolean): Promise<Announcement[] | null> {
  const english = await supabase.rpc('current_announcements', { p_app: app });
  if (english.error) return null;
  const rows = (english.data ?? []) as Announcement[];
  if (!rows.length || !inLanguage) return rows;
  const own = await supabase.rpc('current_announcements_v2', { p_app: app });
  return own.error ? rows : ((own.data ?? []) as Announcement[]);
}

export function AnnouncementBanner({ app }: { app: 'coach' | 'client' }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [closed, setClosed] = useState<string[] | null>(null);
  const { profile } = useAuth();
  const inLanguage = translated(profile?.locale) || translated(accountLocale());

  useEffect(() => {
    readClosed().then(setClosed);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      readAnnouncements(app, inLanguage).then(
        (rows) => {
          // An older database, or offline: nothing new to show.
          if (!live || !rows) return;
          setItems(rows.slice().sort((a, b) => b.starts_at.localeCompare(a.starts_at)));
        },
        () => {},
      );
      return () => {
        live = false;
      };
    }, [app, inLanguage]),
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
        <AnnouncementCard
          key={a.id}
          title={a.title}
          body={a.body}
          lang={a.locale || 'en'}
          onClose={() => close(a.id)}
        />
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
