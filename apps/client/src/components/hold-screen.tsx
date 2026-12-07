import { useEffect, useState } from 'react';
import { AccessibilityInfo, Linking, Modal, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LtrOnly, useInsideLtr } from '@/components/dir';
import { androidUpdate } from '@/components/legal/update-app';
import { Button, Card, Text, TextLink, useBlockLanguage, type IconName } from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { inEnglish, langProps, t, type Key } from '@/i18n';
import { useAccountStatus, type BanInfo, type HoldKind } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { curly } from '@/lib/error-lookup';
import { dayOffset, time24 } from '@/lib/format';
import { Ionicons } from '@/lib/ionicons';
import type { ReasonCode } from '@/lib/owner-rules';
import { useTerms } from '@/lib/terms';

// What someone sees when Voltrix can't let them in: a suspension, a blocked phone or email address, a login
// the owner ended, maintenance, or a build that's too old (design 8.14). Neutral, never red: it explains,
// says what happens next and how to ask a person to look again. Identical in both apps.

const ICONS: Record<HoldKind, IconName> = {
  suspended: 'pause-circle-outline',
  device_blocked: 'phone-portrait-outline',
  email_blocked: 'mail-outline',
  signed_out: 'log-out-outline',
  maintenance: 'construct-outline',
  update: 'download-outline',
};

const TITLES: Record<HoldKind, Key> = {
  suspended: 'shared.hold.title.suspended',
  device_blocked: 'shared.hold.title.deviceBlocked',
  email_blocked: 'shared.hold.title.emailBlocked',
  signed_out: 'shared.hold.title.signedOut',
  maintenance: 'shared.hold.title.maintenance',
  update: 'shared.hold.title.update',
};

// The standard sentence of each reason code a ban carries (private.reason_ok, design-worldwide 7.5), in the person's
// language. The owner's own words show below it, as written.
const REASONS: Record<ReasonCode, Key> = {
  spam: 'shared.hold.reason.spam',
  nudity: 'shared.hold.reason.nudity',
  sexual: 'shared.hold.reason.sexual',
  violence: 'shared.hold.reason.violence',
  hate: 'shared.hold.reason.hate',
  bullying: 'shared.hold.reason.bullying',
  harassment: 'shared.hold.reason.harassment',
  scam: 'shared.hold.reason.scam',
  impersonation: 'shared.hold.reason.impersonation',
  underage: 'shared.hold.reason.underage',
  child_safety: 'shared.hold.reason.childSafety',
  privacy: 'shared.hold.reason.privacy',
  copyright: 'shared.hold.reason.copyright',
  safety: 'shared.hold.reason.safety',
  terms: 'shared.hold.reason.terms',
  legal: 'shared.hold.reason.legal',
  other: 'shared.hold.reason.other',
};

// The youngest age Voltrix accounts are for (the Terms), in the underage sentence.
const ADULT_AGE = 18;
// How long there is to ask for a suspension to be looked at again.
const APPEAL_DAYS = 30;

// A reason code's sentence, as a key and its arguments, or null for a code this version doesn't know.
function reasonSentence(code: string | null | undefined): { key: Key; args?: { age: number } } | null {
  if (!code || !Object.hasOwn(REASONS, code)) return null;
  const key = REASONS[code as ReasonCode];
  return code === 'underage' ? { key, args: { age: ADULT_AGE } } : { key };
}

// What the reason card shows for a ban: the code's sentence, and the owner's words (in English) when they say more
// than the English of that sentence (the Suspend sheet suggests that sentence as the words). 'other' points to the
// note below it, so it shows only with one. An older ban with no code has the owner's words only.
function whyOf(ban: BanInfo | null | undefined): { sentence: string | null; note: string | null } | null {
  const words = ban?.reason?.trim() ? curly(ban.reason.trim()) : null;
  const found = reasonSentence(ban?.reason_code);
  if (!found || (ban?.reason_code === 'other' && !words)) return words ? { sentence: null, note: words } : null;
  const english = inEnglish(() => t.plain(found.key, found.args as never));
  return { sentence: t(found.key, found.args as never), note: words && words !== english ? words : null };
}

function mail(to: string, subject: string) {
  Linking.openURL(`mailto:${to}?subject=${encodeURIComponent(subject)}`).catch(() => {});
}

