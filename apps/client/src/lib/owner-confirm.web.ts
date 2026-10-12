import { confirm } from '@/lib/confirm';
import { needsConfirm } from '@/lib/owner-rules';

let last: number | null = null;

// A browser can't ask for Face ID, so it asks with a confirm dialog inside the same windows as the phones
// (lib/owner-confirm.ts). The authenticator app setting is what proves who is at the keyboard.
export async function ownerConfirm(kind: 'open' | 'action' | 'delete', what: string): Promise<boolean> {
  if (!needsConfirm(kind, last, Date.now())) return true;
  const ok = await confirm(what, 'Only you can do this.', 'Continue', kind === 'delete');
  if (ok) last = Date.now();
  return ok;
}
