import { router } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InvitePaste } from '@/components/invite-paste';
import { Logo } from '@/components/logo';
import { Button, Card, IconTile, Notice, Text, TextLink } from '@/components/ui';
import { VMark } from '@/components/v-mark';
import { Colors, Fonts, Layout, Spacing, Tabular, themed } from '@/constants/theme';
import { formatCode } from '@/lib/invite-code';
import { BROKEN_INVITE } from '@/lib/invite-link';
import { dismissBrokenInvite, savePendingInvite, usePendingInvite } from '@/lib/pending-invite';

const HIGHLIGHTS = [
  { title: 'Your sessions', text: 'Every booking, with a reminder.' },
  { title: 'Your training', text: 'Workouts from your trainer.' },
  { title: 'Your progress', text: 'Watch the work add up, week after week.' },
];

export default function Welcome() {
  const wide = useWindowDimensions().width >= Layout.wide;
  // A trainer's invite that came with a link (or was pasted below) waits here until the person is signed in.
  const { invite, broken } = usePendingInvite();
  // A note from Paste shows above the buttons, never over them.
  const footer = useRef<View>(null);
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* A faint Rising V behind everything: atmosphere without photos. It runs off the right and
          bottom edges, so no edge of it shows. */}
      <VMark height={640} mono style={styles.watermark} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, wide && styles.contentWide]}>
        <Logo style={styles.logo} />
        <View style={styles.hero}>
          <Text variant="label" tone="secondary">
            With your personal trainer
          </Text>
          <Text variant="display" accessibilityRole="header" style={{ marginTop: Spacing.tight }}>
            Rise with{'\n'}your trainer.
          </Text>
          <Text tone="secondary" style={styles.tagline}>
            Your sessions, workouts and food from your trainer, in one calm place.
          </Text>
        </View>

        {invite ? null : (
          <View style={[styles.list, !wide && styles.listLow]}>
            {HIGHLIGHTS.map((h, i) => (
              <View key={h.title} style={styles.item}>
                <Text style={styles.number}>{String(i + 1).padStart(2, '0')}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="rowTitle">{h.title}</Text>
                  <Text variant="callout" tone="secondary">
                    {h.text}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* The two ways in stay on screen, whatever the phone's height. */}
      <View style={styles.footer} ref={footer}>
        {/* A trainer's invite (or the note about a broken invite link) sits with the buttons, so it shows on
            any phone, however short or with however large text, without scrolling. */}
        {invite ? (
          <Card style={[styles.invite, styles.aboveButtons]} testID="welcome-invite">
            <View style={styles.inviteTop}>
              <IconTile icon="mail-open-outline" color={Colors.accentText} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="headline">Your trainer’s invite is ready</Text>
                <Text variant="callout" tone="secondary">
                  Create your account or sign in, and it opens on Home.
                </Text>
              </View>
            </View>
            <View style={styles.codeRow}>
              <Text variant="label" tone="secondary">
                Invite code
              </Text>
              <Text style={styles.code} testID="welcome-invite-code" selectable>
                {formatCode(invite.code)}
              </Text>
            </View>
          </Card>
        ) : broken ? (
          <View style={styles.aboveButtons} testID="welcome-invite-broken">
            <Notice action={{ label: 'OK', onPress: dismissBrokenInvite, testID: 'welcome-invite-broken-ok' }}>
              {BROKEN_INVITE}
            </Notice>
          </View>
        ) : null}
        <Button title="Create your account" onPress={() => router.push('/sign-up')} />
        <Button title="I already have an account" variant="secondary" onPress={() => router.push('/sign-in')} />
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
          lead="Personal trainer?"
          label="Sign in with your Coach login"
          onPress={() => router.push('/sign-in')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    right: -180,
    bottom: -200,
    opacity: Colors.scheme === 'light' ? 0.04 : 0.05,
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
    // The image carries the brand kit's clear space; this lines the V up with the text below.
    marginLeft: -12,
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
    fontFamily: Fonts.displaySemi,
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
    fontFamily: Fonts.displaySemi,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textTertiary,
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
