import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Chips } from '@/components/chips';
import { DayPickSheet } from '@/components/day-pick-sheet';
import { endOptions } from '@/components/pack-sheet';
import { PriceField } from '@/components/price-field';
import { Sheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Group, ListRow, Notice, SkeletonRows, Text, TextField, Toggle } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';
import { formatMoney, moneyInput, parseMoney, priceFor } from '@/lib/money';
import { packEnd, perSession } from '@/lib/pack-rules';
import { sellPack } from '@/lib/packs';
import { lastMethod, loadOwed, methodOptions, methodsInOrder, personOf, type PayMethod } from '@/lib/paid';
import { addFailure } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';
import { addDaysKey, HOME_ZONE, zonedParts } from '@/lib/zones';

type SizeKey = '5' | '10' | '20' | 'other';
type EndKey = 'none' | '1' | '3' | '6' | 'pick';

// The sizes a pack is sold in, as numbers in the app's language, and another size.
function sizeOptions(): Record<SizeKey, string> {
  return {
    '5': fmt().number(5),
    '10': fmt().number(10),
    '20': fmt().number(20),
    other: t('coach.money.sell.otherSize'),
  };
}

// Selling a client a pack of sessions, from the Overview, the Money page, the More sheet and Needs you.
export function SellPackSheet({
  clientId,
  first,
  clientPriceCents,
  onClose,
  onSold,
}: {
  // The client, or null when the sheet is closed.
  clientId: string | null;
  first: string;
  // The client's own price, if they have one.
  clientPriceCents: number | null;
  onClose: () => void;
  onSold: () => void;
}) {
  // A fresh form each time the sheet opens; the last one stays while it slides away.
  const [shown, setShown] = useState({ id: clientId, first });
  const [opens, setOpens] = useState(0);
  const [wasOpen, setWasOpen] = useState(!!clientId);
  if (!!clientId !== wasOpen) {
    setWasOpen(!!clientId);
    if (clientId) {
      setShown({ id: clientId, first });
      setOpens((n) => n + 1);
    }
  }
  const id = clientId ?? shown.id;
  const name = clientId ? first : shown.first;
  return (
    <Sheet visible={!!clientId} onClose={onClose} title={t('coach.money.sell.title', { person: personOf(name), first: name })}>
      {id ? (
        <SellForm
          key={`${id}-${opens}`}
          clientId={id}
          first={name}
          clientPriceCents={clientPriceCents}
          onClose={onClose}
          onSold={onSold}
        />
      ) : null}
    </Sheet>
  );
}

