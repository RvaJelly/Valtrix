import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LtrOnly } from '@/components/dir';
import { InvitePaste } from '@/components/invite-paste';
import { Logo } from '@/components/logo';
import { Button, Card, IconTile, Notice, Text, TextLink } from '@/components/ui';
import { VMark } from '@/components/v-mark';
import { Colors, fontOf, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { fmt, t, type Key } from '@/i18n';
import { formatCode } from '@/lib/invite-code';
import { BROKEN_INVITE } from '@/lib/invite-link';
import { dismissBrokenInvite, savePendingInvite, usePendingInvite } from '@/lib/pending-invite';

const HIGHLIGHTS: { title: Key; text: Key }[] = [
  { title: 'client.start.welcome.sessions.title', text: 'client.start.welcome.sessions.text' },
  { title: 'client.start.welcome.training.title', text: 'client.start.welcome.training.text' },
  { title: 'client.start.welcome.progress.title', text: 'client.start.welcome.progress.text' },
];

// The parts of the top area, each measured where it ends (the hero's own parts inside the hero, which starts
// at heroTop).
type Part = 'logo' | 'heroTop' | 'eyebrow' | 'heading' | 'tagline' | 'list';
const IN_HERO: Part[] = ['eyebrow', 'heading', 'tagline'];

// On a short phone, or with large text, the buttons (and a trainer's invite) leave the top area little room,
// and its bottom edge would cut through a line of text. A part that doesn't fit whole stays hidden while the
// area is at rest, so there is never a strip of chopped letters; scrolling shows everything. Until the sizes
// are known, everything shows, as before.
function useWholeParts() {
  const [room, setRoom] = useState<number | null>(null);
  const [ends, setEnds] = useState<Partial<Record<Part, number>>>({});
  const [scrolled, setScrolled] = useState(false);
  const measure = (part: Part) => (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    const at = part === 'heroTop' ? y : y + height;
    setEnds((old) => (old[part] === at ? old : { ...old, [part]: at }));
  };
  const hidden = (part: Part) => {
    const end = ends[part];
    const top = IN_HERO.includes(part) ? ends.heroTop : 0;
    if (scrolled || room === null || end === undefined || top === undefined) return false;
    return top + end > room + 1;
  };
  const area = {
    onLayout: (e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.height),
    onScroll: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
      const now = e.nativeEvent.contentOffset.y > 0;
      if (now !== scrolled) setScrolled(now);
    },
    scrollEventThrottle: 16,
  };
  return { area, measure, hidden };
}

