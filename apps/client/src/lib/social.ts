import { fmt, t, type Key } from '@/i18n/runtime';
import { newId } from '@/lib/chat';
import type { Reel, ReportReason } from '@/lib/posts';
import { supabase } from '@/lib/supabase';

// Comments and shares on reels, and who liked a post. Counts only include what the
// person would see: nothing from people blocked either way, no hidden or reported comments.

export type PostComment = {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  created_at: string;
  is_mine: boolean;
  // Their own comment, or any comment on their own reel.
  can_delete: boolean;
  // Only on this phone: a comment still being posted, or one that failed.
  pending?: 'sending' | 'failed';
};

export type PostCounts = { like_count: number; comment_count: number; liked_by_me: boolean };

export type Liker = { user_id: string; name: string | null; avatar_url: string | null; created_at: string };

export const COMMENT_MAX = 500;
export const COMMENTS_PER_PAGE = 50;

// The text of a chat message that shares a reel, as the database writes it (and checks it,
// 20261008190000_comments_shares_story_likes.sql). Older builds show it as it is; these builds recognise a shared reel
// by shared_reel (isReelMessage below), never by this text (design-worldwide 7.8).
// i18n-ignore: the database's stored stand-in for a shared reel, sent as the message's body, never shown as written
export const REEL_MESSAGE = '🎬 Reel';

// A message that shares a reel. The database sets shared_reel, and it stays true when the
// reel is deleted (post_id is then cleared), so the chat can say it is no longer available.
// A message someone types that happens to read "🎬 Reel" is just text.
export function isReelMessage(message: { kind: string; post_id?: string | null; shared_reel?: boolean }) {
  return message.kind === 'text' && (!!message.post_id || !!message.shared_reel);
}

// A count in compact form: 999, 1.2K, 12K, 1.2M in English, CLDR's short compact patterns in other languages, rounded
// toward zero so a count never shows more than it is (design-worldwide 4.4). Inside a sentence a count is an argument
// instead: `{count, number, compact}`, with `"count": "compact"` in the message's args for its plural.
export function compactCount(n: number) {
  return fmt().number(n, 'compact');
}

// Who a name stands for, so a sentence about a person selects its whole no-name sentence (design-worldwide 7.8): a
// real name; in the name field of a chat or a call (my_chats.other_name, call_payload's names), the server's stand-in
// for a trainer (`Your trainer`) or a client (`Client`) who hasn't given one, which the server keeps writing for older
// builds; or no name at all. A post's or comment's author has a name or none (standIns false).
export type Who = 'named' | 'trainer' | 'client' | 'unnamed';

export function whoOf(name: string | null | undefined): 'named' | 'unnamed';
export function whoOf(name: string | null | undefined, standIns: boolean): Who;
export function whoOf(name: string | null | undefined, standIns = false): Who {
  const value = typeof name === 'string' ? name.trim() : '';
  if (!value) return 'unnamed';
  if (standIns && value === 'Your trainer') return 'trainer';
  if (standIns && value === 'Client') return 'client';
  return 'named';
}

// The report reasons' words by their code (REPORT_REASONS, lib/owner-rules.ts; design-worldwide 7.7): each entry of
// i18n/en/content/reportReasons.json stores its code in `stored`. A code this build doesn't know shows its English
// label.
type ReasonKey = Extract<Key, `content.reportReasons.${string}`>;

export const REPORT_REASON_KEYS: Readonly<Record<string, ReasonKey>> = {
  child_safety: 'content.reportReasons.childSafety',
  intimate_image: 'content.reportReasons.intimateImage',
  threat: 'content.reportReasons.threat',
  self_harm: 'content.reportReasons.selfHarm',
  nudity: 'content.reportReasons.nudity',
  hate: 'content.reportReasons.hate',
  harassment: 'content.reportReasons.harassment',
  false_claims: 'content.reportReasons.falseClaims',
  copyright: 'content.reportReasons.copyright',
  dangerous: 'content.reportReasons.dangerous',
  impersonation: 'content.reportReasons.impersonation',
  scam: 'content.reportReasons.scam',
  underage: 'content.reportReasons.underage',
  spam: 'content.reportReasons.spam',
  inappropriate: 'content.reportReasons.inappropriate',
  other: 'content.reportReasons.other',
};

// The youngest anyone may be on Voltrix (the Terms), in the reason "Under 18".
const MIN_AGE = 18;

export function reasonLabel(reason: { code: string; label: string }): string {
  const key = Object.hasOwn(REPORT_REASON_KEYS, reason.code) ? REPORT_REASON_KEYS[reason.code] : undefined;
  if (!key) return reason.label;
  return key === 'content.reportReasons.underage' ? t(key, { age: MIN_AGE }) : t(key);
}

// What the error map gives (i18n/data/error-map.json, written by i18n/tools/raises.mjs): the database's sentences to
// their keys.
export type RefusalMap = { exact: Readonly<Record<string, string>> };

