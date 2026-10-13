import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { EmailCodePage, RESEND_SECONDS, resendProblem, sentTo, waitSeconds } from '@/components/email-code';
import { Button, Notice, TextField, TextLink } from '@/components/ui';
import { useAccountStatus, withContact } from '@/lib/account-status';
import { currentEmailMode, emailModeOf, sendsLink, type EmailMode } from '@/lib/email-mode';
import { plainError, SUSPENDED } from '@/lib/errors';
import { emailRedirect } from '@/lib/links';
import { supabase } from '@/lib/supabase';

// A wrong email or password shows at the password; anything else (too many tries, no connection)
// is about the attempt, so it shows above the Sign in button. An account whose email isn't confirmed
// yet carries that email, for sending the confirmation link again, or with email codes on (mode 'both'
// or 'code'), a code to enter here.
type Problem = {
  field: 'email' | 'password' | 'form';
  text: string;
  unconfirmed?: string;
  byCode?: EmailMode;
} | null;
type Resend = { busy: boolean; done: boolean; error: string | null };

const WRONG = /invalid login credentials|invalid_credentials/i;
const UNCONFIRMED = /email not confirmed|email_not_confirmed/i;
const NO_RESEND: Resend = { busy: false, done: false, error: null };
const CONFIRM_BY_CODE = 'Confirm your email first. We’ll send you a code to do it.';

export default function SignIn() {
  const status = useAccountStatus();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState<Resend>(NO_RESEND);
  const [code, setCode] = useState<{ to: string; mode: EmailMode; at: number } | null>(null);
  const passwordRef = useRef<TextInput>(null);

  async function signIn() {
    setProblem(null);
    setResend(NO_RESEND);
    if (!email.trim()) return setProblem({ field: 'email', text: 'Enter your email.' });
    if (!password) return setProblem({ field: 'password', text: 'Enter your password.' });
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // Not confirmed yet: whether a link or a code confirms it.
    const unconfirmed = !!error && UNCONFIRMED.test(`${error.message} ${error.code ?? ''}`);
    const mode = unconfirmed ? await currentEmailMode(emailModeOf(status.service)) : 'link';
    setBusy(false);
    // On success the root layout moves to the app on its own.
    if (error) {
      const why = `${error.message} ${error.code ?? ''}`;
      const text = plainError(error);
      // A suspended account: the hold screen explains it and how to ask Voltrix to look again.
      if (text === SUSPENDED) status.showSuspended();
      setProblem({
        field: WRONG.test(why) ? 'password' : 'form',
        text: text === SUSPENDED ? withContact(text, status.contact) : mode === 'link' ? text : CONFIRM_BY_CODE,
        unconfirmed: unconfirmed ? email.trim() : undefined,
        byCode: mode === 'link' ? undefined : mode,
      });
    }
  }

  // The link from sign-up was lost or has expired: a new one, to the email they signed in with. With email
  // codes on, a code to enter here instead.
  async function sendLink(to: string, byCode?: EmailMode) {
    setResend({ busy: true, done: false, error: null });
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: to,
      options: !byCode || sendsLink(byCode) ? { emailRedirectTo: emailRedirect() } : undefined,
    });
    // A code went out less than a minute ago (Supabase says how long to wait): that one still works, so the
    // code page opens with the time left before another.
    const left = byCode && error ? waitSeconds(error) : null;
    const wait = left != null && left <= RESEND_SECONDS ? left : null;
    if (byCode && (!error || wait != null)) {
      setResend(NO_RESEND);
      setCode({ to, mode: byCode, at: Date.now() - (wait == null ? 0 : (RESEND_SECONDS - wait) * 1000) });
      return;
    }
    setResend({
      busy: false,
      done: !error,
      error: error ? (byCode ? resendProblem(error) : plainError(error)) : null,
    });
  }

  // Once the code checks out the email is confirmed and this phone is signed in.
  if (code) {
    return (
      <EmailCodePage
        intro={sentTo(code.to)}
        mode={code.mode}
        sentAt={code.at}
        verify={async (token) => (await supabase.auth.verifyOtp({ email: code.to, token, type: 'email' })).error}
        resend={async () =>
          (
            await supabase.auth.resend({
              type: 'signup',
              email: code.to,
              options: sendsLink(code.mode) ? { emailRedirectTo: emailRedirect() } : undefined,
            })
          ).error
        }
        back={{
          label: 'Back to sign in',
          onPress: () => {
            setCode(null);
            setProblem(null);
          },
        }}
      />
    );
  }

  return (
    <AuthPage
      title="Welcome back"
      intro="Sign in to your Voltrix account."
      footer={
        <>
          {problem?.unconfirmed ? (
            resend.done ? (
              <Notice tone="success">
                We sent a new link to {problem.unconfirmed}. Open it to confirm your account, then sign in.
              </Notice>
            ) : (
              <Notice
                tone="danger"
                action={{
                  label: problem.byCode ? 'Send a code' : 'Send it again',
                  onPress: () => sendLink(problem.unconfirmed!, problem.byCode),
                  loading: resend.busy,
                  testID: 'sign-in-resend',
                }}>
                {resend.error ?? problem.text}
              </Notice>
            )
          ) : problem?.field === 'form' ? (
            <Notice tone="danger">{problem.text}</Notice>
          ) : null}
          <Button title="Sign in" onPress={signIn} loading={busy} />
          <TextLink lead="New here?" label={'Create an\u00A0account'} onPress={() => router.replace('/sign-up')} />
        </>
      }>
      <TextField
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          // A new link goes to the email that was signed in with, so a changed email drops the offer.
          if (problem?.field === 'email' || problem?.unconfirmed) setProblem(null);
        }}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@example.com"
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={problem?.field === 'email' ? problem.text : undefined}
      />
      <TextField
        password
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          if (problem?.field === 'password') setProblem(null);
        }}
        autoComplete="current-password"
        textContentType="password"
        enterKeyHint="go"
        onSubmitEditing={signIn}
        error={problem?.field === 'password' ? problem.text : undefined}
      />
      <TextLink end label="Forgot password?" onPress={() => router.push('/forgot-password')} />
    </AuthPage>
  );
}
