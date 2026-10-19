-- Speed (package E, 2026-10-13): one round trip for reels and for the owner's badge, and indexes for growth.
--
--   * feed_reels_v2(before): feed_reels() with each reel's likes, "liked by me" and comment count as
--     post_counts() gives them, in one call. The apps asked feed_reels() and then post_counts() for every 20
--     reels, two round trips before the reels showed. It is built from those two functions, so it answers
--     exactly what the two calls together answered and follows any later change to either. feed_reels() and
--     post_counts() stay as they are: builds already on phones call them, and the new builds fall back to them
--     on a database without this file.
--   * owner_badge(): only what the owner's badge shows (open reports, and how many are urgent), for the owner
--     only, with the same check as owner_numbers() (private.assert_owner()). The badge used to run the whole
--     Numbers report (every profile, login, device, post and comment) at every start, every return to the app
--     and every new report.
--   * Indexes, for when Voltrix has many people (nothing is slow today): the owner's People list, newest
--     first; the trainers who can be listed (list_trainers(), so list_trainers_v2() and the client app's
--     reels and stories, and trainer_distances()), a small part of profiles; comments by time (the Numbers
--     page); a client's sessions by time (my_sessions_v3()). Plain create index, not concurrently: each
--     migration is applied whole, as one transaction, and at today's sizes each index takes milliseconds.
--   * No trigram index for the owner's search: owner_people() matches the email in auth.users in the same
--     condition as the names, so an index on profiles' names can't serve it (checked with EXPLAIN on a
--     replica), and every profile change would pay for it.
--
-- Additive: two new functions and four indexes. Nothing existing is re-created, dropped, truncated or
-- deleted, so every function a build on a phone calls answers as before. Needs the owner centre
-- (20261015090000_owner_centre.sql: private.reports, private.assert_owner()) applied first.

-- ---------- 1. Reels with their counts, in one call ----------

-- The same rows, in the same order, as feed_reels(before), with like_count, liked_by_me and comment_count as
-- post_counts() answers them for those reels (likes and comments the person would see: nothing from people
-- blocked either way, no hidden or reported comments). A reel post_counts() doesn't answer for keeps
-- feed_reels()'s own like count and a comment count of 0, as the apps did. Security invoker: it reads nothing
-- itself, and both functions it calls check who is asking.
create function public.feed_reels_v2(before timestamptz default null)
returns table (
  id uuid,
  author_id uuid,
  author_name text,
  author_avatar text,
  media_path text,
  caption text,
  duration_seconds numeric,
  created_at timestamptz,
  like_count bigint,
  liked_by_me boolean,
  is_mine boolean,
  comment_count bigint
)
language sql
stable
set search_path = ''
as $$
  with page as (
    select f.*
      from public.feed_reels(before) with ordinality
           as f(id, author_id, author_name, author_avatar, media_path, caption, duration_seconds, created_at,
                like_count, liked_by_me, is_mine, n)
  )
  select r.id, r.author_id, r.author_name, r.author_avatar, r.media_path, r.caption, r.duration_seconds, r.created_at,
         coalesce(k.like_count, r.like_count), coalesce(k.liked_by_me, r.liked_by_me), r.is_mine,
         coalesce(k.comment_count, 0)
    from page r
    left join public.post_counts(array(select p.id from page p)) k on k.post_id = r.id
   order by r.n;
$$;

revoke execute on function public.feed_reels_v2(timestamptz) from public, anon;
grant execute on function public.feed_reels_v2(timestamptz) to authenticated;

-- ---------- 2. The owner's badge ----------

-- {"open_reports": n, "urgent_reports": n}: the open reports in the owner's inbox, and how many of them are
-- urgent (a child, an intimate image, a threat or self-harm). Anyone else gets the owner functions' refusal
-- (42501 "Only the Voltrix owner can do that.") and nothing else; with the authenticator app required, the
-- owner needs it first, as for owner_numbers().
create function public.owner_badge()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return (select jsonb_build_object('open_reports', count(*), 'urgent_reports', count(*) filter (where r.urgent))
            from private.reports r
           where r.status = 'open');
end;
$$;

-- As owner_numbers(): live grants every new function in public to anon, authenticated and service_role.
revoke execute on function public.owner_badge() from public, anon, authenticated, service_role;
grant execute on function public.owner_badge() to authenticated;

-- ---------- 3. Indexes for growth ----------

-- The owner's People list: newest first, 50 at a time from the last row (owner_people(), order by created_at
-- desc, id desc).
create index profiles_joined_idx on public.profiles (created_at desc, id desc);

-- The trainers list_trainers() can list (it then checks each one's plan, blocks, the owner's flags and ghost
-- mode), in its order. Clients, most of profiles, aren't in it.
create index profiles_listed_trainers_idx on public.profiles (full_name, business_name)
  where role = 'trainer' and business_name is not null;

-- Comments in the last 7 days (owner_numbers()).
create index post_comments_created_idx on public.post_comments (created_at);

-- A client's sessions between two dates (my_sessions_v3(), the client app's Plan and Home). Serves everything
-- sessions_client_id_idx does too; that one stays, so nothing is dropped.
create index sessions_client_starts_idx on public.sessions (client_id, starts_at);
