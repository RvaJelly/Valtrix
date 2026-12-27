import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CountBadge } from '@/components/count-badge';
import { InviteCodeSheet } from '@/components/invite-code-sheet';
import { DeleteAccount } from '@/components/delete-account';
import { SettingsPage, useMyTrainers } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Notice, Section, SkeletonRows, StatusPill, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import type { CalendarLink } from '@/lib/calendar-link';
import type { HealthForm } from '@/lib/health';
import { withHealthRow } from '@/lib/health/settings-row';
import { loadMyForm } from '@/lib/my-health';
import { useNotices } from '@/lib/notices';
import { usePushStatus } from '@/lib/push';
import { callRpc } from '@/lib/rpc';
import { useSettings } from '@/lib/settings';
import {
  SETTINGS_ROWS,
  settingsLayout,
  subtitleOf,
  useRowState,
  type SettingsBlockId,
  type SettingsContext,
  type SettingsRow,
} from '@/lib/settings-rows';
import { whoOf } from '@/lib/social';
import { trainerTitle } from '@/lib/trainers';

// Settings: a short list of rows that open their own pages. The trainer rows open a page with
// Leave; Delete account sits at the very bottom.
export default function Settings() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const { settings } = useSettings();
  const { owner } = useAccountStatus();
  const notices = useNotices();
  const push = usePushStatus();
  const { trainers, failed, reload } = useMyTrainers();
  const [codeOpen, setCodeOpen] = useState(false);
  const name = profile?.full_name || t('client.settings.profile.yours');
  const spoken = t('client.settings.profile.spoken', {
    who: whoOf(profile?.full_name),
    name: profile?.full_name ?? '',
  });
  const email = session?.user.email ?? '';
  // The health form and the calendar link: undefined until known, and left out on an older database
  // or when they can't be loaded.
  const [health, setHealth] = useState<HealthForm | null | undefined>(undefined);
  const [calendarOn, setCalendarOn] = useState<boolean | undefined>(undefined);
  // What the rows read from their own hooks (lib/settings-rows.ts).
  const rowState = useRowState();

  // Loaded each time Settings shows, so coming back from either page shows what changed.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadMyForm()
        .then((form) => {
          if (alive) setHealth(form);
        })
        .catch(() => {});
      callRpc<Partial<CalendarLink> | null>('calendar_link', { p_make: false })
        .then((answer) => {
          if (alive) setCalendarOn(answer.missing ? undefined : !!answer.data?.token);
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );

  const ctx: SettingsContext = {
    settings,
    profile,
    email,
    owner,
    unseen: notices.unseen,
    push,
    health,
    calendarOn,
    signOut,
    ...rowState,
  };
  // The parts lib/settings-rows.ts leaves to this page: they need its own state.
  const blocks: Record<SettingsBlockId, ReactNode> = {
    'profile-retry': <ProfileRetry onRetry={refreshProfile} />,
    profile: (
      <Group>
        <ListRow
          title={name}
          subtitle={email}
          leading={<Avatar url={profile?.avatar_url ?? null} name={profile?.full_name ?? null} size={56} />}
          accessibilityLabel={spoken}
          onPress={() => router.push('/settings/profile')}
          last
        />
      </Group>
    ),
    trainers: (
      <Section title={t('client.settings.trainers.title')}>
        {trainers ? (
          trainers.length ? (
            <Group>
              {trainers.map((trainer) => {
                const title = trainerTitle(trainer);
                const archived = trainer.client_status === 'archived';
                const own = trainer.trainer_name || trainer.business_name || '';
                return (
                  <ListRow
                    key={trainer.trainer_id}
                    title={title}
                    subtitle={archived ? t('client.settings.trainers.archivedLine') : (trainer.business_name ?? undefined)}
                    // Up to four lines under a row: the words can run longer in another language.
                    subtitleLines={4}
                    leading={<Avatar url={trainer.trainer_avatar} name={own || null} size={40} />}
                    status={archived ? <StatusPill tone="neutral" label={t('client.settings.trainers.archived')} /> : null}
                    accessibilityLabel={
                      archived ? t('client.settings.trainers.archivedSpoken', { who: whoOf(own), name: own }) : title
                    }
                    onPress={() =>
                      router.push({ pathname: '/settings/trainer/[id]', params: { id: trainer.trainer_id } })
                    }
                  />
                );
              })}
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          ) : (
            <Group>
              <ListRow
                title={t('client.settings.trainers.none.title')}
                subtitle={
                  <Text variant="footnote" tone="secondary">
                    {t('client.settings.trainers.none.message')}
                  </Text>
                }
                leading={<IconTile icon="person-add-outline" />}
              />
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          )
        ) : failed ? (
          <>
            <Notice tone="danger">{t('client.settings.trainers.loadFailed')}</Notice>
            <Group>
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          </>
        ) : (
          <SkeletonRows count={1} avatar />
        )}
      </Section>
    ),
    'code-sheet': <InviteCodeSheet visible={codeOpen} onClose={() => setCodeOpen(false)} onJoined={reload} />,
    footer: (
      <View style={{ gap: Spacing.three }}>
        {/* Only a known client account can be deleted here; a trainer's would take their clients and calendar with it. */}
        {profile?.role === 'client' || owner ? <DeleteAccount /> : null}
        {profile?.role === 'trainer' && !owner ? (
          <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
            {t('client.settings.trainerAccount')}
          </Text>
        ) : null}
      </View>
    ),
  };

  // The rows, in the order and groups lib/settings-rows.ts lists them. Each key names its kind, so a group's section
  // can share a name with a block or a part.
  return (
    <SettingsPage>
      {settingsLayout(ctx, withHealthRow(SETTINGS_ROWS)).map((item) =>
        item.kind === 'block' ? (
          <Fragment key={`block:${item.id}`}>{blocks[item.id]}</Fragment>
        ) : item.kind === 'part' ? (
          <item.part key={`part:${item.id}`} />
        ) : (
          <Rows key={`group:${item.section}`} rows={item.rows} ctx={ctx} />
        ),
      )}
    </SettingsPage>
  );
}

