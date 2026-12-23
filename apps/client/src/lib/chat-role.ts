// Which side of a chat this app shows. Voltrix is the client's app; a trainer who
// signs in here sees the chats where they are someone's client.
export const CHAT_ROLE: 'trainer' | 'client' = 'client';

// What the app does when a call rings for this side (ring() in lib/chat-live.tsx), from what it knows at that
// moment. Pure, so tests/ring-screen.test.ts checks every case. One call has one screen: a call whose screen is open
// already, opened by its address (a notification tapped, Join in the chat) before that screen has told lib/calls it is
// the current call, is recognised by its id in the route and never opened a second time.
export type RingState = {
  // The Face ID or fingerprint lock shows: only the ringtone plays until the app is unlocked.
  locked: boolean;
  // This phone already opened the call's screen (or found it open).
  rang: boolean;
  // The call already rings behind the lock.
  waiting: boolean;
  // Some call already rings behind the lock, so the ringtone plays.
  anyWaiting: boolean;
  // The call lib/calls knows is on screen (the call screen says so once it starts), or null.
  current: string | null;
  // The call whose screen the route shows now (the call screen's address carries its id), or null.
  onScreen: string | null;
};

export type RingStep =
  // Nothing: it rang already, it rings behind the lock already, or the lock shows and a call is on screen.
  | 'nothing'
  // Locked: play the ringtone and wait for the unlock.
  | 'tone'
  // Locked: wait for the unlock; the ringtone plays for another call already.
  | 'wait'
  // The call's own screen is open: remember that it rang, open nothing.
  | 'onScreen'
  // Another call is on screen: open this one once the phone is free.
  | 'defer'
  // Open the call screen.
  | 'open';

export function ringStep(id: string, s: RingState): RingStep {
  if (s.locked) {
    if (s.rang || s.waiting || s.current || s.onScreen === id) return 'nothing';
    return s.anyWaiting ? 'wait' : 'tone';
  }
  if (s.rang) return 'nothing';
  if (s.onScreen === id || s.current === id) return 'onScreen';
  // Another call has started: this one opens once the phone is free (lib/calls says so, and ring() runs again).
  // Only a started call holds it back: a screen that is only in the route (opened by its address, or closing after
  // its call ended) never says the phone is free, so a call deferred for it would never open.
  if (s.current) return 'defer';
  return 'open';
}
