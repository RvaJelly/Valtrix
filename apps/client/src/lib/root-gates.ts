// The start-up gates of Voltrix: the screens at the root of the app (app/_layout.tsx), in the order the navigator
// lists them, each with the rule that opens it. The root layout works out the facts once a render and walks this
// list; a feature adds or changes its own line here, never the layout. A line kept for a planned feature
// (`planned`) shows nothing until that feature replaces it. Keep a blank line between lines, so two features never
// change neighbouring lines.
//
// Not gates, so not in this list:
//   * the app lock (components/app-lock.tsx) is drawn over every screen by the root layout, inside the settings
//     it reads; it doesn't decide which screen shows;
//   * the "Turn on notifications" sheet (components/push-ask.tsx) lives in app/(app)/_layout.tsx and shows only
//     when the app asks for it, inside the app;
//   * email codes (R4) and the age check (D2) are steps inside (auth)'s sign-up; the health consent (D1) is asked
//     inside the app;
//   * a trainer's invite link (R3) needs no rule: app/i/[...code].tsx (and app/i/index.tsx, a link cut off before
//     the code) is open to everyone, like any route not listed here, and only keeps the invite
//     (lib/pending-invite.ts) before going on to the start, where Welcome or Home shows it.
import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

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
};

export type GateFacts = {
  languageChosen: boolean;
  held: boolean;
  update: boolean;
  gated: boolean;
  session: boolean;
  recovering: boolean;
  signedIn: boolean;
};

export function gateFacts(input: GateInput): GateFacts {
  // Held first: a suspended or blocked account, a login the server ended, maintenance or a build that's
  // too old (never for the owner) shows the hold screen before the Terms, which need the server too.
  const held = input.held;
  // Welcome, sign-in and sign-up come first. A signed-in account that hasn't accepted the current Terms
  // sees them before anything else, and a build older than the Terms asks to be updated.
  const update = !held && input.terms === 'update';
  const gated = update || (!held && input.terms === 'accept');
  // Clients and trainers can both use Voltrix; trainers use the same login as in Voltrix Coach.
  const signedIn = !held && input.session && !input.recovering;
  return {
    languageChosen: input.languageChosen,
    held,
    update,
    gated,
    session: input.session,
    recovering: input.recovering,
    signedIn,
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

  { id: 'app', screen: '(app)', open: (f) => !f.gated && f.signedIn },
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
