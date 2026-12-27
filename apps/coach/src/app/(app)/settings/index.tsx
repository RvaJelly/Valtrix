import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CountBadge } from '@/components/count-badge';
import { DeleteAccount } from '@/components/delete-account';
import { planLabel, SettingsPage } from '@/components/settings-parts';
import { Group, IconTile, ListRow, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { coachAccess, STORE_BUILD } from '@/lib/access';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { loadRules, modeLabel } from '@/lib/booking-rules';
import { useNotices } from '@/lib/notices';
import { usePushStatus } from '@/lib/push';
import { callRpc } from '@/lib/rpc';
import { useSettings } from '@/lib/settings';
import { whoOf } from '@/lib/social';
import {
  settingsLayout,
  subtitleOf,
  useRowState,
  type SettingsBlockId,
  type SettingsContext,
  type SettingsRow,
} from '@/lib/settings-rows';

// Settings: a short list of rows that open their own pages, Sign out under them and Delete account at
// the very bottom.
export default function Settings() {
  const { session, profile, signOut } = useAuth();
  const { settings } = useSettings();
  const { owner } = useAccountStatus();
  const notices = useNotices();
  const push = usePushStatus();
  const access = coachAccess(profile);
  const email = session?.user.email ?? '';
  const named = profile?.full_name || profile?.business_name || '';
  const name = named || t('coach.settings.profile.yours');
  const business = profile?.full_name && profile.business_name ? profile.business_name : email;
  // Only a trainer on the free trial (or with no plan) has something to sign up for. A paying trainer
  // sees their plan; billing gets its own page once card payments are connected.
  const canSubscribe = access.kind === 'trial' || access.kind === 'none';
  // Online booking's mode and whether the calendar link is on, read each time Settings shows. A
  // failed read leaves the plain subtitle.
  const [bookingMode, setBookingMode] = useState<string | null>(null);
  const [linkOn, setLinkOn] = useState<boolean | null>(null);
  // What the rows read from their own hooks (lib/settings-rows.ts).
  const rowState = useRowState();

  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadRules()
        .then((rules) => live && setBookingMode(modeLabel(rules)))
        .catch(() => {});
      callRpc<{ token: string | null } | null>('calendar_link', { p_make: false })
        .then((answer) => live && setLinkOn(!answer.missing && !!answer.data?.token))
        .catch(() => {});
      return () => {
        live = false;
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
    bookingMode,
    linkOn,
    signOut,
    ...rowState,
  };
  // The parts lib/settings-rows.ts leaves to this page: they need its own state.
  const blocks: Record<SettingsBlockId, ReactNode> = {
    profile: (
      <Group>
        <ListRow
          title={name}
          subtitle={business || undefined}
          leading={<Avatar url={profile?.avatar_url ?? null} name={named || null} size={56} />}
          accessibilityLabel={t('coach.settings.profile.spoken', { who: whoOf(named), name: named })}
          onPress={() => router.push('/settings/profile')}
          last
        />
      </Group>
    ),
    // A store build calls it Early access, with no card on its icon (lib/access.ts).
    subscription: (
      <Group>
        <ListRow
          title={STORE_BUILD ? t('coach.settings.subscription.earlyAccess') : t('coach.settings.subscription.title')}
          // The plan may take two lines: the trial's end and the price both matter.
          subtitle={
            <Text variant="footnote" tone="secondary" numberOfLines={2}>
              {planLabel(profile)}
            </Text>
          }
          leading={<IconTile icon={STORE_BUILD ? 'sparkles-outline' : 'card-outline'} />}
          accessibilityLabel={canSubscribe ? subscriptionSpoken(access) : undefined}
          onPress={canSubscribe ? () => router.push('/subscribe') : undefined}
          last
        />
      </Group>
    ),
    footer: (
      <View style={{ gap: Spacing.three }}>
        <DeleteAccount />
        <Text variant="footnote" tone="tertiary" style={{ textAlign: 'center' }}>
          {t('coach.settings.version', { version: Constants.expoConfig?.version ?? '' })}
        </Text>
      </View>
    ),
  };

  // The rows, in the order and groups lib/settings-rows.ts lists them. Each key names its kind, so a group's section
  // can share a name with a block or a part.
  return (
    <SettingsPage>
      {settingsLayout(ctx).map((item) =>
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

// The Subscription row's spoken name, one whole sentence for the plan a trainer can sign up for.
function subscriptionSpoken(access: ReturnType<typeof coachAccess>) {
  const build = STORE_BUILD ? 'store' : 'tester';
  return access.kind === 'trial'
    ? t('coach.settings.subscription.spokenTrial', { build, days: Math.max(0, access.daysLeft) })
    : t('coach.settings.subscription.spokenNone', { build });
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
            // The lines the words take on a narrow phone, with large text or in a longer language, so nothing is cut off.
            titleLines={0}
            subtitleLines={0}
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
