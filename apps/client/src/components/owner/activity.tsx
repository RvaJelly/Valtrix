import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import {
  Footnote,
  LoadProblem,
  OwnerPage,
  ownerProblem,
  Slow,
  useOwnerData,
  useShown,
  when,
} from '@/components/owner/parts';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, EmptyState, Group, ListRow, Notice, Section, SkeletonRows, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { dayMonthShort, inEnglish, longDate, time24 } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { curly, ownerAuditList, ownerAuditVerify, type AuditRow } from '@/lib/owner';
import { reason } from '@/lib/owner-rules';

// The activity log (design 8.13): everything done in the Owner centre, and what the database and Voltrix
// did by themselves, newest first, 50 at a time. Check the log walks its chain of hashes. Identical in both
// apps.

// What happened, after who did it. {t} is the account or thing it was done to.
const WHAT: Record<string, string> = {
  ban: 'suspended {t}',
  ban_changed: 'changed {t}’s suspension',
  unban: 'lifted {t}’s suspension',
  warn: 'warned {t}',
  message: 'sent {t} a message',
  sign_out: 'signed {t} out everywhere',
  sessions_ended: 'ended {t}’s logins',
  remove_post: 'removed a post by {t}',
  remove_comment: 'removed a comment by {t}',
  remove_photo: 'removed {t}’s profile photo',
  removed_files: 'cleaned up the files of a removed post',
  clear_profile: 'cleared {t}’s profile text',
  delete_account: 'started deleting {t}’s account',
  account_deleted: 'finished deleting {t}’s account',
  block_email: 'blocked an email address',
  block_phone: 'blocked a number',
  block_device: 'blocked one of {t}’s phones',
  unblock: 'unblocked {t}',
  no_action: 'kept up something reported about {t}',
  verify_trainer: 'verified {t}',
  unverify_trainer: 'removed {t}’s Verified badge',
  hide_trainer: 'hid {t} from the Trainers list',
  show_trainer: 'put {t} back in the Trainers list',
  free_access_on: 'turned on free access for {t}',
  free_access_off: 'turned off free access for {t}',
  free_access_reason: 'gave a reason for {t}’s free access',
  free_access_end_planned: 'set an end to {t}’s free access',
  free_access_end_cancelled: 'kept {t}’s free access',
  end_trial: 'ended {t}’s free trial',
  announce: 'sent a message to everyone',
  announce_changed: 'changed a message to everyone',
  announce_stopped: 'stopped a message to everyone',
  app_settings: 'changed Controls',
  owner_added: 'added an owner: {t}',
  owner_removed: 'removed an owner: {t}',
  blocked_sign_in: 'refused a sign-in by {t}',
};

const who = (r: AuditRow) =>
  r.actor_kind === 'owner'
    ? 'You'
    : r.actor_kind === 'database'
      ? 'Database'
      : r.actor_kind === 'system'
        ? 'Voltrix'
        : r.actor_name;

export function sentence(r: AuditRow): string {
  const target = r.target_label ? curly(r.target_label) : 'someone';
  if (r.action === 'blocked_sign_in') {
    const device = String(r.details?.kind ?? r.details?.hit ?? '').includes('device');
    return `Voltrix refused a sign-in ${device ? 'on a blocked phone' : 'with a blocked email address'}${r.target_label ? ` (${target})` : ''}`;
  }
  if (r.action === 'free_access_off' && r.actor_kind !== 'owner')
    return `Free access ended for ${target} (automatically)`;
  const what = WHAT[r.action] ?? `${r.action.replace(/_/g, ' ')}${r.target_label ? ` · {t}` : ''}`;
  return `${who(r)} ${what.replace('{t}', target)}`;
}

function detailLine(r: AuditRow): string | null {
  const d = r.details ?? {};
  const code = typeof d.reason_code === 'string' ? d.reason_code : null;
  const label = code ? reason(code)?.label : null;
  if (r.action === 'ban' || r.action === 'ban_changed') {
    const until = typeof d.until === 'string' ? d.until : null;
    return [label, until ? `Until ${inEnglish(() => dayMonthShort(new Date(until)))}` : 'Until you lift it'].filter(Boolean).join(' · ');
  }
  if (label) return label;
  return r.reason ? curly(r.reason) : null;
}

const KEY_WORDS: Record<string, string> = {
  reason_code: 'Reason',
  until: 'Until',
  note: 'Private note',
  serious: 'Serious or repeated breach',
  plan: 'Plan',
  blocked_email: 'Emails blocked',
  blocked_phone: 'Numbers blocked',
  blocked_devices: 'Phones blocked',
  reporters_told: 'People who reported, told',
  sessions: 'Signed out everywhere',
  kind: 'Kind',
  kept_copy: 'Copy kept for the police',
  caption: 'Caption',
  body: 'Words',
  ends_on: 'Ends on',
  checks: 'Checked',
  files: 'Files removed',
  role: 'Role',
};

function valueWords(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return 'None';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (key === 'reason_code' && typeof v === 'string') return reason(v)?.label ?? v;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return when(v);
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return curly(String(v));
}

