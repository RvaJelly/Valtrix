import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, type TextInput } from 'react-native';

import { TermsGate } from '@/components/legal/terms-gate';
import { TermsAcceptedLine } from '@/components/legal/terms-notes';
import { AuthPage } from '@/components/auth-page';
import { EmailCodePage, RESEND_SECONDS, sentTo, waitSeconds } from '@/components/email-code';
import { Button, ErrorText, TextField, TextLink } from '@/components/ui';
import { accountLocale, t } from '@/i18n';
import { cantMakeAccount } from '@/lib/access';
import { useAccountStatus, withContact } from '@/lib/account-status';
import { MIN_PASSWORD } from '@/lib/auth';
import { deviceHashes } from '@/lib/device';
import { currentEmailMode, emailModeOf, sendsLink, type EmailMode } from '@/lib/email-mode';
import { CANT_MAKE_ACCOUNT, plainError } from '@/lib/errors';
import { emailRedirect } from '@/lib/links';
import { supabase } from '@/lib/supabase';
import { SIGN_UP_TICKS_MS, termsPayload, useTerms, type TermsPayload } from '@/lib/terms';

// iPhone's Mail opens on its inbox with message://. "mailto:" would start a blank new email instead,
// and Android and the web have no link to an inbox, so there "Send it again" is the main button.
const MAIL_INBOX = Platform.OS === 'ios' ? 'message://' : null;

type Where = 'name' | 'email' | 'password' | 'form';
type Problem = { field: Where; text: string } | null;

export default function SignUp() {
  const terms = useTerms();
  const status = useAccountStatus();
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
  // The email already has a Voltrix account (Coach or the client app): Supabase sends nothing then.
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resend, setResend] = useState({ busy: false, done: false, error: null as string | null });
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  async function signUp() {
    setProblem(null);
    if (!fullName.trim()) return setProblem({ field: 'name', text: t('coach.start.signUp.name.enter') });
    if (!email.trim()) return setProblem({ field: 'email', text: t('coach.start.signUp.email.enter') });
    if (password.length < MIN_PASSWORD) {
      return setProblem({ field: 'password', text: t('coach.start.auth.password.short', { min: MIN_PASSWORD }) });
    }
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
      // The database reads `device` and takes it out before the account is saved; handle_new_user sees
      // full_name and terms as before. With codes only, the email has no link to come back to. `locale`, the app
      // language, becomes the account's (design-worldwide §2.5).
      options: {
        data: { full_name: fullName.trim(), terms: accepted, device, locale: accountLocale() },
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
      // Refused by the database as it made the account, by the refusal's key: how to reach Voltrix goes with it.
      setProblem({
        field: 'form',
        text: cantMakeAccount(error) ? withContact(CANT_MAKE_ACCOUNT, status.contact) : plainError(error),
      });
      return;
    }
    if (data.user && data.user.identities?.length === 0) {
      // Supabase answers like a new sign-up but sends no email when the address is taken. The Terms ticked here
      // are for a new account only, so nothing is remembered for the existing one.
      setExisting(true);
      return;
    }
    if (data.user?.identities?.length) terms.rememberSignUp(data.user.id, accepted);
    if (!data.session) {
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
        back={{ label: t('coach.start.auth.differentEmail'), onPress: () => setCode(null) }}
      />
    );
  }

  if (existing) {
    return (
      <AuthPage
        title={t('coach.start.signUp.existing.title')}
        icon="key-outline"
        intro={t('coach.start.signUp.existing.intro', { email: email.trim() })}
        footer={
          <>
            <Button title={t('shared.account.signIn')} onPress={() => router.replace('/sign-in')} />
            <Button
              title={t('coach.start.auth.forgot')}
              variant="secondary"
              onPress={() => router.push('/forgot-password')}
            />
            <TextLink label={t('coach.start.signUp.existing.another')} onPress={() => setExisting(false)} />
          </>
        }
      />
    );
  }

  if (checkEmail) {
    return (
      <AuthPage
        title={t('coach.start.auth.checkEmail')}
        icon="mail-outline"
        intro={t('coach.start.signUp.checkEmail.intro', { email: email.trim() })}
        footer={
          <>
            <ErrorText>{resend.error}</ErrorText>
            {MAIL_INBOX ? (
              <Button
                title={t('coach.start.signUp.checkEmail.openMail')}
                icon="mail-outline"
                onPress={() => Linking.openURL(MAIL_INBOX).catch(() => {})}
              />
            ) : null}
            <Button
              title={t(resend.done ? 'coach.start.signUp.checkEmail.sentAgain' : 'coach.start.signUp.checkEmail.sendAgain')}
              icon={resend.done ? 'checkmark' : 'refresh-outline'}
              variant={MAIL_INBOX ? 'secondary' : 'primary'}
              onPress={sendAgain}
              loading={resend.busy}
              disabled={resend.done}
            />
            <TextLink
              lead={t('coach.start.signUp.checkEmail.confirmed.lead')}
              label={t('coach.start.signUp.checkEmail.confirmed.link')}
              onPress={() => router.replace('/sign-in')}
            />
          </>
        }
      />
    );
  }

  // First the Terms, then the form: whoever signs up accepts for themselves, here and now.
  if (!ticks) {
    return (
      <TermsGate
        underHeader
        notice={tickAgain ? t('coach.start.signUp.tickAgain', { minutes: SIGN_UP_TICKS_MS / 60_000 }) : undefined}
        onAccept={() => {
          const at = new Date();
          setTicks({ at: at.getTime(), payload: termsPayload(terms.app, at) });
        }}
      />
    );
  }

  const errorFor = (field: Where) => (problem?.field === field ? problem.text : undefined);
  const clear = (field: Where) => {
    if (problem?.field === field || problem?.field === 'form') setProblem(null);
  };
  return (
    <AuthPage
      title={t('coach.start.signUp.title')}
      intro={t('coach.start.signUp.intro')}
      footer={
        <>
          <Button title={t('coach.start.signUp.button')} onPress={signUp} loading={busy} />
          <TextLink
            lead={t('coach.start.signUp.haveAccount.lead')}
            label={t('coach.start.signUp.haveAccount.link')}
            onPress={() => router.replace('/sign-in')}
          />
        </>
      }>
      <TextField
        label={t('coach.start.signUp.name.label')}
        value={fullName}
        onChangeText={(text) => {
          setFullName(text);
          clear('name');
        }}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder={t('coach.start.signUp.name.placeholder')}
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
        error={errorFor('name')}
      />
      <TextField
        ref={emailRef}
        label={t('coach.start.auth.email.label')}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          clear('email');
        }}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder={t('coach.start.auth.email.placeholder')}
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={errorFor('email')}
      />
      <TextField
        password
        ref={passwordRef}
        label={t('coach.start.auth.password.label')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          clear('password');
        }}
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder={t('coach.start.auth.password.placeholder', { min: MIN_PASSWORD })}
        enterKeyHint="go"
        onSubmitEditing={signUp}
        error={errorFor('password')}
      />
      <TermsAcceptedLine version={ticks.payload.version} />
      <ErrorText>{errorFor('form') ?? null}</ErrorText>
    </AuthPage>
  );
}
