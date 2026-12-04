import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Chips } from '@/components/chips';
import {
  Footnote,
  isSensitive,
  LoadProblem,
  OwnerMedia,
  OwnerPage,
  ownerProblem,
  roleWords,
  Slow,
  useOwnerData,
} from '@/components/owner/parts';
import { MessageSheet, type MessageStart } from '@/components/owner/person-sheets';
import { RemoveSheet, type RemoveTarget } from '@/components/owner/remove-sheet';
import { SuspendSheet, WarnSheet, type SuspendStart } from '@/components/owner/suspend-sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  Group,
  groupedItem,
  IconTile,
  ListRow,
  Notice,
  Section,
  Segmented,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
  type IconName,
} from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { ago, inEnglish } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  curly,
  firstName,
  ownerDismissReport,
  ownerPerson,
  ownerReport,
  ownerReports,
  type Person,
  type Report,
  type ReportRow,
} from '@/lib/owner';
import { reasonFromReports, reportLabel } from '@/lib/owner-rules';

// The reports inbox and one report (design 8.9). Urgent reports come first; anything reported 3 times is
// already hidden until the owner decides. Identical in both apps.

const DECIDED = 'Someone already decided this one.';

type AnyReport = Pick<ReportRow, 'target_kind' | 'snapshot' | 'reasons' | 'subject_id'> & {
  subject_name?: string | null;
  subject_label?: string | null;
};

const blockedSignIn = (r: AnyReport) =>
  r.reasons.includes('blocked_device') ? 'device' : r.reasons.includes('blocked_email') ? 'email' : null;

const postNoun = (r: AnyReport) => (r.snapshot.kind === 'story' ? 'story' : 'reel');

export function reportTitle(r: AnyReport): string {
  const who = r.subject_name ?? r.subject_label ?? r.snapshot.author ?? r.snapshot.name ?? 'Someone';
  const blocked = blockedSignIn(r);
  if (blocked === 'device') return `${firstName(who)} signed in on a blocked phone`;
  if (blocked === 'email') return `${firstName(who)} signed in with a blocked email address`;
  switch (r.target_kind) {
    case 'post':
      return `${postNoun(r) === 'story' ? 'Story' : 'Reel'} by ${who}`;
    case 'comment':
      return `Comment by ${who}`;
    case 'photo':
      return `Profile photo of ${who}`;
    case 'profile':
      return `Profile of ${who}`;
    default:
      return who;
  }
}

function reportIcon(r: AnyReport): IconName {
  if (blockedSignIn(r)) return 'phone-portrait-outline';
  switch (r.target_kind) {
    case 'comment':
      return 'chatbubble-outline';
    case 'photo':
      return 'image-outline';
    case 'profile':
      return 'id-card-outline';
    case 'post':
      return 'film-outline';
    default:
      return 'person-outline';
  }
}

// "A threat of violence, harassment or bullying": one list, so only its first word has a capital.
const reasonWords = (codes: string[]) =>
  [...new Set(codes)]
    .map(reportLabel)
    .map((label, i) => (i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)))
    .join(', ');

const DECISION: Record<string, { label: string; tone: 'danger' | 'neutral' | 'muted' }> = {
  removed: { label: 'Removed', tone: 'danger' },
  banned: { label: 'Suspended', tone: 'danger' },
  no_action: { label: 'Kept up', tone: 'muted' },
};

// ---------- The inbox ----------

