import * as LocalAuthentication from 'expo-local-authentication';

import { confirmIdentity } from '@/lib/biometrics';
import { confirm } from '@/lib/confirm';
import { needsConfirm } from '@/lib/owner-rules';

let last: number | null = null;

// Face ID, fingerprint or the phone's PIN before owner actions, inside the windows in owner-rules.ts:
// opening the Owner centre (5 minutes), each serious action (2 minutes), and every delete. A phone with no
// screen lock gets a confirm dialog instead (it can't prove who is holding it, which is what the
// authenticator app setting is for). The web has its own file (owner-confirm.web.ts).
export async function ownerConfirm(kind: 'open' | 'action' | 'delete', what: string): Promise<boolean> {
  if (!needsConfirm(kind, last, Date.now())) return true;
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => LocalAuthentication.SecurityLevel.NONE);
  const ok =
    level > LocalAuthentication.SecurityLevel.NONE
      ? await confirmIdentity(what)
      : await confirm(what, 'Only you can do this.', 'Continue', kind === 'delete');
  if (ok) last = Date.now();
  return ok;
}
