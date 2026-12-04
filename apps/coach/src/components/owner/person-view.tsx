import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import {
  activeWords,
  dayWords,
  Footnote,
  Line,
  LoadProblem,
  OwnerPage,
  ownerProblem,
  planWords,
  roleWords,
  Slow,
  todaySA,
  useOwnerData,
  when,
} from '@/components/owner/parts';
import {
  checkWords,
  DeleteSheet,
  EndTrialSheet,
  firstOf,
  FreeAccessSheet,
  HideSheet,
  MessageSheet,
  nameOf,
  phoneDetail,
  PhoneSheet,
  phoneTitle,
  VerifiedSheet,
  type MessageStart,
} from '@/components/owner/person-sheets';
import { ClearProfileSheet, RemoveSheet, type ClearTarget, type RemoveTarget } from '@/components/owner/remove-sheet';
import { SuspendSheet, WarnSheet, type SuspendStart } from '@/components/owner/suspend-sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
  Toggle,
} from '@/components/ui';
import { Spacing, themed } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { dayMonthShort, inEnglish } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  curly,
  ownerAction,
  ownerEndFreeAccess,
  ownerPerson,
  ownerSetFreeAccess,
  ownerSetHidden,
  type DeviceRow,
  type Person,
} from '@/lib/owner';
import { reason } from '@/lib/owner-rules';

// A person (design 8.5): who they are, their suspension, and everything the owner can do about their
// account, top to bottom. Identical in both apps.