function SellForm({
  clientId,
  first,
  clientPriceCents,
  onClose,
  onSold,
}: {
  clientId: string;
  first: string;
  clientPriceCents: number | null;
  onClose: () => void;
  onSold: () => void;
}) {
  const toast = useToast();
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'ZAR';
  const today = zonedParts(new Date(), profile?.time_zone || HOME_ZONE).day;
  const rate = priceFor(clientPriceCents, profile?.session_price_cents ?? null).cents;
  const [size, setSize] = useState<SizeKey>('10');
  const [other, setOther] = useState(8);
  const sessions = size === 'other' ? other : Number(size);
  const [price, setPrice] = useState(rate != null ? moneyInput(rate * 10) : '');
  const [typed, setTyped] = useState(false);
  const [endKey, setEndKey] = useState<EndKey>('none');
  const [picked, setPicked] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [paidNow, setPaidNow] = useState(false);
  const [paidDay, setPaidDay] = useState<'today' | 'yesterday'>('today');
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [order, setOrder] = useState<PayMethod[]>(methodsInOrder(null));
  const [useBooked, setUseBooked] = useState(true);
  const [useUnpaid, setUseUnpaid] = useState(false);
  // How many booked, and done but not paid, sessions could move onto the pack: null until known. Selling waits for
  // both, so the choices (booked ones are on by default) are always offered before a pack is sold.
  const [booked, setBooked] = useState<number | null>(null);
  const [unpaid, setUnpaid] = useState<number | null>(null);
  const [counts, setCounts] = useState<'loading' | 'failed' | 'known'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const person = personOf(first);

  useEffect(() => {
    let live = true;
    lastMethod().then((m) => live && setOrder(methodsInOrder(m)));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([
      supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', clientId)
        .eq('status', 'scheduled')
        .is('pack_id', null)
        .is('paid_on', null)
        .then(({ count, error }) => {
          if (error || count == null) throw error ?? new Error();
          return count;
        }),
      loadOwed(clientId).then((items) => items.filter((i) => i.kind === 'session').length),
    ]).then(
      ([b, u]) => {
        if (!live) return;
        setBooked(b);
        setUnpaid(u);
        setCounts('known');
      },
      () => live && setCounts('failed'),
    );
    return () => {
      live = false;
    };
  }, [clientId, attempt]);

  function chooseSize(next: SizeKey) {
    setSize(next);
    const n = next === 'other' ? other : Number(next);
    if (!typed && rate != null) setPrice(moneyInput(rate * n));
  }

  function changeOther(n: number) {
    setOther(n);
    if (!typed && rate != null) setPrice(moneyInput(rate * n));
  }

  const parsed = parseMoney(price, currency);
  const expires = endKey === 'none' ? null : endKey === 'pick' ? picked : packEnd(today, Number(endKey));

  async function sell() {
    if (busy || counts !== 'known' || booked == null || unpaid == null) return;
    setError(null);
    if (parsed.error || parsed.cents == null) return setError(parsed.error ?? t('coach.money.pack.priceMissing'));
    if (paidNow && !method) return setError(t('coach.money.pickMethod'));
    if (endKey === 'pick' && !picked) return setError(t('coach.money.ends.missing'));
    setBusy(true);
    try {
      const sold = await sellPack({
        clientId,
        sessions,
        priceCents: parsed.cents,
        expiresOn: expires,
        paidOn: paidNow ? (paidDay === 'today' ? today : addDaysKey(today, -1)) : null,
        method: paidNow ? method : null,
        note: note.trim() || null,
        useBooked: booked > 0 && useBooked,
        useUnpaid: unpaid > 0 && useUnpaid,
      });
      haptic.success();
      toast(t('coach.money.sell.sold', { count: sold.moved }));
      setBusy(false);
      onSold();
      onClose();
    } catch (e) {
      setBusy(false);
      haptic.warning();
      setError(await addFailure(e));
    }
  }

  return (
    <>
      <View style={{ gap: Spacing.two }}>
        <Text variant="label" tone="secondary">
          {t('coach.money.sell.sessions')}
        </Text>
        <Chips options={sizeOptions()} value={size} onChange={(v) => v && chooseSize(v)} wrap testIDPrefix="sell-size-" />
        {size === 'other' ? (
          <Stepper
            label={t('coach.money.sell.otherLabel')}
            value={fmt().number(other)}
            lessLabel={t('coach.money.sell.less')}
            moreLabel={t('coach.money.sell.more')}
            valueLabel={t('coach.money.sell.count', { count: other })}
            onLess={() => changeOther(Math.max(1, other - 1))}
            onMore={() => changeOther(Math.min(200, other + 1))}
            lessDisabled={other <= 1}
            moreDisabled={other >= 200}
            testID="sell-other"
          />
        ) : null}
      </View>
      <View style={{ gap: Spacing.two }}>
        <PriceField
          label={t('coach.money.pack.priceLabel')}
          value={price}
          onChangeText={(text) => {
            setTyped(true);
            setPrice(text);
          }}
          currency={currency}
          placeholder={
            rate == null
              ? t('coach.money.sell.example', { amount: moneyInput(400000) })
              : moneyInput(rate * sessions)
          }
          error={parsed.error}
          testID="sell-price"
        />
        {parsed.cents != null ? (
          <Text variant="footnote" tone="secondary">
            {t('coach.money.pack.perSession', { amount: formatMoney(perSession(parsed.cents, sessions), currency) })}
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
          testIDPrefix="sell-ends-"
        />
      </View>
      <Group style={{ backgroundColor: Colors.tint }}>
        <ListRow
          title={t('coach.money.sell.paidNow')}
          titleLines={0}
          trailing={
            <Toggle accessibilityLabel={t('coach.money.sell.paidNow')} value={paidNow} onValueChange={setPaidNow} testID="sell-paid-now" />
          }
          compact
          last={!paidNow && !booked && !unpaid && counts !== 'loading'}
        />
        {paidNow ? (
          <View style={{ gap: Spacing.two, paddingHorizontal: Spacing.gutter, paddingBottom: Spacing.three }}>
            <Chips
              options={methodOptions(order)}
              value={method}
              onChange={(m) => m && setMethod(m)}
              wrap
              testIDPrefix="sell-method-"
            />
            <Chips
              options={{ today: t('coach.money.paidOn.today'), yesterday: t('coach.money.paidOn.yesterday') }}
              value={paidDay}
              onChange={(d) => d && setPaidDay(d)}
              wrap
              testIDPrefix="sell-paid-day-"
            />
          </View>
        ) : null}
        {counts === 'loading' ? (
          // The choices about booked and done sessions come with the counts: one row stands in for them.
          <View testID="sell-booked-loading">
            <SkeletonRows count={1} compact inGroup toggle />
          </View>
        ) : null}
        {booked ? (
          <ListRow
            title={t('coach.money.sell.useBooked')}
            titleLines={0}
            subtitle={
              useBooked
                ? t('coach.money.sell.bookedMove', { count: booked, person, first })
                : t('coach.money.sell.bookedKeep')
            }
            subtitleLines={4}
            trailing={
              <Toggle
                accessibilityLabel={t('coach.money.sell.useBooked')}
                value={useBooked}
                onValueChange={setUseBooked}
                testID="sell-use-booked"
              />
            }
            compact
            last={!unpaid}
          />
        ) : null}
        {unpaid ? (
          <ListRow
            title={t('coach.money.sell.useUnpaid')}
            titleLines={0}
            subtitle={useUnpaid ? t('coach.money.sell.unpaidMove', { count: unpaid }) : undefined}
            subtitleLines={5}
            trailing={
              <Toggle
                accessibilityLabel={t('coach.money.sell.useUnpaid')}
                value={useUnpaid}
                onValueChange={setUseUnpaid}
                testID="sell-use-unpaid"
              />
            }
            compact
            last
          />
        ) : null}
      </Group>
      {counts === 'failed' ? (
        <Notice
          tone="danger"
          onCard
          action={{
            label: t('coach.money.tryAgain'),
            onPress: () => {
              setCounts('loading');
              setAttempt((n) => n + 1);
            },
            testID: 'sell-booked-retry',
          }}>
          {t('coach.money.sell.countsFailed', { person, first })}
        </Notice>
      ) : null}
      <TextField
        label={t('coach.money.note.label')}
        optional
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
        placeholder={t('coach.money.note.placeholder')}
        style={{ minHeight: 72, textAlignVertical: 'top', paddingTop: Spacing.tight }}
        testID="sell-note"
      />
      <ErrorText>{error}</ErrorText>
      <Button title={t('coach.money.sell.save')} onPress={sell} loading={busy} disabled={counts !== 'known'} testID="sell-save" />
      <DayPickSheet
        visible={picking}
        title={t('coach.money.ends.title')}
        from={today}
        to={addDaysKey(today, 3 * 365)}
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
