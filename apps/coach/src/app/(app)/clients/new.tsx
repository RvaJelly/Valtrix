import { router, useLocalSearchParams } from 'expo-router';

import { ClientForm } from '@/components/client-form';
import { t } from '@/i18n';
import { clientWithEmail, fullName } from '@/lib/clients';
import { confirm } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { addError } from '@/lib/save-error';
import { supabase } from '@/lib/supabase';

// Add a client. Then their page opens with the WhatsApp invite over it. `first`, `last` and `phone`
// fill the form in (adding again someone whose Voltrix account is gone).
export default function NewClient() {
  const params = useLocalSearchParams<{ first?: string; last?: string; phone?: string }>();
  return (
    <ClientForm
      adding
      submitLabel={t('coach.clients.form.add')}
      initial={{
        first_name: params.first ?? '',
        last_name: params.last ?? null,
        phone: params.phone ?? null,
      }}
      onSubmit={async (input) => {
        const same = await clientWithEmail(input.email);
        if (
          same &&
          !(await confirm(
            t('coach.clients.add.same.title', { name: fullName(same) }),
            t('coach.clients.add.same.message', { name: fullName(same), email: same.email ?? '' }),
            t('coach.clients.add.same.confirm'),
          ))
        ) {
          return null;
        }
        // Someone archived with this email: bring them back, with their history, rather than a second row.
        const archived = same ? null : await clientWithEmail(input.email, undefined, true);
        if (archived) {
          const name = fullName(archived);
          if (
            !(await confirm(
              t('coach.clients.add.archived.title', { name }),
              t('coach.clients.add.archived.message', { name, email: archived.email ?? '' }),
              t('coach.clients.add.archived.confirm', { first: archived.first_name }),
              false,
            ))
          ) {
            return null;
          }
          const { error } = await supabase.from('clients').update({ status: 'active' }).eq('id', archived.id);
          if (error) return addError(error);
          haptic.success();
          router.replace({ pathname: '/clients/[id]', params: { id: archived.id } });
          return null;
        }
        // trainer_id defaults to the signed-in trainer in the database.
        const { data, error } = await supabase.from('clients').insert(input).select('id').single();
        if (error) return addError(error);
        haptic.success();
        router.replace({ pathname: '/clients/[id]', params: { id: (data as { id: string }).id, invite: '1' } });
        return null;
      }}
    />
  );
}
