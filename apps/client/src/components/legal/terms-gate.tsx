import { useState, type PropsWithChildren } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DeleteAccountLink } from '@/components/delete-account';
import { LtrOnly, useRTL } from '@/components/dir';
import { ACCEPT_SCREEN, LEGAL_DOCS, TERMS_VERSION, WHATS_CHANGED } from '@/components/legal/legal-content';
import { ImportantBox, Points, useShortTexts, type ShortTexts } from '@/components/legal/legal-document';
import { LegalReader, readerTitle, type ReaderDoc } from '@/components/legal/legal-reader';
import { Logo } from '@/components/logo';
import { StickyFooter } from '@/components/sticky-footer';
import {
  Button,
  Card,
  ErrorText,
  Group,
  IconTile,
  ListRow,
  Notice,
  Section,
  Text,
  TextLink,
  type IconName,
} from '@/components/ui';
import { VMark } from '@/components/v-mark';
import { Colors, fontOf, Layout, Spacing, themed } from '@/constants/theme';
import { fmt, t, type Key } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { haptic } from '@/lib/haptics';
import { Ionicons } from '@/lib/ionicons';
import { fillApp, noteShown, useTerms, versionArgs, type CheckId, type TermsChecks } from '@/lib/terms';

const DOC_ICONS: Record<ReaderDoc, IconName> = {
  terms: 'document-text-outline',
  health: 'fitness-outline',
  community: 'people-outline',
  privacy: 'shield-checkmark-outline',
};

// What a screen reader says for each document's row.
const READ = {
  terms: 'legal.chrome.doc.read.terms',
  health: 'legal.chrome.doc.read.health',
  community: 'legal.chrome.doc.read.community',
  privacy: 'legal.chrome.doc.read.privacy',
} as const satisfies Record<ReaderDoc, Key>;

// The screen's short texts in the app language (i18n/en/legal/short.json, built by scripts/legal from the same
// content as ACCEPT_SCREEN and WHATS_CHANGED), one key for each place in their lists.
const KEY_POINTS = [
  { title: 'legal.short.accept.point1.title', body: 'legal.short.accept.point1.body' },
  { title: 'legal.short.accept.point2.title', body: 'legal.short.accept.point2.body' },
  { title: 'legal.short.accept.point3.title', body: 'legal.short.accept.point3.body' },
  { title: 'legal.short.accept.point4.title', body: 'legal.short.accept.point4.body' },
] as const satisfies readonly { title: Key; body: Key }[];
const IMPORTANT = [
  'legal.short.accept.important1',
  'legal.short.accept.important2',
  'legal.short.accept.important3',
  'legal.short.accept.important4',
  'legal.short.accept.important5',
  'legal.short.accept.important6',
] as const satisfies readonly Key[];
const CHECKS = {
  age: 'legal.short.accept.check.age',
  terms: 'legal.short.accept.check.terms',
  health: 'legal.short.accept.check.health',
} as const satisfies Record<CheckId, Key>;
const CHANGED = [
  'legal.short.whatsChanged.point1',
  'legal.short.whatsChanged.point2',
  'legal.short.whatsChanged.point3',
  'legal.short.whatsChanged.point4',
] as const satisfies readonly Key[];

type ShortKey =
  | 'legal.short.accept.title'
  | 'legal.short.accept.lead'
  | 'legal.short.whatsChanged.title'
  | (typeof KEY_POINTS)[number]['title' | 'body']
  | (typeof IMPORTANT)[number]
  | (typeof CHECKS)[CheckId]
  | (typeof CHANGED)[number];

const NONE: TermsChecks = { age: false, terms: false, health: false };

