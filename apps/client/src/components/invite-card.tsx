import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Card, ErrorText, Text } from '@/components/ui';
import { Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useChat } from '@/lib/chat-live';
import { confirm, notice } from '@/lib/confirm';
import { firstOf, personOf } from '@/lib/book-times';
import { plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { askForPush } from '@/lib/push';
import { refreshReminders } from '@/lib/reminders';
import { callRpc } from '@/lib/rpc';
import { acceptInvite, declineInvite, trainerTitle, type Invite } from '@/lib/trainers';

// "Ryan (Iron Forge) wants to be your trainer", with Accept and Decline. Nothing of the
// client's reaches the trainer until they accept, and the card says everything the trainer
// will then see. onAnswered loads the screen again; `joined` is true when they are now linked.
//
// With `code` (an invite code typed in the code sheet) the card says who the trainer invited
// ("Invited as Lebo"), so a code meant for someone else is noticed before anything is shared, and
// "Not now" takes Decline's place: nothing is sent, and the code still works later.
//
// The card is InviteDetails and InviteAnswer together. The code sheet shows them apart: the details in a card
// that scrolls, and the answer pinned under it, so Accept is always in reach, however large the text.
type InviteProps = {
  invite: Invite;
  onAnswered: (joined: boolean) => void;
  code?: string;
  onNotNow?: () => void;
};

export function InviteCard(props: InviteProps) {
  return (
    <Card style={styles.card}>
      <InviteDetails invite={props.invite} code={props.code} />
      <InviteAnswer {...props} />
    </Card>
  );
}

// Who is asking, and everything they will see once accepted.
export function InviteDetails({ invite, code }: { invite: Invite; code?: string }) {
  // Standing alone, "Your trainer" for a trainer with no name; in sentences their name, or '' with person unknown.
  const name = trainerTitle(invite);
  const full = invite.trainer_name || invite.business_name || '';
  const firstName = firstOf(invite, '');
  const business = invite.trainer_name && invite.business_name ? invite.business_name : null;
  const invitedAs = code ? invite.client_first_name?.trim() || null : null;
  return (
    <>
      <View
        style={{ gap: Spacing.tight }}
        accessible
        accessibilityLabel={t('client.trainers.invite.spoken', {
          person: personOf(full),
          name: full,
          business: business ? 'yes' : 'no',
          businessName: business ?? '',
          invited: invitedAs ? 'yes' : 'no',
          invitedAs: invitedAs ?? '',
        })}>
        <Text variant="label" tone="secondary">
          {t('client.trainers.invite.label')}
        </Text>
        <View style={styles.top}>
          <Avatar url={invite.trainer_avatar} name={full || null} size={48} />
          <View style={{ flex: 1 }}>
            <Text variant="headline">{name}</Text>
            {business ? (
              <Text variant="footnote" tone="secondary">
                {business}
              </Text>
            ) : null}
            {invitedAs ? (
              <Text variant="footnote" tone="secondary" testID="invite-invited-as">
                {t('client.trainers.invite.invitedAs', { name: invitedAs })}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <Text variant="callout" tone="secondary">
        {t('client.trainers.invite.shares', { person: personOf(firstName), name: firstName })}
      </Text>
    </>
  );
}

// Accept, and Decline (or Not now, with a code), with what went wrong under them. `pinned`: in a sheet's footer.
export function InviteAnswer({ invite, onAnswered, code, onNotNow, pinned }: InviteProps & { pinned?: boolean }) {
  const { refresh } = useChat();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The trainer in sentences: their first name, or '' with person unknown ("this trainer").
  const firstName = firstOf(invite, '');
  const named = { person: personOf(firstName), name: firstName };

  // Withdrawn, archived or answered on another phone while this card was on screen. The
  // card goes when the screen loads again, so the notice says why.
  function gone() {
    notice(t('client.trainers.invite.goneTitle', named), t('client.trainers.invite.goneBody'));
    onAnswered(false);
  }

  // The chat with the trainer and any sessions they booked show up straight away.
  function joined() {
    refresh();
    refreshReminders();
    onAnswered(true);
    askForPush('joined');
  }

  async function accept() {
    setError(null);
    setBusy('accept');
    if (code) return acceptCode(code);
    try {
      await acceptInvite(invite.client_id);
      joined();
    } catch (e) {
      setBusy(null);
      // Database errors are plain objects, not Errors.
      if ((e as { code?: string } | null)?.code === '22023') gone();
      else setError(t('client.trainers.invite.acceptFailed'));
    }
  }

  async function acceptCode(text: string) {
    try {
      const answer = await callRpc<string | null>('accept_invite_code', { p_code: text });
      // i18n-ignore: a code in an error nobody reads (the catch shows the failure in the person's words)
      if (answer.missing) throw new Error('missing');
      if (answer.data) {
        haptic.success();
        return joined();
      }
      // Used by someone else or out of date since the card opened (or they connected to this trainer
      // another way meanwhile).
      setBusy(null);
      notice(t('client.trainers.invite.codeGoneTitle'), t('client.trainers.invite.codeGoneBody', named));
      onAnswered(false);
    } catch (e) {
      setBusy(null);
      haptic.warning();
      // The database's own sentence: "Too many tries…", "Confirm your email first…".
      const failed = t('client.trainers.invite.acceptFailed');
      setError((e as { code?: string } | null)?.code === '22023' ? plainError(e, failed) : failed);
    }
  }

  async function decline() {
    const sure = await confirm(
      t('client.trainers.invite.declineTitle', named),
      t('client.trainers.invite.declineBody', named),
      t('client.trainers.invite.decline'),
    );
    if (!sure) return;
    setError(null);
    setBusy('decline');
    try {
      if (await declineInvite(invite.client_id)) onAnswered(false);
      else {
        setBusy(null);
        gone();
      }
    } catch {
      setError(t('client.trainers.invite.declineFailed'));
      setBusy(null);
    }
  }

  return (
    <>
      <View style={[styles.buttons, !pinned && styles.buttonsInCard]}>
        <Button
          title={t('client.trainers.invite.accept')}
          size="medium"
          onPress={accept}
          loading={busy === 'accept'}
          disabled={!!busy}
          testID="invite-accept"
          style={{ flex: 1 }}
        />
        {code ? (
          <Button
            title={t('client.trainers.invite.notNow')}
            size="medium"
            variant="secondary"
            onPress={() => onNotNow?.()}
            disabled={!!busy}
            testID="invite-not-now"
            style={{ flex: 1 }}
          />
        ) : (
          <Button
            title={t('client.trainers.invite.decline')}
            size="medium"
            variant="secondary"
            onPress={decline}
            loading={busy === 'decline'}
            disabled={!!busy}
            testID="invite-decline"
            style={{ flex: 1 }}
          />
        )}
      </View>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

// The same card as the rest of Home, with no orange border: the Accept button is its one orange mark.
const styles = themed(() => ({
  card: {
    gap: Spacing.tight,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.tight,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.tight,
  },
  buttonsInCard: {
    marginTop: Spacing.one,
  },
}));