// The key of a refusal from the database: its `vt:` hint (functions made from Release C on), else the error map's key
// for its sentence, with straight or curly apostrophes; null for anything else. PostgREST's errors are plain objects,
// not Errors, so this reads their fields.
function refusalKey(error: unknown, map: RefusalMap): string | null {
  if (!error || typeof error !== 'object') return null;
  const { hint, message } = error as { hint?: unknown; message?: unknown };
  if (typeof hint === 'string' && hint.startsWith('vt:')) return hint.slice(3);
  if (typeof message !== 'string') return null;
  const sentence = message.trim();
  return map.exact[sentence] ?? map.exact[sentence.replace(/’/g, "'")] ?? null;
}

// What the share sheet says when sending a reel in a chat failed: its own sentence when the database refused the reel
// (send_reel_check's `This reel can't be shared`, errors.server.reelCantShared), found by the refusal's key and never
// by its English; the general one for anything else (no connection, another refusal).
export function sendFailedKey(
  error: unknown,
  map: RefusalMap,
): 'shared.social.share.refused' | 'shared.social.share.sendFailed' {
  return refusalKey(error, map) === 'errors.server.reelCantShared'
    ? 'shared.social.share.refused'
    : 'shared.social.share.sendFailed';
}

// A failure the report form words itself, by its key.
export class SocialError extends Error {
  readonly key: 'shared.social.report.commentGone' | 'shared.social.report.notReady';
  constructor(key: SocialError['key']) {
    super(key);
    this.key = key;
  }
}

// post_counts takes up to 100 posts at a time.
const COUNTS_BATCH = 100;

export async function loadCounts(postIds: string[]): Promise<Map<string, PostCounts>> {
  const counts = new Map<string, PostCounts>();
  const ids = [...new Set(postIds)];
  // Lots of stories (everyone's from the last day) can be more than one batch.
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += COUNTS_BATCH) batches.push(ids.slice(i, i + COUNTS_BATCH));
  const results = await Promise.all(batches.map((batch) => supabase.rpc('post_counts', { p_ids: batch })));
  for (const { data, error } of results) {
    if (error) throw error;
    for (const row of (data ?? []) as (PostCounts & { post_id: string })[]) {
      counts.set(row.post_id, {
        like_count: Number(row.like_count),
        comment_count: Number(row.comment_count),
        liked_by_me: !!row.liked_by_me,
      });
    }
  }
  return counts;
}

// Reels by id, for reels sent in a chat. Reels the person can't see (deleted, hidden,
// reported or from someone blocked) are left out.
export async function loadReelsByIds(ids: string[]): Promise<Reel[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.rpc('reels_by_ids', { p_ids: ids.slice(0, 100) });
  if (error) throw error;
  return ((data ?? []) as Reel[]).map((r) => ({
    ...r,
    like_count: Number(r.like_count),
    comment_count: Number(r.comment_count),
    duration_seconds: r.duration_seconds == null ? null : Number(r.duration_seconds),
  }));
}

// Newest first. Pass the oldest comment's time to get the ones before it.
export async function loadComments(postId: string, before?: string): Promise<PostComment[]> {
  const { data, error } = await supabase.rpc(
    'post_comments_for',
    before ? { p_post: postId, p_before: before } : { p_post: postId },
  );
  if (error) throw error;
  return (data ?? []) as PostComment[];
}

export async function addComment(id: string, postId: string, body: string) {
  const { error } = await supabase.from('post_comments').insert({ id, post_id: postId, body: body.trim() });
  // Sent twice (a retry after a slow network): the first one arrived.
  if (error && error.code !== '23505') throw error;
}

export async function deleteComment(id: string) {
  const { error } = await supabase.from('post_comments').delete().eq('id', id);
  if (error) throw error;
}

export async function reportComment(id: string, reason: ReportReason) {
  const { error } = await supabase.from('comment_reports').insert({ comment_id: id, reason });
  // Reported twice (a retry after a slow network): the first one arrived.
  if (!error || error.code === '23505') return;
  // Deleted meanwhile, or no longer something this person can see (for example after a block).
  if (error.code === '42501' || error.code === '23503') throw new SocialError('shared.social.report.commentGone');
  throw error;
}

// Who liked one of your own posts, newest first.
export async function loadLikers(postId: string): Promise<Liker[]> {
  const { data, error } = await supabase.rpc('post_likers', { p_post: postId });
  if (error) throw error;
  return (data ?? []) as Liker[];
}

// Sends a reel in a chat. The database checks the reel can be shared and sets the text.
export async function sendReelInChat(chatId: string, postId: string) {
  const { error } = await supabase
    .from('messages')
    .insert({ id: newId(), chat_id: chatId, kind: 'text', body: REEL_MESSAGE, post_id: postId });
  if (error) throw error;
}
