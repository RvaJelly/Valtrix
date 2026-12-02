// What a phone keeps between starts (AsyncStorage, which is localStorage on the web), for screen states that
// need a phone that has been used before. A state passes these as `storage`.
import { TERMS } from '../fixtures/base/functions.mjs';

// The Terms version this person's account had accepted the last time the app saw it (lib/terms.tsx KNOWN_KEY), so
// a start without the profile (no signal, an older database) carries on instead of asking again.
export const termsKnown = (userId, version = TERMS) => ({
  'voltrix.termsKnown': JSON.stringify({ userId, version }),
});

// An acceptance of the Terms made on this phone and not yet recorded by the server (lib/terms.tsx PENDING_KEY).
// `olderDb`: the server's database had no Terms columns yet, so it waits for the update without asking again.
export const termsPending = (userId, { app = 'coach', version = TERMS, at = '2026-11-15T18:00:00.000Z', olderDb = false } = {}) => ({
  'voltrix.termsPending': JSON.stringify([
    { userId, version, acceptedAt: at, since: at, app, platform: 'web', checks: { age: true, terms: true, health: true }, olderDb },
  ]),
});