function Rows({ rows, ctx }: { rows: SettingsRow[]; ctx: SettingsContext }) {
  return (
    <Group>
      {rows.map((row, i) => {
        const badge = row.badge?.(ctx);
        return (
          <ListRow
            key={row.id}
            title={row.title}
            subtitle={subtitleOf(row, ctx)}
            // The lines their words need (up to four under a row), so nothing is cut off on a narrow phone, at a large
            // text size or in a language with longer words.
            titleLines={0}
            subtitleLines={4}
            leading={<IconTile icon={row.icon} />}
            trailing={badge ? <CountBadge count={badge} /> : undefined}
            chevron={row.chevron}
            onPress={() => (row.href ? router.push(row.href) : row.action?.(ctx))}
            testID={row.testID}
            last={i === rows.length - 1}
          />
        );
      })}
    </Group>
  );
}

// The last row of My trainers: the same code sheet as Home's "I have an invite code".
function JoinWithCode({ onPress }: { onPress: () => void }) {
  return (
    <ListRow
      title={t('client.settings.trainers.code.title')}
      titleLines={0}
      subtitle={
        <Text variant="footnote" tone="secondary" numberOfLines={4}>
          {t('client.settings.trainers.code.subtitle')}
        </Text>
      }
      leading={<IconTile icon="key-outline" />}
      onPress={onPress}
      testID="settings-join-code"
      last
    />
  );
}

function ProfileRetry({ onRetry }: { onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    await onRetry();
    setBusy(false);
  }
  return (
    <Notice tone="danger" action={{ label: t('client.settings.profileRetry.tryAgain'), onPress: retry, loading: busy }}>
      {t('client.settings.profileRetry.message')}
    </Notice>
  );
}
