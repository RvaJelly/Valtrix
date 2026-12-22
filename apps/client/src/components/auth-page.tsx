import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LtrOnly } from '@/components/dir';
import { Logo } from '@/components/logo';
import { Button, ErrorText, Text, Title } from '@/components/ui';
import { Colors, Layout, Radius, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { Ionicons } from '@/lib/ionicons';

// iPhone's Mail opens on its inbox with message://. "mailto:" would start a blank new email instead,
// and Android and the web have no link to an inbox, so there "Send it again" is the main button.
const MAIL_INBOX = Platform.OS === 'ios' ? 'message://' : null;

// A sign-in page: the logo and a big title at the top, the fields under them, and the main button
// with its links held at the bottom, above the keyboard.
export function AuthPage({
  title,
  intro,
  icon,
  footer,
  children,
}: PropsWithChildren<{
  title: string;
  intro?: ReactNode;
  // A tile above the title, for "Check your email".
  icon?: 'mail-outline' | 'key-outline';
  footer: ReactNode;
}>) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <LtrOnly>
            <Logo style={styles.logo} />
          </LtrOnly>
          <View style={{ gap: Spacing.tight }}>
            {icon ? (
              <View style={styles.tile}>
                <Ionicons name={icon} size={28} color={Colors.text} />
              </View>
            ) : null}
            <Title>{title}</Title>
            {typeof intro === 'string' ? (
              <Text variant="callout" tone="secondary">
                {intro}
              </Text>
            ) : (
              intro
            )}
          </View>
          {children ? <View style={styles.fields}>{children}</View> : null}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// "Check your email": open the mail app, or send the email again.
export function CheckEmailActions({
  onResend,
  resending,
  resent,
  error,
  children,
}: PropsWithChildren<{ onResend: () => void; resending: boolean; resent: boolean; error: string | null }>) {
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {MAIL_INBOX ? (
        <Button
          title={t('client.start.auth.openMail')}
          icon="mail-outline"
          onPress={() => Linking.openURL(MAIL_INBOX).catch(() => {})}
        />
      ) : null}
      <Button
        title={resent ? t('client.start.auth.sentAgain') : t('client.start.auth.sendAgain')}
        icon={resent ? 'checkmark' : 'refresh-outline'}
        variant={MAIL_INBOX ? 'secondary' : 'primary'}
        onPress={onResend}
        loading={resending}
        disabled={resent}
        testID="check-email-resend"
      />
      {children}
    </>
  );
}

const styles = themed(() => ({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // The welcome screen's 20 gutter and column, and room at the top for the back arrow.
  content: {
    width: '100%',
    maxWidth: Layout.maxWelcome,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.six,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  logo: {
    width: 148,
    alignSelf: 'flex-start',
    // The image carries the brand kit's clear space; this lines the V up with the text below. The logo stays left
    // to right, where it is in every language (in an LtrOnly, DESIGN 5.4).
    marginStart: -12,
  },
  tile: {
    width: 56,
    height: 56,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
    marginBottom: Spacing.one,
  },
  fields: {
    gap: Spacing.three,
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
