import { useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { Button, TextField, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { MIN_PASSWORD, useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

// Shown after a trainer opens the reset link from their email.
export default function NewPassword() {
  const { finishRecovery, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(t('coach.start.auth.password.short', { min: MIN_PASSWORD }));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(plainError(error));
    // The root layout then opens the app.
    finishRecovery();
  }

  return (
    <AuthPage
      title={t('coach.start.newPassword.title')}
      intro={t('coach.start.newPassword.intro')}
      footer={
        <>
          <Button title={t('coach.start.newPassword.save')} onPress={save} loading={busy} />
          <TextLink label={t('coach.start.newPassword.cancel')} onPress={signOut} />
        </>
      }>
      <TextField
        password
        label={t('coach.start.newPassword.label')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError(null);
        }}
        autoComplete="new-password"
        placeholder={t('coach.start.auth.password.placeholder', { min: MIN_PASSWORD })}
        enterKeyHint="done"
        onSubmitEditing={save}
        error={error ?? undefined}
      />
    </AuthPage>
  );
}
