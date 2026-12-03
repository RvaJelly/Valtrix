import { router } from 'expo-router';
import { useState } from 'react';

import { TermsGate } from '@/components/legal/terms-gate';
import { TermsAcceptedLine } from '@/components/legal/terms-notes';
import { AuthPage, CheckEmailActions } from '@/components/auth-page';
import { EmailCodePage, RESEND_SECONDS, sentTo, waitSeconds } from '@/components/email-code';
import { Button, ErrorText, Text, TextField, TextLink } from '@/components/ui';
import { accountLocale } from '@/i18n';
import { useAccountStatus, withContact } from '@/lib/account-status';
import { deviceHashes } from '@/lib/device';
import { currentEmailMode, emailModeOf, sendsLink, type EmailMode } from '@/lib/email-mode';
import { CANT_MAKE_ACCOUNT, plainError } from '@/lib/errors';
import { Spacing } from '@/constants/theme';
import { emailRedirect } from '@/lib/links';
import { usePendingInvite } from '@/lib/pending-invite';
import { supabase } from '@/lib/supabase';
import { SIGN_UP_TICKS_MS, termsPayload, useTerms, type TermsPayload } from '@/lib/terms';

type Field = 'name' | 'email' | 'password' | 'form';
type Problem = { field: Field; text: string } | null;

