import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, TextInput, View } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { LtrOnly } from '@/components/dir';
import { Button, ErrorText, Text, TextLink } from '@/components/ui';
import { Colors, fontOf, Radius, Spacing, Tabular, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import type { EmailMode } from '@/lib/email-mode';
import { plainError } from '@/lib/errors';
import { minutesSeconds } from '@/lib/format';
import { haptic } from '@/lib/haptics';

// The 8-digit code from an email (design-reach §4.3): sign-up, a new password and a new email address. One
// field the phone can fill from the email (iPhone and Android offer the code above the keyboard; the web's
// one-time-code autofill), drawn as two groups of four boxes, always left to right. Pasting a whole email keeps
// its first run of 8 digits. It checks the code on the eighth digit; a new code can be asked for once a minute.
// Identical in both apps.

export const CODE_DIGITS = 8;
export const RESEND_SECONDS = 60;
export const CODE_MINUTES = 10;

const WRONG_AFTER_NEW: Key = 'shared.account.code.wrongAfterNew';
const EXPIRED: Key = 'shared.account.code.expired';
const TOO_MANY: Key = 'shared.account.code.tooMany';
const WAIT: Key = 'shared.account.code.wait';
const EMPTY_CLIPBOARD: Key = 'shared.account.code.emptyClipboard';
const NEW_CODE: Key = 'shared.account.code.newCode';

// The web can only read the clipboard where the browser offers it.
const CAN_PASTE =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function');
// iPhone's Mail opens on its inbox with message://; Android and the web have no link to an inbox.
const MAIL_INBOX = Platform.OS === 'ios' ? 'message://' : null;

// The code in what was typed or pasted: the first run of exactly 8 digits ("Your code: 12345678"), else
// "1234 5678" written in two groups, else the digits typed so far (at most 8).
export function codeFrom(text: string): string {
  const whole = /(^|\D)(\d{8})(?!\d)/.exec(text);
  if (whole) return whole[2];
  const split = /(^|\D)(\d{4})[  -](\d{4})(?!\d)/.exec(text);
  if (split) return split[2] + split[3];
  return text.replace(/\D/g, '').slice(0, CODE_DIGITS);
}

// What Supabase's sign-in service answers when something didn't work (or null when it did).
export type AuthProblem = { code?: unknown; status?: unknown; message?: unknown } | null | undefined;

const codeOf = (e: AuthProblem) => (e && typeof e.code === 'string' ? e.code : '');
const messageOf = (e: AuthProblem) => (e && typeof e.message === 'string' ? e.message : '');
const tooMany = (e: AuthProblem) => codeOf(e) === 'over_request_rate_limit' || (!!e && e.status === 429);

// "For security purposes, you can only request this after 42 seconds.": how long to wait before the next code.
export function waitSeconds(error: AuthProblem): number | null {
  const match = /after (\d+) seconds?/i.exec(messageOf(error));
  return match ? Number(match[1]) : null;
}

// The words for a code that didn't work. Supabase answers the same for a wrong code and an old one, so a code
// asked for more than 10 minutes ago has expired and anything sooner doesn't match.
export function codeProblem(error: AuthProblem, sentAt: number, renewed: boolean, now = Date.now()): string {
  if (codeOf(error) === 'otp_expired' || /token has expired or is invalid/i.test(messageOf(error))) {
    if (now - sentAt >= CODE_MINUTES * 60_000) return t(EXPIRED);
    return renewed ? t(WRONG_AFTER_NEW) : t('shared.account.code.wrong', { digits: CODE_DIGITS });
  }
  if (tooMany(error)) return t(TOO_MANY);
  return plainError(error);
}

// The words for a new code that couldn't be sent.
export function resendProblem(error: AuthProblem): string {
  if (
    codeOf(error) === 'over_email_send_rate_limit' ||
    /for security purposes|email rate limit/i.test(messageOf(error))
  )
    return t(WAIT);
  if (tooMany(error)) return t(TOO_MANY);
  return plainError(error);
}

const failed = (e: unknown): AuthProblem => (e && typeof e === 'object' ? (e as AuthProblem) : { message: String(e) });

// The code being typed, checked and asked for again. `verify` and `resend` answer the problem, or null when it
// worked. `sentAt` is when the newest email went out; a later value (a new email sent from outside) starts over.
// `renewed`: that email replaced an earlier one, so a code from the one before doesn't match.
export function useEmailCode({
  sentAt,
  renewed = false,
  verify,
  resend,
}: {
  sentAt: number;
  renewed?: boolean;
  verify: (code: string) => Promise<AuthProblem>;
  resend: () => Promise<AuthProblem>;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [sent, setSent] = useState({ from: sentAt, at: sentAt, renewed, waitUntil: sentAt + RESEND_SECONDS * 1000 });
  // Now, for the countdown: the newest email may have gone out a little while ago (asked for again within the minute).
  const [now, setNow] = useState(() => Date.now());
  if (sent.from !== sentAt) {
    setSent({ from: sentAt, at: sentAt, renewed, waitUntil: sentAt + RESEND_SECONDS * 1000 });
    setNow(sentAt);
    setCode('');
    setError(null);
    setNotice(null);
  }
  const checking = useRef(false);
  // One new code at a time, even with two quick taps before the page has redrawn.
  const asking = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // The countdown to "Send a new code", once a second until it runs out.
  const waitUntil = sent.waitUntil;
  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= waitUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [waitUntil]);

  async function check(value: string) {
    if (checking.current) return;
    if (value.length < CODE_DIGITS) {
      haptic.error();
      setError(t('shared.account.code.short', { digits: CODE_DIGITS }));
      return;
    }
    checking.current = true;
    setBusy(true);
    setError(null);
    const problem = await verify(value).catch(failed);
    checking.current = false;
    if (!mounted.current) return;
    setBusy(false);
    if (problem) {
      haptic.error();
      setError(codeProblem(problem, sent.at, sent.renewed));
    }
  }

  function type(text: string) {
    let next = codeFrom(text);
    // A digit typed after all eight (a code that didn't match) starts a new code.
    const digits = text.replace(/\D/g, '');
    if (code.length === CODE_DIGITS && digits.length === CODE_DIGITS + 1 && digits.startsWith(code)) {
      next = digits.slice(CODE_DIGITS);
    }
    if (next === code) return;
    setCode(next);
    setError(null);
    if (next.length === CODE_DIGITS) void check(next);
  }

  async function paste() {
    const copied = await Clipboard.getStringAsync().catch(() => '');
    const found = codeFrom(copied ?? '');
    if (found.length === CODE_DIGITS) {
      setCode(found);
      setError(null);
      void check(found);
    } else {
      haptic.error();
      setError(t(EMPTY_CLIPBOARD));
    }
  }

  async function sendAgain() {
    if (asking.current || resending || busy || now < sent.waitUntil) return;
    asking.current = true;
    setResending(true);
    setError(null);
    setNotice(null);
    const problem = await resend().catch(failed);
    asking.current = false;
    if (!mounted.current) return;
    setResending(false);
    const at = Date.now();
    setNow(at);
    if (!problem) {
      haptic.success();
      setSent((s) => ({ ...s, at, renewed: true, waitUntil: at + RESEND_SECONDS * 1000 }));
      setCode('');
      setNotice(t(NEW_CODE));
      return;
    }
    haptic.error();
    const wait = waitSeconds(problem);
    if (wait) setSent((s) => ({ ...s, waitUntil: at + wait * 1000 }));
    setError(resendProblem(problem));
  }

  return {
    code,
    type,
    paste,
    submit: () => check(code),
    sendAgain,
    error,
    notice,
    busy,
    resending,
    secondsLeft: Math.max(0, Math.ceil((sent.waitUntil - now) / 1000)),
  };
}

export type EmailCodeEntry = ReturnType<typeof useEmailCode>;

// The field and what goes under it: Paste, the countdown or "Send a new code", the mail app on an iPhone, and in
// mode 'both' a word for people whose email still carries a link.
export function EmailCodeField({
  entry,
  mode,
  autoFocus = true,
  testID = 'email-code',
}: {
  entry: EmailCodeEntry;
  mode: EmailMode;
  autoFocus?: boolean;
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);
  const next = Math.min(entry.code.length, CODE_DIGITS - 1);
  const border = (i: number) =>
    entry.error ? Colors.danger : focused && i === next && !entry.busy ? Colors.text : 'transparent';

  return (
    <View style={{ gap: Spacing.tight }}>
      <View style={{ gap: Spacing.two }}>
        <Text variant="footnote" tone="secondary" style={{ ...fontOf('textMedium') }}>
          {t('shared.account.code.label', { digits: CODE_DIGITS })}
        </Text>
        <View style={styles.field}>
          <LtrOnly
            style={styles.boxes}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden>
            {[0, 1].map((group) => (
              <View key={group} style={styles.group}>
                {[0, 1, 2, 3].map((j) => {
                  const i = group * 4 + j;
                  return (
                    <View key={i} style={[styles.box, { borderColor: border(i) }]}>
                      <Text style={styles.digit} maxFontSizeMultiplier={1.4}>
                        {entry.code[i] ?? ''}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </LtrOnly>
          <TextInput
            value={entry.code}
            onChangeText={entry.type}
            onSubmitEditing={entry.submit}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            keyboardType="number-pad"
            inputMode="numeric"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            autoFocus={autoFocus}
            enterKeyHint="go"
            caretHidden
            selectionColor="transparent"
            readOnly={entry.busy}
            accessibilityLabel={t('shared.account.code.spoken', { digits: CODE_DIGITS })}
            style={styles.input}
            testID={testID}
          />
        </View>
      </View>
      <ErrorText testID={`${testID}-error`}>{entry.error}</ErrorText>
      {entry.notice && !entry.error ? (
        <Text variant="footnote" tone="success" testID={`${testID}-notice`}>
          {entry.notice}
        </Text>
      ) : null}
      <View style={styles.row}>
        {entry.resending ? (
          <View style={styles.rowSlot}>
            <Text variant="footnote" tone="secondary">
              {t('shared.account.code.sending')}
            </Text>
          </View>
        ) : entry.secondsLeft > 0 ? (
          <View style={styles.rowSlot}>
            <Text variant="footnote" tone="secondary" style={Tabular} testID={`${testID}-wait`}>
              {t('shared.account.code.askAgainIn', { time: minutesSeconds(entry.secondsLeft) })}
            </Text>
          </View>
        ) : (
          <View style={styles.linkStart}>
            <TextLink label={t('shared.account.code.resend')} onPress={entry.sendAgain} testID={`${testID}-resend`} />
          </View>
        )}
        {CAN_PASTE ? (
          <View style={styles.linkEnd}>
            <TextLink label={t('shared.account.code.paste')} onPress={entry.paste} testID={`${testID}-paste`} />
          </View>
        ) : null}
      </View>
      {MAIL_INBOX ? (
        <View style={styles.linkStart}>
          <TextLink label={t('shared.account.code.openMail')} onPress={() => Linking.openURL(MAIL_INBOX).catch(() => {})} />
        </View>
      ) : null}
      {mode === 'both' ? (
        <Text variant="footnote" tone="secondary" testID={`${testID}-link-note`}>
          {t('shared.account.code.linkNote')}
        </Text>
      ) : null}
    </View>
  );
}

// A signed-out page for the code: sign-up, a new password, or confirming an email at sign-in. `back` returns to
// the page before (a different email, or sign-in).
export function EmailCodePage({
  intro,
  mode,
  sentAt,
  verify,
  resend,
  back,
}: {
  intro: string;
  mode: EmailMode;
  sentAt: number;
  verify: (code: string) => Promise<AuthProblem>;
  resend: () => Promise<AuthProblem>;
  back: { label: string; onPress: () => void };
}) {
  const entry = useEmailCode({ sentAt, verify, resend });
  return (
    <AuthPage
      title={t('shared.account.code.title')}
      icon="mail-outline"
      intro={intro}
      footer={
        <>
          <Button title={t('shared.account.code.confirm')} onPress={entry.submit} loading={entry.busy} testID="email-code-confirm" />
          <TextLink label={back.label} onPress={back.onPress} testID="email-code-back" />
        </>
      }>
      <EmailCodeField entry={entry} mode={mode} />
    </AuthPage>
  );
}

// "We sent an 8-digit code to you@example.com. It works for 10 minutes."
export const sentTo = (email: string) =>
  t('shared.account.code.sentTo', { digits: CODE_DIGITS, email, minutes: CODE_MINUTES });

const styles = themed(() => ({
  field: {
    position: 'relative',
  },
  // Two groups of four, left to right in every language (in an LtrOnly).
  boxes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.tight,
  },
  group: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  box: {
    flex: 1,
    height: 56,
    maxWidth: 52,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  digit: {
    ...fontOf('textSemi'),
    fontSize: 22,
    lineHeight: 28,
    color: Colors.text,
    ...Tabular,
  },
  // The real field lies over the boxes, unseen: it takes the typing, the paste menu and the phone's autofill.
  input: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    bottom: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 16,
    textAlign: 'center',
    ...(Platform.OS === 'web' ? { outlineWidth: 0, caretColor: 'transparent' } : null),
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.three,
  },
  rowSlot: {
    minHeight: 44,
    justifyContent: 'center',
  },
  // A link's words line up with the field's edge; its tap area runs past it.
  linkStart: {
    marginStart: -Spacing.two,
  },
  linkEnd: {
    marginEnd: -Spacing.two,
    marginStart: 'auto',
  },
}));
