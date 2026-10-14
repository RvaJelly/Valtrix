-- Speed package B (b1-speed-b): what every one of the signed-in person's trainers allows them, in one call.
--
-- Voltrix's Home and Plan show a Book button for each trainer who takes bookings from the person. They asked
-- booking_info(trainer) once per trainer, and only after my_trainers_v2() had answered, so both screens waited one
-- round trip longer than the rest of what they show. my_booking_infos() answers booking_info() for every trainer
-- that my_trainers_v2() lists for the caller, leaving out archived links as the apps do, as one object keyed by
-- trainer id ({} when there are none). It calls booking_info() itself, so the answers are the same ones, by the same
-- rules (not linked, paused, off, lapsed), and the two can't drift apart.
--
-- Security: security invoker. It reads no table itself: my_trainers_v2() and booking_info() are the existing
-- functions every signed-in person may already run, each checks auth.uid() as before, and execute is granted and
-- revoked exactly as for booking_info(). Additive: one new function, nothing else is created, changed or dropped.
-- App builds without it keep asking booking_info() per trainer, and the new builds go back to that on a database
-- that doesn't have it yet (PGRST202).

create function public.my_booking_infos()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(t.trainer_id, public.booking_info(t.trainer_id)), '{}'::jsonb)
    from (
      select distinct m.trainer_id
        from public.my_trainers_v2() m
       where m.client_status is distinct from 'archived'
    ) t;
$$;

revoke execute on function public.my_booking_infos() from public, anon;
grant execute on function public.my_booking_infos() to authenticated;
