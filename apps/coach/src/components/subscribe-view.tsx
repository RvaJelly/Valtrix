import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DeleteAccountLink } from '@/components/delete-account';
import { SUBSCRIPTION_LINES } from '@/components/legal/legal-content';
import { Points, sectionNumber, useShortTexts } from '@/components/legal/legal-document';
import { LegalReader, readerTitle, type ReaderDoc } from '@/components/legal/legal-reader';
import { Logo } from '@/components/logo';
import { StickyFooter } from '@/components/sticky-footer';
import { Button, Card, Divider, ErrorText, Notice, StatusPill, Text, TextLink, type IconName } from '@/components/ui';
import { Colors, Layout, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import {
  freeDaysLeft,
  noMoreFreeDays,
  PRICE_CENTS,
  PRICE_CURRENCY,
  startTrial,
  STORE_BUILD,
  TRIAL_DAYS,
} from '@/lib/access';
import { useAccountStatus, withContact } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { NO_MORE_FREE_DAYS, plainError } from '@/lib/errors';
import { Ionicons } from '@/lib/ionicons';
import { formatMoney } from '@/lib/money';
import { NOT_YET } from '@/lib/rpc';

const BENEFITS: { icon: IconName; text: Key }[] = [
  { icon: 'people-outline', text: 'coach.start.plan.benefits.clients' },
  { icon: 'barbell-outline', text: 'coach.start.plan.benefits.programs' },
  { icon: 'calendar-clear-outline', text: 'coach.start.plan.benefits.bookings' },
  { icon: 'chatbubbles-outline', text: 'coach.start.plan.benefits.chat' },
];

// The Terms' summary of the subscription, line by line (legal-content's SUBSCRIPTION_LINES, in that order): the short
// legal texts of design-worldwide 8.2.
const SUBSCRIPTION_KEYS: Key[] = [
  'legal.short.subscription.trialStart',
  'legal.short.subscription.freeUntilPayments',
  'legal.short.subscription.noAutomaticCharge',
  'legal.short.subscription.cancel',
  'legal.short.subscription.noCommission',
  'legal.short.subscription.agreePartB',
];

// "Subscription terms" opens the Terms at the section on the subscription (47), not at the top of Part B.
// i18n-ignore: the Terms stay English (design-worldwide 8.1), so their section is found by its English title
const SUBSCRIPTION_SECTION = sectionNumber('terms', 'The Voltrix Coach subscription');

// A store build (lib/store-build.ts) shows no price and no word about paying: the card says Voltrix Coach is free
// during early access, the trainer starts 14 free days, and 14 more when they end, as the Terms say, and the Terms and
// the Privacy Policy are a tap away. When the server refuses more free days (the owner ended them, or a plan once ran
// out), its answer asks the trainer to subscribe, which a store build can't offer: plainError says so calmly instead
// (NO_MORE_FREE_DAYS), with how to reach Voltrix.

// Whether the trainer has a name, for the sentences that use it (the no-name case is its own branch).
type Who = 'named' | 'unknown';
const whoOf = (name: string | null | undefined): Who => (name ? 'named' : 'unknown');

type Props = {
  // 'start' before the free trial, 'trial' while it runs, 'ended' once it has run out.
  mode: 'start' | 'trial' | 'ended';
  // Whole days left after today in a running trial (0 on its last day).
  daysLeft?: number;
  // The trainer's name, for the headline.
  name?: string | null;
  // When the running trial ends.
  trialEndsAt?: Date;
  // The full-screen version (no header above it) shows the logo, the step, Sign out and Delete account.
  standalone?: boolean;
  onSignOut?: () => void;
};

// The plan, and how to start. Card payments aren't connected yet, so for now the free trial starts without a
// card (TRIAL_DAYS, 14 days), and a trainer whose trial has ended keeps going free for another 14 days: nobody
// is locked out while there is no way to pay. Nothing on this page charges anything or takes a card, and it
// says what the Terms say (sections 47 and 48); the subscription in brief is the Terms' own list.
export function SubscribeView({ mode, daysLeft, name, trialEndsAt, standalone, onSignOut }: Props) {
  const { refreshProfile } = useAuth();
  const { contact } = useAccountStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<ReaderDoc | null>(null);
  const short = useShortTexts();
  const starting = mode === 'start';
  const inTrial = mode === 'trial';
  const ended = mode === 'ended';
  // The Terms' summary: the 'start' lines only for a trainer starting their free trial, the 'always' lines in
  // every mode. Each line has its key by its place in the list, before the filter.
  const summary = SUBSCRIPTION_LINES.map((line, i) => ({ ...line, key: SUBSCRIPTION_KEYS[i] }))
    .filter((line) => starting || line.when === 'always')
    .map((line) => (line.key ? short.pick(t(line.key), line.text) : line.text));
  const [endDate] = useState(() => trialEndsAt ?? new Date(new Date().getTime() + TRIAL_DAYS * 86_400_000));
  const first = name?.trim().split(/\s+/)[0];
  const named = { who: whoOf(first), name: first ?? '' };
  const build = STORE_BUILD ? 'store' : 'web';
  const days = Math.max(0, daysLeft ?? TRIAL_DAYS);
  const headline = starting
    ? t('coach.start.plan.headline.start', named)
    : inTrial
      ? STORE_BUILD
        ? freeDaysLeft(days)
        : t('coach.start.plan.headline.trial', { days })
      : t('coach.start.plan.headline.back', named);
  const intro = starting
    ? t('coach.start.plan.intro.start')
    : inTrial
      ? t('coach.start.plan.intro.trial', { build, date: endDate })
      : t('coach.start.plan.intro.ended', { build });

  // Starts the trial (or 14 more days); the root layout then opens the app.
  async function start() {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      if (!(await startTrial())) throw new Error(NOT_YET);
      await refreshProfile();
    } catch (e) {
      // More free days a store build can't offer, by the refusal's key: how to reach Voltrix goes with it.
      setError(noMoreFreeDays(e) ? withContact(NO_MORE_FREE_DAYS, contact) : plainError(e));
    }
    setBusy(false);
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.content, standalone && { paddingTop: Spacing.five }]}>
        {standalone ? <Logo style={styles.logo} /> : null}

        <View style={styles.intro}>
          {standalone && starting ? (
            <Text variant="label" tone="secondary">
              {t('coach.start.auth.step', { step: 2, steps: 2 })}
            </Text>
          ) : null}
          {starting ? (
            <StatusPill
              tone="success"
              label={STORE_BUILD ? t('coach.start.plan.pill.earlyAccess') : t('coach.start.plan.pill.daysFree', { days: TRIAL_DAYS })}
            />
          ) : null}
          {inTrial ? <StatusPill tone="success" label={t('coach.start.plan.pill.freeUntil', { date: endDate })} /> : null}
          <Text variant="largeTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {headline}
          </Text>
          <Text variant="body" tone="secondary" style={{ textAlign: 'center' }}>
            {intro}
          </Text>
        </View>

        {/* The membership card: the one raised block on the page, no orange border. */}
        <Card hero style={styles.card}>
          <View style={styles.cardTop}>
            <Text variant="title" style={{ flex: 1 }}>
              {t('coach.start.plan.card.name')}
            </Text>
            {starting && !STORE_BUILD ? (
              <Text variant="footnote" tone="secondary">
                {t('coach.start.plan.card.trial', { days: TRIAL_DAYS })}
              </Text>
            ) : null}
          </View>
          <View style={styles.price}>
            <Text variant="stat" style={Tabular}>
              {STORE_BUILD ? t('coach.start.plan.card.free') : formatMoney(PRICE_CENTS, PRICE_CURRENCY)}
            </Text>
            <Text variant="callout" tone="secondary">
              {STORE_BUILD ? t('coach.start.plan.card.duringEarlyAccess') : t('coach.start.plan.card.perMonth')}
            </Text>
          </View>
          <Divider style={{ marginVertical: Spacing.one }} />
          <View style={{ gap: Spacing.tight }}>
            {BENEFITS.map((b) => (
              <View key={b.text} style={styles.benefit}>
                <Ionicons name={b.icon} size={20} color={Colors.textSecondary} />
                <Text variant="callout" style={{ flex: 1 }}>
                  {t(b.text)}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        {starting ? (
          <View style={styles.timeline} accessibilityRole="list">
            <Step
              icon="lock-open-outline"
              title={t('coach.start.plan.today.title')}
              text={t('coach.start.plan.today.text', { build })}
            />
            {/* What happens on the day the trial ends, as the Terms say (section 48): no card, no charge. */}
            <Step
              icon="calendar-outline"
              title={t('coach.start.plan.ends.title', { date: endDate })}
              text={t('coach.start.plan.ends.text', { build, days: TRIAL_DAYS })}
              last
            />
          </View>
        ) : null}
        {STORE_BUILD ? (
          <Notice>
            {inTrial
              ? t('coach.start.plan.notice.earlyAccessTrial', { days: TRIAL_DAYS })
              : t('coach.start.plan.earlyAccess')}
          </Notice>
        ) : inTrial || ended ? (
          <Notice>
            {inTrial ? t('coach.start.plan.notice.trial') : t('coach.start.plan.notice.ended')}
          </Notice>
        ) : null}

        {STORE_BUILD ? (
          // The Terms and the Privacy Policy in full, without the subscription's summary.
          <View style={styles.links} testID="early-access-links">
            <TextLink label={readerTitle('terms')} onPress={() => setReading('terms')} testID="early-access-terms" />
            <TextLink label={readerTitle('privacy')} onPress={() => setReading('privacy')} testID="early-access-privacy" />
          </View>
        ) : (
          // What the subscription terms say in brief, before the trainer decides, and both documents in full.
          <View style={styles.summary} testID="subscription-summary">
            <Text variant="label" tone="secondary" accessibilityRole="header">
              {t('coach.start.plan.brief')}
            </Text>
            {short.head}
            <Points items={summary} lang={short.lang} />
            <View style={styles.links}>
              <TextLink
                label={t('coach.start.plan.subscriptionTerms')}
                onPress={() => setReading('terms')}
                testID="subscription-terms"
              />
              <TextLink label={readerTitle('privacy')} onPress={() => setReading('privacy')} testID="subscription-privacy" />
            </View>
          </View>
        )}

        {/* Two quiet links, as on every screen before the app. */}
        {standalone && onSignOut ? (
          <View style={{ gap: Spacing.one }}>
            <TextLink label={t('coach.start.auth.signOut')} onPress={onSignOut} />
            <DeleteAccountLink />
          </View>
        ) : null}
      </ScrollView>

      {inTrial ? null : (
        <StickyFooter>
          <ErrorText testID="start-trial-error">{error}</ErrorText>
          <Button
            title={t('coach.start.plan.button', { mode: starting ? (STORE_BUILD ? 'startStore' : 'start') : 'again' })}
            onPress={start}
            loading={busy}
            testID="start-trial"
          />
          <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
            {t('coach.start.plan.footnote', {
              mode: starting ? (STORE_BUILD ? 'startStore' : 'start') : STORE_BUILD ? 'againStore' : 'again',
              date: endDate,
              days: TRIAL_DAYS,
            })}
          </Text>
        </StickyFooter>
      )}
      <LegalReader
        doc={reading}
        section={reading === 'terms' && !STORE_BUILD ? SUBSCRIPTION_SECTION : undefined}
        onClose={() => setReading(null)}
      />
    </View>
  );
}

function Step({ icon, title, text, last }: { icon: IconName; title: string; text: string; last?: boolean }) {
  return (
    <View style={styles.step}>
      <View style={{ alignItems: 'center' }}>
        <View style={styles.stepIcon}>
          <Ionicons name={icon} size={16} color={Colors.textSecondary} />
        </View>
        {last ? null : <View style={styles.stepLine} />}
      </View>
      <View style={{ flex: 1, gap: 2, paddingBottom: last ? 0 : Spacing.three }}>
        <Text variant="rowTitle">{title}</Text>
        <Text variant="footnote" tone="secondary">
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.section,
    gap: Spacing.section,
  },
  logo: {
    width: 148,
    alignSelf: 'center',
  },
  intro: {
    alignItems: 'center',
    gap: Spacing.tight,
  },
  card: {
    gap: Spacing.tight,
    borderRadius: Radius.xl,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  price: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
    minHeight: 28,
  },
  timeline: {
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.gutter,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  step: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: {
    flex: 1,
    width: 2,
    marginVertical: 2,
    backgroundColor: Colors.border,
  },
  summary: {
    gap: Spacing.tight,
    padding: Spacing.gutter,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: Spacing.four,
  },
}));
