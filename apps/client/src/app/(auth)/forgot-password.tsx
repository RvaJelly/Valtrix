import { router } from 'expo-router';
import { useState } from 'react';

import { AuthPage, CheckEmailActions } from '@/components/auth-page';
import { EmailCodePage, RESEND_SECONDS, waitSeconds } from '@/components/email-code';
import { Button, TextField, TextLink } from '@/components/ui';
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
    if (!email.trim()) return setError('Enter the email you signed up with.');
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
        intro={`If ${to} has a Voltrix account, we sent it an 8-digit code. It works for 10 minutes.`}
        mode={code.mode}
        sentAt={code.at}
        verify={async (token) => (await supabase.auth.verifyOtp({ email: to, token, type: 'recovery' })).error}
        resend={async () => (await request(to, code.mode)).error}
        back={{ label: 'Use a different email', onPress: () => setCode(null) }}
      />
    );
  }

  if (sent) {
    return (
      <AuthPage
        title="Check your email"
        icon="mail-outline"
        intro={`If ${email.trim()} has a Voltrix account, we’ve sent it a link to choose a new password.`}
        footer={
          <CheckEmailActions onResend={sendAgain} resending={resend.busy} resent={resend.done} error={resend.error}>
            <TextLink label="Back to sign in" onPress={backToSignIn} />
          </CheckEmailActions>
        }
      />
    );
  }

  return (
    <AuthPage
      title="Reset your password"
      intro={
        known === 'link'
          ? 'Enter your email and we’ll send you a link to choose a new password.'
          : 'Enter your email and we’ll send you a code to choose a new password.'
      }
      footer={
        <>
          <Button title={known === 'link' ? 'Send reset link' : 'Send code'} onPress={send} loading={busy} />
          <TextLink label="Back to sign in" onPress={backToSignIn} />
        </>
      }>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@example.com"
        onSubmitEditing={send}
        error={error ?? undefined}
      />
    </AuthPage>
  );
}