export function ReportsList() {
  const params = useLocalSearchParams<{ subject?: string; name?: string }>();
  const [status, setStatus] = useState<'open' | 'done'>('open');
  const [subject, setSubject] = useState(params.subject ?? null);
  const load = useCallback(
    async () => ({ status, subject, rows: await ownerReports(status, null, subject) }),
    [status, subject],
  );
  const { data: loaded, error, reload } = useOwnerData(load);
  // What is on screen belongs to the chosen tab and person (the old rows stay until the new ones come).
  const data = loaded?.status === status && loaded.subject === subject ? loaded.rows : null;
  // The Open count is everyone's, so it only changes when the list isn't one person's.
  const [openCount, setOpenCount] = useState<number | null>(null);
  if (status === 'open' && !subject && data && data.length !== openCount) setOpenCount(data.length);
  const rows = (data ?? []).filter((r) => !subject || r.subject_id === subject);

  const header = (
    <View style={{ gap: Spacing.three, paddingBottom: Spacing.three }}>
      <Segmented
        options={[
          { value: 'open', label: openCount !== null ? `Open (${openCount >= 50 ? '50+' : openCount})` : 'Open' },
          { value: 'done', label: 'Done' },
        ]}
        value={status}
        onChange={setStatus}
        testID="reports-status"
      />
      {subject ? (
        <Chips
          options={{ only: `Only ${params.name ?? 'this person'}` }}
          value="only"
          onChange={() => setSubject(null)}
          allowClear
          testIDPrefix="reports-only-"
        />
      ) : null}
      {error && !data ? (
        <LoadProblem words="Couldn’t load reports. Check your connection." error={error} onRetry={reload} />
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={data ? rows : []}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={header}
      renderItem={({ item, index }) => (
        <View style={groupedItem(index, rows.length)}>
          <ReportRowView row={item} last={index === rows.length - 1} />
        </View>
      )}
      ListEmptyComponent={
        data ? (
          status === 'open' ? (
            <EmptyState
              icon="checkmark-done-outline"
              title="Nothing waiting"
              message="New reports show here, and the Owner centre gets a badge. Anything reported 3 times is hidden until you decide."
              testID="reports-empty"
            />
          ) : (
            <EmptyState
              icon="time-outline"
              title="No decisions yet"
              message="Reports you’ve decided on show here, with what you did."
              testID="reports-empty"
            />
          )
        ) : error ? null : (
          <Delayed />
        )
      }
    />
  );
}

function Delayed() {
  const slow = useDelayed();
  return slow ? <SkeletonRows count={6} avatar /> : null;
}

function ReportRowView({ row, last }: { row: ReportRow; last: boolean }) {
  const thumb = row.target_kind === 'post' && row.snapshot.media_path && row.target_exists;
  const decision = DECISION[row.status];
  const footnote =
    row.status === 'open'
      ? [
          row.report_count > 0 ? `${row.report_count} ${row.report_count === 1 ? 'report' : 'reports'}` : null,
          reasonWords(row.reasons),
          inEnglish(() => ago(new Date(row.last_at))),
        ]
      : [
          row.decided_at ? `Decided ${inEnglish(() => ago(new Date(row.decided_at!)))}` : null,
          row.decision_note ? curly(row.decision_note) : reasonWords(row.reasons),
        ];
  return (
    <ListRow
      title={reportTitle(row)}
      subtitle={footnote.filter(Boolean).join(' · ')}
      subtitleLines={2}
      leading={
        thumb ? (
          <OwnerMedia
            path={row.snapshot.media_path}
            type={row.snapshot.media_type}
            sensitive={isSensitive(row.reasons)}
            height={56}
            style={styles.thumb}
          />
        ) : (
          <IconTile icon={reportIcon(row)} color={row.urgent && row.status === 'open' ? Colors.danger : undefined} />
        )
      }
      status={
        row.status === 'open' ? (
          row.urgent ? (
            <StatusPill tone="danger" label="Urgent" />
          ) : row.target_hidden ? (
            <StatusPill tone="muted" label="Hidden" />
          ) : undefined
        ) : decision ? (
          <StatusPill tone={decision.tone} label={decision.label} />
        ) : undefined
      }
      onPress={() => {
        haptic.select();
        router.push({ pathname: '/owner/report/[id]', params: { id: row.id } });
      }}
      last={last}
      testID={`report-${row.id}`}
    />
  );
}

// ---------- One report ----------

type Loaded = { report: Report; row: ReportRow | null; person: Person | null };

// Kind words and where to get help wherever the person is, for a self-harm report. The South African numbers
// were checked against sadag.org (Suicide Crisis Helpline and SMS line).
const CHECK_IN: Omit<MessageStart, 'person'> = {
  title: 'Checking in',
  body:
    'Someone was worried about you after something on Voltrix, so we wanted to check in. If you’re going ' +
    'through a hard time, you don’t have to face it alone. You can find a free, confidential helpline ' +
    'wherever you are at findahelpline.com. In South Africa, call SADAG’s Suicide Crisis Helpline free on ' +
    '0800 567 567, any time, or SMS 31393. If you’re in danger right now, call your local emergency number.',
};

export function ReportView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const load = useCallback(async (): Promise<Loaded> => {
    const report = await ownerReport(String(id));
    // Whether it is still there and hidden comes with the report itself; a server from before that answers
    // through the inbox's rows.
    const known = report.target_exists !== undefined;
    const [rows, person] = await Promise.all([
      report.status === 'open' && !known ? ownerReports('open').catch(() => []) : Promise.resolve([] as ReportRow[]),
      report.subject_id ? ownerPerson(report.subject_id).catch(() => null) : Promise.resolve(null),
    ]);
    return { report, row: rows.find((r) => r.id === report.id) ?? null, person };
  }, [id]);
  const { data, error, code, reload } = useOwnerData(load);
  const [remove, setRemove] = useState<RemoveTarget | null>(null);
  const [suspend, setSuspend] = useState<SuspendStart | null>(null);
  const [warn, setWarn] = useState<Person | null>(null);
  const [message, setMessage] = useState<MessageStart | null>(null);
  const [busy, setBusy] = useState(false);

  if (!data) {
    return (
      <OwnerPage testID="owner-report">
        {code === 'P0002' ? (
          <EmptyState
            icon="flag-outline"
            title="That report is no longer there"
            message="It may have been part of an account that was deleted."
            testID="report-gone"
          />
        ) : error ? (
          <LoadProblem words="Couldn’t load this report. Check your connection." error={error} onRetry={reload} />
        ) : (
          <Slow>
            <View style={{ gap: Spacing.section }}>
              <Skeleton height={320} radius={Radius.large} />
              <SkeletonRows count={3} />
            </View>
          </Slow>
        )}
      </OwnerPage>
    );
  }

  const { report: r, row, person } = data;
  const open = r.status === 'open';
  const subjectName = person?.name ?? r.subject_label ?? r.snapshot.author ?? r.snapshot.name ?? null;
  const first = firstName(subjectName);
  const any: AnyReport = { ...r, subject_name: subjectName };
  const isContent = r.target_kind === 'post' || r.target_kind === 'comment';
  const exists = r.target_exists ?? (row ? row.target_exists : isContent ? open : !!person);
  const hidden = r.target_hidden ?? row?.target_hidden ?? false;
  const reporters = new Set(r.items.map((i) => i.reporter_id).filter(Boolean)).size;
  const selfHarmOnly = r.reasons.length > 0 && r.reasons.every((c) => c === 'self_harm');
  const selfHarm = r.reasons.includes('self_harm');
  const blocked = blockedSignIn(any);
  const noun = r.target_kind === 'post' ? postNoun(any) : r.target_kind === 'comment' ? 'comment' : null;
  const counts = Object.entries(
    r.items.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.reason]: (acc[i.reason] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);

  async function decide(action: () => Promise<unknown>, words: string) {
    setBusy(true);
    try {
      await action();
      haptic.success();
      toast(words);
      if (router.canGoBack()) router.back();
      else router.replace('/owner/reports');
    } catch (e) {
      const problem = ownerProblem(e);
      haptic.error();
      toast(problem);
      if (problem === DECIDED) reload();
    }
    setBusy(false);
  }

  async function keepUp() {
    haptic.warning();
    const people = reporters === 1 ? 'The person who reported it' : `The ${reporters} people who reported it`;
    const sure = isContent
      ? await confirm(
          'Keep it up?',
          `It stays up. ${people} will hear it doesn’t break the rules. Only new reports count after this.`,
          'Keep it up',
          false,
        )
      : await confirm(
          'Dismiss this report?',
          blocked ? 'Nothing changes for their account.' : `${people} will hear it doesn’t break the rules.`,
          'Dismiss',
          false,
        );
    if (!sure) return;
    decide(() => ownerDismissReport(r.id), isContent ? 'Kept up' : 'Dismissed');
  }

  const removeTarget = (): RemoveTarget | null => {
    if (!r.subject_id) return null;
    if (r.target_kind === 'post') {
      return {
        kind: postNoun(any),
        id: r.target_id,
        personId: r.subject_id,
        name: subjectName,
        mediaPath: r.snapshot.media_path,
        mediaType: r.snapshot.media_type,
        text: r.snapshot.caption,
        createdAt: r.snapshot.created_at,
        reasons: r.reasons,
        reporters,
      };
    }
    if (r.target_kind === 'comment') {
      return {
        kind: 'comment',
        id: r.target_id,
        personId: r.subject_id,
        name: subjectName,
        text: r.snapshot.body,
        createdAt: r.snapshot.created_at,
        reasons: r.reasons,
        reporters,
      };
    }
    return null;
  };

  return (
    <OwnerPage onRefresh={reload} testID="owner-report">
      {/* The item */}
      <View style={{ gap: Spacing.tight }}>
        <Text variant="title" accessibilityRole="header">
          {reportTitle(any)}
        </Text>
        {r.target_kind === 'post' ? (
          <OwnerMedia
            path={exists ? r.snapshot.media_path : null}
            type={r.snapshot.media_type}
            sensitive={isSensitive(r.reasons)}
            height={360}
          />
        ) : null}
        {r.target_kind === 'post' && r.snapshot.caption ? (
          <Text variant="callout">{`“${r.snapshot.caption}”`}</Text>
        ) : null}
        {r.target_kind === 'comment' ? (
          <Card style={{ backgroundColor: Colors.tint }}>
            <Text variant="body">{r.snapshot.body ? `“${r.snapshot.body}”` : 'Already removed'}</Text>
          </Card>
        ) : null}
        {open ? (
          <View style={styles.pills}>
            {r.urgent ? <StatusPill tone="danger" label="Urgent" /> : null}
            {isContent ? (
              <StatusPill
                tone={exists ? (hidden ? 'muted' : 'neutral') : 'muted'}
                label={
                  !exists ? 'Already removed' : hidden ? `Hidden after ${r.report_count} reports` : 'Still showing'
                }
              />
            ) : null}
          </View>
        ) : (
          <Notice tone="neutral">
            {`${DECISION[r.status]?.label ?? 'Decided'}${r.decided_at ? ` ${inEnglish(() => ago(new Date(r.decided_at!)))}` : ''}${r.decision_note ? `. ${curly(r.decision_note)}` : ''}`}
          </Notice>
        )}
      </View>

      {selfHarm && open && person ? (
        <Notice
          tone="warning"
          action={{
            label: 'Send a message…',
            onPress: () => setMessage({ person, ...CHECK_IN }),
            testID: 'report-check-in',
          }}>
          Someone may be at risk.
        </Notice>
      ) : null}

      {/* Why */}
      {r.items.length ? (
        <Section title="Why">
          <Group>
            {counts.map(([reasonCode, n], i) => (
              <ListRow
                key={reasonCode}
                title={reportLabel(reasonCode)}
                status={
                  <Text variant="footnote" tone="secondary">
                    {String(n)}
                  </Text>
                }
                compact
                last={i === counts.length - 1}
              />
            ))}
          </Group>
        </Section>
      ) : null}
      {r.items.length ? (
        <Section title={`Reports (${r.items.length})`}>
          <Group>
            {r.items.map((item, i) => (
              <ListRow
                key={`${item.created_at}-${i}`}
                title={item.reporter}
                subtitle={[
                  reportLabel(item.reason),
                  inEnglish(() => ago(new Date(item.created_at))),
                  item.note ? `“${curly(item.note)}”` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                subtitleLines={4}
                onPress={
                  item.reporter_id
                    ? () => router.push({ pathname: '/owner/person/[id]', params: { id: String(item.reporter_id) } })
                    : undefined
                }
                compact
                last={i === r.items.length - 1}
              />
            ))}
          </Group>
          <Footnote>{'Only you see who reported. The person reported never\u00A0does.'}</Footnote>
        </Section>
      ) : null}

      {/* Who */}
      {r.subject_id ? (
        <Section title={isContent ? 'Who posted it' : 'Who'}>
          <Group>
            <ListRow
              title={subjectName ?? 'Someone'}
              subtitle={
                person
                  ? [
                      roleWords(person.role),
                      person.bans.length
                        ? `Suspended ${person.bans.length === 1 ? 'once' : `${person.bans.length} times`}`
                        : 'Never suspended',
                    ].join(' · ')
                  : 'This account no longer exists'
              }
              leading={<Avatar url={person?.avatar_url} name={subjectName} size={40} />}
              status={
                person?.ban ? (
                  <StatusPill tone="danger" label="Suspended" />
                ) : person ? undefined : (
                  <StatusPill tone="muted" label="Gone" />
                )
              }
              onPress={
                person ? () => router.push({ pathname: '/owner/person/[id]', params: { id: person.id } }) : undefined
              }
              last
              testID="report-subject"
            />
          </Group>
        </Section>
      ) : null}

      {/* What to do */}
      {open ? (
        <View style={{ gap: Spacing.tight }}>
          {isContent && !exists ? (
            <Button
              title="Close"
              variant="secondary"
              loading={busy}
              onPress={() => decide(() => ownerDismissReport(r.id, 'Already gone'), 'Closed')}
              testID="report-close"
            />
          ) : (
            <>
              {isContent && noun ? (
                <Button
                  title={`Remove ${noun}…`}
                  variant="destructive"
                  onPress={() => setRemove(removeTarget())}
                  disabled={busy}
                  testID="report-remove"
                />
              ) : null}
              {person && !person.is_owner && !selfHarmOnly ? (
                <Button
                  title={person.ban ? `Change ${first}’s suspension…` : `Suspend ${first}…`}
                  variant={isContent ? 'secondary' : 'destructive'}
                  onPress={() => setSuspend({ personId: person.id, code: reasonFromReports(r.reasons) })}
                  disabled={busy}
                  testID="report-suspend"
                />
              ) : null}
              {!isContent && person && !person.is_owner && !person.ban ? (
                <Button
                  title="Send a warning…"
                  variant="secondary"
                  onPress={() => setWarn(person)}
                  disabled={busy}
                  testID="report-warn"
                />
              ) : null}
              <Button
                title={isContent ? 'Keep it up' : 'Dismiss'}
                variant="secondary"
                loading={busy}
                onPress={keepUp}
                testID="report-keep"
              />
              {isContent ? (
                <Footnote style={{ textAlign: 'center' }}>This report closes. New reports will bring it back.</Footnote>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      <RemoveSheet
        target={remove}
        onClose={() => setRemove(null)}
        onDone={() => {
          reload();
        }}
        onFollowUp={setSuspend}
      />
      <SuspendSheet
        start={suspend}
        person={person}
        onClose={() => setSuspend(null)}
        onDone={() => {
          reload();
        }}
      />
      <WarnSheet person={warn} onClose={() => setWarn(null)} onDone={reload} />
      <MessageSheet start={message} onClose={() => setMessage(null)} />
    </OwnerPage>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxCoach,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.hero,
  },
  thumb: {
    width: 42,
    height: 56,
    borderRadius: Radius.small,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
}));
