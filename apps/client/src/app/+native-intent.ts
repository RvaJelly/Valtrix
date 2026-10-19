import { currentCall } from '@/lib/calls';
import { inviteFromUrl } from '@/lib/invite-link';
import { markBrokenInvite, savePendingInvite } from '@/lib/pending-invite';

// Every address that opens the app on a phone passes through here first (Expo Router). A trainer's invite
// link (https://getvoltrix.app/i/K7QM2XJ9, or voltrix://i/K7QM2XJ9 from the invite page) is kept as the
// pending invite and the app opens at its start: Welcome when signed out, where the invite is waiting, or
// Home, which opens the code sheet already filled (lib/pending-invite.ts). A link whose code is cut short
// opens the same way, with a calm word about it. Any other getvoltrix.app page opens the app's start too.
// Every other address (a sign-in link from an email, notifications, the app's own) goes on unchanged.
//
// While a call rings or is on, a link that arrives (Voltrix already open) moves nothing: going to the start would
// close the call screen, which ends the call. The invite waits, and Home opens it once the call is over.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  try {
    const invite = inviteFromUrl(path);
    if (invite?.kind === 'invite') savePendingInvite(invite.code, invite.lang, 'link');
    else if (invite?.kind === 'broken') markBrokenInvite();
    const site = invite || /^https?:\/\/(?:www\.)?getvoltrix\.app(?:[/?#]|$)/i.test(path);
    if (site && !initial && currentCall()) return '';
    if (site) return '/';
  } catch {
    // Never in the way of opening the app.
  }
  return path;
}
