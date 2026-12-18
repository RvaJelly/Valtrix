import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MarkPaidSheet, owedLabel } from '@/components/mark-paid-sheet';
import { PackSheet } from '@/components/pack-sheet';
import { PaySheet, type PayItem } from '@/components/pay-sheet';
import { SellPackSheet } from '@/components/sell-pack-sheet';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  EmptyState,
  Group,
  ListRow,
  Notice,
  Section,
  Skeleton,
  SkeletonRows,
  StatusPill,
  Text,
  useDelayed,
} from '@/components/ui';
import { Colors, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useChatEvents } from '@/lib/chat-live';
import { fullName } from '@/lib/clients';
import { plainError } from '@/lib/errors';
import { currencyOf, formatMoney } from '@/lib/money';
import { loadOverview, type ClientOverview } from '@/lib/overview';
import { packToPutOn } from '@/lib/pack-rules';
import { loadPacks, type Pack } from '@/lib/packs';
import { loadOwed, payCode, personOf, yearOf, type OwedItem, type PayMethod } from '@/lib/paid';
import { type SessionStatus } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { addDaysKey, dayFromKey, HOME_ZONE, zonedParts } from '@/lib/zones';

type PaidSession = {
  id: string;
  starts_at: string;
  status: SessionStatus;
  price_cents: number | null;
  currency: string | null;
  paid_on: string;
  paid_method: PayMethod | null;
};

type Data = { row: ClientOverview | null; owed: OwedItem[]; packs: Pack[]; paid: PaidSession[] };

// A session's status as the catalogue's messages take it.
const STATUS_CODES = { completed: 'done', no_show: 'noShow', cancelled: 'cancelled', scheduled: 'booked' } as const;

// The days a client's payments are listed for.
const PAID_DAYS = 90;

// "2 sessions and a pack · since 3 Nov", "1 session · since 3 Nov", "3 packs · since 1 Oct".
function owedWhat(items: OwedItem[]) {
  if (!items.length) return '';
  const sessions = items.filter((i) => i.kind === 'session').length;
  return t('coach.money.client.owedWhat', {
    sessions,
    packs: items.length - sessions,
    since: dayFromKey(items[0].day),
  });
}

// Whether anything is owed, in any currency.
function owesAny(items: OwedItem[]) {
  return items.length > 0;
}

// "Mark R2 300 paid", or "Mark paid" when all of it is owed in another currency.
function markAll(cents: number, currency: string) {
  const amount = formatMoney(cents, currency);
  if (cents > 0) return t('coach.money.client.markAll', { state: 'amount', amount });
  return t('coach.money.client.markAll', { state: 'otherCurrency', amount });
}

// "Cash 2 November", "Paid 2 November".
function paidLine(method: PayMethod | null, day: string) {
  return t('coach.money.client.paidLine', { method: payCode(method), day: dayFromKey(day) });
}

// "4 left · 1 booked · ends 31 January · not paid", "5 not used · paid by Cash 4 May".
function packLine(p: Pack) {
  return t('coach.money.client.packLine', {
    state: p.ended ? 'ended' : 'open',
    remaining: p.sessions_left,
    booked: p.booked,
    ends: p.expires_on ? 'yes' : 'no',
    end: p.expires_on ? dayFromKey(p.expires_on) : new Date(0),
    paid: p.paid_on ? payCode(p.paid_method) : 'unpaid',
    paidOn: p.paid_on ? dayFromKey(p.paid_on) : new Date(0),
  });
}

