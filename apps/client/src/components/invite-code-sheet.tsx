import * as Clipboard from 'expo-clipboard';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { InviteAnswer, InviteDetails } from '@/components/invite-card';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, Card, ErrorText, Text, TextField, TextLink } from '@/components/ui';
import { Colors, Spacing, Tabular, themed } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { firstOf, personOf } from '@/lib/book-times';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { findCode, formatCode, isCode, normalizeCode } from '@/lib/invite-code';
import { askForPush } from '@/lib/push';
import { callRpc } from '@/lib/rpc';
import { type Invite } from '@/lib/trainers';

// The web can only read the clipboard where the browser offers it.
const CAN_PASTE =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function');

// How long an invite code lasts, and how many letters and numbers it has (lib/invite-code.ts).
const CODE_DAYS = 30;
const CODE_LENGTH = 8;
// The empty field shows the code's shape: four letters or numbers, a dash, four more.
// i18n-ignore: the shape of a code, the same in every language
const CODE_SHAPE = 'XXXX-XXXX';

const OLD_DATABASE: Key = 'client.trainers.code.oldDatabase';
const EMPTY_CLIPBOARD: Key = 'client.trainers.code.emptyClipboard';
const ALREADY: Key = 'client.trainers.code.already';

// invite_by_code answers one value: the invite, { already_connected: true }, or null when the code
// opens nothing.
type CodeAnswer = Invite | { already_connected: true } | null;

// For people a trainer reached on WhatsApp: they type (or paste) the 8-character code from the
// message, then see the trainer's invite with everything the trainer will see, and accept it or
// leave it for now. onJoined runs once they are connected, so the screen behind loads again.
//
// With `code` (from an invite link, or pasted on Home) the sheet opens with it filled in and checks it at
// once. Then "already connected" isn't an error: the sheet closes with a short note instead.
export function InviteCodeSheet({
  visible,
  code,
  onClose,
  onJoined,
}: {
  visible: boolean;
  code?: string | null;
  onClose: () => void;
  onJoined: () => void;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<Invite | null>(null);
  // Each opening starts afresh: empty, or with the code it was opened with (kept while the sheet slides away).
  const openedFor = visible ? (code ?? '') : null;
  const [shownFor, setShownFor] = useState<string | null>(null);
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  if (openedFor !== shownFor) {
    setShownFor(openedFor);
    if (openedFor !== null) {
      setOpenedWith(openedFor || null);
      setText(formatCode(openedFor));
      setError(null);
      setBusy(false);
      setInvite(null);
    }
  }
  // An answer that comes after the sheet closed, or after a newer try, is dropped.
  const asked = useRef(0);
  const ready = isCode(text);

  function close() {
    asked.current += 1;
    onClose();
  }

  function fail(sentence: string) {
    setError(sentence);
    haptic.warning();
  }

  function edit(next: string) {
    // A whole message pasted into the field keeps just its code.
    const found = next.length > 9 ? findCode(next) : null;
    setText(formatCode(found ?? next));
    setError(null);
  }

  async function paste() {
    const copied = await Clipboard.getStringAsync().catch(() => '');
    const found = findCode(copied ?? '');
    if (found) edit(found);
    else setError(t(EMPTY_CLIPBOARD));
  }

  function next() {
    if (ready && !busy) check(text, false);
  }

  // `opened`: the code the sheet was opened with, checked without a tap.
  async function check(value: string, opened: boolean) {
    const mine = ++asked.current;
    setBusy(true);
    setError(null);
    try {
      const answer = await callRpc<CodeAnswer>('invite_by_code', { p_code: normalizeCode(value) });
      if (mine !== asked.current) return;
      const found = answer.data;
      if (answer.missing) fail(t(OLD_DATABASE));
      else if (!found) fail(t('client.trainers.code.noMatch', { days: CODE_DAYS }));
      else if ('already_connected' in found && opened) {
        close();
        toast(t(ALREADY));
        return;
      } else if ('already_connected' in found) fail(t(ALREADY));
      else setInvite(found);
    } catch (e) {
      // The database's own sentences: "Confirm your email first…", "Too many tries…".
      if (mine === asked.current) fail(plainError(e));
    }
    if (mine === asked.current) setBusy(false);
  }

  const checkOpened = useEffectEvent((value: string) => {
    if (isCode(value)) check(value, true);
  });
  useEffect(() => {
    if (visible && code) checkOpened(code);
  }, [visible, code]);

  function answered(joined: boolean) {
    const first = invite ? firstOf(invite, '') : null;
    close();
    if (joined && first != null) toast(t('client.trainers.code.connected', { person: personOf(first), name: first }));
    onJoined();
    if (joined) askForPush('joined');
  }

  // The trainer's invite: the details scroll, and Accept and Not now stay pinned under them.
  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={invite ? t('client.trainers.code.inviteTitle') : t('client.trainers.code.title')}
      footer={
        invite ? (
          <InviteAnswer invite={invite} code={normalizeCode(text)} onAnswered={answered} onNotNow={close} pinned />
        ) : undefined
      }>
      {invite ? (
        <Card style={styles.invite}>
          <InviteDetails invite={invite} code={normalizeCode(text)} />
        </Card>
      ) : (
        <>
          <Text variant="callout" tone="secondary">
            {openedWith
              ? t('client.trainers.code.fromInvite')
              : t('client.trainers.code.where', { count: CODE_LENGTH })}
          </Text>
          <View style={{ gap: Spacing.two }}>
            <View style={styles.fieldRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={t('client.trainers.code.label')}
                  value={text}
                  onChangeText={edit}
                  placeholder={CODE_SHAPE}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
                  returnKeyType="go"
                  onSubmitEditing={next}
                  testID="code-input"
                  style={[Tabular, styles.code, error ? { borderColor: Colors.danger } : null]}
                />
              </View>
              {CAN_PASTE ? (
                <View style={styles.paste} testID="code-paste">
                  <TextLink label={t('client.trainers.code.paste')} onPress={paste} />
                </View>
              ) : null}
            </View>
            <ErrorText testID="code-error">{error}</ErrorText>
          </View>
          <Button
            title={t('client.trainers.code.continue')}
            onPress={next}
            loading={busy}
            disabled={!ready}
            testID="code-continue"
            style={{ marginTop: Spacing.one }}
          />
        </>
      )}
    </Sheet>
  );
}

const styles = themed(() => ({
  // As the invite card on Home.
  invite: {
    gap: Spacing.tight,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  // The link sits beside the box, centred on it.
  paste: {
    minHeight: 52,
    justifyContent: 'center',
  },
  code: {
    letterSpacing: 1,
  },
}));
