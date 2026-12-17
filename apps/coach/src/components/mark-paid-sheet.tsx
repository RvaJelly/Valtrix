import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import { PaidOn } from '@/components/paid-on';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, ListRow, Notice, SkeletonRows, Text, Toggle } from '@/components/ui';
import { Colors, Spacing, Tabular } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { currencyOf, formatMoney } from '@/lib/money';
import {
  lastMethod,
  loadOwed,
  methodOptions,
  methodsInOrder,
  personOf,
  rememberMethod,
  setPaid,
  type OwedItem,
  type PayMethod,
  yearOf,
} from '@/lib/paid';
import { dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

// What coach.money.item.label and item.spoken take for one thing owed.
function itemArgs(i: OwedItem) {
  const start = i.starts_at ? new Date(i.starts_at) : dayFromKey(i.day);
  return {
    kind: i.kind,
    count: i.sessions ?? 0,
    sold: dayFromKey(i.day),
    start,
    year: yearOf(start),
    status: i.status === 'no_show' ? ('noShow' as const) : ('done' as const),
  };
}

// "Tue 6 Oct · Done", "Pack of 10 · sold 1 Oct".
export function owedLabel(i: OwedItem) {
  return t('coach.money.item.label', itemArgs(i));
}

// Everything one client owes, marked paid in one go: the day, the way, and the items (all on).
export function MarkPaidSheet({
  clientId,
  first,
  expected,
  onClose,
  onDone,
}: {
  // The client, or null when the sheet is closed.
  clientId: string | null;
  first: string;
  // How many items the opener thinks are owed, so the loading rows are about as tall as the list that comes.
  expected?: number;
  onClose: () => void;
  // The opener reloads, after a save and after an Undo.
  onDone: () => void;
}) {
  const toast = useToast();
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'ZAR';
  const today = zonedParts(new Date(), profile?.time_zone || HOME_ZONE).day;
  const [shown, setShown] = useState(clientId);
  const [items, setItems] = useState<OwedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [off, setOff] = useState<string[]>([]);
  const [day, setDay] = useState(today);
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [last, setLast] = useState<PayMethod | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  // Fresh each time it opens, or opens for another client: what was owed last time may be paid by now.
  const [wasOpen, setWasOpen] = useState(!!clientId);
  if (!!clientId !== wasOpen) setWasOpen(!!clientId);
  if (clientId && (clientId !== shown || !wasOpen)) {
    setShown(clientId);
    setItems(null);
    setFailed(false);
    setOff([]);
    setDay(today);
    setMethod(null);
    setError(null);
  }

  useEffect(() => {
    if (!clientId) return;
    let live = true;
    loadOwed(clientId).then(
      (found) => {
        if (!live) return;
        setFailed(false);
        setItems(found);
      },
      () => live && setFailed(true),
    );
    lastMethod().then((m) => live && setLast(m));
    return () => {
      live = false;
    };
  }, [clientId, tries]);

  // Only what this open has loaded: nothing is offered (and Save stays off) while it loads or after it failed.
  const on = !failed && items ? items.filter((i) => !off.includes(i.id)) : [];
  const mine = on.filter((i) => i.currency === currency);
  const others = (items ?? []).filter((i) => i.currency !== currency);
  const total = mine.reduce((sum, i) => sum + i.cents, 0);
  // With nothing on (still loading, couldn't load, or every item switched off) Save just says what it does.
  const amount = formatMoney(total, currency);
  const label = t('coach.money.markPaid.button', {
    state: !on.length ? 'nothing' : mine.length !== on.length ? 'items' : 'amount',
    count: on.length,
    amount,
  });
  const person = personOf(first);

  async function save() {
    if (!method || !on.length || busy) return;
    setBusy(true);
    setError(null);
    const sessions = on.filter((i) => i.kind === 'session').map((i) => i.id);
    const packs = on.filter((i) => i.kind === 'pack').map((i) => i.id);
    try {
      await setPaid(sessions, packs, day, method);
    } catch (e) {
      setBusy(false);
      haptic.warning();
      return setError(plainError(e, t('coach.money.saveFailed')));
    }
    setBusy(false);
    haptic.success();
    rememberMethod(method);
    onDone();
    onClose();
    toast(t('coach.money.markPaid.done', { state: mine.length === on.length ? 'amount' : 'items', count: on.length, amount }), {
      action: {
        label: t('coach.money.undo'),
        onPress: () => {
          haptic.select();
          setPaid(sessions, packs, null).then(onDone, (e) => toast(plainError(e, t('coach.money.undoFailed'))));
        },
      },
    });
  }

  const row = (i: OwedItem, index: number, count: number) => (
    <ListRow
      key={i.id}
      title={owedLabel(i)}
      // A pack's line ("Pack of 10 · sold 1 Oct") wraps beside its amount and switch on a narrow phone.
      titleLines={2}
      trailing={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.tight }}>
          <Text variant="callout" style={Tabular}>
            {formatMoney(i.cents, i.currency)}
          </Text>
          <Toggle
            accessibilityLabel={t('coach.money.item.spoken', { ...itemArgs(i), amount: formatMoney(i.cents, i.currency) })}
            value={!off.includes(i.id)}
            onValueChange={(v) => setOff((o) => (v ? o.filter((x) => x !== i.id) : [...o, i.id]))}
            testID={`mark-paid-item-${i.id}`}
          />
        </View>
      }
      compact
      last={index === count - 1}
    />
  );

  return (
    <Sheet visible={!!clientId} onClose={onClose} title={t('coach.money.markPaid.title')}>
      <View style={{ gap: Spacing.two }}>
        <Text variant="label" tone="secondary">
          {t('coach.money.paidOn.label')}
        </Text>
        <PaidOn day={day} today={today} onChange={setDay} testIDPrefix="mark-paid-day-" />
      </View>
      <View style={{ gap: Spacing.two }}>
        <Text variant="label" tone="secondary">
          {t('coach.money.markPaid.how')}
        </Text>
        <Chips
          options={methodOptions(methodsInOrder(last))}
          value={method}
          onChange={(m) => m && setMethod(m)}
          wrap
          testIDPrefix="mark-paid-method-"
        />
      </View>
      {failed ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.money.tryAgain'),
            onPress: () => {
              setFailed(false);
              setTries((t) => t + 1);
            },
            testID: 'mark-paid-retry',
          }}>
          {t('coach.money.markPaid.loadFailed', { person, first })}
        </Notice>
      ) : !items ? (
        <SkeletonRows count={Math.min(6, Math.max(1, expected ?? 3))} compact oneLine onCard toggle />
      ) : items.length ? (
        <>
          {items.some((i) => i.currency === currency) ? (
            <Group style={{ backgroundColor: Colors.tint }}>
              {items.filter((i) => i.currency === currency).map((i, n, all) => row(i, n, all.length))}
            </Group>
          ) : null}
          {others.length ? (
            <>
              <Text variant="footnote" tone="secondary">
                {t('coach.money.markPaid.owedIn', { currency: currencyOf(others[0].currency).name })}
              </Text>
              <Group style={{ backgroundColor: Colors.tint }}>{others.map((i, n) => row(i, n, others.length))}</Group>
            </>
          ) : null}
        </>
      ) : (
        <Text variant="body" tone="secondary">
          {t('coach.money.markPaid.nothing', { person, first })}
        </Text>
      )}
      <ErrorText>{error}</ErrorText>
      <Button title={label} onPress={save} loading={busy} disabled={!method || !on.length} testID="mark-paid-save" />
      {!method && on.length ? (
        <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
          {t('coach.money.pickMethod')}
        </Text>
      ) : null}
    </Sheet>
  );
}
