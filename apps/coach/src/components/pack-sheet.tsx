import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import { DayPickSheet } from '@/components/day-pick-sheet';
import { PaidOn } from '@/components/paid-on';
import { PriceField } from '@/components/price-field';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, IconButton, Segmented, Text, TextField } from '@/components/ui';
import { Colors, fontOf, Spacing, Tabular } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { plainError } from '@/lib/errors';
import { dayMonthShort } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney, moneyInput, parseMoney } from '@/lib/money';
import { packEnd, perSession } from '@/lib/pack-rules';
import { removePack, savePack, type Pack } from '@/lib/packs';
import { lastMethod, methodOptions, methodsInOrder, personOf, type PayMethod } from '@/lib/paid';
import { addDaysKey, dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

type EndKey = 'none' | '1' | '3' | '6' | 'pick';

// When a pack ends: never, so many months after it was sold, or a day picked (shown once it is).
export function endOptions(picked: string | null): Record<EndKey, string> {
  return {
    none: t('coach.money.ends.none'),
    '1': t('coach.money.ends.months', { count: 1 }),
    '3': t('coach.money.ends.months', { count: 3 }),
    '6': t('coach.money.ends.months', { count: 6 }),
    pick: picked ? dayMonthShort(dayFromKey(picked)) : t('coach.money.ends.pick'),
  };
}

function endKeyOf(soldOn: string, expiresOn: string | null): EndKey {
  if (!expiresOn) return 'none';
  for (const m of ['1', '3', '6'] as const) if (packEnd(soldOn, Number(m)) === expiresOn) return m;
  return 'pick';
}

// A label, then − count + on one line, the label wrapping in full in a longer language. The words for the buttons
// and the count come whole from the caller's messages.
export function CountStepper({
  label,
  count,
  lessLabel,
  moreLabel,
  spoken,
  onLess,
  onMore,
  lessDisabled,
  moreDisabled,
  testID,
}: {
  label: string;
  count: number;
  lessLabel: string;
  moreLabel: string;
  spoken: string;
  onLess: () => void;
  onMore: () => void;
  lessDisabled?: boolean;
  moreDisabled?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }} testID={testID}>
      <Text variant="rowTitle" style={{ flex: 1 }}>
        {label}
      </Text>
      <IconButton
        icon="remove"
        variant="tonal"
        label={lessLabel}
        onPress={() => {
          haptic.select();
          onLess();
        }}
        disabled={lessDisabled}
        testID={testID ? `${testID}-less` : undefined}
      />
      <Text
        variant="body"
        accessibilityLabel={spoken}
        accessibilityLiveRegion="polite"
        style={[Tabular, { minWidth: 92, textAlign: 'center', ...fontOf('textSemi') }]}>
        {fmt().number(count)}
      </Text>
      <IconButton
        icon="add"
        variant="tonal"
        label={moreLabel}
        onPress={() => {
          haptic.select();
          onMore();
        }}
        disabled={moreDisabled}
        testID={testID ? `${testID}-more` : undefined}
      />
    </View>
  );
}

