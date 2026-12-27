import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { SettingsPage, useMyTrainers } from '@/components/settings-parts';
import { TrainerWeek } from '@/components/trainer-week';
import {
  EmptyState,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  SkeletonRows,
  StatusPill,
  Text,
} from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { t } from '@/i18n';
import { loadBookingInfo, loadMyPacks, type MyPack } from '@/lib/booking';
import { useChat } from '@/lib/chat-live';
import { confirm } from '@/lib/confirm';
import { firstOf, personOf } from '@/lib/book-times';
import { plainError } from '@/lib/errors';
import { refreshReminders } from '@/lib/reminders';
import { leaveTrainer, trainerTitle, type Trainer } from '@/lib/trainers';

// One of the client's trainers: what they see, their profile and chat, and Leave.
export default function TrainerSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trainers, failed } = useMyTrainers();
  const { refresh } = useChat();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Whether this trainer takes bookings in the app from the person, and their packs with them. Both
  // are left out when they can't be loaded or the database is older.
  const [canBook, setCanBook] = useState(false);
  const [packs, setPacks] = useState<MyPack[]>([]);
  const trainer = trainers?.find((one) => one.trainer_id === id) ?? null;

  useEffect(() => {
    let alive = true;
    loadBookingInfo(id)
      .then((info) => {
        if (alive) setCanBook(!!info?.can_book);
      })
      .catch(() => {});
    loadMyPacks()
      .then((list) => {
        if (alive) setPacks((list ?? []).filter((p) => p.trainer_id === id && !p.ended));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);

  if (!trainers) {
    return (
      <SettingsPage>
        <Stack.Screen options={{ title: '' }} />
        {failed ? (
          <Notice tone="danger">{t('client.trainers.settings.failed')}</Notice>
        ) : (
          <SkeletonRows count={2} avatar />
        )}
      </SettingsPage>
    );
  }
  if (!trainer) {
    return (
      <SettingsPage>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState
          icon="person-outline"
          title={t('client.trainers.settings.goneTitle')}
          message={t('client.trainers.settings.goneMessage')}
        />
      </SettingsPage>
    );
  }

  // Standing alone (the page's title, the chat's), "Your trainer" for a trainer with no name. In sentences their
  // name in full or first name, or '' with person unknown: the sentence then says "your trainer" itself.
  const name = trainerTitle(trainer);
  const full = trainer.trainer_name || trainer.business_name || '';
  const first = firstOf(trainer, '');
  const named = { person: personOf(first), name: first };
  const namedFull = { person: personOf(full), name: full };
  const archived = trainer.client_status === 'archived';

  async function leave(linked: Trainer) {
    const sure = await confirm(
      t('client.trainers.settings.leaveTitle', namedFull),
      t('client.trainers.settings.leaveBody', named),
      t('client.trainers.settings.leaveConfirm'),
    );
    if (!sure) return;
    setError(null);
    setLeaving(true);
    try {
      await leaveTrainer(linked.client_id);
      // The chat goes from Chats, and reminders for their sessions stop.
      refresh();
      refreshReminders();
      if (router.canGoBack()) router.back();
      else router.replace('/settings');
    } catch (e) {
      setError(plainError(e, t('client.trainers.settings.leaveFailed')));
      setLeaving(false);
    }
  }

  return (
    <SettingsPage>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ alignItems: 'center', gap: Spacing.two }}>
        <Avatar url={trainer.trainer_avatar} name={full || null} size={72} />
        <Text variant="title" style={{ textAlign: 'center', marginTop: Spacing.two }}>
          {name}
        </Text>
        {trainer.trainer_name && trainer.business_name ? (
          <Text variant="callout" tone="secondary" style={{ textAlign: 'center' }}>
            {trainer.business_name}
          </Text>
        ) : null}
        <StatusPill
          tone={archived ? 'neutral' : trainer.client_status === 'paused' ? 'warning' : 'success'}
          label={t('client.trainers.settings.status', {
            status: archived ? 'archived' : trainer.client_status === 'paused' ? 'paused' : 'active',
          })}
        />
      </View>

      {archived ? (
        <Notice>{t('client.trainers.settings.archived', named)}</Notice>
      ) : (
        <Section title={t('client.trainers.settings.seesTitle', named)}>
          <Text variant="callout" tone="secondary">
            {t('client.trainers.settings.sees')}
          </Text>
        </Section>
      )}

      <Group>
        <ListRow
          title={t('client.trainers.settings.profile')}
          leading={<IconTile icon="person-outline" />}
          onPress={() => router.push({ pathname: '/trainers/[id]', params: { id: trainer.trainer_id } })}
          last={archived}
        />
        {!archived ? (
          <ListRow
            title={t('client.trainers.settings.message', named)}
            titleLines={0}
            leading={<IconTile icon="chatbubble-outline" />}
            onPress={() =>
              router.push({
                pathname: '/chat/[id]',
                params: { id: trainer.client_id, name, avatar: trainer.trainer_avatar ?? '' },
              })
            }
            last={!canBook}
          />
        ) : null}
        {!archived && canBook ? (
          <ListRow
            title={t('client.trainers.settings.book')}
            leading={<IconTile icon="calendar-outline" />}
            onPress={() => router.push({ pathname: '/book', params: { trainer: trainer.trainer_id } })}
            testID="trainer-book"
            last
          />
        ) : null}
      </Group>

      {packs.length ? (
        <Group testID="trainer-pack">
          {packs.map((p, i) => (
            <ListRow
              key={p.id}
              title={t('client.trainers.settings.pack', { remaining: p.sessions_left, total: p.sessions_total })}
              subtitle={
                p.expires_on
                  ? t('client.trainers.settings.packEnds', { day: p.expires_on })
                  : t('client.trainers.settings.packNoEnd')
              }
              titleStyle={Tabular}
              leading={<IconTile icon="albums-outline" />}
              last={i === packs.length - 1}
            />
          ))}
        </Group>
      ) : null}

      {/* Their free and booked times, while they train the person. */}
      {archived ? null : <TrainerWeek key={trainer.trainer_id} trainerId={trainer.trainer_id} first={first} />}

      <View style={{ gap: Spacing.two }}>
        <ErrorText>{error}</ErrorText>
        <Group>
          <ListRow
            title={leaving ? t('client.trainers.settings.leaving') : t('client.trainers.settings.leave', named)}
            titleLines={0}
            titleTone="danger"
            leading={<IconTile icon="exit-outline" color={Colors.danger} />}
            chevron={false}
            accessibilityLabel={t('client.trainers.settings.leaveSpoken', namedFull)}
            onPress={leaving ? undefined : () => leave(trainer)}
            testID="trainer-leave"
            last
          />
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('client.trainers.settings.joinAgain', named)}
        </Text>
      </View>
    </SettingsPage>
  );
}