export default function SignUp() {
  const terms = useTerms();
  const status = useAccountStatus();
  // An invite that came with a link (or was pasted on Welcome) waits on this phone and opens on Home once the
  // account is ready.
  const { invite } = usePendingInvite();
  // The Terms ticked on this screen: for this sign-up only, kept in memory, and good for 15 minutes.
  const [ticks, setTicks] = useState<{ at: number; payload: TermsPayload } | null>(null);
  const [tickAgain, setTickAgain] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Problem>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  // Email mode 'both' or 'code' (lib/email-mode.ts): the code went out at `at`, and this page asks for it.
  const [code, setCode] = useState<{ mode: EmailMode; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState<{ busy: boolean; done: boolean; error: string | null }>({
    busy: false,
    done: false,
    error: null,
  });

  async function signUp() {
    setProblem(null);
    if (!fullName.trim()) return setProblem({ field: 'name', text: 'Enter your name.' });
    if (!email.trim()) return setProblem({ field: 'email', text: 'Enter your email.' });
    if (password.length < 8) return setProblem({ field: 'password', text: 'Use at least 8 characters.' });
    // The Terms ticked on this screen go with the sign-up, and the database records them as it makes the
    // account (handle_new_user). Ticks older than 15 minutes are asked for again.
    if (!ticks || Date.now() - ticks.at > SIGN_UP_TICKS_MS) {
      setTicks(null);
      setTickAgain(true);
      return;
    }
    const accepted = ticks.payload;
    setBusy(true);
    // Whether the email carries a link or a code, asked while the phone is checked.
    const asking = currentEmailMode(emailModeOf(status.service));
    // This phone, hashed on it (lib/device.ts): a phone Voltrix has blocked can't make a new account. The
    // answer never says which detail matched.
    const device = await deviceHashes();
    const check = await supabase.rpc('signup_check', { p_install: device.install, p_hardware: device.hardware });
    if (check.data === 'blocked') {
      setBusy(false);
      setProblem({ field: 'form', text: withContact(CANT_MAKE_ACCOUNT, status.contact) });
      return;
    }
    const mode = await asking;
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // The database reads `device` and takes it out before the account is saved; handle_new_user sees
        // full_name, role and terms as before. With codes only, the email has no link to come back to. `locale`,
        // the app language, becomes the account's (design-worldwide §2.5).
        data: { full_name: fullName.trim(), role: 'client', terms: accepted, device, locale: accountLocale() },
        ...(sendsLink(mode) ? { emailRedirectTo: emailRedirect() } : null),
      },
    });
    setBusy(false);
    // Signing up again within a minute of the last code (after "Use a different email"): that code still works.
    const left = error && mode !== 'link' ? waitSeconds(error) : null;
    if (left != null && left <= RESEND_SECONDS) {
      setCode({ mode, at: Date.now() - (RESEND_SECONDS - left) * 1000 });
      return;
    }
    if (error) {
      const text = plainError(error);
      setProblem({ field: 'form', text: text === CANT_MAKE_ACCOUNT ? withContact(text, status.contact) : text });
      return;
    }
    if (data.user?.identities?.length) terms.rememberSignUp(data.user.id, accepted);
    if (data.user && !data.user.identities?.length) {
      // Supabase answers this way when the email already has an account, for example a trainer's.
      setProblem({
        field: 'email',
        text: 'This email already has a Voltrix account. Sign in with it instead, including a Voltrix Coach login.',
      });
    } else if (!data.session) {
      // Email confirmation is switched on for this project: a link to open, or a code to enter here.
      if (mode === 'link') setCheckEmail(true);
      else setCode({ mode, at: Date.now() });
    }
  }

  async function sendAgain() {
    setResend({ busy: true, done: false, error: null });
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: emailRedirect() },
    });
    setResend({ busy: false, done: !error, error: error ? plainError(error) : null });
  }

  // The 8-digit code: once it checks out the account is confirmed and signed in, and the app moves on by itself.
  if (code) {
    const to = email.trim();
    return (
      <EmailCodePage
        intro={sentTo(to)}
        mode={code.mode}
        sentAt={code.at}
        verify={async (token) => (await supabase.auth.verifyOtp({ email: to, token, type: 'email' })).error}
        resend={async () =>
          (
            await supabase.auth.resend({
              type: 'signup',
              email: to,
              options: sendsLink(code.mode) ? { emailRedirectTo: emailRedirect() } : undefined,
            })
          ).error
        }
        back={{ label: 'Use a different email', onPress: () => setCode(null) }}
      />
    );
  }

  if (checkEmail) {
    return (
      <AuthPage
        title="Check your email"
        icon="mail-outline"
        intro={`We sent a link to ${email.trim()}. Open it to confirm your account, then sign in.`}
        footer={
          <CheckEmailActions onResend={sendAgain} resending={resend.busy} resent={resend.done} error={resend.error}>
            <TextLink lead="Confirmed it?" label={'Sign\u00A0in'} onPress={() => router.replace('/sign-in')} />
          </CheckEmailActions>
        }
      />
    );
  }

  // First the Terms, then the form: whoever signs up accepts for themselves, here and now.
  if (!ticks) {
    return (
      <TermsGate
        underHeader
        notice={tickAgain ? 'It’s been more than 15 minutes, so please tick the boxes again.' : undefined}
        onAccept={() => {
          const at = new Date();
          setTicks({ at: at.getTime(), payload: termsPayload(terms.app, at) });
        }}
      />
    );
  }

  const errorFor = (field: Field) => (problem?.field === field ? problem.text : undefined);
  return (
    <AuthPage
      title="Create your account"
      intro={
        // With a trainer's invite waiting, the code connects them, so any email does.
        invite ? (
          <Text variant="callout" tone="secondary" testID="sign-up-invite-note">
            Your trainer’s invite is ready. Sign up with any email, and it opens on Home.
          </Text>
        ) : (
          'Use the email your personal trainer has for you, so we can connect you to them.'
        )
      }
      footer={
        <>
          <Button title="Create account" onPress={signUp} loading={busy} />
          <TextLink lead="Already have an account?" label={'Sign\u00A0in'} onPress={() => router.replace('/sign-in')} />
        </>
      }>
      <TextField
        label="Your name"
        value={fullName}
        onChangeText={setFullName}
        autoComplete="name"
        textContentType="name"
        placeholder="First and last name"
        error={errorFor('name')}
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@example.com"
        error={errorFor('email')}
      />
      {/* People a trainer reached on WhatsApp have no email on the trainer's side: any email works. */}
      {invite ? null : (
        <Text variant="footnote" tone="secondary" style={{ marginTop: -Spacing.two }} testID="sign-up-invite-note">
          Got an invite code from your trainer? Sign up with any email, then enter the code on Home.
        </Text>
      )}
      <TextField
        password
        label="Password"
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder="At least 8 characters"
        onSubmitEditing={signUp}
        error={errorFor('password')}
      />
      <TermsAcceptedLine version={ticks.payload.version} />
      <ErrorText>{errorFor('form')}</ErrorText>
    </AuthPage>
  );
}
