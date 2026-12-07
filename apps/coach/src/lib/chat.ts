import { t } from '@/i18n/runtime';
import { CHAT_ROLE } from '@/lib/chat-role';
import { dayMonthShort, dayOffset, minutesSeconds, relativeDay, shortDate, time24, weekdayLong } from '@/lib/format';
import { isReelPreview, noNameKey, whoIs } from '@/lib/stand-ins';
import { supabase } from '@/lib/supabase';

// Chat between a trainer (Voltrix Coach) and their client (Voltrix), like WhatsApp.
// A chat is one trainer-client link, so its id is the id of that client record.

export type CallInfo = {
  id: string;
  video: boolean;
  status: CallStatus;
  caller_id: string;
  answered_at: string | null;
  ended_at: string | null;
};

export type CallStatus = 'ringing' | 'accepted' | 'declined' | 'missed' | 'cancelled' | 'busy' | 'ended';

export type Message = {
  id: string;
  chat_id: string;
  sender_id: string;
  kind: 'text' | 'image' | 'call';
  body: string | null;
  media_path: string | null;
  call_id: string | null;
  call?: CallInfo | null;
  // A reel sent in the chat. Cleared when the reel is deleted; shared_reel stays true.
  post_id?: string | null;
  shared_reel?: boolean;
  created_at: string;
  read_at: string | null;
  // Only on this phone: a message still being sent, or one that failed.
  pending?: 'sending' | 'failed';
  // A photo picked on this phone, shown until the upload is done.
  local_uri?: string;
};

export type ChatSummary = {
  chat_id: string;
  other_id: string;
  other_name: string;
  other_avatar: string | null;
  last_id: string | null;
  last_kind: Message['kind'] | null;
  last_body: string | null;
  last_sender_id: string | null;
  last_read_at: string | null;
  last_at: string | null;
  last_call_video: boolean | null;
  last_call_status: CallStatus | null;
  last_call_answered_at: string | null;
  last_call_ended_at: string | null;
  unread: number;
};

const MESSAGE_COLUMNS =
  'id, chat_id, sender_id, kind, body, media_path, call_id, post_id, shared_reel, created_at, read_at, call:calls(id, video, status, caller_id, answered_at, ended_at)';
const PAGE = 40;
const BUCKET = 'chat';

export function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // Older phones: a random version 4 id.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function loadChats(): Promise<ChatSummary[]> {
  const { data, error } = await supabase.rpc('my_chats', { p_as: CHAT_ROLE });
  if (error) throw error;
  return ((data ?? []) as ChatSummary[]).map((c) => ({ ...c, unread: Number(c.unread) }));
}

// Newest first. Pass the oldest message's time to get the ones before it.
export async function loadMessages(chatId: string, before?: string): Promise<Message[]> {
  let query = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('chat_id', chatId)
    .order('created_at', { ascending: false })
    .limit(PAGE);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as Message[];
}

export const MESSAGES_PER_PAGE = PAGE;

export async function sendText(chatId: string, id: string, body: string) {
  const { error } = await supabase.from('messages').insert({ id, chat_id: chatId, kind: 'text', body });
  // Sent twice (a retry after a slow network): the first one arrived.
  if (error && error.code !== '23505') throw error;
}

