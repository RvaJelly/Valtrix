// The web has no install referrer (lib/install-referrer.ts): a browser opens the invite link itself.
export async function installReferrerInvite(): Promise<{ code: string; lang: string | null } | null> {
  return null;
}
