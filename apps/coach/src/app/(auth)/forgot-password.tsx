import { router } from 'expo-router';
import { useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { CODE_DIGITS, CODE_MINUTES, EmailCodePage, RESEND_SECONDS, waitSeconds } from '@/components/email-code';
import { Button, TextField, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { currentEmailMode, emailModeOf, sendsLink, type EmailMode } from '@/lib/email-mode';
import { plainError } from '@/lib/errors';
import { emailRedirect } from '@/lib/links';
import { supabase } from '@/lib/supabase';

// Also works when this page was opened from a link, with nothing to go back to.
function backToSignIn() {
  if (router.canGoBack()) router.back();
  else router.replace('/sign-in');
}

// With a link, the email opens the app on "Choose a new password". With a code (email mode 'both' or 'code'),
// the code is entered here, and the same page follows once it checks out.
function request(email: string, mode: EmailMode) {
  return supabase.auth.resetPasswordForEmail(email, sendsLink(mode) ? { redirectTo: emailRedirect() } : undefined);
}

export default function ForgotPassword() {
  const status = useAccountStatus();
  const known = emailModeOf(status.service);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState<{ mode: EmailMode; at: number } | null>(null);

  async function send() {
    setError(null);
    if (!email.trim()) return setError(t('coach.start.auth.email.enter'));
    setBusy(true);
    const mode = await currentEmailMode(known);
    const { error } = await request(email.trim(), mode);
    setBusy(false);
    // Asking again within a minute of the last code (after "Use a different email"): that code still works.
    const left = error && mode !== 'link' ? waitSeconds(error) : null;
    if (left != null && left <= RESEND_SECONDS) {
      setCode({ mode, at: Date.now() - (RESEND_SECONDS - left) * 1000 });
      return;
    }
    if (error) return setError(plainError(error));
    if (mode === 'link') setSent(true);
    else setCode({ mode, at: Date.now() });
  }

  if (code) {
    const to = email.trim();
    return (
      <EmailCodePage
        intro={t('coach.start.forgot.codeSent', { email: to, digits: CODE_DIGITS, minutes: CODE_MINUTES })}
        mode={code.mode}
        sentAt={code.at}
        verify={async (token) => (await supabase.auth.verifyOtp({ email: to, token, type: 'recovery' })).error}
        resend={async () => (await request(to, code.mode)).error}
        back={{ label: t('coach.start.auth.differentEmail'), onPress: () => setCode(null) }}
      />
    );
  }

  if (sent) {
    return (
      <AuthPage
        title={t('coach.start.auth.checkEmail')}
        icon="mail-outline"
        intro={t('coach.start.forgot.linkSent', { email: email.trim() })}
        footer={<Button title={t('coach.start.auth.backToSignIn')} onPress={backToSignIn} />}
      />
    );
  }

  return (
    <AuthPage
      title={t('coach.start.forgot.title')}
      intro={t('coach.start.forgot.intro', { by: known === 'link' ? 'link' : 'code' })}
      footer={
        <>
          <Button
            title={t('coach.start.forgot.send', { by: known === 'link' ? 'link' : 'code' })}
            onPress={send}
            loading={busy}
          />
          <TextLink label={t('coach.start.auth.backToSignIn')} onPress={backToSignIn} />
        </>
      }>
      <TextField
        label={t('coach.start.auth.email.label')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError(null);
        }}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder={t('coach.start.auth.email.placeholder')}
        enterKeyHint="send"
        onSubmitEditing={send}
        error={error ?? undefined}
      />
    </AuthPage>
  );
}
