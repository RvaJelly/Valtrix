import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type TextInput } from 'react-native';

import { StickyFooter } from '@/components/sticky-footer';
import { Button, ErrorText, Section, Text, TextField } from '@/components/ui';
import { Layout, Spacing, themed } from '@/constants/theme';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { Client } from '@/lib/clients';
import { unitText } from '@/lib/format';
import { waNumber } from '@/lib/whatsapp';

export type ClientInput = Pick<Client, 'first_name' | 'last_name' | 'email' | 'phone' | 'goal' | 'notes'>;

type Props = {
  initial?: Partial<ClientInput>;
  submitLabel: string;
  onSubmit: (input: ClientInput) => Promise<string | null>;
  // Shown above the fields (the client page's profile and sections).
  header?: ReactNode;
  // The two group titles: the name, then contact and goal.
  titles?: [string, string];
  // Adding a client: the button sits in a bar at the bottom and the email says what it does.
  adding?: boolean;
  // Inside a Sheet, which scrolls and keeps clear of the keyboard itself: just the fields and button.
  inSheet?: boolean;
  // Shown under the button.
  children?: ReactNode;
  // Editing a client who is linked: a new email sends no invite.
  linked?: boolean;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function orNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function ClientForm({
  initial,
  submitLabel,
  onSubmit,
  header,
  titles,
  adding,
  inSheet,
  children,
  linked,
}: Props) {
  const [firstName, setFirstName] = useState(initial?.first_name ?? '');
  const [lastName, setLastName] = useState(initial?.last_name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  // Once they leave the phone field: a number WhatsApp can't open says so (saving still works).
  const [phoneLeft, setPhoneLeft] = useState(false);
  const country = useAuth().profile?.country ?? 'ZA';
  const phoneOff = phoneLeft && !!phone.trim() && !waNumber(phone, country);
  const [goal, setGoal] = useState(initial?.goal ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lastRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const goalRef = useRef<TextInput>(null);
  const notesRef = useRef<TextInput>(null);

  async function submit() {
    setError(null);
    const noName = !firstName.trim();
    const badEmail = !!email.trim() && !EMAIL.test(email.trim());
    setNameError(noName ? t('coach.clients.form.noName') : undefined);
    setEmailError(badEmail ? t('coach.clients.form.badEmail') : undefined);
    if (noName || badEmail) return;
    setBusy(true);
    const problem = await onSubmit({
      first_name: firstName.trim(),
      last_name: orNull(lastName),
      email: orNull(email),
      phone: orNull(phone),
      goal: orNull(goal),
      notes: orNull(notes),
    });
    setBusy(false);
    if (problem) setError(problem);
  }

  const button = <Button title={submitLabel} onPress={submit} loading={busy} testID="client-form-submit" />;
  const newEmail = !!email.trim() && email.trim().toLowerCase() !== (initial?.email ?? '').trim().toLowerCase();

  // maxLength matches the limits the database checks.
  const fields = (
    <>
      <Section title={titles?.[0] ?? t('coach.clients.form.client')}>
        <View style={styles.fields}>
          <TextField
            label={t('coach.clients.form.firstName')}
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (text.trim()) setNameError(undefined);
            }}
            error={nameError}
            autoCapitalize="words"
            autoComplete="given-name"
            textContentType="givenName"
            enterKeyHint="next"
            submitBehavior="submit"
            onSubmitEditing={() => lastRef.current?.focus()}
            maxLength={200}
          />
          <TextField
            ref={lastRef}
            label={t('coach.clients.form.lastName')}
            optional
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
            autoComplete="family-name"
            textContentType="familyName"
            enterKeyHint="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
            maxLength={200}
          />
        </View>
      </Section>
      <Section title={titles?.[1] ?? t('coach.clients.form.contact')}>
        <View style={styles.fields}>
          <View style={{ gap: Spacing.two }}>
            <TextField
              ref={emailRef}
              label={t('coach.clients.form.email')}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setEmailError(undefined);
              }}
              error={emailError}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              placeholder={t('coach.clients.form.emailPlaceholder')}
              enterKeyHint="next"
              submitBehavior="submit"
              onSubmitEditing={() => phoneRef.current?.focus()}
              maxLength={320}
            />
            {emailError ? null : (
              <Text variant="footnote" tone="secondary">
                {!adding && !linked && newEmail ? t('coach.clients.form.emailNewInvite') : t('coach.clients.form.emailInvite')}
              </Text>
            )}
          </View>
          <View style={{ gap: Spacing.two }}>
            <TextField
              ref={phoneRef}
              label={t('coach.clients.form.phone')}
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                setPhoneLeft(false);
              }}
              onBlur={() => setPhoneLeft(true)}
              autoComplete="tel"
              textContentType="telephoneNumber"
              keyboardType="phone-pad"
              enterKeyHint="next"
              submitBehavior="submit"
              onSubmitEditing={() => goalRef.current?.focus()}
              maxLength={30}
            />
            <Text variant="footnote" tone={phoneOff ? 'warning' : 'secondary'} testID="client-phone-hint">
              {phoneOff ? t('coach.clients.form.phoneOff') : t('coach.clients.form.phoneHint')}
            </Text>
          </View>
          <TextField
            ref={goalRef}
            label={t('coach.clients.form.goal')}
            value={goal}
            onChangeText={setGoal}
            autoCapitalize="sentences"
            placeholder={t('coach.clients.form.goalPlaceholder', { amount: unitText(5, 'kilogram') })}
            enterKeyHint="next"
            submitBehavior="submit"
            onSubmitEditing={() => notesRef.current?.focus()}
            maxLength={500}
          />
          <TextField
            ref={notesRef}
            label={t('coach.clients.form.notes')}
            value={notes}
            onChangeText={setNotes}
            autoCapitalize="sentences"
            maxLength={10000}
            multiline
            placeholder={t('coach.clients.form.notesPlaceholder')}
            style={styles.notes}
          />
        </View>
      </Section>
      <ErrorText testID="client-form-error">{error}</ErrorText>
    </>
  );

  if (inSheet) {
    return (
      <View style={styles.sheet}>
        {fields}
        {button}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={[styles.content, adding && styles.narrow]} keyboardShouldPersistTaps="handled">
        {header}
        {fields}
        {adding ? null : button}
        {children}
      </ScrollView>
      {adding ? <StickyFooter>{button}</StickyFooter> : null}
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.section,
    gap: Spacing.four,
  },
  narrow: {
    width: '100%',
    maxWidth: Layout.maxForm,
    alignSelf: 'center',
  },
  fields: {
    gap: Spacing.three,
  },
  sheet: {
    gap: Spacing.four,
    paddingBottom: Spacing.two,
  },
  notes: {
    minHeight: 112,
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
}));
