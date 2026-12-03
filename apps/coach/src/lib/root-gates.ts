// The start-up gates of Voltrix Coach: the screens at the root of the app (app/_layout.tsx), in the order the
// navigator lists them, each with the rule that opens it. The root layout works out the facts once a render and
// walks this list; a feature adds or changes its own line here, never the layout. A line kept for a planned
// feature (`planned`) shows nothing until that feature replaces it. Keep a blank line between lines, so two
// features never change neighbouring lines.
//
// Not gates, so not in this list:
//   * the app lock (components/app-lock.tsx) is drawn over every screen by the root layout, inside the settings
//     it reads; it doesn't decide which screen shows;
//   * the "Turn on notifications" sheet (components/push-ask.tsx) lives in app/(app)/_layout.tsx and shows only
//     when the app asks for it, inside the app;
//   * email codes (R4) and the age check (D2) are steps inside (auth)'s sign-up; early access for store builds
//     (R11) changes lib/access.ts, which `hasAccess` below reads;
//   * invite links (R3) open Voltrix, never Voltrix Coach, so they need no line here.
import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

import type { Profile, ProfileStatus } from '@/lib/auth';
import type { TermsStatus } from '@/lib/terms';

// What the root layout reads from the account, its standing and the Terms.
export type GateInput = {
  // useAccountStatus().held: a suspended or blocked account, a login the server ended, maintenance or a build
  // that's too old (never for the owner).
  held: boolean;
  terms: TermsStatus;
  session: boolean;
  // A reset-password link was opened.
  recovering: boolean;
  // A language is saved on this phone (i18n/provider.tsx, useI18n().chosen).
  languageChosen: boolean;
  profile: Pick<Profile, 'role' | 'business_name' | 'older_database'> | null;
  // Where that profile comes from (lib/auth.tsx): the server's, the phone's copy, or none yet.
  profileStatus: ProfileStatus;
  // lib/access.ts: the trainer is on a trial, a plan or free access.
  hasAccess: boolean;
};

export type GateFacts = {
  languageChosen: boolean;
  held: boolean;
  update: boolean;
  gated: boolean;
  session: boolean;
  recovering: boolean;
  isClient: boolean;
  signedIn: boolean;
  setUp: boolean;
  hasAccess: boolean;
  waiting: boolean;
  // The profile is the server's. Only the server's profile can send a trainer to Set up or the paywall: with
  // none yet, or only the phone's copy, a missing business name or plan may just be the signal.
  fresh: boolean;
};

export function gateFacts(input: GateInput): GateFacts {
  // Held first: a suspended or blocked account, a login the server ended, maintenance or a build that's
  // too old (never for the owner) shows the hold screen before the Terms, which need the server too.
  const held = input.held;
  // Welcome, sign-in and sign-up come first. A signed-in account that hasn't accepted the current Terms
  // sees them before anything else, and a build older than the Terms asks to be updated.
  const update = !held && input.terms === 'update';
  const gated = update || (!held && input.terms === 'accept');
  // Client accounts belong in the Voltrix client app.
  const isClient = input.profile?.role === 'client';
  const signedIn = !held && !gated && input.session && !input.recovering && !isClient;
  const setUp = !!input.profile?.business_name;
  // This version needs a newer database than the one it found: wait on the update screen.
  const waiting = signedIn && !!input.profile?.older_database;
  return {
    languageChosen: input.languageChosen,
    held,
    update,
    gated,
    session: input.session,
    recovering: input.recovering,
    isClient,
    signedIn,
    setUp,
    hasAccess: input.hasAccess,
    waiting,
    fresh: input.profileStatus === 'fresh',
  };
}

type Gate = {
  id: string;
  // The root route it opens: a screen or a group in src/app.
  screen: string;
  open: (facts: GateFacts) => boolean;
  options?: ComponentProps<typeof Stack.Screen>['options'];
  // While this gate is open, every gate after it stays closed (as if each of their rules began with "not this").
  closesLater?: boolean;
};
type Planned = { id: string; planned: string };
export type RootGate = Gate | Planned;

export const ROOT_GATES: readonly RootGate[] = [
  // Signed out with no language saved on this phone: the language gate first, and every screen after it waits
  // (design-worldwide §2.1). A signed-in person with no saved choice never meets it (§2.8).
  { id: 'language', screen: 'language', open: (f) => !f.languageChosen && !f.session, closesLater: true },

  { id: 'hold', screen: 'hold', open: (f) => f.held },

  { id: 'terms', screen: 'terms', open: (f) => f.gated },

  { id: 'auth', screen: '(auth)', open: (f) => !f.held && !f.update && !f.session },

  { id: 'new-password', screen: 'new-password', open: (f) => !f.held && !f.gated && f.session && f.recovering },

  {
    id: 'connecting',
    screen: 'connecting',
    open: (f) => f.signedIn && !f.waiting && !f.fresh && !(f.setUp && f.hasAccess),
    closesLater: true,
  },

  { id: 'setup', screen: '(setup)', open: (f) => f.signedIn && !f.waiting && !f.setUp },

  { id: 'app', screen: '(app)', open: (f) => f.signedIn && !f.waiting && f.setUp && f.hasAccess },

  { id: 'paywall', screen: '(paywall)', open: (f) => f.signedIn && !f.waiting && f.setUp && !f.hasAccess },

  { id: 'update-pending', screen: 'update-pending', open: (f) => f.waiting },

  {
    id: 'wrong-app',
    screen: 'wrong-app',
    open: (f) => !f.held && !f.gated && f.session && !f.recovering && f.isClient,
  },
];

export type OpenGate = { id: string; screen: string; guard: boolean; options?: Gate['options'] };

// The gates in order, each with its guard for these facts; planned lines are left out.
export function rootGates(facts: GateFacts, gates: readonly RootGate[] = ROOT_GATES): OpenGate[] {
  let closed = false;
  const out: OpenGate[] = [];
  for (const gate of gates) {
    if ('planned' in gate) continue;
    const guard = !closed && gate.open(facts);
    if (guard && gate.closesLater) closed = true;
    out.push({ id: gate.id, screen: gate.screen, guard, options: gate.options });
  }
  return out;
}