// The screen everyone sees before they create an account, and after signing in while their account
// hasn't accepted the current version, in Voltrix and Voltrix Coach (the same file): what matters most in
// a few lines, the terms that limit Voltrix's liability in a highlighted box (CPA s49), every document in
// full one tap away, three empty ticks and one Agree button.
// - The health box can be ticked only once the Health and Safety Notice has been opened (one tap, no
//   forced scrolling): until then, tapping it opens the Notice, and closing the Notice ticks it
//   (CPA s49(5), s58).
// - Someone signed in can leave from here: sign out, or delete their account (the same steps as Settings).
// - Someone signed in who accepted the version before (WHATS_CHANGED.from or later) sees What's changed at the
//   top: its title, its lines and the day this version takes effect. A new sign-up never does.
// - `onAccept`: on the sign-up screen, the ticks go to that sign-up (kept in its memory) instead of an
//   account. `notice`: a line under the heading, for example when they need ticking again (signed in, the
//   screen writes its own when an acceptance made on this phone hasn't reached us within a day).
// `underHeader`: inside the sign-up screen, under its header and back arrow (a bar in the page colour,
// from the (auth) layout, so the long page never scrolls up behind the arrow): room at the top for them.
// - In another app language, the short texts (the key points, the Important box's lines, What's changed, the ticks,
//   the button) show as legal-document's useShortTexts says (design-worldwide 8.2): in English under a note until a
//   native speaker has checked their translation, then translated, marked as a summary, with the English a tap away.
//   The screen's own words (headings, notes, the links) are in the app language.
export function TermsGate({
  underHeader,
  onAccept,
  notice,
}: {
  underHeader?: boolean;
  onAccept?: (checks: TermsChecks) => void;
  notice?: string;
}) {
  const terms = useTerms();
  const { signOut, profile } = useAuth();
  const [checks, setChecks] = useState<TermsChecks>(NONE);
  const [reading, setReading] = useState<ReaderDoc | null>(null);
  // The Health and Safety Notice has been opened on this screen, and whether the health box opened it.
  const [healthRead, setHealthRead] = useState(false);
  const [fromHealthBox, setFromHealthBox] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const fill = (text: string) => fillApp(text, terms.appName);
  const short = useShortTexts();
  // A short text: its key, in the app language, or the English (ACCEPT_SCREEN, WHATS_CHANGED). A text the content
  // gained that has no key here yet shows in English.
  const say = (key: ShortKey | undefined, english: string) => (key ? short.pick(t(key), fill(english)) : fill(english));
  // The button's label, and its English for the notes that name it while the short texts show in English.
  const english = fill(ACCEPT_SCREEN.button);
  const button = short.english ? english : t('legal.short.accept.button');
  const boxes = ACCEPT_SCREEN.checks.length;
  const ticked = ACCEPT_SCREEN.checks.filter((c) => checks[c.id]).length;
  const all = ticked === ACCEPT_SCREEN.checks.length && checks.age && checks.terms && checks.health;
  const signedIn = terms.signedIn && !onAccept;
  // Back because what this person accepted on this phone more than a day ago still hasn't reached us
  // (an acceptance waiting on the phone counts for 24 hours): say so at the top, before they wonder why.
  const overdue =
    signedIn &&
    !!terms.accepted &&
    !terms.accepted.recorded &&
    !terms.accepted.early &&
    terms.accepted.version >= terms.current;
  const why =
    notice ??
    (overdue
      ? short.english
        ? t('legal.chrome.gate.overdueQuoting', { button: english })
        : t('legal.chrome.gate.overdue')
      : undefined);
  // Back because the Terms changed since this person last agreed: what changed, before anything else.
  const changed =
    signedIn &&
    !!terms.accepted &&
    WHATS_CHANGED.points.length > 0 &&
    terms.accepted.version >= WHATS_CHANGED.from &&
    terms.accepted.version < TERMS_VERSION;
  async function accept() {
    if (!all || busy) return;
    // The record of the acceptance keeps how the short texts showed (design-worldwide 8.2).
    noteShown(short.shown);
    if (onAccept) {
      haptic.success();
      onAccept(checks);
      return;
    }
    setBusy(true);
    setStuck(false);
    const result = await terms.accept(checks);
    setBusy(false);
    if (result === 'stuck') {
      haptic.warning();
      setStuck(true);
    } else haptic.success();
  }

  const docs: ReaderDoc[] = [...LEGAL_DOCS.map((d) => d.id), 'privacy'];
  const read = (doc: ReaderDoc, fromBox = false) => {
    if (doc === 'health') {
      setHealthRead(true);
      setFromHealthBox(fromBox);
    }
    setReading(doc);
  };
  // Closing the Notice that the health box opened ticks the box: that tap was the person ticking it.
  const closeReader = () => {
    if (reading === 'health' && fromHealthBox) {
      setChecks((now) => ({ ...now, health: true }));
      setFromHealthBox(false);
      haptic.select(true);
    }
    setReading(null);
  };
  // Each app deletes its own kind of account: a trainer's in Voltrix Coach, a client's in Voltrix.
  const ownAccount = profile?.role === (terms.app === 'coach' ? 'trainer' : 'client');

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']} testID="terms-gate">
      {/* The faint Rising V of the welcome screens, running off the end edge (the V itself never flips). */}
      <VMark height={640} mono style={styles.watermark} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, underHeader && { paddingTop: Spacing.six }]}>
        <LtrOnly>
          <Logo style={styles.logo} />
        </LtrOnly>

        <View style={styles.head}>
          {short.head}
          <Text variant="label" tone="secondary" testID="terms-version">
            {t('legal.chrome.version', versionArgs(TERMS_VERSION))}
          </Text>
          <Text variant="largeTitle" accessibilityRole="header" {...short.lang}>
            {say('legal.short.accept.title', ACCEPT_SCREEN.title)}
          </Text>
          <Text tone="secondary" {...short.lang}>
            {say('legal.short.accept.lead', ACCEPT_SCREEN.lead)}
          </Text>
          {/* Why the screen is back (for example, the ticks ran out): at the top, where it is seen first. */}
          {why ? (
            <View style={{ marginTop: Spacing.two }} testID="terms-notice">
              <Notice tone="warning">{why}</Notice>
            </View>
          ) : null}
        </View>

        {changed ? (
          <Card style={{ gap: Spacing.tight }} testID="terms-changed">
            <Text variant="headline" accessibilityRole="header" {...short.lang}>
              {say('legal.short.whatsChanged.title', WHATS_CHANGED.title)}
            </Text>
            <Points items={WHATS_CHANGED.points.map((p, i) => say(CHANGED[i], p))} lang={short.lang} />
            <Text variant="footnote" tone="secondary">
              {t('legal.chrome.gate.changedFrom', versionArgs(TERMS_VERSION))}
            </Text>
          </Card>
        ) : null}

        <View style={styles.list}>
          {ACCEPT_SCREEN.keyPoints.map((point, i) => (
            <View key={`${i}-${point.title}`} style={styles.item}>
              <Text style={styles.number}>{fmt().digits(String(i + 1).padStart(2, '0'))}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="rowTitle" {...short.lang}>
                  {say(KEY_POINTS[i]?.title, point.title)}
                </Text>
                <Text variant="callout" tone="secondary" {...short.lang}>
                  {say(KEY_POINTS[i]?.body, point.body)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <ImportantBox title={t('legal.chrome.gate.importantTitle')} testID="terms-important">
          <Points items={ACCEPT_SCREEN.important.map((p, i) => say(IMPORTANT[i], p))} lang={short.lang} />
        </ImportantBox>

        <Section title={t('legal.chrome.gate.readInFull')}>
          <Group>
            {docs.map((d, i) => (
              <ListRow
                key={d}
                title={readerTitle(d)}
                titleLines={2}
                leading={<IconTile icon={DOC_ICONS[d]} />}
                onPress={() => read(d)}
                accessibilityLabel={t(READ[d])}
                testID={`terms-doc-${d}`}
                compact
                last={i === docs.length - 1}
              />
            ))}
          </Group>
        </Section>

        <Section title={t('legal.chrome.gate.toContinue')}>
          <Group>
            {ACCEPT_SCREEN.checks.map((c, i) => {
              const first = c.id === 'health' && !healthRead;
              return (
                <CheckRow
                  key={c.id}
                  id={c.id}
                  label={say(CHECKS[c.id], c.label)}
                  lang={short.lang}
                  hint={first ? t('legal.chrome.gate.healthHint') : undefined}
                  checked={checks[c.id]}
                  onToggle={() => (first ? read('health', true) : setChecks((now) => ({ ...now, [c.id]: !now[c.id] })))}
                  last={i === ACCEPT_SCREEN.checks.length - 1}
                />
              );
            })}
          </Group>
          {/* The decline note sits with the boxes, so the footer stays one short line. */}
          <Text variant="footnote" tone="secondary" style={styles.decline} testID="terms-decline-note" {...short.lang}>
            {short.english
              ? fill(ACCEPT_SCREEN.declineNote)
              : t('legal.short.accept.declineNote', { app: terms.appName })}
          </Text>
        </Section>

        {/* Sign out and Delete account: two quiet links, as on every screen before the app. */}
        {signedIn ? (
          <Section title={t('legal.chrome.gate.yourAccount')}>
            <View style={{ gap: Spacing.one }}>
              <TextLink
                lead={t('legal.chrome.account.notYours')}
                label={t('legal.chrome.account.signOut')}
                onPress={signOut}
              />
              {ownAccount ? (
                <DeleteAccountLink />
              ) : profile ? (
                <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
                  {terms.app === 'coach'
                    ? t('legal.chrome.gate.deleteInVoltrix')
                    : t('legal.chrome.gate.deleteInCoach')}
                </Text>
              ) : null}
            </View>
          </Section>
        ) : null}
      </ScrollView>

      <StickyFooter>
        {stuck ? <ErrorText testID="terms-stuck">{t('legal.chrome.gate.stuck')}</ErrorText> : null}
        <Lang lang={short.english && all ? short.lang : null}>
          <Button
            title={button}
            onPress={accept}
            disabled={!all}
            loading={busy}
            accessibilityLabel={
              all
                ? undefined
                : short.english
                  ? t('legal.chrome.gate.acceptLabelQuoting', { button: english, count: boxes })
                  : t('legal.chrome.gate.acceptLabel', { count: boxes })
            }
            testID="terms-accept"
          />
        </Lang>
        {all ? null : (
          <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }} testID="terms-ticked">
            {t('legal.chrome.gate.ticked', { ticked, total: boxes })}
          </Text>
        )}
      </StickyFooter>

      <LegalReader doc={reading} onClose={closeReader} />
    </SafeAreaView>
  );
}

