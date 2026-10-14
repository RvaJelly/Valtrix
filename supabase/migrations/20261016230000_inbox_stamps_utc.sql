-- Stamps and questions about the live inbox both in UTC (speed review, 2026-10-14).
--
--   * realtime.messages.inserted_at is a timestamp without time zone: realtime.send() stamps a message with the
--     sending transaction's now() in that session's time zone. Anyone can pick their session's time zone
--     (PostgREST honours "Prefer: timezone=..."), so a person who writes something that tells another person's
--     inbox (a chat message, a booking, a request) could stamp it hours in the past. my_inbox_since() would then
--     answer that nothing was sent meanwhile, and the other person's app would not load again after a dropped
--     connection.
--   * send_to_inbox() (the only caller of realtime.send()) now always stamps in UTC, and my_inbox_since() always
--     asks in UTC, whatever time zone the request picked. On Supabase the database's own time zone is UTC
--     already, so nothing else changes: the same stamps, the same answers, and Realtime's daily partitions (named
--     by UTC day) still fit.
--
-- Additive: two settings on existing functions; nothing is dropped, deleted or rewritten. Older app builds are
-- unaffected.

alter function public.send_to_inbox(uuid, text, jsonb) set timezone = 'UTC';
alter function public.my_inbox_since(integer) set timezone = 'UTC';
