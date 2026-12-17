import { useState } from 'react';
import { View } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { DeleteAccountLink } from '@/components/delete-account';
import { Button, Text, TextField, TextLink } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { t } from '@/i18n';
import { coachAccess, STORE_BUILD, TRIAL_DAYS } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

// Whether the trainer has a name, for the title (the no-name case is its own branch).
type Who = 'named' | 'unknown';
const whoOf = (name: string | null | undefined): Who => (name ? 'named' : 'unknown');

// The first step after signing up: the business name. A trainer without a plan goes on to start the
// free trial, so the page says it is step 1 of 2 and what comes next.
export default function BusinessSetup() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const twoSteps = coachAccess(profile).kind === 'none';
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createBusiness() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) return setError(t('coach.start.setup.enter'));
    if (!session) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ business_name: trimmed }).eq('id', session.user.id);
    if (error) {
      setError(plainError(error));
      setBusy(false);
      return;
    }
    // Once the profile has a business name the root layout opens the next step.
    await refreshProfile();
    setBusy(false);
  }

  return (
    <AuthPage
      step={twoSteps ? t('coach.start.auth.step', { step: 1, steps: 2 }) : undefined}
      title={t('coach.start.setup.title', { who: whoOf(firstName), name: firstName ?? '' })}
      intro={t('coach.start.setup.intro')}
      footer={
        <>
          {twoSteps ? (
            <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>
              {t('coach.start.setup.next', { build: STORE_BUILD ? 'store' : 'web', days: TRIAL_DAYS })}
            </Text>
          ) : null}
          <Button title={t('coach.start.setup.continue')} onPress={createBusiness} loading={busy} />
        </>
      }>
      <TextField
        label={t('coach.start.setup.label')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        autoCapitalize="words"
        autoComplete="organization"
        placeholder={t('coach.start.setup.placeholder')}
        enterKeyHint="done"
        onSubmitEditing={createBusiness}
        error={error ?? undefined}
      />
      {/* Under the field, not in the footer: the footer stays short, so a message under the field is never
          hidden behind it (a small phone with large text). Two quiet links, as on every screen before the app. */}
      <View style={{ gap: Spacing.one, marginTop: Spacing.three }}>
        <TextLink label={t('coach.start.auth.signOut')} onPress={signOut} />
        <DeleteAccountLink />
      </View>
    </AuthPage>
  );
}
