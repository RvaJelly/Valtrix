import { useState } from 'react';
import { View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { Button, ErrorText, Text, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatPrefs, t } from '@/i18n';
import { errorKey, plainError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { personOf } from '@/lib/book-times';
import { askForPush } from '@/lib/push';
import { askTrainer, isPhoneNumber } from '@/lib/trainers';

const NOTE_MAX = 300;
const PHONE_MAX = 30;
// The example in the empty number field (lib/phone.ts has no example numbers by country): a South African mobile
// number, written as it is there for someone whose format region is South Africa, else with its country code, which
// isPhoneNumber reads the same in every region (a number from 0 is read as the format region's).
function exampleNumber(): string {
  return formatPrefs().region === 'ZA' ? '082 555 0303' : '+27 82 555 0303';
}
// ask_trainer's refusal when the trainer went out of reach (ghost mode, or no longer on Voltrix), by its key.
const NOT_TAKING_KEY = 'errors.server.trainerIsntTakingRequests';

// Asking a trainer to train you: what the trainer will see if they say yes (round 1's words), what
// they see now, an optional note and WhatsApp number, and Send request. Pressing Send under those
// words is the person's agreement, which the database records with the request.
export function AskSheet({
  visible,
  trainerId,
  first,
  onClose,
  onSent,
}: {
  visible: boolean;
  trainerId: string;
  first: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const number = phone.trim();
    if (number && !isPhoneNumber(number)) {
      haptic.warning();
      setPhoneError(t('client.trainers.ask.phoneInvalid'));
      return;
    }
    setBusy(true);
    setError(null);
    setPhoneError(null);
    try {
      await askTrainer(trainerId, note.trim() || null, number || null);
      haptic.success();
      toast(t('client.trainers.ask.sent', { person: personOf(first), name: first }));
      askForPush('asked');
      setNote('');
      setPhone('');
      onClose();
      onSent();
    } catch (e) {
      // The trainer went out of reach meanwhile (ghost mode, or no longer on Voltrix): no error, the
      // profile now says calmly that they aren't taking new people.
      if (errorKey(e) === NOT_TAKING_KEY) {
        onClose();
        onSent();
        return;
      }
      haptic.warning();
      setError(plainError(e, t('client.trainers.ask.failed')));
      // The answer may have changed what this profile can offer (a limit, a no): show what is true now.
      onSent();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        setError(null);
        setPhoneError(null);
      }}
      title={t('client.trainers.ask.title', { person: personOf(first), name: first })}>
      <View testID="ask-sheet" style={{ gap: Spacing.gutter }}>
        <View style={{ gap: Spacing.tight }}>
          <Text variant="callout" tone="secondary">
            {t('client.trainers.ask.shares', { person: personOf(first), name: first })}
          </Text>
          <Text variant="footnote" tone="secondary">
            {t('client.trainers.ask.sees', { person: personOf(first), name: first })}
          </Text>
        </View>
        <TextField
          label={t('client.trainers.ask.noteLabel', { person: personOf(first), name: first })}
          optional
          value={note}
          onChangeText={(text) => setNote(text.slice(0, NOTE_MAX))}
          placeholder={t('client.trainers.ask.notePlaceholder')}
          multiline
          maxLength={NOTE_MAX}
          testID="ask-note"
          style={{ minHeight: 88, paddingTop: Spacing.three, textAlignVertical: 'top' }}
        />
        <TextField
          label={t('client.trainers.ask.phoneLabel')}
          optional
          value={phone}
          onChangeText={(text) => {
            setPhone(text.slice(0, PHONE_MAX));
            setPhoneError(null);
          }}
          placeholder={exampleNumber()}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={PHONE_MAX}
          error={phoneError}
          testID="ask-phone"
        />
        <View style={{ gap: Spacing.tight }}>
          <ErrorText testID="ask-error">{error}</ErrorText>
          <Button title={t('client.trainers.ask.send')} onPress={send} loading={busy} testID="ask-send" />
        </View>
      </View>
    </Sheet>
  );
}
