-- What was sent to me while my live connection was down (speed package A, 2026-10-13).
--
--   * The apps keep one private live channel per person, inbox:<their id>, and everything the database tells
--     them goes through public.send_to_inbox(), whose only call is realtime.send(). realtime.send() stores each
--     message in realtime.messages (Supabase keeps them at least 72 hours) before Realtime delivers it.
--   * When the live connection comes back (and on the first connection after the app opens), the apps used to
--     reload every open screen in case they had missed something. my_inbox_since() tells them whether anything
--     was in fact sent to them in the last p_seconds, so they reload only then.
--   * It answers only for the signed-in person's own inbox, and only which kinds of message, how many, and how
--     long ago the newest one was: never what they said, who sent them, or anything about anyone else's inbox.
--   * It answers complete: false when it can't vouch for the whole window: longer than a day, 200 messages or
--     more in it, or stored messages that don't reach back to the window's start (kept for a shorter time than
--     expected, or not stored at all). The apps then reload as before. Any error does the same.
--   * It reads realtime.messages as its owner with row security off: if the owner were ever subject to that
--     table's policies, the read fails with an error (and the apps reload as before) instead of quietly
--     answering that nothing was sent.
--
-- Additive: one new function; nothing is dropped, changed or deleted. Older app builds never call it.

create function public.my_inbox_since(p_seconds integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  me uuid := auth.uid();
  -- realtime.messages.inserted_at is the sending transaction's now() as a timestamp without time zone, in the
  -- database's time zone (UTC on Supabase), which localtimestamp matches.
  v_now timestamp := localtimestamp;
  v_seconds integer;
  v_from timestamp;
  v_rows integer;
  v_kinds jsonb;
  v_history boolean;
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if p_seconds is null or p_seconds < 0 then
    raise exception 'p_seconds must be 0 or more.' using errcode = '22023';
  end if;
  v_seconds := least(p_seconds, 86400);
  v_from := v_now - make_interval(secs => v_seconds);

  -- The newest 200 at most (realtime.messages has an index on inserted_at desc, topic for private broadcasts).
  with recent as (
    select m.event, m.inserted_at
      from realtime.messages m
     where m.topic = 'inbox:' || me::text
       and m.extension = 'broadcast'
       and m.private is true
       and m.inserted_at > v_from
     order by m.inserted_at desc
     limit 200
  ), kinds as (
    select coalesce(r.event, '') as event,
           count(*) as n,
           greatest(0, floor(extract(epoch from (v_now - max(r.inserted_at))) * 1000))::bigint as newest_ms
      from recent r
     group by coalesce(r.event, '')
  )
  select coalesce(sum(k.n), 0)::integer,
         coalesce(jsonb_object_agg(k.event, jsonb_build_object('count', k.n, 'newest_ms', k.newest_ms)), '{}'::jsonb)
    into v_rows, v_kinds
    from kinds k;

  -- The stored messages reach back to the window's start: something (anyone's) is kept from before it.
  v_history := exists (
    select 1
      from realtime.messages m
     where m.extension = 'broadcast'
       and m.private is true
       and m.inserted_at <= v_from);

  return jsonb_build_object(
    'complete', v_history and p_seconds <= 86400 and v_rows < 200,
    'seconds', v_seconds,
    'kinds', v_kinds);
end;
$$;

comment on function public.my_inbox_since(integer) is
  'Which kinds of message were sent to the signed-in person''s own live inbox in the last p_seconds (at most a '
  'day), how many, and how long ago the newest was (newest_ms). complete is false when that can''t be vouched '
  'for. The apps ask it when their live connection comes back, to reload only when something was missed.';

revoke execute on function public.my_inbox_since(integer) from public, anon, service_role;
grant execute on function public.my_inbox_since(integer) to authenticated;
