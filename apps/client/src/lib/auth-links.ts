import type { AuthResponse, EmailOtpType, Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { languageActive, t } from '@/i18n';
import { confirm, notice } from '@/lib/confirm';
import { authLink, takeHeldLink, type AuthLink } from '@/lib/links';
import { replaceReminders } from '@/lib/notify';
import { stopPush } from '@/lib/push';
import { linkChecker, savedLogin, supabase } from '@/lib/supabase';

// A link from a sign-up or password email opens the app (see emailRedirect), on a phone and on the web
// (where it was taken out of the address as the app started: see takeHeldLink). This signs the person in
// with what the link carries: a sign-up link straight into the app, a password link on to the New password
// screen (onRecovery). An expired link says how to get a new one.
//
// A link never changes who is signed in without asking. Anyone can send a link to their own account, and
// a phone that quietly switched to it would then save its workouts, photos and messages there. So with
// someone signed in, a link is checked first (by a client that keeps nothing): one for the same account
// goes on as before, and one for another account asks, with Cancel keeping things as they are.
export function useAuthLinks(onRecovery: (recovering: boolean) => void) {
  useEffect(() => {
    const go = (url: string | null) => {
      if (url) openLink(url, onRecovery).catch(() => {});
    };
    if (Platform.OS === 'web') {
      // The link held as the app started, once the stored session has loaded.
      supabase.auth
        .getSession()
        .then(() => go(takeHeldLink()))
        .catch(() => {});
      return;
    }
    Linking.getInitialURL()
      .then(go)
      .catch(() => {});
    const subscription = Linking.addEventListener('url', ({ url }) => go(url));
    return () => subscription.remove();
  }, [onRecovery]);
}

// The link opened last: the first one can arrive twice (getInitialURL and the url event).
let last: string | null = null;

async function openLink(url: string, onRecovery: (recovering: boolean) => void) {
  if (url === last) return;
  const link = authLink(url);
  if (!link) return;
  last = url;
  // A link can open the app: its dialogs wait until the person's language is active, so they never show in English
  // in another language.
  await languageActive();
  if (link.kind === 'error') {
    notice(t('shared.account.links.expired.title'), t('shared.account.links.expired.message'));
    return;
  }
  const recovery = link.type === 'recovery';
  const { data } = await supabase.auth.getSession();
  // While the login can't be renewed (no signal), getSession() answers "no session" but the person is still
  // signed in here, so the link is checked as if they were (lib/supabase.ts savedLogin).
  const current = data.session ?? (await savedLogin());
  let signIn: () => Promise<AuthResponse>;
  if (!current) {
    signIn = () =>
      link.kind === 'session'
        ? supabase.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
        : supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type as EmailOtpType });
  } else {
    const checked = await checkLink(link);
    if (!checked) return failed();
    if (checked.user.id !== current.user.id) {
      const mine = current.user.email ?? '';
      const theirs = checked.user.email ?? '';
      const switching = await confirm(
        t('shared.account.links.switch.title'),
        t('shared.account.links.switch.message', {
          known: mine && theirs ? 'both' : mine ? 'current' : theirs ? 'link' : 'neither',
          current: mine,
          other: theirs,
        }),
        t('shared.account.links.switch.confirm'),
      );
      if (!switching) return;
      // This phone stops getting the other account's notifications (told while it is still signed in),
      // and its reminders are for the other account's sessions.
      await stopPush().catch(() => {});
      await replaceReminders([]).catch(() => {});
    }
    signIn = () =>
      supabase.auth.setSession({ access_token: checked.access_token, refresh_token: checked.refresh_token });
  }
  // Before the session arrives, so the app goes straight to New password.
  if (recovery) onRecovery(true);
  const { error } = await signIn();
  if (error) {
    if (recovery) onRecovery(false);
    failed();
  }
}

// The session a link signs in to, checked with Supabase while the person signed in here stays signed in.
// A session link is checked by its refresh token, which Supabase swaps for a new pair of the same account:
// a link can't show one account here and carry another one's refresh token into the app.
async function checkLink(link: Exclude<AuthLink, { kind: 'error' }>): Promise<Session | null> {
  const auth = linkChecker().auth;
  const { data, error } =
    link.kind === 'session'
      ? await auth.refreshSession({ refresh_token: link.refreshToken })
      : await auth.verifyOtp({ token_hash: link.tokenHash, type: link.type as EmailOtpType });
  return error ? null : data.session;
}

function failed() {
  notice(t('shared.account.links.failed.title'), t('shared.account.links.failed.message'));
}
