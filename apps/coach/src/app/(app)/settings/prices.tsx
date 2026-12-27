import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { PriceField } from '@/components/price-field';
import { ProfileWait, SettingsPage } from '@/components/settings-parts';
import { Sheet } from '@/components/sheet';
import { StickyFooter } from '@/components/sticky-footer';
import { useToast } from '@/components/toast';
import {
  Button,
  ErrorText,
  Group,
  ListRow,
  Notice,
  Section,
  SkeletonRows,
  Text,
  Toggle,
  useDelayed,
} from '@/components/ui';
import { Colors, Tabular } from '@/constants/theme';
import { fmt, t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { fullName } from '@/lib/clients';
import { confirm } from '@/lib/confirm';
import { fillPrices, loadTotals, unpricedOf } from '@/lib/earnings';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { useLeaveGuard } from '@/lib/leave-guard';
import { CURRENCIES, currencyOf, formatMoney, moneyInput, parseMoney, priceLabel } from '@/lib/money';
import { addDays } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { CALLING_CODES, countryOf } from '@/lib/whatsapp';

// The days back the first usual price offers to price sessions from.
const FILL_DAYS = 90;

type OwnPrice = { id: string; first_name: string; last_name: string | null; session_price_cents: number };

// The trainer's usual price per session, its currency, and the country that sets the code for
// WhatsApp numbers. Clients with their own price are listed under it.
export default function PriceSettings() {
  const { profileStatus } = useAuth();
  if (profileStatus !== 'fresh')
    return (
      <SettingsPage>
        <ProfileWait message={t('coach.money.prices.loadFailed')} />
      </SettingsPage>
    );
  return <PriceForm />;
}

function PriceForm() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const savedPrice = profile?.session_price_cents ?? null;
  const savedCurrency = profile?.currency ?? 'ZAR';
  const savedCountry = profile?.country ?? 'ZA';
  const [price, setPrice] = useState(moneyInput(savedPrice));
  const [currency, setCurrency] = useState(savedCurrency);
  const [country, setCountry] = useState(savedCountry);
  const [picking, setPicking] = useState<'currency' | 'country' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [own, setOwn] = useState<OwnPrice[] | null>(null);
  // Any session has a price, so changing the currency asks first.
  const [anyPriced, setAnyPriced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // Saved as soon as it's switched, apart from the price above.
  const [noShows, setNoShows] = useState<boolean | null>(null);
  const chargeNoShows = noShows ?? profile?.charge_no_shows ?? true;
  const showSkeleton = useDelayed(300);

  const parsed = parseMoney(price, currency);
  const changed = parsed.cents !== savedPrice || currency !== savedCurrency || country !== savedCountry;
  useLeaveGuard(changed && !saving);

  const load = useCallback(async () => {
    const [clients, priced] = await Promise.all([
      supabase
        .from('clients')
        .select('id, first_name, last_name, session_price_cents')
        .not('session_price_cents', 'is', null)
        .neq('status', 'archived')
        .order('first_name'),
      supabase.from('sessions').select('id', { count: 'exact', head: true }).not('price_cents', 'is', null),
    ]);
    if (clients.error) return setFailed(true);
    setFailed(false);
    setOwn((clients.data ?? []) as OwnPrice[]);
    setAnyPriced(!priced.error && (priced.count ?? 0) > 0);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  async function chooseCurrency(code: string) {
    if (code === currency) return setPicking(null);
    if (anyPriced) {
      const next = currencyOf(code).name;
      const ok = await confirm(
        t('coach.money.prices.change.title', { currency: next }),
        t('coach.money.prices.change.body', { saved: currencyOf(savedCurrency).name, next }),
        t('coach.money.prices.change.confirm'),
      );
      if (!ok) return;
    }
    haptic.select();
    setCurrency(code);
    setPicking(null);
  }

  function chooseCountry(code: string) {
    haptic.select();
    setCountry(code);
    setPicking(null);
  }

  async function save() {
    if (!profile || parsed.error) return;
    setSaving(true);
    setError(null);
    const first = savedPrice == null && parsed.cents != null;
    const { error: failure } = await supabase
      .from('profiles')
      .update({ session_price_cents: parsed.cents, currency, country })
      .eq('id', profile.id);
    if (failure) {
      setSaving(false);
      haptic.warning();
      return setError(plainError(failure, t('coach.money.saveFailed')));
    }
    haptic.success();
    await refreshProfile();
    setSaving(false);
    toast(t('coach.money.saved'));
    if (first) await offerToFill();
  }

  async function switchNoShows(next: boolean) {
    if (!profile) return;
    setNoShows(next);
    const { error: failure } = await supabase.from('profiles').update({ charge_no_shows: next }).eq('id', profile.id);
    if (failure) {
      setNoShows(!next);
      haptic.warning();
      return toast(plainError(failure, t('coach.money.saveFailed')));
    }
    await refreshProfile();
    setNoShows(null);
    toast(t('coach.money.saved'));
  }

  // The first usual price: sessions from the last 90 days and the ones already booked can take it.
  async function offerToFill() {
    const now = new Date();
    const from = addDays(now, -FILL_DAYS);
    const to = addDays(now, 300);
    try {
      const totals = await loadTotals(from, to);
      const count = totals ? unpricedOf(totals) : 0;
      if (!count) return;
      const ok = await confirm(
        t('coach.money.prices.fill.title'),
        t('coach.money.prices.fill.body', { count, days: FILL_DAYS }),
        t('coach.money.prices.fill.confirm'),
      );
      if (!ok) return;
      const priced = await fillPrices(from, to);
      toast(t('coach.money.prices.priced', { count: priced }));
    } catch (e) {
      toast(plainError(e, t('coach.money.prices.fillFailed')));
    }
  }

  const place = countryOf(country);
  const placeName = fmt().regionName(place.country);
  const currencyName = currencyOf(currency).name;
  return (
    <SettingsPage
      footer={
        <StickyFooter>
          <ErrorText>{error}</ErrorText>
          <Button
            title={t('coach.money.save')}
            onPress={save}
            loading={saving}
            disabled={!changed || !!parsed.error}
            testID="prices-save"
          />
        </StickyFooter>
      }>
      <Section title={t('coach.money.prices.usual')}>
        <PriceField
          label={t('coach.money.prices.perSession')}
          value={price}
          onChangeText={setPrice}
          currency={currency}
          placeholder={moneyInput(40000)}
          error={parsed.error}
          testID="prices-price"
        />
        <Group>
          {/* The values sit under the titles, so a long one wraps rather than being cut to "South Afric…". */}
          <ListRow
            title={t('coach.money.prices.currency')}
            titleLines={0}
            subtitle={t('coach.money.prices.currencyValue', {
              name: currencyName,
              symbol: currencyOf(currency).symbol.trim(),
            })}
            subtitleLines={3}
            onPress={() => setPicking('currency')}
            accessibilityLabel={t('coach.money.prices.currencySpoken', { name: currencyName })}
            testID="prices-currency"
          />
          <ListRow
            title={t('coach.money.prices.country')}
            titleLines={0}
            subtitle={t('coach.money.prices.countryValue', { country: placeName, code: `+${place.code}` })}
            subtitleLines={3}
            onPress={() => setPicking('country')}
            accessibilityLabel={t('coach.money.prices.countrySpoken', { country: placeName, code: `+${place.code}` })}
            testID="prices-country"
            last
          />
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('coach.money.prices.footnote')}
        </Text>
      </Section>

      <Section title={t('coach.money.prices.noShows')}>
        <Group>
          <ListRow
            title={t('coach.money.prices.charge')}
            titleLines={0}
            trailing={
              <Toggle
                accessibilityLabel={t('coach.money.prices.charge')}
                value={chargeNoShows}
                onValueChange={switchNoShows}
                testID="prices-no-shows"
              />
            }
            last
          />
        </Group>
        <Text variant="footnote" tone="secondary">
          {t('coach.money.prices.chargeNote')}
        </Text>
      </Section>

      {failed ? (
        <Notice
          tone="danger"
          action={{ label: t('coach.money.tryAgain'), onPress: retry, loading: retrying, testID: 'prices-retry' }}>
          {t('coach.money.prices.ownFailed')}
        </Notice>
      ) : !own ? (
        showSkeleton ? (
          <SkeletonRows count={3} avatar />
        ) : null
      ) : own.length ? (
        <Section title={t('coach.money.prices.own')}>
          <Group>
            {own.map((c, i) => {
              const name = fullName(c);
              return (
                <ListRow
                  key={c.id}
                  title={name}
                  leading={<Avatar name={name} size={40} />}
                  trailing={
                    <Text variant="callout" style={Tabular}>
                      {priceLabel(c.session_price_cents, savedCurrency)}
                    </Text>
                  }
                  onPress={() => router.push({ pathname: '/clients/[id]', params: { id: c.id, sheet: 'price' } })}
                  accessibilityLabel={t('coach.money.prices.ownSpoken', {
                    name,
                    cost: c.session_price_cents === 0 ? 'free' : 'price',
                    price: priceLabel(c.session_price_cents, savedCurrency) ?? '',
                  })}
                  last={i === own.length - 1}
                />
              );
            })}
          </Group>
        </Section>
      ) : (
        <Text variant="footnote" tone="secondary">
          {t('coach.money.prices.ownHint')}
        </Text>
      )}

      <Sheet visible={picking === 'currency'} onClose={() => setPicking(null)} title={t('coach.money.prices.currency')}>
        <Group style={{ backgroundColor: Colors.tint }}>
          {CURRENCIES.map((c, i) => (
            <ListRow
              key={c.code}
              title={c.name}
              subtitle={t('coach.money.prices.currencyExample', { code: c.code, example: formatMoney(40000, c.code) })}
              trailing={c.code === currency ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
              chevron={false}
              accessibilityState={{ selected: c.code === currency }}
              onPress={() => chooseCurrency(c.code)}
              testID={`currency-${c.code}`}
              last={i === CURRENCIES.length - 1}
            />
          ))}
        </Group>
      </Sheet>
      <Sheet visible={picking === 'country'} onClose={() => setPicking(null)} title={t('coach.money.prices.country')}>
        <View>
          <Group style={{ backgroundColor: Colors.tint }}>
            {CALLING_CODES.map((c, i) => (
              <ListRow
                key={c.country}
                title={fmt().regionName(c.country)}
                subtitle={`+${c.code}`}
                trailing={c.country === country ? <Ionicons name="checkmark" size={20} color={Colors.text} /> : null}
                chevron={false}
                accessibilityState={{ selected: c.country === country }}
                onPress={() => chooseCountry(c.country)}
                testID={`country-${c.country}`}
                last={i === CALLING_CODES.length - 1}
              />
            ))}
          </Group>
        </View>
      </Sheet>
    </SettingsPage>
  );
}