// `preview`: the suspended screen as someone will see it, for the owner's Suspend sheet. Its buttons do nothing.
export function HoldScreen({ preview }: { preview?: { ban: BanInfo; contact: string | null } }) {
  const status = useAccountStatus();
  const { session } = useAuth();
  const { app } = useTerms();
  // The owner's preview is drawn in the owner centre (inside <LtrOnly>), so it is in English like the rest of it
  // (decision 19, DESIGN 5.4); everywhere else in the person's language.
  const read = useBlockLanguage();
  // Anything this version doesn't know shows as signed out, which always has a way on (Sign in).
  const kind = preview ? 'suspended' : status.kind in TITLES ? (status.kind as HoldKind) : 'signed_out';
  const title = read(() => t(TITLES[kind]));

  useEffect(() => {
    if (!preview) AccessibilityInfo.announceForAccessibility(title);
  }, [preview, title]);

  // The clock for "Back by", so a time that has passed stops showing.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  return read(() => holdView({ preview, status, session, app, kind, title, now }));
}

// What HoldScreen draws, with its words read in the language HoldScreen reads them in.
function holdView({
  preview,
  status,
  session,
  app,
  kind,
  title,
  now,
}: {
  preview?: { ban: BanInfo; contact: string | null };
  status: ReturnType<typeof useAccountStatus>;
  session: ReturnType<typeof useAuth>['session'];
  app: ReturnType<typeof useTerms>['app'];
  kind: HoldKind;
  title: string;
  now: number;
}) {
  const contact = (preview ? preview.contact : status.contact)?.trim() || null;
  const service = status.service;
  const ban = preview ? preview.ban : status.ban;
  const act = (run: () => void) => (preview ? () => {} : run);
  const until = ban?.until ? new Date(ban.until) : null;
  // Only what is true: without an address to write to, there is nobody to reply to.
  const appeal = contact ? t('shared.hold.appeal', { contact, days: APPEAL_DAYS }) : t('shared.hold.checkTip');
  // Without the owner's link, Android gets this app's own download. A store build on Android always goes to
  // Google Play, which allows no other way to update.
  const android = Platform.OS === 'android' ? androidUpdate(app) : null;
  const updateUrl = (android?.store ? android.url : service?.update_url) || android?.url || null;

  let body: string;
  // The owner's own maintenance message shows as written, in English.
  let ownWords = false;
  let extra: string | null = null;
  switch (kind) {
    case 'suspended':
      body = until
        ? t('shared.hold.suspended.until', { until, time: time24(until) })
        : t('shared.hold.suspended.forNow');
      extra = appeal;
      break;
    case 'device_blocked':
      body = contact ? t('shared.hold.deviceBlocked.bodyContact', { contact }) : t('shared.hold.deviceBlocked.body');
      break;
    case 'email_blocked':
      body = contact ? t('shared.hold.emailBlocked.bodyContact', { contact }) : t('shared.hold.emailBlocked.body');
      break;
    case 'signed_out':
      body = t('shared.hold.signedOut.body');
      break;
    case 'maintenance': {
      const message = service?.message?.trim();
      ownWords = !!message;
      body = message ? curly(message) : t('shared.hold.maintenance.body');
      const back = service?.back_by ? new Date(service.back_by) : null;
      if (back && back.getTime() > now) {
        // The day shows unless it is today, by the dates on the phone's clock.
        const today = new Date(now);
        extra = t('shared.hold.maintenance.back', {
          when: dayOffset(back, today) === 0 ? 'today' : 'later',
          back,
          time: time24(back),
        });
      }
      break;
    }
    case 'update':
      body = t('shared.hold.update.body');
      if (!updateUrl) extra = t('shared.hold.update.sameWay');
      break;
  }

  const why = kind === 'suspended' ? whyOf(ban) : null;
  const canMail = !!contact && (kind === 'suspended' || kind === 'device_blocked' || kind === 'email_blocked');

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom', 'left', 'right']}
      testID={preview ? 'hold-preview' : `hold-${kind}`}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <View style={styles.tile}>
            <Ionicons name={ICONS[kind]} size={28} color={Colors.text} />
          </View>
          <Text variant="largeTitle" accessibilityRole="header" style={styles.center}>
            {title}
          </Text>
          <Text variant="body" tone="secondary" style={styles.center} {...(ownWords ? langProps('en') : null)}>
            {body}
          </Text>
        </View>

        {why ? (
          <Card>
            {why.sentence ? (
              <>
                <Text variant="label" tone="secondary">
                  {t('shared.hold.why')}
                </Text>
                <Text variant="body" style={{ marginTop: Spacing.two }} testID="hold-why">
                  {why.sentence}
                </Text>
              </>
            ) : null}
            {why.note ? (
              <>
                <Text variant="label" tone="secondary" style={why.sentence ? { marginTop: Spacing.four } : null}>
                  {t('shared.hold.noteFromVoltrix')}
                </Text>
                <Text variant="body" style={{ marginTop: Spacing.two }} testID="hold-note" {...langProps('en')}>
                  {why.note}
                </Text>
              </>
            ) : null}
          </Card>
        ) : null}

        {extra ? (
          <Text variant="callout" tone="secondary" style={styles.center}>
            {extra}
          </Text>
        ) : null}

        <View style={styles.actions}>
          {canMail && contact ? (
            <Button
              title={t('shared.hold.button.email')}
              icon="mail-outline"
              size="large"
              onPress={act(() =>
                mail(
                  contact,
                  t.plain(kind === 'suspended' ? 'shared.hold.subject.suspended' : 'shared.hold.subject.blocked'),
                ),
              )}
              testID="hold-email"
            />
          ) : null}
          {kind === 'suspended' ? (
            <Button
              title={t('shared.hold.button.check')}
              variant="secondary"
              size="large"
              loading={!preview && status.checking}
              onPress={act(status.refresh)}
              testID="hold-check"
            />
          ) : null}
          {kind === 'suspended' || kind === 'device_blocked' || kind === 'email_blocked' ? (
            <Button
              title={t('shared.hold.button.signOut')}
              variant="ghost"
              size="large"
              onPress={act(status.leave)}
              testID="hold-sign-out"
            />
          ) : null}
          {kind === 'signed_out' ? (
            <Button title={t('shared.hold.button.signIn')} size="large" onPress={status.leave} testID="hold-sign-in" />
          ) : null}
          {kind === 'maintenance' ? (
            <Button
              title={t('shared.hold.button.tryAgain')}
              variant="secondary"
              size="large"
              loading={status.checking}
              onPress={status.refresh}
              testID="hold-try-again"
            />
          ) : null}
          {kind === 'update' && updateUrl ? (
            <Button
              title={t('shared.hold.button.update')}
              icon="download-outline"
              size="large"
              onPress={() => Linking.openURL(updateUrl).catch(() => {})}
              testID="hold-update"
            />
          ) : null}
        </View>

        {kind === 'maintenance' ? (
          <View style={styles.links}>
            {session ? (
              <TextLink label={t('shared.hold.link.otherAccount')} onPress={status.leave} testID="hold-other-account" />
            ) : (
              <TextLink
                label={t('shared.hold.button.signIn')}
                onPress={status.allowSignIn}
                testID="hold-maintenance-sign-in"
              />
            )}
          </View>
        ) : null}
        {kind === 'suspended' && contact ? (
          <View style={styles.links}>
            <TextLink
              label={t('shared.hold.link.information')}
              onPress={act(() => mail(contact, t.plain('shared.hold.subject.information')))}
              testID="hold-information"
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

// The suspended screen as the person will see it, over everything, with Done to go back.
export function HoldPreview({
  visible,
  onClose,
  ban,
  contact,
}: {
  visible: boolean;
  onClose: () => void;
  ban: BanInfo;
  contact: string | null;
}) {
  // The owner centre opens it (inside <LtrOnly>), so it stays left to right like the owner centre. The Modal is a
  // portal outside the page on the web and a root of its own on a phone, so it wraps itself again (DESIGN 5.4).
  const Screen = useInsideLtr() ? LtrOnly : View;
  // In English there too (decision 19).
  const read = useBlockLanguage();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <Screen style={styles.screen}>
        <HoldScreen preview={{ ban, contact }} />
        <SafeAreaView edges={['top']} style={styles.previewBar} pointerEvents="box-none">
          <View style={styles.previewBarInner}>
            <Text variant="footnote" tone="secondary">
              {read(() => t('shared.hold.preview.title'))}
            </Text>
            <Button
              title={read(() => t('shared.hold.preview.done'))}
              variant="secondary"
              size="small"
              onPress={onClose}
              testID="hold-preview-done"
            />
          </View>
        </SafeAreaView>
      </Screen>
    </Modal>
  );
}

const styles = themed(() => ({
  previewBar: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
  },
  previewBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.two,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: Layout.maxWelcome,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.five,
    gap: Spacing.four,
  },
  top: {
    alignItems: 'center',
    gap: Spacing.tight,
  },
  tile: {
    width: 56,
    height: 56,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
    marginBottom: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.tight,
  },
  links: {
    alignItems: 'center',
  },
}));
