import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';

import { Chips } from '@/components/chips';
import {
  DayRow,
  DaySheet,
  Footnote,
  LoadProblem,
  ownerProblem,
  todaySA,
  ToggleRow,
  useAfterClose,
  useOwnerData,
  useShown,
} from '@/components/owner/parts';
import { SuspendSheet, type SuspendStart } from '@/components/owner/suspend-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorText,
  groupedItem,
  IconTile,
  ListRow,
  Notice,
  SearchField,
  Segmented,
  SkeletonRows,
  Text,
  TextField,
  useDelayed,
  type IconName,
} from '@/components/ui';
import { Colors, Layout, Spacing, themed } from '@/constants/theme';
import { confirm } from '@/lib/confirm';
import { dayMonthShort, inEnglish } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { curly, ownerBlock, ownerBlocklist, ownerUnblock, type BlockRow } from '@/lib/owner';
import { ownerConfirm } from '@/lib/owner-confirm';
import { addDays, endOfDay } from '@/lib/owner-rules';

// Blocked (design 8.10): emails, numbers and phones that can't sign up or sign in, the ones that came with a
// suspension and the ones the owner added by hand. Identical in both apps.

type Kind = 'email' | 'phone' | 'device';
const KINDS: Record<Kind, string> = { email: 'Emails', phone: 'Phone numbers', device: 'Phones' };
const ICONS: Record<Kind, IconName> = {
  email: 'mail-outline',
  phone: 'call-outline',
  device: 'phone-portrait-outline',
};

const untilWords = (until: string | null) => (until ? `Until ${inEnglish(() => dayMonthShort(new Date(until)))}` : 'Until you lift it');