const NOTICE_KIND: Record<string, string> = {
  warning: 'Warning',
  message: 'Message',
  removed: 'Removal',
  verified: 'Verified',
  unverified: 'Verified removed',
  free_access: 'Free access',
  trial_ended: 'Trial ended',
  hidden: 'Trainers list',
  shown: 'Trainers list',
  profile_cleared: 'Profile text',
  report_outcome: 'Report',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PersonView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const load = useCallback(() => ownerPerson(String(id)), [id]);
  const { data: p, error, code, reload } = useOwnerData(load);

  const [suspend, setSuspend] = useState<SuspendStart | null>(null);
  const [warn, setWarn] = useState<Person | null>(null);
  const [message, setMessage] = useState<MessageStart | null>(null);
  const [remove, setRemove] = useState<RemoveTarget | null>(null);
  const [clearText, setClearText] = useState<ClearTarget | null>(null);
  const [deleting, setDeleting] = useState<Person | null>(null);
  const [phone, setPhone] = useState<DeviceRow | null>(null);
  const [hide, setHide] = useState<Person | null>(null);
  const [verify, setVerify] = useState<Person | null>(null);
  const [freeEnd, setFreeEnd] = useState<Person | null>(null);
  const [endTrial, setEndTrial] = useState<Person | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [today] = useState(todaySA);

  async function run(what: string, action: () => Promise<string | null>) {
    setBusy(what);
    try {
      const words = await action();
      haptic.success();
      if (words) toast(words);
      await reload();
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setBusy(null);
  }

  if (!p) {
    if (code === 'P0002') {
      return (
        <OwnerPage testID="owner-person">
          <EmptyState
            icon="person-outline"
            title="This account no longer exists"
            message="Its suspension history and the activity log stay. Blocks that came with a suspension are in Blocked."
            action={
              <Button
                title="Open Blocked"
                variant="secondary"
                size="medium"
                onPress={() => router.push('/owner/blocked')}
              />
            }
            testID="person-gone"
          />
        </OwnerPage>
      );
    }
    return (
      <OwnerPage testID="owner-person">
        {error ? (
          <LoadProblem words="Couldn’t load this account. Check your connection." error={error} onRetry={reload} />
        ) : (
          <Slow>
            <View style={{ gap: Spacing.section }}>
              <Card style={styles.header}>
                <Skeleton width={64} height={64} radius={32} />
                <View style={{ flex: 1, gap: Spacing.two }}>
                  <Skeleton width="60%" height={20} />
                  <Skeleton width="40%" height={14} />
                </View>
              </Card>
              <SkeletonRows count={4} />
              <SkeletonRows count={3} />
              <SkeletonRows count={2} />
            </View>
          </Slow>
        )}
      </OwnerPage>
    );
  }

  const name = nameOf(p);
  const first = firstOf(p);
  const ban = p.ban;
  const t = p.trainer;
  const owner = p.is_owner;
  const joined = new Date(p.joined_at);
  const reportedTimes = p.reports_against.reduce((sum, r) => sum + r.count, 0);
  const pastBans = p.bans.filter((b) => b.id !== ban?.id);
  const warningRunning = !ban && p.warning?.notice_until ? p.warning : null;

  function copyEmail() {
    if (!p?.email) return;
    Clipboard.setStringAsync(p.email).then(
      () => {
        haptic.success();
        toast('Copied');
      },
      () => {},
    );
  }

  async function lift() {
    if (!p) return;
    haptic.warning();
    const sure = await confirm(
      `Lift ${first}’s suspension?`,
      `${first} can sign in again straight away, and the blocks that came with it are lifted. Blocks you added by hand stay.`,
      'Lift',
      false,
    );
    if (!sure) return;
    await run('lift', async () => {
      const reply = await ownerAction('unban', { person: p.id });
      return reply.pending.length
        ? `${first} can use Voltrix again. One step didn’t finish: try Lift again.`
        : `${first} can use Voltrix again`;
    });
  }

  async function signOut() {
    if (!p) return;
    haptic.warning();
    const sure = await confirm(
      `Sign ${first} out everywhere?`,
      `Every phone and browser signed in as ${first} is signed out now. ${first} can sign in again. To keep them out, suspend them instead.`,
      'Sign out',
    );
    if (!sure) return;
    await run('signout', async () => {
      const reply = await ownerAction('end_sessions', { person: p.id });
      const n = reply.sessions_ended ?? 0;
      if (reply.pending.includes('sessions')) return 'Signing out didn’t finish. Try again.';
      return n > 0 ? `Signed out on ${plural(n, 'phone', 'phones')}` : 'Signed out everywhere';
    });
  }

  const resync = () =>
    run('resync', async () => {
      const reply = await ownerAction('resync', { person: p.id });
      return reply.pending.length
        ? 'It still didn’t finish. Try again in a minute.'
        : `${first} is signed out everywhere`;
    });

  const setShown = (show: boolean) => {
    if (!show) {
      setHide(p);
      return;
    }
    run('show', async () => {
      await ownerSetHidden(p.id, false);
      return 'Back in the Trainers list';
    });
  };

  const setFree = (on: boolean) => {
    if (!on) {
      setFreeEnd(p);
      return;
    }
    run('free', async () => {
      await ownerSetFreeAccess(p.id, true);
      return 'Free access on';
    });
  };

  const keepFree = () =>
    run('keep', async () => {
      await ownerEndFreeAccess(p.id, null);
      return 'Free access carries on';
    });

  const accountRows: { title: string; danger?: boolean; onPress: () => void; testID: string }[] = [
    ...(ban
      ? []
      : [{ title: 'Suspend…', danger: true, onPress: () => setSuspend({ personId: p.id }), testID: 'person-suspend' }]),
    { title: 'Send a warning…', onPress: () => setWarn(p), testID: 'person-warn' },
    { title: 'Send a message…', onPress: () => setMessage({ person: p }), testID: 'person-message' },
    { title: 'Sign out everywhere', onPress: signOut, testID: 'person-sign-out' },
    ...(p.avatar_url
      ? [
          {
            title: 'Remove profile photo…',
            onPress: () =>
              setRemove({ kind: 'photo', id: p.id, personId: p.id, name: p.name, avatarUrl: p.avatar_url }),
            testID: 'person-remove-photo',
          },
        ]
      : []),
    {
      title: 'Clear profile text…',
      onPress: () => setClearText({ personId: p.id, name: p.name, trainer: p.role === 'trainer' }),
      testID: 'person-clear-text',
    },
  ];

  return (
    <OwnerPage onRefresh={reload} testID="owner-person">
      {/* Who they are */}
      <Card style={{ gap: Spacing.three }} testID="person-header">
        <View style={styles.header}>
          <Avatar url={p.avatar_url} name={name} size={64} />
          <View style={{ flex: 1, gap: Spacing.two }}>
            <Text variant="title" numberOfLines={2} accessibilityRole="header">
              {name}
            </Text>
            <View style={styles.pills}>
              <StatusPill tone="neutral" label={roleWords(p.role)} />
              {owner ? <StatusPill tone="neutral" label="Owner account" /> : null}
              {ban ? <StatusPill tone="danger" label="Suspended" /> : null}
              {t?.verified ? <StatusPill tone="success" label="Verified" /> : null}
            </View>
          </View>
        </View>
        <View style={{ gap: Spacing.two }}>
          {p.email ? (
            <Pressable
              onPress={copyEmail}
              accessibilityRole="button"
              accessibilityLabel={`${p.email}. Copy`}
              testID="person-email">
              {({ pressed }) => (
                <View style={{ opacity: pressed ? 0.6 : 1 }}>
                  <Line icon="mail-outline">{p.email_confirmed ? p.email : `${p.email} (not confirmed)`}</Line>
                </View>
              )}
            </Pressable>
          ) : null}
          <Line icon="calendar-outline">
            {`Joined ${inEnglish(() => dayMonthShort(joined))} ${joined.getFullYear()}${p.last_active_at ? ` · ${activeWords(p.last_active_at)}` : ''}`}
          </Line>
          <Line icon="phone-portrait-outline">
            {p.signed_in_sessions > 0
              ? `Signed in on ${plural(p.signed_in_sessions, 'phone', 'phones')}`
              : 'Not signed in anywhere'}
          </Line>
        </View>
      </Card>

      {/* The suspension */}
      {ban ? (
        <Card style={{ gap: Spacing.three }} testID="person-status">
          <Text variant="headline">
            {ban.permanent ? 'Suspended until you lift it' : `Suspended until ${when(ban.until)}`}
          </Text>
          <View style={{ gap: Spacing.two }}>
            <Text variant="callout">
              <Text variant="callout" tone="secondary">
                They see:{' '}
              </Text>
              {curly(ban.reason)}
            </Text>
            {ban.note ? (
              <Text variant="callout">
                <Text variant="callout" tone="secondary">
                  Your note:{' '}
                </Text>
                {curly(ban.note)}
              </Text>
            ) : null}
            <Footnote>
              {[
                reason(ban.reason_code)?.label,
                `Since ${inEnglish(() => dayMonthShort(new Date(ban.since)))}`,
                ban.serious ? 'Serious or repeated breach' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Footnote>
          </View>
          {ban.finished ? null : (
            <Notice
              tone="warning"
              onCard
              action={{ label: 'Try again', onPress: resync, loading: busy === 'resync', testID: 'person-resync' }}>
              Signing them out didn’t finish.
            </Notice>
          )}
          <View style={styles.buttons}>
            <Button
              title="Change…"
              variant="secondary"
              size="medium"
              onPress={() => setSuspend({ personId: p.id })}
              style={{ flex: 1 }}
              testID="person-change"
            />
            <Button
              title="Lift suspension"
              variant="secondary"
              size="medium"
              loading={busy === 'lift'}
              onPress={lift}
              style={{ flex: 1 }}
              testID="person-lift"
            />
          </View>
        </Card>
      ) : null}

      {warningRunning?.notice_until ? (
        <Notice tone={warningRunning.notice_until <= today ? 'warning' : 'neutral'}>
          {warningRunning.notice_until <= today
            ? `Warned ${inEnglish(() => dayMonthShort(new Date(warningRunning.sent_at)))} · The warning’s date has passed`
            : `Warned ${inEnglish(() => dayMonthShort(new Date(warningRunning.sent_at)))} · Has until ${dayWords(warningRunning.notice_until)}`}
        </Notice>
      ) : null}

      {/* The account */}
      {owner ? (
        <Footnote>Owner accounts can’t be suspended, warned, signed out or deleted here.</Footnote>
      ) : (
        <Section title="Account">
          <Group>
            {accountRows.map((row, i) => (
              <ListRow
                key={row.testID}
                title={row.title}
                titleTone={row.danger ? 'danger' : undefined}
                chevron={false}
                onPress={row.onPress}
                compact
                last={i === accountRows.length - 1}
                testID={row.testID}
              />
            ))}
          </Group>
        </Section>
      )}

      {/* Their trainer business */}
      {t ? (
        <Section title="Trainer">
          <Group>
            {owner ? null : (
              <ListRow
                title={planWords(p.plan, p.trial_ends_at, t.free_access_ends_on)}
                subtitle={plural(t.clients, 'client', 'clients')}
                leading={<IconTile icon="card-outline" />}
                compact
                testID="person-plan"
              />
            )}
            <ListRow
              title="Show in the Trainers list"
              subtitle={t.hidden && t.hidden_reason ? `Hidden: ${curly(t.hidden_reason)}` : undefined}
              subtitleLines={2}
              trailing={
                <Toggle
                  accessibilityLabel="Show in the Trainers list"
                  value={!t.hidden}
                  onValueChange={setShown}
                  disabled={busy === 'show'}
                  testID="person-shown"
                />
              }
              compact
            />
            <ListRow
              title="Verified"
              status={
                <Text variant="footnote" tone="secondary">
                  {t.verified ? `Yes · ${checkWords(t.verified_checks)}` : 'No'}
                </Text>
              }
              onPress={() => setVerify(p)}
              compact
              last={owner}
              testID="person-verified"
            />
            {owner ? null : (
              <>
                <ListRow
                  title="Free access"
                  subtitle={t.free_access_ends_on ? `Ends ${dayWords(t.free_access_ends_on)}` : undefined}
                  trailing={
                    <Toggle
                      accessibilityLabel="Free access"
                      value={p.free_access}
                      onValueChange={setFree}
                      disabled={busy === 'free'}
                      testID="person-free"
                    />
                  }
                  compact
                  last={!t.free_access_ends_on && p.plan !== 'trial'}
                />
                {t.free_access_ends_on ? (
                  <ListRow
                    title="Keep free access"
                    subtitle="Cancels the end. They’re told it carries on."
                    chevron={false}
                    onPress={keepFree}
                    compact
                    last={p.plan !== 'trial'}
                    testID="person-keep-free"
                  />
                ) : null}
                {p.plan === 'trial' ? (
                  <ListRow
                    title="End free trial…"
                    titleTone="danger"
                    chevron={false}
                    onPress={() => setEndTrial(p)}
                    compact
                    last
                    testID="person-end-trial"
                  />
                ) : null}
              </>
            )}
          </Group>
        </Section>
      ) : (
        <Section title="Trainers">
          <Group>
            <ListRow
              title={
                p.trainer_count > 0 ? `Trains with ${plural(p.trainer_count, 'trainer', 'trainers')}` : 'No trainer yet'
              }
              leading={<IconTile icon="people-outline" />}
              compact
              last
            />
          </Group>
        </Section>
      )}

      {/* Phones */}
      <Section title={`Phones (${p.devices.length})`}>
        {p.devices.length ? (
          <Group>
            {p.devices.map((d, i) => (
              <ListRow
                key={d.id}
                title={phoneTitle(d)}
                titleLines={2}
                subtitle={phoneDetail(d)}
                subtitleLines={3}
                leading={<IconTile icon={d.platform === 'web' ? 'desktop-outline' : 'phone-portrait-outline'} />}
                status={d.blocked ? <StatusPill tone="danger" label="Blocked" /> : undefined}
                onPress={() => setPhone(d)}
                last={i === p.devices.length - 1}
                testID={`person-phone-${d.id}`}
              />
            ))}
          </Group>
        ) : (
          <Footnote>No phones yet. Phones show after they open the new version of the app.</Footnote>
        )}
      </Section>

      {/* What they posted */}
      <Section title="Content">
        <Group>
          {(
            [
              ['reels', 'Reels', p.content.reels, 'film-outline'],
              ['stories', 'Stories showing', p.content.stories_live, 'aperture-outline'],
              ['comments', 'Comments', p.content.comments, 'chatbubble-outline'],
            ] as const
          ).map(([kind, label, n, icon], i) => (
            <ListRow
              key={kind}
              title={label}
              leading={<IconTile icon={icon} />}
              status={
                <Text variant="footnote" tone="secondary">
                  {String(n)}
                </Text>
              }
              onPress={
                n > 0
                  ? () => router.push({ pathname: '/owner/content/[id]', params: { id: p.id, kind, name } })
                  : undefined
              }
              compact
              last={i === 2}
              testID={`person-content-${kind}`}
            />
          ))}
        </Group>
      </Section>

      {/* Reports */}
      <Section title="Reports">
        <Group>
          <ListRow
            title={reportedTimes > 0 ? `Reported ${plural(reportedTimes, 'time', 'times')}` : 'Never reported'}
            leading={<IconTile icon="flag-outline" />}
            onPress={
              reportedTimes > 0
                ? () => router.push({ pathname: '/owner/reports', params: { subject: p.id, name } })
                : undefined
            }
            compact
            testID="person-reported"
          />
          <ListRow
            title={p.reports_made > 0 ? `Made ${plural(p.reports_made, 'report', 'reports')}` : 'Made no reports'}
            leading={<IconTile icon="megaphone-outline" />}
            compact
            last
          />
        </Group>
      </Section>

      {/* History */}
      <Section title="History">
        <Group>
          {pastBans.map((b) => {
            const end = b.lifted_at ?? b.until;
            return (
              <ListRow
                key={b.id}
                title={`Suspended ${inEnglish(() => dayMonthShort(new Date(b.since)))}${end ? ` to ${inEnglish(() => dayMonthShort(new Date(end)))}` : ''}`}
                subtitle={[reason(b.reason_code)?.label, b.lifted_at ? 'Lifted' : 'Ran out']
                  .filter(Boolean)
                  .join(' · ')}
                leading={<IconTile icon="pause-circle-outline" />}
                compact
              />
            );
          })}
          {p.notices.map((n) => (
            <ListRow
              key={n.id}
              title={curly(n.title)}
              subtitle={[
                NOTICE_KIND[n.kind] ?? 'Message',
                inEnglish(() => dayMonthShort(new Date(n.created_at))),
                n.seen_at ? 'Seen' : 'Not seen yet',
              ].join(' · ')}
              leading={<IconTile icon={n.kind === 'warning' ? 'warning-outline' : 'mail-outline'} />}
              compact
            />
          ))}
          <ListRow
            title="See everything you did to this account"
            titleLines={2}
            onPress={() => router.push({ pathname: '/owner/activity', params: { target: p.id, name } })}
            compact
            last
            testID="person-activity"
          />
        </Group>
      </Section>

      {owner ? null : (
        <View style={{ gap: Spacing.two }}>
          <Group>
            <ListRow
              title="Delete account…"
              titleTone="danger"
              chevron={false}
              onPress={() => setDeleting(p)}
              compact
              last
              testID="person-delete"
            />
          </Group>
          <Footnote>Removes their account and files. Their suspension history and the activity log stay.</Footnote>
        </View>
      )}

      <SuspendSheet
        start={suspend}
        person={p}
        onClose={() => setSuspend(null)}
        onDone={() => {
          reload();
        }}
      />
      <WarnSheet person={warn} onClose={() => setWarn(null)} onDone={reload} />
      <MessageSheet start={message} onClose={() => setMessage(null)} onDone={reload} />
      <RemoveSheet
        target={remove}
        onClose={() => setRemove(null)}
        onDone={() => {
          reload();
        }}
        onFollowUp={setSuspend}
      />
      <ClearProfileSheet target={clearText} onClose={() => setClearText(null)} onDone={reload} />
      <DeleteSheet
        person={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/owner');
        }}
      />
      <PhoneSheet device={phone} onClose={() => setPhone(null)} onDone={reload} />
      <HideSheet person={hide} onClose={() => setHide(null)} onDone={reload} />
      <VerifiedSheet person={verify} onClose={() => setVerify(null)} onDone={reload} />
      <FreeAccessSheet person={freeEnd} onClose={() => setFreeEnd(null)} onDone={reload} />
      <EndTrialSheet person={endTrial} onClose={() => setEndTrial(null)} onDone={reload} />
    </OwnerPage>
  );
}

const styles = themed(() => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
}));
