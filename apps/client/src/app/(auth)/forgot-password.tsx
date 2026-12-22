import { router } from 'expo-router';
import { useState } from 'react';

import { AuthPage, CheckEmailActions } from '@/components/auth-page';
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
  const [resend, setResend] = useState<{ busy: boolean; done: boolean; error: string | null }>({
    busy: false,
    done: false,
    error: null,
  });

  async function send() {
    setError(null);
    if (!email.trim()) return setError(t('client.start.forgot.enter'));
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

  async function sendAgain() {
    setResend({ busy: true, done: false, error: null });
    const { error } = await request(email.trim(), 'link');
    setResend({ busy: false, done: !error, error: error ? plainError(error) : null });
  }

  if (code) {
    const to = email.trim();
    return (
      <EmailCodePage
        intro={t('client.start.forgot.codeSent', { email: to, digits: CODE_DIGITS, minutes: CODE_MINUTES })}
        mode={code.mode}
        sentAt={code.at}
        verify={async (token) => (await supabase.auth.verifyOtp({ email: to, token, type: 'recovery' })).error}
        resend={async () => (await request(to, code.mode)).error}
        back={{ label: t('client.start.auth.differentEmail'), onPress: () => setCode(null) }}
      />
    );
  }

  if (sent) {
    return (
      <AuthPage
        title={t('client.start.auth.checkEmail')}
        icon="mail-outline"
        intro={t('client.start.forgot.linkSent', { email: email.trim() })}
        footer={
          <CheckEmailActions onResend={sendAgain} resending={resend.busy} resent={resend.done} error={resend.error}>
            <TextLink label={t('client.start.auth.backToSignIn')} onPress={backToSignIn} />
          </CheckEmailActions>
        }
      />
    );
  }

  return (
    <AuthPage
      title={t('client.start.forgot.title')}
      intro={t('client.start.forgot.intro', { by: known === 'link' ? 'link' : 'code' })}
      footer={
        <>
          <Button
            title={t('client.start.forgot.send', { by: known === 'link' ? 'link' : 'code' })}
            onPress={send}
            loading={busy}
          />
          <TextLink label={t('client.start.auth.backToSignIn')} onPress={backToSignIn} />
        </>
      }>
      <TextField
        label={t('client.start.auth.email.label')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder={t('client.start.auth.email.placeholder')}
        onSubmitEditing={send}
        error={error ?? undefined}
      />
    </AuthPage>
  );
}
