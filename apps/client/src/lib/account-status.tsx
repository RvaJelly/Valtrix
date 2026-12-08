import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { appVersion, buildNumber, deviceHashes, deviceLabel, platformName } from '@/lib/device';
import { words } from '@/lib/errors';
import { onGate } from '@/lib/gate-events';
import { supabase } from '@/lib/supabase';

// Whether this account and this build may use Voltrix right now, from the server: suspended, a blocked
// phone or email address, a login the owner ended, maintenance, or a build that's too old. The root layout
// shows the hold screen (app/hold.tsx) instead of the app while `held` is true, before the Terms and
// everything else. Identical in both apps.

export type HoldKind = 'suspended' | 'device_blocked' | 'email_blocked' | 'signed_out' | 'maintenance' | 'update';
export type StatusKind = 'active' | HoldKind;

export type ServiceStatus = {
  maintenance: boolean;
  message: string | null;
  back_by: string | null;
  min_build: number | null;
  update_required: boolean;
  update_url: string | null;
  contact: string | null;
  // Release B+1 (lib/email-mode.ts): how emails confirm, and whether Voltrix Coach is free during early
  // access. A database from before answers neither.
  email_mode?: string;
  early_access?: boolean;
};

export type BanInfo = {
  permanent: boolean;
  reason: string | null;
  reason_code: string | null;
  since: string | null;
  until: string | null;
};

type Mine =
  | { status: 'active'; owner?: boolean; contact?: string | null }
  | ({ status: 'suspended'; contact?: string | null } & BanInfo)
  | { status: 'device_blocked' | 'email_blocked' | 'signed_out'; contact?: string | null };

// A hold kept on the phone, for after GoTrue signs a suspended person out (their login can't be renewed).
type Remembered = {
  kind: 'suspended' | 'device_blocked' | 'email_blocked';
  ban: BanInfo | null;
  contact: string | null;
};

type Snapshot = {
  ready: boolean;
  // The account this was worked out for (null: signed out). A snapshot for anyone else holds nobody.
  user: string | null;
  kind: StatusKind;
  owner: boolean;
  ban: BanInfo | null;
  contact: string | null;
  service: ServiceStatus | null;
};

export type AccountStatus = Snapshot & {
  // This account's own answer is in (or 3 seconds passed): from here `owner` can be trusted.
  settled: boolean;
  held: boolean;
  // True while Check again or Try again is asking the server.
  checking: boolean;
  refresh: () => Promise<void>;
  // The maintenance screen's quiet "Sign in" link, for the owner on a signed-out phone.
  allowSignIn: () => void;
  // The hold screen's Sign out (or Use another account): signs out when signed in and forgets the hold.
  leave: () => Promise<void>;
  // A sign-in GoTrue refused because the account is suspended (user_banned).
  showSuspended: () => void;
};

const CACHE = 'voltrix.hold';
const ACCOUNT_KINDS: StatusKind[] = ['suspended', 'device_blocked', 'email_blocked', 'signed_out'];
const SERVICE_KINDS: StatusKind[] = ['maintenance', 'update'];
const MINUTE = 60 * 1000;

const StatusContext = createContext<AccountStatus | null>(null);

// A refusal at sign-up or sign-in, with how to ask a person at Voltrix to look again (when the owner has
// set an address for that). `sentence` is in the person's language, or one of lib/errors.ts's English sentences,
// which words() translates.
export function withContact(sentence: string, contact: string | null): string {
  const said = words(sentence);
  return contact ? t('shared.account.withContact', { sentence: said, contact }) : said;
}

const expired = (r: Remembered | null) =>
  !!r && r.kind === 'suspended' && !!r.ban?.until && Date.parse(r.ban.until) <= Date.now();

async function readRemembered(): Promise<Remembered | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE);
    const value = raw ? (JSON.parse(raw) as Remembered) : null;
    return value && ['suspended', 'device_blocked', 'email_blocked'].includes(value.kind) ? value : null;
  } catch {
    return null;
  }
}