export function BlockedList() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const toast = useToast();
  const [kind, setKind] = useState<Kind | null>(
    params.kind === 'email' || params.kind === 'phone' || params.kind === 'device' ? params.kind : null,
  );
  const [showEnded, setShowEnded] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [suspend, setSuspend] = useState<SuspendStart | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // On a narrow phone or with large text, Unblock goes under the words, so an address isn't squeezed into a
  // few letters a line.
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.15 || width < 380;

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async () => ({ key: `${kind}|${query}`, rows: await ownerBlocklist(kind, query) }),
    [kind, query],
  );
  const { data: loaded, error, reload } = useOwnerData(load);
  const data = loaded?.key === `${kind}|${query}` ? loaded.rows : null;
  const rows = (data ?? []).filter((r) => showEnded || r.active);

  async function unblock(row: BlockRow) {
    haptic.warning();
    const sure = await confirm(
      `Unblock ${row.hint ?? 'this'}?`,
      row.ban_id
        ? 'This ends with the suspension. Unblock it now anyway?'
        : row.kind === 'device'
          ? 'Accounts can sign in and sign up on this phone again.'
          : 'It can be used to sign up and sign in again.',
      'Unblock',
    );
    if (!sure) return;
    setBusy(row.id);
    try {
      await ownerUnblock(row.id);
      haptic.success();
      toast('Unblocked');
      await reload();
    } catch (e) {
      haptic.error();
      toast(ownerProblem(e));
    }
    setBusy(null);
  }

  const header = (
    <View style={styles.header}>
      <Button title="Add a block" icon="add" onPress={() => setAdding(true)} testID="blocked-add" />
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Type a full email or number to check"
        accessibilityLabel="Type a full email or number to check"
        autoCapitalize="none"
        autoCorrect={false}
        testID="blocked-search"
      />
      <Chips options={KINDS} value={kind} all="All" onChange={setKind} testIDPrefix="blocked-kind-" />
      <ToggleRow title="Show ended" value={showEnded} onChange={setShowEnded} testID="blocked-show-ended" />
      {error && !data ? (
        <LoadProblem words="Couldn’t load the blocked list. Check your connection." error={error} onRetry={reload} />
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={data ? rows : []}
        keyExtractor={(r) => r.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderItem={({ item, index }) => {
          const words = [
            item.ban_id && item.person_label ? `With ${item.person_label}’s suspension` : 'Added by you',
            item.active ? untilWords(item.until) : null,
            item.reason && !item.ban_id ? curly(item.reason) : null,
          ]
            .filter(Boolean)
            .join(' · ');
          const unblockButton = item.active ? (
            <Button
              title="Unblock"
              variant="secondary"
              size="small"
              loading={busy === item.id}
              onPress={() => unblock(item)}
              testID={`blocked-unblock-${item.id}`}
            />
          ) : null;
          return (
            <View style={groupedItem(index, rows.length)}>
              <ListRow
                title={item.hint ?? KINDS[item.kind]}
                titleLines={stacked ? 3 : 1}
                subtitle={
                  stacked && unblockButton ? (
                    <View style={styles.stacked}>
                      <Text variant="footnote" tone="secondary">
                        {words}
                      </Text>
                      {unblockButton}
                    </View>
                  ) : (
                    words
                  )
                }
                subtitleLines={2}
                leading={<IconTile icon={ICONS[item.kind]} />}
                status={
                  item.active ? undefined : (
                    <Text variant="footnote" tone="tertiary">
                      Ended
                    </Text>
                  )
                }
                trailing={stacked ? undefined : (unblockButton ?? undefined)}
                chevron={false}
                last={index === rows.length - 1}
                testID={`blocked-${item.id}`}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          data ? (
            query ? (
              <EmptyState
                icon="checkmark-circle-outline"
                title="Not blocked"
                message="Nothing blocked matches that exactly. Type the full email address or number."
                testID="blocked-empty"
              />
            ) : (
              <EmptyState
                icon="ban-outline"
                title="Nothing blocked"
                message="Emails, numbers and phones you block show here."
                testID="blocked-empty"
              />
            )
          ) : error ? null : (
            <Delayed />
          )
        }
      />
      <BlockSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onDone={reload}
        onSuspend={(personId) => setSuspend({ personId })}
      />
      <SuspendSheet start={suspend} onClose={() => setSuspend(null)} onDone={() => reload()} />
    </>
  );
}

function Delayed() {
  const slow = useDelayed();
  return slow ? <SkeletonRows count={5} /> : null;
}

// ---------- Block an email or number ----------

type Length = '7d' | '30d' | 'lifted' | 'date';
const LENGTHS: Record<Length, string> = {
  '7d': '7 days',
  '30d': '30 days',
  lifted: 'Until you lift it',
  date: 'Pick a day',
};

function BlockSheet({
  visible,
  onClose,
  onDone,
  onSuspend,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
  onSuspend: (personId: string) => void;
}) {
  const { shown, key } = useShown(visible ? true : null);
  if (!shown) return null;
  return <BlockBody key={key} visible={visible} onClose={onClose} onDone={onDone} onSuspend={onSuspend} />;
}

function BlockBody({
  visible,
  onClose,
  onDone,
  onSuspend,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
  onSuspend: (personId: string) => void;
}) {
  const toast = useToast();
  const after = useAfterClose();
  const [today] = useState(todaySA);
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [value, setValue] = useState('');
  const [length, setLength] = useState<Length>('lifted');
  const [day, setDay] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ hint: string; accounts: { id: string; label: string }[] } | null>(null);

  async function block() {
    if (!value.trim()) {
      haptic.error();
      setError(kind === 'email' ? 'Type the email address.' : 'Type the number.');
      return;
    }
    if (length === 'date' && !day) {
      haptic.error();
      setError('Pick a day.');
      return;
    }
    haptic.warning();
    if (!(await ownerConfirm('action', kind === 'email' ? 'Block this email address' : 'Block this number'))) return;
    setBusy(true);
    setError(null);
    try {
      const until =
        length === 'lifted'
          ? null
          : length === 'date' && day
            ? endOfDay(day)
            : new Date(Date.now() + (length === '7d' ? 7 : 30) * 86_400_000).toISOString();
      const reply = await ownerBlock(kind, value, why, until);
      haptic.success();
      onDone();
      if (reply.accounts.length) {
        setBlocked({ hint: reply.hint, accounts: reply.accounts });
        toast('Blocked');
      } else {
        onClose();
        toast(`${reply.hint} is blocked`);
      }
    } catch (e) {
      haptic.error();
      setError(ownerProblem(e));
    }
    setBusy(false);
  }

  const account = blocked?.accounts[0];

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={after.onClosed}
      title={blocked ? `${blocked.hint} is blocked` : 'Block an email or number'}
      footer={
        blocked ? (
          <Button title="Done" variant="secondary" size="large" onPress={onClose} testID="block-done" />
        ) : (
          <>
            <ErrorText testID="block-error">{error}</ErrorText>
            <Button
              title="Block"
              variant="destructive"
              size="large"
              loading={busy}
              onPress={block}
              testID="block-confirm"
            />
          </>
        )
      }>
      {blocked && account ? (
        <Notice
          tone="warning"
          action={{
            label: 'Suspend…',
            onPress: () => {
              after.later(() => onSuspend(account.id));
              onClose();
            },
            testID: 'block-suspend',
          }}>
          {`${blocked.accounts.length === 1 ? '1 account uses' : `${blocked.accounts.length} accounts use`} this ${kind === 'email' ? 'email' : 'number'}: ${blocked.accounts.map((a) => a.label).join(', ')}`}
        </Notice>
      ) : (
        <>
          <Segmented
            options={[
              { value: 'email', label: 'Email' },
              { value: 'phone', label: 'Number' },
            ]}
            value={kind}
            onChange={(next) => {
              setKind(next);
              setValue('');
              setError(null);
            }}
            testID="block-kind"
          />
          <TextField
            label={kind === 'email' ? 'Email address' : 'Phone number'}
            value={value}
            onChangeText={(text) => {
              setValue(text);
              setError(null);
            }}
            keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={kind === 'email' ? 'name@example.com' : '+27 82 123 4567'}
            testID="block-value"
          />
          <View style={{ gap: Spacing.two }}>
            <Text variant="footnote" tone="secondary">
              How long
            </Text>
            <Chips
              options={LENGTHS}
              value={length}
              onChange={(next) => {
                if (!next) return;
                setError(null);
                if (next === 'date') setPicking(true);
                else setLength(next);
              }}
              wrap
              background={Colors.surfaceHigh}
              testIDPrefix="block-length-"
            />
            {length === 'date' && day ? (
              <DayRow label="Blocked until" day={day} onPress={() => setPicking(true)} testID="block-day" />
            ) : null}
          </View>
          <TextField
            label="Reason"
            optional
            value={why}
            onChangeText={setWhy}
            maxLength={500}
            placeholder="Only you see this"
            testID="block-why"
          />
          <Footnote>No new account can be made with it, and an account that uses it can’t sign in.</Footnote>
        </>
      )}
      <DaySheet
        visible={picking}
        title="Blocked until"
        from={addDays(today, 1)}
        to={addDays(today, 365 * 2)}
        value={day}
        onPick={(next) => {
          setDay(next);
          setLength('date');
        }}
        onClose={() => setPicking(false)}
      />
    </Sheet>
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
  header: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
  stacked: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
}));
