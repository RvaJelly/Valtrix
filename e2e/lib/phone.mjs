// What a phone keeps between starts (AsyncStorage, which is localStorage on the web), for screen states that
// need a phone that has been used before. A state passes these as `storage`.
import { TERMS } from '../fixtures/base/functions.mjs';

// The Terms version this person's account had accepted the last time the app saw it (lib/terms.tsx KNOWN_KEY), so
// a start without the profile (no signal, an older database) carries on instead of asking again.
export const termsKnown = (userId, version = TERMS) => ({
  'voltrix.termsKnown': JSON.stringify({ userId, version }),
});