function remember(value: Remembered | null) {
  const write = value ? AsyncStorage.setItem(CACHE, JSON.stringify(value)) : AsyncStorage.removeItem(CACHE);
  write.catch(() => {});
}

const isNetwork = (error: { message?: string } | null) =>
  !!error && /fetch|network|timed out|timeout|load failed/i.test(error.message ?? '');

// An older database without these functions: nothing holds anyone there.
const isMissing = (error: { code?: string; status?: number } | null) =>
  !!error && (['PGRST202', '42883'].includes(error.code ?? '') || error.status === 404);

// Only answers the app understands count. Anything else (a status a later version added, or a proxy's
// odd reply) is treated like a failed call: a hold already showing stays, otherwise nothing holds, so
// nobody is ever stuck on an empty hold screen.
const plain = (data: unknown): data is Record<string, unknown> =>
  !!data && typeof data === 'object' && !Array.isArray(data);
const knownMine = (data: unknown): data is Mine =>
  plain(data) && (data.status === 'active' || ACCOUNT_KINDS.includes(data.status as StatusKind));
const knownService = (data: unknown): data is ServiceStatus =>
  plain(data) && typeof data.maintenance === 'boolean' && typeof data.update_required === 'boolean';

export function AccountStatusProvider({ app, children }: PropsWithChildren<{ app: 'coach' | 'client' }>) {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const userId = session?.user.id ?? null;
  const [snapshot, setSnapshot] = useState<Snapshot>({
    ready: false,
    user: null,
    kind: 'active',
    owner: false,
    ban: null,
    contact: null,
    service: null,
  });
  // undefined until the phone's remembered hold has been read.
  const [remembered, setRemembered] = useState<Remembered | null | undefined>(undefined);
  const [signInAllowed, setSignInAllowed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [waited, setWaited] = useState(false);

  // The newest values, for the refresh that runs from events.
  const latest = useRef({ session, isAdmin: profile?.is_admin === true, refreshProfile });
  useEffect(() => {
    latest.current = { session, isAdmin: profile?.is_admin === true, refreshProfile };
  });
  const last = useRef<Snapshot>(snapshot);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  // The account this phone checked in for since the app started.
  const checkedIn = useRef<string | null>(null);
  // The suspension last shown on this phone, so its Why comes back if sign-in is refused again.
  const lastSuspended = useRef<Remembered | null>(null);

  const run = useCallback(async () => {
    const current = latest.current.session;
    const askMine = () =>
      current
        ? supabase.rpc('my_account_status').then(
            (r) => r,
            (error) => ({ data: null, error }),
          )
        : Promise.resolve(null);
    const [service, mineAnswer] = await Promise.all([
      supabase.rpc('service_status', { p_app: app, p_platform: platformName(), p_build: buildNumber() }).then(
        (r) => r,
        (error) => ({ data: null, error }),
      ),
      askMine(),
    ]);
    const user = current?.user.id ?? null;
    const before = last.current;
    // What was known about this same account (never another one's).
    const same = before.ready && before.user === user;
    // Offline, a server error or an answer this version doesn't understand: what was known stays. An
    // older database without these functions: nothing holds anyone.
    const svc: ServiceStatus | null =
      !service.error && knownService(service.data)
        ? service.data
        : service.error && isMissing(service.error)
          ? null
          : before.service;
    let mine: Mine | null = !mineAnswer?.error && knownMine(mineAnswer?.data) ? mineAnswer.data : null;
    const mineMissing = !!mineAnswer?.error && isMissing(mineAnswer.error);
    const mineFailed = !!mineAnswer && !mine && !mineMissing;

    const decide = (m: Mine | null) => {
      const owner = (m?.status === 'active' && m.owner === true) || latest.current.isAdmin;
      let kind: StatusKind = 'active';
      if (m && m.status !== 'active') kind = m.status;
      else if (!m && mineFailed && same && ACCOUNT_KINDS.includes(before.kind)) kind = before.kind;
      else if (!owner && svc?.maintenance) kind = 'maintenance';
      else if (!owner && svc?.update_required) kind = 'update';
      return { owner, kind };
    };
    let { owner, kind } = decide(mine);

    // Signed in and allowed: check this phone in (after sign-in, and once each time the app starts). A
    // blocked phone or email address ends this login on the server, and my_account_status then says so.
    if (current && kind === 'active' && checkedIn.current !== current.user.id) {
      checkedIn.current = current.user.id;
      try {
        const { install, hardware } = await deviceHashes();
        const label = deviceLabel();
        const r = await supabase.rpc('register_device', {
          p_app: app,
          p_platform: platformName(),
          p_install: install,
          p_hardware: hardware,
          p_model: label.model,
          p_os: label.os,
          p_build: buildNumber(),
          p_app_version: appVersion(),
        });
        if (r.error && isNetwork(r.error)) checkedIn.current = null;
        if ((r.data as { status?: string } | null)?.status === 'blocked') {
          const after = await askMine();
          mine = !after?.error && knownMine(after?.data) ? after.data : mine;
          ({ owner, kind } = decide(mine));
        }
      } catch {
        checkedIn.current = null;
      }
    }

    const ban: BanInfo | null =
      mine?.status === 'suspended'
        ? {
            permanent: mine.permanent,
            reason: mine.reason,
            reason_code: mine.reason_code,
            since: mine.since,
            until: mine.until,
          }
        : same && kind === before.kind
          ? before.ban
          : null;
    const contact = mine?.contact ?? svc?.contact ?? before.contact;

    // Remember a hold for after the login is gone; forget it once the server says this account is allowed
    // again (not on a failed call).
    if (kind === 'suspended' || kind === 'device_blocked' || kind === 'email_blocked') {
      const value = { kind, ban, contact };
      remember(value);
      setRemembered(value);
      if (kind === 'suspended') lastSuspended.current = value;
    } else if (kind === 'active' && current && (mine?.status === 'active' || mineMissing)) {
      remember(null);
      setRemembered(null);
      lastSuspended.current = null;
    }

    // Back from a hold: the screens behind it load again (their first tries were refused).
    const wasHeld = before.ready && before.kind !== 'active';
    if (wasHeld && kind === 'active' && current) await latest.current.refreshProfile().catch(() => {});

    const next: Snapshot = { ready: true, user, kind, owner, ban, contact, service: svc };
    last.current = next;
    setSnapshot(next);
  }, [app]);

  // One check at a time; anything asked meanwhile runs once more after it.
  const refresh = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return running.current;
    }
    const task = (async () => {
      try {
        do {
          again.current = false;
          await run().catch(() => {});
        } while (again.current);
      } finally {
        running.current = null;
      }
    })();
    running.current = task;
    return task;
  }, [run]);

  // Start: the phone's remembered hold, then the server. The splash waits 3 seconds at most, then the app
  // carries on as allowed (the server still refuses what it must).
  useEffect(() => {
    let live = true;
    readRemembered().then((value) => {
      if (!live) return;
      if (expired(value)) remember(null);
      setRemembered(expired(value) ? null : value);
    });
    const timer = setTimeout(() => setWaited(true), 3000);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);

  // On start, and on each sign-in and sign-out.
  useEffect(() => {
    refresh();
  }, [userId, refresh]);

  // Each time the app comes back to the front, and when the server refused something or the owner
  // changed this account (the inbox's 'account' news).
  useEffect(() => {
    let lastActive = 0;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - lastActive < 2000) return;
      lastActive = Date.now();
      refresh();
    });
    const stop = onGate(() => {
      refresh();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, [refresh]);

  // Signed out on this phone with a remembered hold: it shows until it ends, Check again or Sign out.
  const hold = !session && remembered && !expired(remembered) ? remembered : null;
  // Right after the app starts, signs in or signs out, the last answer was for someone else. Their
  // suspension or block holds nobody here; maintenance and the update screen (for everyone but the owner)
  // still do.
  const fresh = snapshot.user === userId;
  let kind = fresh || SERVICE_KINDS.includes(snapshot.kind) ? snapshot.kind : 'active';
  if (!session && ACCOUNT_KINDS.includes(kind)) kind = 'active';
  if (hold) kind = hold.kind;
  // This account's own answer is in (or the 3 seconds are up).
  const settled = remembered !== undefined && ((snapshot.ready && fresh) || waited);
  // The app draws on the first answer. Only when that answer would show maintenance or the update screen
  // does the splash wait for this account's own, since it may be the owner's, so a link the app opened with
  // isn't lost to a hold that was never this account's. Waiting longer than that would let the theme saved
  // with the account redraw the app before its screens are there, which puts it back on its first screen.
  const ready = settled || (remembered !== undefined && snapshot.ready && !SERVICE_KINDS.includes(snapshot.kind));
  const held = ready && kind !== 'active' && !(kind === 'maintenance' && !session && signInAllowed);

  // Maintenance and the update screen look again every minute; a timed suspension ends on time.
  useEffect(() => {
    if (!held) return;
    if (kind === 'maintenance' || kind === 'update') {
      const timer = setInterval(refresh, MINUTE);
      return () => clearInterval(timer);
    }
    const until = hold?.ban?.until ?? snapshot.ban?.until;
    if (kind === 'suspended' && until) {
      const wait = Math.max(1000, Math.min(Date.parse(until) - Date.now() + 1000, 2 ** 31 - 1));
      const timer = setTimeout(() => {
        if (expired(hold)) {
          remember(null);
          setRemembered(null);
        }
        refresh();
      }, wait);
      return () => clearTimeout(timer);
    }
  }, [held, kind, hold, snapshot.ban?.until, refresh]);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      // Signed out with a remembered hold: only signing in can ask the server again, so the hold makes way
      // for sign-in. A suspension that still stands is refused there and shows again (with its Why).
      if (!latest.current.session && remembered) {
        if (remembered.kind === 'suspended') lastSuspended.current = remembered;
        remember(null);
        setRemembered(null);
        return;
      }
      if (expired(remembered ?? null)) {
        remember(null);
        setRemembered(null);
      }
      await refresh();
    } finally {
      setChecking(false);
    }
  }, [refresh, remembered]);

  const leave = useCallback(async () => {
    remember(null);
    setRemembered(null);
    lastSuspended.current = null;
    if (latest.current.session) await signOut().catch(() => {});
  }, [signOut]);

  const showSuspended = useCallback(() => {
    const before = lastSuspended.current;
    const value: Remembered = {
      kind: 'suspended',
      ban: before?.ban ?? null,
      contact: last.current.contact ?? before?.contact ?? null,
    };
    remember(value);
    setRemembered(value);
  }, []);

  const allowSignIn = useCallback(() => setSignInAllowed(true), []);

  const value = useMemo<AccountStatus>(
    () => ({
      ...snapshot,
      ready,
      settled,
      kind,
      ban: hold ? hold.ban : snapshot.ban,
      contact: snapshot.contact ?? hold?.contact ?? null,
      // Only a signed-in owner is an owner here, by this account's own answer.
      owner: !!session && fresh && snapshot.owner,
      held,
      checking,
      refresh: check,
      allowSignIn,
      leave,
      showSuspended,
    }),
    [snapshot, ready, settled, kind, hold, session, fresh, held, checking, check, allowSignIn, leave, showSuspended],
  );

  return <StatusContext value={value}>{children}</StatusContext>;
}

export function useAccountStatus() {
  const value = use(StatusContext);
  // i18n-ignore: a mistake in the code, for developers only
  if (!value) throw new Error('useAccountStatus must be used inside AccountStatusProvider');
  return value;
}
