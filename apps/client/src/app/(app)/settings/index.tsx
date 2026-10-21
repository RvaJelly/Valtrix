import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CountBadge } from '@/components/count-badge';
import { InviteCodeSheet } from '@/components/invite-code-sheet';
import { DeleteAccount } from '@/components/delete-account';
import { OwnerCentreRow } from '@/components/owner-entry';
import { APPEARANCE, LENGTHS, SettingsPage, UNITS, useMyTrainers } from '@/components/settings-parts';
import {
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  SkeletonRows,
  StatusPill,
  Text,
  type IconName,
} from '@/components/ui';
import { ACCENTS, Spacing } from '@/constants/theme';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import type { CalendarLink } from '@/lib/calendar-link';
import { dayMonth } from '@/lib/format';
import type { HealthForm } from '@/lib/health';
import { loadMyForm } from '@/lib/my-health';
import { useNotices } from '@/lib/notices';
import { usePushStatus } from '@/lib/push';
import { settingsLine } from '@/lib/push-rules';
import { leadLabel } from '@/lib/reminders';
import { callRpc } from '@/lib/rpc';
import { useSettings } from '@/lib/settings';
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
  const name = profile?.full_name || 'Your profile';
  const email = session?.user.email ?? '';
  // The health form and the calendar link: undefined until known, and left out on an older database
  // or when they can't be loaded.
  const [health, setHealth] = useState<HealthForm | null | undefined>(undefined);
  const [calendarOn, setCalendarOn] = useState<boolean | undefined>(undefined);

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

  const rows: { icon: IconName; title: string; subtitle?: string; href: Href; testID?: string; badge?: number }[] = [
    ...(health !== undefined
      ? [
          {
            icon: 'medkit-outline' as const,
            title: 'Health form',
            subtitle: health ? `Signed ${dayMonth(new Date(health.signed_at))}` : 'Not filled in',
            href: '/health' as const,
            testID: 'settings-health',
          },
        ]
      : []),
    ...(calendarOn !== undefined
      ? [
          {
            icon: 'link-outline' as const,
            title: 'Calendar link',
            // A trainer's link is the one in Voltrix Coach. Nothing until the profile says which.
            subtitle: !profile
              ? undefined
              : profile.role === 'trainer'
                ? 'In Voltrix Coach'
                : calendarOn
                  ? 'On'
                  : 'Off',
            href: '/settings/calendar' as const,
            testID: 'settings-calendar',
          },
        ]
      : []),
    {
      icon: 'notifications-outline',
      title: 'Notifications',
      subtitle: settingsLine(push, settings.reminder ? leadLabel(settings.reminder) : null),
      href: '/settings/notifications',
    },
    {
      icon: 'mail-outline',
      title: 'Messages from Voltrix',
      subtitle: notices.unseen ? `${notices.unseen} new` : 'About your account, from Voltrix',
      href: '/settings/messages',
      testID: 'settings-messages',
      badge: notices.unseen,
    },
    {
      icon: 'barbell-outline',
      title: 'Workouts and units',
      subtitle: `${UNITS[settings.units]} · ${LENGTHS[settings.lengths]}`,
      href: '/settings/units',
    },
    {
      icon: 'contrast-outline',
      title: 'Appearance',
      subtitle: `${APPEARANCE[settings.appearance]} · ${ACCENTS[settings.accent].label}`,
      href: '/settings/appearance',
    },
    {
      icon: 'hand-left-outline',
      title: 'Privacy',
      subtitle: 'Blocked people and who sees what you share',
      href: '/settings/privacy',
    },
    {
      icon: 'key-outline',
      title: 'Account and password',
      subtitle: email || 'Email and password',
      href: '/settings/account',
    },
    { icon: 'help-circle-outline', title: 'Help', subtitle: 'Terms, privacy and app version', href: '/settings/help' },
  ];

  return (
    <SettingsPage>
      {!profile ? <ProfileRetry onRetry={refreshProfile} /> : null}

      <Group>
        <ListRow
          title={name}
          subtitle={email}
          leading={<Avatar url={profile?.avatar_url ?? null} name={profile?.full_name ?? null} size={56} />}
          accessibilityLabel={`Profile: ${name}`}
          onPress={() => router.push('/settings/profile')}
          last
        />
      </Group>

      <Section title="My trainers">
        {trainers ? (
          trainers.length ? (
            <Group>
              {trainers.map((t, i) => {
                const title = trainerTitle(t);
                const archived = t.client_status === 'archived';
                return (
                  <ListRow
                    key={t.trainer_id}
                    title={title}
                    subtitle={archived ? 'Archived you for now' : (t.business_name ?? undefined)}
                    leading={<Avatar url={t.trainer_avatar} name={title} size={40} />}
                    status={archived ? <StatusPill tone="neutral" label="Archived" /> : null}
                    accessibilityLabel={archived ? `${title}, archived you for now` : title}
                    onPress={() => router.push({ pathname: '/settings/trainer/[id]', params: { id: t.trainer_id } })}
                  />
                );
              })}
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          ) : (
            <Group>
              <ListRow
                title="No trainer yet"
                subtitle={
                  <Text variant="footnote" tone="secondary">
                    You haven&apos;t joined a trainer. When a trainer invites you, the invite shows on Home.
                  </Text>
                }
                leading={<IconTile icon="person-add-outline" />}
              />
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          )
        ) : failed ? (
          <>
            <Notice tone="danger">Your trainers could not be loaded. Check your connection.</Notice>
            <Group>
              <JoinWithCode onPress={() => setCodeOpen(true)} />
            </Group>
          </>
        ) : (
          <SkeletonRows count={1} avatar />
        )}
      </Section>

      <Group>
        {rows.map((row, i) => (
          <ListRow
            key={row.title}
            title={row.title}
            subtitle={row.subtitle}
            // Two lines when a phone is narrow or its text is large, so nothing is cut off.
            subtitleLines={2}
            leading={<IconTile icon={row.icon} />}
            trailing={row.badge ? <CountBadge count={row.badge} /> : undefined}
            onPress={() => router.push(row.href)}
            testID={row.testID}
            last={i === rows.length - 1}
          />
        ))}
      </Group>

      {owner ? <OwnerCentreRow /> : null}

      <Group>
        <ListRow
          title="Sign out"
          leading={<IconTile icon="log-out-outline" />}
          chevron={false}
          onPress={signOut}
          last
        />
      </Group>

      <InviteCodeSheet visible={codeOpen} onClose={() => setCodeOpen(false)} onJoined={reload} />

      <View style={{ gap: Spacing.three }}>
        {/* Only a known client account can be deleted here; a trainer's would take their clients and calendar with it. */}
        {profile?.role === 'client' || owner ? <DeleteAccount /> : null}
        {profile?.role === 'trainer' && !owner ? (
          <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
            Signed in with your Voltrix Coach account. To delete it, use Voltrix Coach.
          </Text>
        ) : null}
      </View>
    </SettingsPage>
  );
}

// The last row of My trainers: the same code sheet as Home's "I have an invite code".
function JoinWithCode({ onPress }: { onPress: () => void }) {
  return (
    <ListRow
      title="Join a trainer with a code"
      subtitle={
        <Text variant="footnote" tone="secondary" numberOfLines={2}>
          Enter the code from your trainer’s message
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
    <Notice tone="danger" action={{ label: 'Try again', onPress: retry, loading: busy }}>
      Your account details could not be loaded. Check your connection.
    </Notice>
  );
}
