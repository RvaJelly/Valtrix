import { useState } from 'react';

import { AuthPage } from '@/components/auth-page';
import { Button, TextField } from '@/components/ui';
import { t } from '@/i18n';
import { MIN_PASSWORD, useAuth } from '@/lib/auth';
import { plainError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

// Shown after a client opens the reset link from their email.
export default function NewPassword() {
  const { finishRecovery, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(t('client.start.auth.password.short', { min: MIN_PASSWORD }));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(plainError(error));
    // The root layout then opens the app.
    finishRecovery();
  }

  return (
    <AuthPage
      title={t('client.start.newPassword.title')}
      icon="key-outline"
      intro={t('client.start.newPassword.intro')}
      footer={
        <>
          <Button title={t('client.start.newPassword.save')} onPress={save} loading={busy} />
          <Button title={t('client.start.newPassword.cancel')} variant="ghost" onPress={signOut} />
        </>
      }>
      <TextField
        password
        label={t('client.start.newPassword.label')}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        placeholder={t('client.start.auth.password.placeholder', { min: MIN_PASSWORD })}
        onSubmitEditing={save}
        error={error}
      />
    </AuthPage>
  );
}
