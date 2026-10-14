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
// is about the attempt, so it shows above the Sign in button. An email not confirmed yet can have its
// link sent again from here, or with email codes on (mode 'both' or 'code'), a code to enter here.
type Problem = {
  field: 'email' | 'password' | 'form';
  text: string;
  unconfirmed?: boolean;
  byCode?: EmailMode;
} | null;

const WRONG = /invalid login credentials|invalid_credentials/i;
const UNCONFIRMED = /email not confirmed|email_not_confirmed/i;
const CONFIRM_BY_CODE = 'Confirm your email first. We’ll send you a code to do it.';

export default function SignIn() {
  const status = useAccountStatus();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState({ busy: false, sentTo: null as string | null });
  const [code, setCode] = useState<{ to: string; mode: EmailMode; at: number } | null>(null);
  const passwordRef = useRef<TextInput>(null);

  async function signIn() {
    setProblem(null);
    setResend({ busy: false, sentTo: null });
    if (!email.trim()) return setProblem({ field: 'email', text: 'Enter the email you signed up with.' });
    if (!password) return setProblem({ field: 'password', text: 'Enter your password.' });
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // Not confirmed yet: whether a link or a code confirms it.
    const unconfirmed = !!error && UNCONFIRMED.test(`${error.message} ${error.code ?? ''}`);
    const mode = unconfirmed ? await currentEmailMode(emailModeOf(status.service)) : 'link';
    setBusy(false);
    // On success the root layout moves to the app on its own.
    if (!error) return;
    const text = plainError(error);
    // A suspended account: the hold screen explains it and how to ask Voltrix to look again.
    if (text === SUSPENDED) status.showSuspended();
    setProblem({
      field: WRONG.test(`${error.message} ${error.code ?? ''}`) ? 'password' : 'form',
      text: text === SUSPENDED ? withContact(text, status.contact) : mode === 'link' ? text : CONFIRM_BY_CODE,
      unconfirmed,
      byCode: mode === 'link' ? undefined : mode,
    });
  }

  // A new confirmation link, for someone who lost the first one; with email codes on, a code to enter here.
  async function sendLinkAgain() {
    const to = email.trim();
    const byCode = problem?.byCode;
    setResend({ busy: true, sentTo: null });
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: to,
      options: !byCode || sendsLink(byCode) ? { emailRedirectTo: emailRedirect() } : undefined,
    });
    // A code went out less than a minute ago (Supabase says how long to wait): that one still works, so the
    // code page opens with the time left before another.
    const left = byCode && error ? waitSeconds(error) : null;
    const wait = left != null && left <= RESEND_SECONDS ? left : null;
    if (error && wait == null) {
      setResend({ busy: false, sentTo: null });
      setProblem({ field: 'form', text: byCode ? resendProblem(error) : plainError(error), unconfirmed: true, byCode });
    } else if (byCode) {
      setResend({ busy: false, sentTo: null });
      setCode({ to, mode: byCode, at: Date.now() - (wait == null ? 0 : (RESEND_SECONDS - wait) * 1000) });
    } else {
      setResend({ busy: false, sentTo: to });
    }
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
      intro="Sign in to your Voltrix Coach account."
      footer={
        <>
          {resend.sentTo ? (
            <Notice tone="success">
              {`We sent a new link to ${resend.sentTo}. Open it to confirm your account, then sign in.`}
            </Notice>
          ) : problem?.field === 'form' ? (
            <Notice
              tone="danger"
              action={
                problem.unconfirmed
                  ? {
                      label: problem.byCode ? 'Send a code' : 'Send it again',
                      onPress: sendLinkAgain,
                      loading: resend.busy,
                      testID: 'resend-link',
                    }
                  : undefined
              }>
              {problem.text}
            </Notice>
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
          if (problem?.field === 'email' || problem?.unconfirmed) setProblem(null);
          setResend({ busy: false, sentTo: null });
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