// One pack: its size, price, end, whether it's paid, and a note. Removing it is offered while none
// of its sessions is done.
export function PackSheet({
  pack,
  first,
  onClose,
  onSaved,
}: {
  pack: Pack | null;
  first: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  // A fresh form each time the sheet opens; the last one stays while it slides away.
  const [shown, setShown] = useState<Pack | null>(pack);
  const [opens, setOpens] = useState(0);
  const [wasOpen, setWasOpen] = useState(!!pack);
  if (!!pack !== wasOpen) {
    setWasOpen(!!pack);
    if (pack) {
      setShown(pack);
      setOpens((n) => n + 1);
    }
  }
  const p = pack ?? shown;
  return (
    <Sheet visible={!!pack} onClose={onClose} title={p ? t('coach.money.pack.title', { count: p.sessions_total }) : undefined}>
      {p ? <PackForm key={`${p.id}-${opens}`} pack={p} first={first} onClose={onClose} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

function PackForm({
  pack,
  first,
  onClose,
  onSaved,
}: {
  pack: Pack;
  first: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const { profile } = useAuth();
  const today = zonedParts(new Date(), profile?.time_zone || HOME_ZONE).day;
  const [sessions, setSessions] = useState(pack.sessions_total);
  const [price, setPrice] = useState(moneyInput(pack.price_cents));
  const [endKey, setEndKey] = useState<EndKey>(endKeyOf(pack.sold_on, pack.expires_on));
  const [picked, setPicked] = useState<string | null>(
    endKeyOf(pack.sold_on, pack.expires_on) === 'pick' ? pack.expires_on : null,
  );
  const [picking, setPicking] = useState(false);
  const [paid, setPaid] = useState(!!pack.paid_on);
  const [paidOn, setPaidOn] = useState(pack.paid_on ?? today);
  const [method, setMethod] = useState<PayMethod | null>(pack.paid_method);
  const [order, setOrder] = useState<PayMethod[]>(methodsInOrder(null));
  const [note, setNote] = useState(pack.note ?? '');
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    lastMethod().then((m) => live && setOrder(methodsInOrder(m)));
    return () => {
      live = false;
    };
  }, []);

  const parsed = parseMoney(price, pack.currency);
  const expires = endKey === 'none' ? null : endKey === 'pick' ? picked : packEnd(pack.sold_on, Number(endKey));
  const patch = {
    sessions_total: sessions,
    price_cents: parsed.cents ?? 0,
    expires_on: expires,
    paid_on: paid ? paidOn : null,
    paid_method: paid ? method : null,
    note: note.trim() || null,
  };
  const changed =
    patch.sessions_total !== pack.sessions_total ||
    patch.price_cents !== pack.price_cents ||
    patch.expires_on !== pack.expires_on ||
    patch.paid_on !== pack.paid_on ||
    patch.paid_method !== pack.paid_method ||
    patch.note !== (pack.note ?? null);
  const atLeast = Math.max(1, pack.used + pack.booked);

  async function save() {
    if (busy || !changed) return;
    if (parsed.error || parsed.cents == null) return setError(parsed.error ?? t('coach.money.pack.priceMissing'));
    if (paid && !method) return setError(t('coach.money.pickMethod'));
    if (endKey === 'pick' && !picked) return setError(t('coach.money.ends.missing'));
    setBusy('save');
    setError(null);
    try {
      await savePack(pack.id, patch);
    } catch (e) {
      setBusy(null);
      haptic.warning();
      return setError(plainError(e, t('coach.money.saveFailed')));
    }
    setBusy(null);
    haptic.success();
    toast(t('coach.money.saved'));
    onSaved();
    onClose();
  }

  async function remove() {
    const ok = await confirm(
      t('coach.money.pack.removeTitle'),
      pack.booked
        ? t('coach.money.pack.removeBooked', { count: pack.booked, person: personOf(first), first })
        : t('coach.money.pack.removeEmpty'),
      t('coach.money.pack.remove'),
    );
    if (!ok) return;
    setBusy('remove');
    setError(null);
    try {
      await removePack(pack.id);
    } catch (e) {
      setBusy(null);
      haptic.warning();
      return setError(plainError(e, t('coach.money.pack.removeFailed')));
    }
    setBusy(null);
    haptic.success();
    toast(t('coach.money.pack.removed'));
    onSaved();
    onClose();
  }

  return (
    <>
      <Text variant="callout" tone="secondary" style={{ marginTop: -Spacing.two }}>
        {t('coach.money.pack.sold', { day: dayFromKey(pack.sold_on) })}
      </Text>
      <CountStepper
        label={t('coach.money.pack.sessions')}
        count={sessions}
        lessLabel={t('coach.money.pack.less')}
        moreLabel={t('coach.money.pack.more')}
        spoken={t('coach.money.pack.count', { count: sessions })}
        onLess={() => setSessions((n) => Math.max(atLeast, n - 1))}
        onMore={() => setSessions((n) => Math.min(200, n + 1))}
        lessDisabled={sessions <= atLeast}
        moreDisabled={sessions >= 200}
        testID="pack-sessions"
      />
      {atLeast > 1 && sessions <= atLeast ? (
        <Text variant="footnote" tone="secondary" style={{ marginTop: -Spacing.two }}>
          {t('coach.money.pack.atLeast', { count: atLeast })}
        </Text>
      ) : null}
      <View style={{ gap: Spacing.two }}>
        <PriceField
          label={t('coach.money.pack.priceLabel')}
          value={price}
          onChangeText={setPrice}
          currency={pack.currency}
          placeholder={moneyInput(0)}
          error={parsed.error}
          testID="pack-price"
        />
        {parsed.cents != null && sessions > 0 ? (
          <Text variant="footnote" tone="secondary">
            {t('coach.money.pack.perSession', { amount: formatMoney(perSession(parsed.cents, sessions), pack.currency) })}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: Spacing.two }}>
        <Text variant="label" tone="secondary">
          {t('coach.money.ends.label')}
        </Text>
        <Chips
          options={endOptions(endKey === 'pick' ? picked : null)}
          value={endKey}
          onChange={(v) => {
            if (!v) return;
            if (v === 'pick') setPicking(true);
            else setEndKey(v);
          }}
          wrap
          testIDPrefix="pack-ends-"
        />
      </View>
      <View style={{ gap: Spacing.two }}>
        <Segmented
          options={[
            { value: 'no', label: t('coach.money.pack.notPaid') },
            { value: 'yes', label: t('coach.money.pack.paid') },
          ]}
          value={paid ? 'yes' : 'no'}
          onChange={(v) => setPaid(v === 'yes')}
          testID="pack-paid"
        />
        {paid ? (
          <>
            <Chips
              options={methodOptions(order)}
              value={method}
              onChange={(m) => m && setMethod(m)}
              wrap
              testIDPrefix="pack-method-"
            />
            <PaidOn
              day={paidOn}
              today={today}
              onChange={setPaidOn}
              background={Colors.surfaceHigh}
              testIDPrefix="pack-paid-day-"
            />
          </>
        ) : null}
      </View>
      <TextField
        label={t('coach.money.note.label')}
        optional
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
        placeholder={t('coach.money.note.placeholder')}
        style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: Spacing.tight }}
        testID="pack-note"
      />
      <ErrorText>{error}</ErrorText>
      <Button title={t('coach.money.save')} onPress={save} loading={busy === 'save'} disabled={!changed || !!busy} testID="pack-save" />
      {pack.used === 0 ? (
        <Button
          title={t('coach.money.pack.remove')}
          variant="destructive"
          onPress={remove}
          loading={busy === 'remove'}
          disabled={!!busy}
          testID="pack-remove"
        />
      ) : null}
      <DayPickSheet
        visible={picking}
        title={t('coach.money.ends.title')}
        from={pack.sold_on}
        to={addDaysKey(pack.sold_on, 3 * 366)}
        value={picked}
        onPick={(d) => {
          setPicked(d);
          setEndKey('pick');
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}
