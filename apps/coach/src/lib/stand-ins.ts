// The server's words in chat and calls, as keys (design-worldwide 7.8 and 7.9; server-texts.md sections 1.2 and 6).
//
// Stand-in words: where the server has no name it writes `Your trainer` (a trainer who hasn't given one) or `Client`
// in the name fields of a chat and a call (my_chats.other_name; call_payload's caller_name and callee_name), and
// `🎬 Reel` as the text of a message that shares a reel (messages.body, so my_chats.last_body). It keeps writing them
// for older builds. These builds recognise them in those fields only and show their own words in the person's
// language: a name on its own (a chat's title, a row of the Chats list, the call screen) shows noNameKey()'s words,
// and a sentence about the other person selects on `who` (whoIs() below: named, trainer, client or unknown), so the
// sentence for the no-name case is its own branch of the message, whole, and no English stand-in ever lands inside a
// translated sentence (DECISIONS.md:48-49).
//
// Sessions: where a session has no client and no title, series_clashes writes `Session` as a clash's name
// (20261011120000_round3.sql:1020; lib/repeats.ts in the coach app). isSessionStandIn() recognises it there, and the
// sentence about that clash is the no-name branch of its message. `Busy`, the other stand-in for such a session, is
// written only into the calendar link's events (calendar_feed, round3.sql:3098), which the calendar-feed function
// words itself (server/calendar.json event.busy); no screen of either app shows it.
//
// Refusals: the call screen compares the key of start_call's refusal, never its English (startFailedKey below).
//
// No `@/` imports, so Node's tests load it (tests/stand-ins.test.ts, tests/call-keys.test.ts). The same file in both
// apps.
import { lookup } from './error-lookup';

// Who a name field stands for: a real name, the server's stand-in for a trainer or a client who has none, or nothing
// yet (the name has not loaded).
export type Who = 'named' | 'trainer' | 'client' | 'unknown';

export function whoIs(name: string | null | undefined): Who {
  const value = typeof name === 'string' ? name.trim() : '';
  if (value === '') return 'unknown';
  if (value === 'Your trainer') return 'trainer';
  if (value === 'Client') return 'client';
  return 'named';
}

// The key of the words shown in place of a name standing on its own, for a stand-in; null for a real name, which
// shows as it is, and for no name at all, which each screen words its own way (shared.chat.person.chat, .call).
export function noNameKey(who: Who): 'shared.chat.person.yourTrainer' | 'shared.chat.person.client' | null {
  if (who === 'trainer') return 'shared.chat.person.yourTrainer';
  if (who === 'client') return 'shared.chat.person.client';
  return null;
}

// Whether the last message of a chat, as my_chats gives it, is a shared reel: my_chats has no shared_reel column
// (messages do, lib/social.ts isReelMessage), so the list recognises the text the database writes for one
// (20261008190000_comments_shares_story_likes.sql:376). A message someone types that reads the same shows the same.
export function isReelPreview(kind: string | null | undefined, body: string | null | undefined): boolean {
  return kind === 'text' && body === '🎬 Reel';
}

// Whether a clash's name, as series_clashes gives it, is the database's stand-in for a session with no client and no
// title. A title someone typed that reads the same shows the same.
export function isSessionStandIn(name: string | null | undefined): boolean {
  return typeof name === 'string' && name.trim() === 'Session';
}

// ---------- Refusals ----------

// What the apps read of the error map (i18n/data/error-map.json, written by i18n/tools/raises.mjs).
export type RefusalMap = {
  standIns?: readonly string[];
  exact: Readonly<Record<string, string>>;
  patterns?: readonly { re: string; key: string; name?: string; noName?: string }[];
};

// The key of a refusal from the database: a `vt:` hint (functions created from Release C on), else the error map's
// key for its sentence as lib/error-lookup.ts lookup() finds it (design-worldwide 7.9; raises.mjs's lookup(), straight
// or curly apostrophes alike, a name that is missing or a stand-in giving the no-name key); null for anything else
// (no connection, a sentence the map doesn't know).
export function refusalKey(error: unknown, map: RefusalMap): string | null {
  if (!error || typeof error !== 'object') return null;
  const { hint, message } = error as { hint?: unknown; message?: unknown };
  if (typeof hint === 'string' && hint.startsWith('vt:')) return hint.slice(3);
  return typeof message === 'string' ? (lookup(map, message)?.key ?? null) : null;
}

// The words the call screen shows when starting a call fails (app/(app)/call.tsx): its own sentence when start_call
// refused a call to oneself, matched by the refusal's key; any other failure (no connection, another refusal) the
// general one.
export function startFailedKey(
  error: unknown,
  map: RefusalMap,
): 'shared.chat.call.end.yourself' | 'shared.chat.call.end.startFailed' {
  return refusalKey(error, map) === 'errors.server.cantCallYourself'
    ? 'shared.chat.call.end.yourself'
    : 'shared.chat.call.end.startFailed';
}