export async function sendPhoto(
  chatId: string,
  id: string,
  photo: { bytes: ArrayBuffer | Uint8Array; mimeType: string; extension: string },
  caption: string | null,
) {
  const path = `${chatId}/${id}.${photo.extension}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo.bytes, { contentType: photo.mimeType });
  // A retry after the upload got through but the answer was lost: the photo is already there.
  if (uploadError && !/exists|duplicate/i.test(uploadError.message)) throw uploadError;
  const { error } = await supabase
    .from('messages')
    .insert({ id, chat_id: chatId, kind: 'image', media_path: path, body: caption?.trim() || null });
  if (error && error.code !== '23505') {
    await supabase.storage
      .from(BUCKET)
      .remove([path])
      .catch(() => {});
    throw error;
  }
}

// Delete for everyone.
export async function deleteMessage(message: Pick<Message, 'id' | 'media_path'>) {
  const { error } = await supabase.from('messages').delete().eq('id', message.id);
  if (error) throw error;
  if (message.media_path) {
    await supabase.storage
      .from(BUCKET)
      .remove([message.media_path])
      .catch(() => {});
  }
}

export async function markRead(chatId: string) {
  const { error } = await supabase.rpc('mark_chat_read', { p_chat: chatId });
  if (error) throw error;
}

// Chat photos are private, so they are shown through links that work for an hour.
const signed = new Map<string, { url: string; expires: number }>();

export function cachedPhotoUrl(path: string) {
  const hit = signed.get(path);
  return hit && hit.expires > Date.now() ? hit.url : null;
}

export async function photoUrls(paths: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const missing: string[] = [];
  for (const path of new Set(paths)) {
    const hit = cachedPhotoUrl(path);
    if (hit) result[path] = hit;
    else missing.push(path);
  }
  if (missing.length) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(missing, 3600);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) {
        signed.set(item.path, { url: item.signedUrl, expires: Date.now() + 50 * 60_000 });
        result[item.path] = item.signedUrl;
      }
    }
  }
  return result;
}

// Removes the photos this person sent in their chats, also ones that have ended, before their account is deleted.
// A trainer's account takes its chats with it, so the trainer clears whole chats.
export async function removeMyChatPhotos() {
  const chats = await loadChats().catch(() => [] as ChatSummary[]);
  for (const chat of chats) {
    for (let round = 0; round < 20; round++) {
      const { data } = await supabase.storage.from(BUCKET).list(chat.chat_id, { limit: 1000 });
      const paths = (data ?? []).map((f) => `${chat.chat_id}/${f.name}`);
      if (!paths.length) break;
      const { data: removed, error } = await supabase.storage.from(BUCKET).remove(paths);
      // Only the person's own photos can be removed; stop when nothing more goes.
      if (error || !removed?.length) break;
    }
  }
  // Then the photos they sent in chats that have ended (the client left or was archived), which no
  // chat lists any more. An older database without my_chat_photos answers an error: nothing more to do.
  for (let round = 0; round < 10; round++) {
    const { data, error } = await supabase.rpc('my_chat_photos');
    const paths = ((data ?? []) as string[]).slice(0, 1000);
    if (error || !paths.length) break;
    const { data: removed, error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
    if (removeError || !removed?.length) break;
  }
}

// ---------- Words shown in the app ----------
// In the person's language (i18n/en/shared/chat.json), with times and lengths from the format helpers (lib/format.ts).

// The other person's name where it stands on its own (a chat's title, a row of the Chats list, the call screen): their
// name as it comes, the app's words for the server's stand-in (lib/stand-ins.ts), or `unknown`'s words while no name
// has loaded.
export function shownName(
  name: string | null | undefined,
  unknown: 'shared.chat.person.chat' | 'shared.chat.person.call' = 'shared.chat.person.chat',
) {
  const who = whoIs(name);
  const standIn = noNameKey(who);
  if (standIn) return t(standIn);
  if (who === 'unknown') return t(unknown);
  return name as string;
}

// The arguments of a sentence about the other person (`who` and `name` in shared.chat): a stand-in or a missing name
// selects the sentence's own no-name words and never shows inside it. `first`: the first word of the name only, as in
// "Say hi to Naledi".
export function aboutThem(name: string | null | undefined, first = false) {
  const who = whoIs(name);
  const full = who === 'named' ? (name as string) : '';
  return { who, name: first ? full.split(' ')[0] || full : full };
}

export function callDuration(call: Pick<CallInfo, 'answered_at' | 'ended_at'>) {
  if (!call.answered_at || !call.ended_at) return null;
  const seconds = Math.max(0, Math.round((Date.parse(call.ended_at) - Date.parse(call.answered_at)) / 1000));
  return formatSeconds(seconds);
}

// '4:05', and from an hour '1:02:03', in the person's digits (fmt().timer).
export function formatSeconds(total: number) {
  return minutesSeconds(total);
}

// "Missed voice call", "Video call · 3:12", "Voice call · no answer"...
export function callLabel(
  call: Pick<CallInfo, 'video' | 'status' | 'caller_id' | 'answered_at' | 'ended_at'>,
  myId: string,
) {
  const kind = call.video ? 'video' : 'voice';
  const mine = call.caller_id === myId;
  const length = callDuration(call);
  if (call.status === 'ended' && length) return t('shared.chat.line.talked', { kind, length });
  if (call.status === 'ended' || call.status === 'accepted') return t('shared.chat.line.call', { kind });
  if (call.status === 'ringing') return mine ? t('shared.chat.line.calling') : t('shared.chat.line.incoming', { kind });
  if (mine) {
    if (call.status === 'declined') return t('shared.chat.line.declined', { kind });
    if (call.status === 'busy') return t('shared.chat.line.busy', { kind });
    if (call.status === 'cancelled') return t('shared.chat.line.cancelled', { kind });
    return t('shared.chat.line.noAnswer', { kind });
  }
  return t('shared.chat.line.missed', { kind });
}

export function isMissedCall(call: Pick<CallInfo, 'status' | 'caller_id'>, myId: string) {
  return call.caller_id !== myId && ['missed', 'cancelled', 'busy'].includes(call.status);
}

// One line for the chat list.
export function previewOf(chat: ChatSummary, myId: string) {
  if (!chat.last_kind) return t('shared.chat.preview.sayHi');
  if (chat.last_kind === 'call' && chat.last_call_status) {
    return callLabel(
      {
        video: !!chat.last_call_video,
        status: chat.last_call_status,
        caller_id: chat.last_sender_id ?? '',
        answered_at: chat.last_call_answered_at,
        ended_at: chat.last_call_ended_at,
      },
      myId,
    );
  }
  // A caption is the person's own words, shown as typed after the camera.
  if (chat.last_kind === 'image') return chat.last_body ? `📷 ${chat.last_body}` : t('shared.chat.preview.photo');
  if (isReelPreview(chat.last_kind, chat.last_body)) return t('shared.chat.preview.reel');
  return chat.last_body ?? '';
}

// Whether previewOf() shows the person's own words (a message, a photo's caption) rather than the app's.
export function previewIsTyped(chat: ChatSummary) {
  if (chat.last_kind === 'call' && chat.last_call_status) return false;
  if (chat.last_kind === 'image') return !!chat.last_body;
  if (!chat.last_kind || isReelPreview(chat.last_kind, chat.last_body)) return false;
  return true;
}

export function timeOf(iso: string) {
  return time24(new Date(iso));
}

// Days are compared as days on the phone's clock (dayOffset, formats.md 3.7), never by their words.

// "Today", "Yesterday", "Monday", or "Sat 3 Oct" (with the year when it isn't this year).
export function dayLabel(iso: string, now = new Date()) {
  const day = new Date(iso);
  const offset = dayOffset(day, now);
  if (offset === 0 || offset === -1) return relativeDay(day, now) as string;
  const days = (now.getTime() - day.getTime()) / 86_400_000;
  if (days < 6) return weekdayLong(day);
  return shortDate(day, now);
}

// For the chat list: the time today, "Yesterday", the weekday, or the date.
export function shortWhen(iso: string, now = new Date()) {
  const day = new Date(iso);
  const offset = dayOffset(day, now);
  if (offset === 0) return timeOf(iso);
  if (offset === -1) return relativeDay(day, now) as string;
  const days = (now.getTime() - day.getTime()) / 86_400_000;
  if (days < 6) return weekdayLong(day);
  return dayMonthShort(day);
}

// Whether two times fall on the same day on the phone's clock: the chat's day headings.
export function sameDay(a: string, b: string) {
  return dayOffset(a, new Date(b)) === 0;
}
