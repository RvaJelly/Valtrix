import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, View } from 'react-native';

import { useToast } from '@/components/toast';
import { Button, Card, ErrorText, Group, IconTile, ListRow, Notice, Skeleton, Text, useDelayed } from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { feedUrl, googleAddUrl, webcalUrl, type CalendarLink } from '@/lib/calendar-link';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { dayOffset } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { callRpc } from '@/lib/rpc';

// Settings, Calendar link: the same page in Voltrix and Voltrix Coach. The person's sessions in
// Google Calendar, Apple Calendar or Outlook through a private link that updates by itself. The link
// is never shown as text; only the buttons use it. The app's name comes into the words through `app`.

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'failed' } | { kind: 'ready'; link: CalendarLink };

function asLink(data: unknown): CalendarLink {
  const d = (data ?? {}) as Partial<CalendarLink>;
  return { token: d.token ?? null, created_at: d.created_at ?? null, last_used_at: d.last_used_at ?? null };
}

// A new tab may only open straight from the press on the web, before anything is awaited.
function openNow(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else Linking.openURL(url).catch(() => {});
}

export function CalendarLinkPage({ app }: { app: 'coach' | 'client' }) {
  const toast = useToast();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState<'get' | 'new' | 'off' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const showSkeleton = useDelayed(300);
  const loads = useRef(0);

  // Reads the link without making one. Only the newest read may show its answer.
  const load = useCallback(() => {
    const id = ++loads.current;
    return callRpc<unknown>('calendar_link', { p_make: false }).then(
      (answer) => {
        if (id === loads.current)
          setState(answer.missing ? { kind: 'missing' } : { kind: 'ready', link: asLink(answer.data) });
      },
      () => {
        if (id === loads.current) setState((s) => (s.kind === 'ready' ? s : { kind: 'failed' }));
      },
    );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  async function change(which: 'get' | 'new' | 'off') {
    if (busy) return;
    setBusy(which);
    setError(null);
    try {
      const answer =
        which === 'get'
          ? await callRpc<unknown>('calendar_link', { p_make: true })
          : which === 'new'
            ? await callRpc<unknown>('reset_calendar_link')
            : await callRpc<unknown>('calendar_link_off');
      if (answer.missing) {
        setState({ kind: 'missing' });
        return;
      }
      ++loads.current;
      setState({ kind: 'ready', link: asLink(answer.data) });
      if (which === 'off') {
        haptic.select();
        toast(t('shared.calendarLink.toast.off'));
      } else {
        haptic.success();
        if (which === 'new') toast(t('shared.calendarLink.toast.new'));
      }
    } catch (e) {
      haptic.warning();
      setError(plainError(e));
    } finally {
      setBusy(null);
    }
  }

  async function makeNew() {
    const sure = await confirm(
      t('shared.calendarLink.confirmNew.title'),
      t('shared.calendarLink.confirmNew.message'),
      t('shared.calendarLink.confirmNew.button'),
    );
    if (sure) change('new');
  }

  async function turnOff() {
    const sure = await confirm(
      t('shared.calendarLink.confirmOff.title'),
      t('shared.calendarLink.confirmOff.message'),
      t('shared.calendarLink.off'),
    );
    if (sure) change('off');
  }

  async function copy(token: string) {
    try {
      await Clipboard.setStringAsync(feedUrl(token));
      haptic.select();
      toast(t('shared.calendarLink.toast.copied'));
    } catch {
      toast(t('shared.calendarLink.toast.copyFailed'));
    }
  }

  // webcal:// asks the phone's or computer's calendar app to subscribe.
  function addElsewhere(token: string) {
    Linking.openURL(webcalUrl(token)).catch(() => toast(t('shared.calendarLink.toast.addElsewhere')));
  }

  let body;
  if (state.kind === 'loading') {
    body = showSkeleton ? (
      <View accessible accessibilityLabel={t('shared.calendarLink.loading')} testID="loading">
        <Skeleton height={168} radius={Radius.large} />
      </View>
    ) : null;
  } else if (state.kind === 'missing') {
    body = <Notice>{t('shared.calendarLink.missing', { app })}</Notice>;
  } else if (state.kind === 'failed') {
    body = (
      <Notice tone="danger" action={{ label: t('shared.calendarLink.tryAgain'), onPress: retry, loading: retrying }}>
        {t('shared.calendarLink.failed')}
      </Notice>
    );
  } else if (!state.link.token) {
    body = (
      <Card testID="calendar-off-card">
        <View style={styles.offTop}>
          <IconTile icon="link-outline" />
          <Text variant="callout" style={{ flex: 1 }}>
            {t('shared.calendarLink.intro')}
          </Text>
        </View>
        <View style={{ marginTop: Spacing.gutter, gap: Spacing.tight }}>
          <ErrorText>{error}</ErrorText>
          <Button
            title={t('shared.calendarLink.get')}
            onPress={() => change('get')}
            loading={busy === 'get'}
            testID="calendar-get"
          />
        </View>
      </Card>
    );
  } else {
    const token = state.link.token;
    const used = state.link.last_used_at;
    body = (
      <>
        <View style={{ gap: Spacing.tight }}>
          <Group testID="calendar-on">
            <ListRow
              title={t('shared.calendarLink.google')}
              titleLines={0}
              leading={<IconTile icon="logo-google" />}
              onPress={() => openNow(googleAddUrl(token))}
              testID="calendar-google"
            />
            <ListRow
              title={t('shared.calendarLink.elsewhere')}
              titleLines={0}
              leading={<IconTile icon="calendar-outline" />}
              onPress={() => addElsewhere(token)}
              testID="calendar-webcal"
            />
            <ListRow
              title={t('shared.calendarLink.copy')}
              titleLines={0}
              leading={<IconTile icon="copy-outline" />}
              onPress={() => copy(token)}
              testID="calendar-copy"
              last
            />
          </Group>
          <Text variant="footnote" tone="secondary">
            {t('shared.calendarLink.footnote', {
              app,
              platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
            })}
          </Text>
        </View>
        <View style={{ gap: Spacing.tight }}>
          <Group>
            <ListRow
              title={t(busy === 'new' ? 'shared.calendarLink.newBusy' : 'shared.calendarLink.new')}
              titleLines={0}
              subtitle={t('shared.calendarLink.newNote')}
              subtitleLines={3}
              leading={<IconTile icon="refresh-outline" />}
              onPress={makeNew}
              accessibilityState={{ disabled: !!busy }}
              testID="calendar-new"
            />
            <ListRow
              title={t(busy === 'off' ? 'shared.calendarLink.offBusy' : 'shared.calendarLink.off')}
              titleLines={0}
              titleTone="danger"
              leading={<IconTile icon="close-circle-outline" color={Colors.danger} />}
              chevron={false}
              onPress={turnOff}
              accessibilityState={{ disabled: !!busy }}
              testID="calendar-off"
              last
            />
          </Group>
          <ErrorText>{error}</ErrorText>
          {used ? (
            <Text variant="footnote" tone="secondary">
              {lastUsed(new Date(used))}
            </Text>
          ) : null}
        </View>
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView>
    </View>
  );
}

// "Last used by a calendar app just now", then "25 min ago" or "yesterday" for a week, then on the day.
function lastUsed(when: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - when.getTime()) / 60_000);
  const age = !(minutes >= 1) ? 'now' : dayOffset(when, now) <= -7 ? 'older' : 'recent';
  return t('shared.calendarLink.lastUsed', { age, when });
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
    gap: Spacing.section,
  },
  offTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
}));
