import { useState } from 'react';
import { View } from 'react-native';

import {
  CODE_MINUTES,
  EmailCodeField,
  RESEND_SECONDS,
  sentTo,
  useEmailCode,
  waitSeconds,
  type AuthProblem,
} from '@/components/email-code';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Group, IconTile, ListRow, Text, TextField, TextLink } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { useAccountStatus } from '@/lib/account-status';
import { useAuth } from '@/lib/auth';
import { emailModeOf, sendsLink, type EmailMode } from '@/lib/email-mode';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { emailRedirect } from '@/lib/links';
import { supabase } from '@/lib/supabase';

// Settings, Account and password: the email this account signs in with. With email codes on (Owner centre,
// Controls, Email mode 'both' or 'code'), it can be changed here: a code to the new address and, as Supabase asks
// with Secure email change, one to the current address too. With links (the default) the row stays as it was,
// with nothing to tap. Identical in both apps.

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Step = 'email' | 'new' | 'current';

export function EmailRow() {
  const { session } = useAuth();
  const status = useAccountStatus();
  const mode = emailModeOf(status.service);
  const [open, setOpen] = useState(false);
  // Each time the sheet opens it starts again from the new email.
  const [opened, setOpened] = useState(0);
  const current = session?.user.email ?? '';
  return (
    <>
      <Group>
        <ListRow
          title={t('shared.account.email.row')}
          subtitle={current || '–'}
          leading={<IconTile icon="mail-outline" />}
          onPress={
            mode === 'link' || !current
              ? undefined
              : () => {
                  setOpened((n) => n + 1);
                  setOpen(true);
                }
          }
          accessibilityHint={mode === 'link' || !current ? undefined : t('shared.account.email.hint')}
          testID="account-email"
          last
        />
      </Group>
      {mode === 'link' || !current ? null : (
        <ChangeEmailSheet key={opened} visible={open} onClose={() => setOpen(false)} current={current} mode={mode} />
      )}
    </>
  );
}

function ChangeEmailSheet({
  visible,
  onClose,
  current,
  mode,
}: {
  visible: boolean;
  onClose: () => void;
  current: string;
  mode: EmailMode;
}) {
  const toast = useToast();
  const [step, setStep] = useState<Step>('email');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // When the newest codes went out, and whether they replaced earlier ones (both addresses get new codes).
  const [sent, setSent] = useState({ at: 0, renewed: false });
  // Where "Use a different email" left off: the address the codes went to, and the code it was on.
  const [left, setLeft] = useState<{ to: string; step: Step } | null>(null);

  // Supabase sends the codes again for the same new address; earlier codes stop working.
  function request(to: string) {
    return supabase.auth.updateUser({ email: to }, sendsLink(mode) ? { emailRedirectTo: emailRedirect() } : undefined);
  }

  async function send() {
    const to = next.trim();
    setError(null);
    if (!to) return setError(t('shared.account.email.enter'));
    if (!LOOKS_LIKE_EMAIL.test(to)) return setError(t('errors.app.auth.emailInvalid'));
    if (to.toLowerCase() === current.toLowerCase()) return setError(t('shared.account.email.same'));
    setBusy(true);
    const { error } = await request(to);
    setBusy(false);
    if (error) {
      // The same address again within a minute: the codes sent then still work, so back to the one it was on.
      const wait = waitSeconds(error);
      if (wait != null && wait <= RESEND_SECONDS && left?.to.toLowerCase() === to.toLowerCase()) {
        setStep(left.step);
        return;
      }
      haptic.error();
      return setError(changeProblem(error));
    }
    setSent({ at: Date.now(), renewed: false });
    setStep('new');
  }

  async function resend(): Promise<AuthProblem> {
    const { error } = await request(next.trim());
    if (!error) {
      setSent({ at: Date.now(), renewed: true });
      setStep('new');
    }
    return error;
  }

  // The first code: done (one address to confirm), or the second one to come.
  async function verify(email: string, token: string): Promise<AuthProblem> {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email_change' });
    if (error) return error;
    if (data.session) {
      haptic.success();
      toast(t('shared.account.email.changed'));
      onClose();
    } else {
      setStep('current');
    }
    return null;
  }

  const to = next.trim();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={
        step === 'email'
          ? t('shared.account.email.title')
          : step === 'new'
            ? t('shared.account.email.titleNew')
            : t('shared.account.email.titleCurrent')
      }>
      {step === 'email' ? (
        <View style={{ gap: Spacing.three }}>
          <Text variant="callout" tone="secondary">
            {t('shared.account.email.intro', { current })}
          </Text>
          <TextField
            label={t('shared.account.email.label')}
            value={next}
            onChangeText={(text) => {
              setNext(text);
              setError(null);
            }}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder={t('shared.account.email.placeholder')}
            enterKeyHint="send"
            onSubmitEditing={send}
            error={error ?? undefined}
            testID="change-email-field"
          />
          <Button title={t('shared.account.email.send')} onPress={send} loading={busy} testID="change-email-send" />
        </View>
      ) : (
        <CodeStep
          key={`${step}-${sent.at}`}
          intro={
            step === 'new'
              ? sent.renewed
                ? t('shared.account.email.renewed', { to, minutes: CODE_MINUTES })
                : sentTo(to)
              : t('shared.account.email.current', { current })
          }
          mode={mode}
          sentAt={sent.at}
          renewed={sent.renewed}
          verify={(token) => verify(step === 'new' ? to : current, token)}
          resend={resend}
          onBack={() => {
            setLeft({ to, step });
            setStep('email');
          }}
        />
      )}
    </Sheet>
  );
}

function CodeStep({
  intro,
  mode,
  sentAt,
  renewed,
  verify,
  resend,
  onBack,
}: {
  intro: string;
  mode: EmailMode;
  sentAt: number;
  renewed: boolean;
  verify: (token: string) => Promise<AuthProblem>;
  resend: () => Promise<AuthProblem>;
  onBack: () => void;
}) {
  const entry = useEmailCode({ sentAt, renewed, verify, resend });
  return (
    <View style={{ gap: Spacing.three }}>
      <Text variant="callout" tone="secondary">
        {intro}
      </Text>
      <EmailCodeField entry={entry} mode={mode} testID="change-email-code" />
      <Button
        title={t('shared.account.code.confirm')}
        onPress={entry.submit}
        loading={entry.busy}
        testID="change-email-confirm"
      />
      <TextLink label={t('shared.account.email.other')} onPress={onBack} testID="change-email-back" />
    </View>
  );
}

// Words for a new address that can't be used.
function changeProblem(error: AuthProblem): string {
  const code = error && typeof error.code === 'string' ? error.code : '';
  const message = error && typeof error.message === 'string' ? error.message : '';
  if (code === 'email_exists' || /already been registered|already registered/i.test(message))
    return t('shared.account.email.taken');
  if (code === 'over_email_send_rate_limit' || /for security purposes|email rate limit/i.test(message))
    return t('shared.account.code.wait');
  return plainError(error);
}