// The button in English, marked as English, while the short texts show in English and every box is ticked; else
// the button as it is. While a box is not ticked, a screen reader says an app-language sentence for it (it quotes
// the English button), so it is not marked.
function Lang({ lang, children }: PropsWithChildren<{ lang: ShortTexts['lang'] | null }>) {
  const rtl = useRTL();
  // On the web, lang on the view would also lay out the button in English's direction (react-native-web); it keeps
  // the screen's, as CheckRow's rows do.
  const keepDir = lang?.lang ? { dir: rtl ? 'rtl' : 'ltr' } : null;
  return lang ? <View {...lang} {...keepDir}>{children}</View> : children;
}

// A tick box and its words: the whole row is the target. Ticked is drawn in the text colour, like
// every selected control (never orange). `lang`: the language of the words, when it isn't the app's.
function CheckRow({
  id,
  label,
  lang,
  hint,
  checked,
  onToggle,
  last,
}: {
  id: CheckId;
  label: string;
  lang?: ShortTexts['lang'];
  // What a tap does first, when it doesn't tick the box yet.
  hint?: string;
  checked: boolean;
  onToggle: () => void;
  last?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const rtl = useRTL();
  // On the web, lang on the row would also lay out the row and what it holds in the words' direction
  // (react-native-web); the row and the column of its words keep the screen's.
  const keepDir = !hint && lang?.lang ? { dir: rtl ? 'rtl' : 'ltr' } : null;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      // The web reads the state from aria-checked.
      aria-checked={checked}
      accessibilityLabel={label}
      // The box's name is the words beside it, in their language; not while it has a hint in the app language.
      {...(hint ? {} : lang)}
      {...keepDir}
      accessibilityHint={hint}
      testID={`terms-check-${id}`}
      onPress={() => {
        if (!hint) haptic.select(!checked);
        onToggle();
      }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [styles.check, WEB_POINTER, (pressed || hovered) && { backgroundColor: Colors.tint }]}>
      <View style={[styles.box, checked ? styles.boxOn : styles.boxOff]}>
        {checked ? <Ionicons name="checkmark" size={16} color={Colors.background} /> : null}
      </View>
      <View style={[styles.checkText, !last && styles.checkLine]} {...keepDir}>
        <Text variant="callout" style={{ ...fontOf('textMedium') }} {...lang}>
          {label}
        </Text>
        {hint ? (
          <View style={styles.hint}>
            <Ionicons name="book-outline" size={14} color={Colors.textSecondary} />
            <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>
              {hint}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const WEB_POINTER = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    end: -180,
    top: 40,
    opacity: Colors.scheme === 'light' ? 0.04 : 0.05,
  },
  content: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.section,
    gap: Spacing.section,
  },
  logo: {
    width: 148,
    alignSelf: 'flex-start',
    // The image carries the brand kit's clear space; this lines the V up with the text below. The logo stays left
    // to right, where it is in every language (in an LtrOnly, DESIGN 5.4).
    marginStart: -12,
  },
  head: {
    gap: Spacing.tight,
    marginTop: Spacing.two,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  item: {
    flexDirection: 'row',
    gap: Spacing.tight,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  number: {
    width: 28,
    ...fontOf('displaySemi'),
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textTertiary,
  },
  check: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingStart: Spacing.gutter,
    gap: Spacing.tight,
  },
  box: {
    width: 24,
    height: 24,
    marginTop: 16,
    // A box, not a pill: a little rounder than the small radius suits 24 px.
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOff: {
    borderWidth: 1.5,
    borderColor: Colors.textTertiary,
  },
  boxOn: {
    backgroundColor: Colors.text,
  },
  checkText: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    paddingEnd: Spacing.gutter,
  },
  decline: {
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.gutter,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  checkLine: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
}));