export default function Welcome() {
  const wide = useWindowDimensions().width >= Layout.wide;
  // A trainer's invite that came with a link (or was pasted below) waits here until the person is signed in.
  const { invite, broken } = usePendingInvite();
  const { area, measure, hidden } = useWholeParts();
  // A note from Paste shows above the buttons, never over them.
  const footer = useRef<View>(null);
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* A faint Rising V behind everything: atmosphere without photos. It runs off the end (the right in English)
          and bottom edges, so no edge of it shows; its own frame clips it, so the page never moves sideways. The V
          itself never flips. */}
      <View style={styles.watermarkFrame} pointerEvents="none">
        <VMark height={640} mono style={styles.watermark} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, wide && styles.contentWide]} {...area}>
        <View onLayout={measure('logo')} style={hidden('logo') && styles.unseen}>
          <LtrOnly>
            <Logo style={styles.logo} />
          </LtrOnly>
        </View>
        <View style={styles.hero} onLayout={measure('heroTop')}>
          <Text
            variant="label"
            tone="secondary"
            onLayout={measure('eyebrow')}
            style={hidden('eyebrow') && styles.unseen}>
            {t('client.start.welcome.kicker')}
          </Text>
          <Text
            variant="display"
            accessibilityRole="header"
            onLayout={measure('heading')}
            style={[{ marginTop: Spacing.tight }, hidden('heading') && styles.unseen]}>
            {t('client.start.welcome.headline')}
          </Text>
          <Text
            tone="secondary"
            onLayout={measure('tagline')}
            style={[styles.tagline, hidden('tagline') && styles.unseen]}>
            {t('client.start.welcome.tagline')}
          </Text>
        </View>

        {invite ? null : (
          <View
            onLayout={measure('list')}
            style={[styles.list, !wide && styles.listLow, hidden('list') && styles.unseen]}>
            {HIGHLIGHTS.map((h, i) => (
              <View key={h.title} style={styles.item}>
                <Text style={styles.number}>{fmt().digits(String(i + 1).padStart(2, '0'))}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="rowTitle">{t(h.title)}</Text>
                  <Text variant="callout" tone="secondary">
                    {t(h.text)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* The two ways in stay on screen, whatever the phone's height. With very large text on a small phone they
          (with a trainer's invite) can need more than the whole screen: then they scroll on their own, so every
          button can still be reached. */}
      <ScrollView style={styles.footerArea} alwaysBounceVertical={false}>
        <View style={styles.footer} ref={footer}>
          {/* A trainer's invite (or the note about a broken invite link) sits with the buttons, so it shows with
              them on any phone, however short. */}
          {invite ? (
            <Card style={[styles.invite, styles.aboveButtons]} testID="welcome-invite">
              <View style={styles.inviteTop}>
                <IconTile icon="mail-open-outline" color={Colors.accentText} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="headline">{t('client.start.welcome.invite.title')}</Text>
                  <Text variant="callout" tone="secondary">
                    {t('client.start.welcome.invite.text')}
                  </Text>
                </View>
              </View>
              <View style={styles.codeRow}>
                <Text variant="label" tone="secondary">
                  {t('client.start.welcome.invite.code')}
                </Text>
                {/* An invite code reads left to right in every language (DESIGN 5.4). */}
                <LtrOnly>
                  <Text style={styles.code} testID="welcome-invite-code" selectable>
                    {formatCode(invite.code)}
                  </Text>
                </LtrOnly>
              </View>
            </Card>
          ) : broken ? (
            <View style={styles.aboveButtons} testID="welcome-invite-broken">
              <Notice
                action={{
                  label: t('client.start.invite.ok'),
                  onPress: dismissBrokenInvite,
                  testID: 'welcome-invite-broken-ok',
                }}>
                {t(BROKEN_INVITE)}
              </Notice>
            </View>
          ) : null}
          <Button title={t('client.start.welcome.createAccount')} onPress={() => router.push('/sign-up')} />
          <Button
            title={t('client.start.welcome.haveAccount')}
            variant="secondary"
            onPress={() => router.push('/sign-in')}
          />
          {/* The invite page copied the code, for a phone the link couldn't carry it to. */}
          {invite ? null : (
            <InvitePaste
              onCode={(code) => savePendingInvite(code, null, 'paste')}
              keepClear={footer}
              testID="welcome-paste"
            />
          )}
          {/* Trainers use the same login here as in Voltrix Coach. */}
          <TextLink
            lead={t('client.start.welcome.trainer.lead')}
            label={t('client.start.welcome.trainer.link')}
            onPress={() => router.push('/sign-in')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  watermarkFrame: {
    position: 'absolute',
    top: 0,
    end: 0,
    bottom: 0,
    start: 0,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    end: -180,
    bottom: -200,
    opacity: Colors.scheme === 'light' ? 0.04 : 0.05,
  },
  // A part of the top area that would show cut, while the area is at rest.
  unseen: {
    opacity: 0,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: Layout.maxWelcome,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  contentWide: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  logo: {
    width: 148,
    alignSelf: 'flex-start',
    // The image carries the brand kit's clear space; this lines the V up with the text below. The logo stays left
    // to right, where it is in every language (in an LtrOnly, DESIGN 5.4).
    marginStart: -12,
  },
  hero: {
    marginTop: 40,
    marginBottom: Spacing.five,
  },
  // On a phone the list sits just above the buttons and the spare room goes under the headline.
  listLow: {
    marginTop: 'auto',
  },
  // A trainer’s invite, in place of the list.
  invite: {
    gap: Spacing.gutter,
  },
  // The invite, or the note, a little apart from the buttons under it.
  aboveButtons: {
    marginBottom: Spacing.two,
  },
  inviteTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  code: {
    ...Tabular,
    ...fontOf('displaySemi'),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 1.5,
    color: Colors.text,
  },
  tagline: {
    marginTop: Spacing.three,
    maxWidth: 340,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  item: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  number: {
    width: 32,
    ...fontOf('displaySemi'),
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textTertiary,
  },
  // Only as tall as the footer, and no taller than the screen: it scrolls only when it can't fit.
  footerArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  footer: {
    width: '100%',
    maxWidth: Layout.maxWelcome,
    alignSelf: 'center',
    gap: Spacing.tight,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.tight,
    paddingBottom: Spacing.three,
  },
}));