export function ActivityList() {
  const params = useLocalSearchParams<{ target?: string; name?: string }>();
  const toast = useToast();
  const [target, setTarget] = useState(params.target ?? null);
  const load = useCallback(async () => ({ target, rows: await ownerAuditList(null, target) }), [target]);
  const { data: loaded, error, reload } = useOwnerData(load);
  const first = loaded?.target === target ? loaded.rows : null;
  const [older, setOlder] = useState<{ after: AuditRow[] | null; rows: AuditRow[]; done: boolean }>({
    after: null,
    rows: [],
    done: false,
  });
  // Older pages belong to the first page they were loaded after.
  const more = older.after === first ? older : { after: first, rows: [], done: (first?.length ?? 0) < 50 };
  const rows = first ? [...first, ...more.rows] : null;
  const [loadingMore, setLoadingMore] = useState(false);
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ ok: boolean; rows: number; bad: number | null } | null>(null);
  const [open, setOpen] = useState<AuditRow | null>(null);

  async function loadMore() {
    if (!rows?.length) return;
    setLoadingMore(true);
    try {
      const next = await ownerAuditList(rows[rows.length - 1].id, target);
      setOlder({ after: first, rows: [...more.rows, ...next], done: next.length < 50 });
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setLoadingMore(false);
  }

  async function verify() {
    setChecking(true);
    try {
      const r = await ownerAuditVerify();
      if (r.ok) haptic.success();
      else haptic.error();
      setCheck({ ok: r.ok, rows: r.rows, bad: r.first_bad_id });
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setChecking(false);
  }

  // Grouped by day, newest first.
  const days: { day: string; items: AuditRow[] }[] = [];
  for (const r of rows ?? []) {
    const day = new Date(r.at).toDateString();
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(r);
    else days.push({ day, items: [r] });
  }

  return (
    <OwnerPage onRefresh={reload} testID="owner-activity">
      <View style={{ gap: Spacing.three }}>
        <Button
          title="Check the log"
          variant="secondary"
          icon="shield-checkmark-outline"
          loading={checking}
          onPress={verify}
          testID="activity-check"
        />
        {check ? (
          check.ok ? (
            <Notice tone="success">{`The log is intact (${check.rows} ${check.rows === 1 ? 'entry' : 'entries'}).`}</Notice>
          ) : (
            <Notice tone="danger">
              {`The log was changed at entry ${check.bad ?? '?'}. Keep this screen and contact your developer.`}
            </Notice>
          )
        ) : null}
        {target ? (
          <Chips
            options={{ only: `Only ${params.name ?? 'this account'}` }}
            value="only"
            onChange={() => setTarget(null)}
            allowClear
            testIDPrefix="activity-only-"
          />
        ) : null}
      </View>

      {error && !rows ? (
        <LoadProblem words="Couldn’t load the activity log. Check your connection." error={error} onRetry={reload} />
      ) : null}

      {rows ? (
        rows.length ? (
          <>
            {days.map(({ day, items }) => (
              <Section key={day} title={inEnglish(() => longDate(new Date(items[0].at)))}>
                <Group>
                  {items.map((r, i) => (
                    <ListRow
                      key={r.id}
                      title={`${inEnglish(() => time24(new Date(r.at)))} · ${sentence(r)}`}
                      titleLines={3}
                      subtitle={detailLine(r) ?? undefined}
                      onPress={() => setOpen(r)}
                      compact
                      last={i === items.length - 1}
                      testID={`activity-${r.id}`}
                    />
                  ))}
                </Group>
              </Section>
            ))}
            {more.done ? null : (
              <Button
                title="Show older"
                variant="ghost"
                loading={loadingMore}
                onPress={loadMore}
                testID="activity-more"
              />
            )}
          </>
        ) : (
          <EmptyState
            icon="time-outline"
            title="Nothing yet"
            message="Everything you do in the Owner centre shows here."
            testID="activity-empty"
          />
        )
      ) : !error ? (
        <Slow>
          <SkeletonRows count={8} />
        </Slow>
      ) : null}

      <EntrySheet row={open} onClose={() => setOpen(null)} />
    </OwnerPage>
  );
}

function EntrySheet({ row, onClose }: { row: AuditRow | null; onClose: () => void }) {
  const { shown } = useShown(row);
  if (!shown) return null;
  const details = Object.entries(shown.details ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== '');
  const lines: [string, string][] = [
    ['When', when(shown.at)],
    ['Who', who(shown)],
    ...(shown.target_label ? ([['About', curly(shown.target_label)]] as [string, string][]) : []),
    ...(shown.reason ? ([['Why', curly(shown.reason)]] as [string, string][]) : []),
    ...details.map(([k, v]) => [KEY_WORDS[k] ?? k.replace(/_/g, ' '), valueWords(k, v)] as [string, string]),
    ['Log number', String(shown.id)],
  ];
  return (
    <Sheet visible={!!row} onClose={onClose} title={sentence(shown)}>
      <Group>
        {lines.map(([label, value], i) => (
          <ListRow
            key={`${label}-${i}`}
            title={label}
            subtitle={
              <Text variant="callout" selectable>
                {value}
              </Text>
            }
            compact
            last={i === lines.length - 1}
          />
        ))}
      </Group>
      <Footnote>Entries can’t be changed. After 3 years, names and details are taken out.</Footnote>
      <Button title="Done" variant="secondary" onPress={onClose} testID="activity-done" />
    </Sheet>
  );
}