// One client's money: what they owe now, their packs, and what they paid in the last 90 days. The
// trainer's own record; Voltrix moves no money.
export default function ClientMoney() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { profile } = useAuth();
  const currency = profile?.currency ?? 'ZAR';
  const today = zonedParts(new Date(), profile?.time_zone || HOME_ZONE).day;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [paying, setPaying] = useState<{ item: PayItem; putOn: Pack | null } | null>(null);
  const [marking, setMarking] = useState(false);
  const [selling, setSelling] = useState(false);
  const [pack, setPack] = useState<Pack | null>(null);
  const showSkeleton = useDelayed(300);
  const loads = useRef(0);

  const load = useCallback(() => {
    const n = ++loads.current;
    const since = addDaysKey(today, -PAID_DAYS);
    return Promise.all([
      loadOverview(today, id),
      loadOwed(id),
      loadPacks(id),
      supabase
        .from('sessions')
        .select('id, starts_at, status, price_cents, currency, paid_on, paid_method')
        .eq('client_id', id)
        .not('paid_on', 'is', null)
        .gte('paid_on', since)
        .order('paid_on', { ascending: false })
        .limit(100),
    ]).then(
      ([rows, owed, packs, paid]) => {
        if (n !== loads.current) return;
        if (paid.error) return setFailed(true);
        setFailed(false);
        setData({ row: rows?.[0] ?? null, owed, packs, paid: (paid.data ?? []) as PaidSession[] });
      },
      () => {
        if (n === loads.current) setFailed(true);
      },
    );
  }, [id, today]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // A cancellation by this client may change what's owed.
  const [news, setNews] = useState(0);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(load, 1000);
    return () => clearTimeout(timer);
  }, [load, news]);
  useChatEvents((event) => {
    if (event.type === 'news' && event.client_id === id && event.kind === 'cancelled') setNews((n) => n + 1);
  });

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  const row = data?.row ?? null;
  // No name (the client's row couldn't be read): each sentence has its own words for that.
  const first = row?.first_name ?? '';
  const person = personOf(first);
  const name = row ? fullName(row) : ' ';

  if (!data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('coach.money.client.title') }} />
        <ScrollView contentContainerStyle={styles.content}>
          {failed ? (
            <Notice
              tone="danger"
              action={{ label: t('coach.money.tryAgain'), onPress: retry, loading: retrying, testID: 'money-retry' }}>
              {t('coach.money.client.loadFailed')}
            </Notice>
          ) : showSkeleton ? (
            <>
              <Skeleton height={120} radius={20} />
              <SkeletonRows count={5} />
            </>
          ) : null}
        </ScrollView>
      </View>
    );
  }

  const mineOwed = data.owed.filter((i) => i.currency === currency);
  const owedCents = mineOwed.reduce((sum, i) => sum + i.cents, 0);
  const otherOwed = new Map<string, number>();
  for (const i of data.owed)
    if (i.currency !== currency) otherOwed.set(i.currency, (otherOwed.get(i.currency) ?? 0) + i.cents);
  const paidPacks = data.packs.filter((p) => p.paid_on && p.paid_on >= addDaysKey(today, -PAID_DAYS));
  const paidRows = [
    ...data.paid.map((s) => ({ kind: 'session' as const, day: s.paid_on, s })),
    ...paidPacks.map((p) => ({ kind: 'pack' as const, day: p.paid_on!, p })),
  ].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  const empty = !data.owed.length && !data.packs.length && !paidRows.length;
  const owes = owesAny(data.owed);

  async function putOnPack(item: OwedItem, onto: Pack): Promise<string | null> {
    const { error } = await supabase.from('sessions').update({ pack_id: onto.id }).eq('id', item.id);
    if (error) return plainError(error, t('coach.money.client.putOnFailed'));
    toast(t('coach.money.client.putOnDone', { person, first }));
    load();
    return null;
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('coach.money.client.title') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="label" tone="secondary" numberOfLines={2}>
          {name}
        </Text>
        {failed ? (
          <Notice
            tone="danger"
            action={{ label: t('coach.money.tryAgain'), onPress: retry, loading: retrying, testID: 'money-retry' }}>
            {t('coach.money.client.refreshFailed')}
          </Notice>
        ) : null}

        {empty ? (
          <EmptyState
            icon="wallet-outline"
            title={t('coach.money.client.empty.title')}
            message={t('coach.money.client.empty.message')}
            action={
              <Button
                title={t('coach.money.client.sellPack')}
                size="medium" onPress={() => setSelling(true)} testID="money-sell-empty" />
            }
          />
        ) : (
          <>
            <Card hero style={{ gap: Spacing.two }} testID="money-hero">
              <Text variant="label" tone="secondary">
                {owes ? t('coach.money.client.owes') : t('coach.money.client.paidUp')}
              </Text>
              {owes ? (
                <>
                  <Text variant="stat" style={Tabular}>
                    {formatMoney(owedCents, currency)}
                  </Text>
                  <Text variant="footnote" tone="secondary">
                    {owedWhat(mineOwed)}
                  </Text>
                  {[...otherOwed].map(([code, cents]) => (
                    <Text key={code} variant="footnote" tone="secondary">
                      {t('coach.money.client.alsoOwed', {
                        currency: currencyOf(code).name,
                        amount: formatMoney(cents, code),
                      })}
                    </Text>
                  ))}
                  <Button
                    title={markAll(owedCents, currency)}
                    onPress={() => setMarking(true)}
                    testID="money-mark-all"
                    style={{ marginTop: Spacing.two }}
                  />
                </>
              ) : (
                <Text variant="footnote" tone="secondary">
                  {t('coach.money.client.nothingOwed')}
                </Text>
              )}
            </Card>

            {data.owed.length ? (
              <Section title={t('coach.money.client.notPaid')}>
                <Group>
                  {data.owed.map((i, n) => {
                    const onto =
                      i.kind === 'session' && i.status === 'completed' ? packToPutOn(data.packs, i.day) : null;
                    return (
                      <ListRow
                        key={i.id}
                        title={owedLabel(i)}
                        // Rows wrap rather than cut a longer language's words.
                        titleLines={0}
                        trailing={
                          <Text variant="callout" style={Tabular}>
                            {formatMoney(i.cents, i.currency)}
                          </Text>
                        }
                        onPress={() =>
                          setPaying({
                            item: { kind: i.kind, id: i.id, paid_on: null, paid_method: null },
                            putOn: onto,
                          })
                        }
                        testID={`money-item-${i.id}`}
                        last={n === data.owed.length - 1}
                      />
                    );
                  })}
                </Group>
              </Section>
            ) : null}

            <Section
              title={t('coach.money.client.packs')}
              action={
                owes || data.packs.length
                  ? { label: t('coach.money.client.sellPack'), onPress: () => setSelling(true), testID: 'money-sell' }
                  : undefined
              }>
              {!owes && !data.packs.length ? (
                <Button title={t('coach.money.client.sellPack')} onPress={() => setSelling(true)} testID="money-sell" />
              ) : null}
              {data.packs.length ? (
                <Group>
                  {data.packs.map((p, n) => {
                    return (
                      <ListRow
                        key={p.id}
                        title={t('coach.money.client.packRow', {
                          count: p.sessions_total,
                          price: formatMoney(p.price_cents, p.currency),
                        })}
                        titleLines={0}
                        subtitle={packLine(p)}
                        subtitleLines={4}
                        status={p.ended ? <StatusPill tone="muted" label={t('coach.money.client.ended')} /> : null}
                        onPress={() => setPack(p)}
                        testID={`money-pack-${p.id}`}
                        last={n === data.packs.length - 1}
                      />
                    );
                  })}
                </Group>
              ) : (
                <Text variant="footnote" tone="secondary">
                  {t('coach.money.client.noPacks', { person, first })}
                </Text>
              )}
            </Section>

            {paidRows.length ? (
              <Section title={t('coach.money.client.paidRecently', { days: PAID_DAYS })}>
                <Group>
                  {paidRows.map((r, n) =>
                    r.kind === 'session' ? (
                      <ListRow
                        key={r.s.id}
                        title={t('coach.money.client.paidSession', {
                          start: new Date(r.s.starts_at),
                          year: yearOf(new Date(r.s.starts_at)),
                          status: STATUS_CODES[r.s.status],
                        })}
                        titleLines={0}
                        subtitle={paidLine(r.s.paid_method, r.s.paid_on)}
                        subtitleLines={3}
                        trailing={
                          <Text variant="callout" tone="secondary" style={Tabular}>
                            {formatMoney(r.s.price_cents ?? 0, r.s.currency ?? currency)}
                          </Text>
                        }
                        onPress={() =>
                          setPaying({
                            item: { kind: 'session', id: r.s.id, paid_on: r.s.paid_on, paid_method: r.s.paid_method },
                            putOn: null,
                          })
                        }
                        testID={`money-paid-${r.s.id}`}
                        last={n === paidRows.length - 1}
                      />
                    ) : (
                      <ListRow
                        key={r.p.id}
                        title={t('coach.money.pack.title', { count: r.p.sessions_total })}
                        titleLines={0}
                        subtitle={paidLine(r.p.paid_method, r.p.paid_on!)}
                        subtitleLines={3}
                        trailing={
                          <Text variant="callout" tone="secondary" style={Tabular}>
                            {formatMoney(r.p.price_cents, r.p.currency)}
                          </Text>
                        }
                        onPress={() =>
                          setPaying({
                            item: { kind: 'pack', id: r.p.id, paid_on: r.p.paid_on, paid_method: r.p.paid_method },
                            putOn: null,
                          })
                        }
                        testID={`money-paid-${r.p.id}`}
                        last={n === paidRows.length - 1}
                      />
                    ),
                  )}
                </Group>
              </Section>
            ) : null}
          </>
        )}

        <Text variant="footnote" tone="secondary">
          {t('coach.money.client.footer', { person, first })}
        </Text>
      </ScrollView>

      <PaySheet
        item={paying?.item ?? null}
        first={first}
        onClose={() => setPaying(null)}
        onChanged={() => load()}
        putOn={
          paying?.putOn
            ? () => {
                const onto = paying.putOn!;
                const item = data.owed.find((i) => i.id === paying.item.id);
                return item ? putOnPack(item, onto) : Promise.resolve(null);
              }
            : null
        }
      />
      <MarkPaidSheet
        clientId={marking ? id : null}
        first={first}
        expected={data.owed.length}
        onClose={() => setMarking(false)}
        onDone={load}
      />
      <SellPackSheet
        clientId={selling ? id : null}
        first={first}
        clientPriceCents={row?.session_price_cents ?? null}
        onClose={() => setSelling(false)}
        onSold={load}
      />
      <PackSheet pack={pack} first={first} onClose={() => setPack(null)} onSaved={load} />
    </View>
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
    gap: Spacing.section,
  },
}));
