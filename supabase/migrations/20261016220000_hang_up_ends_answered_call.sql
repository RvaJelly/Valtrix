-- Release B+1: hanging up always ends the call.
--
-- The caller's app sends 'cancel' when the person hangs up while their screen still says the call is ringing.
-- When the other person answered a moment before, the call is already 'accepted' on the server, and 'cancel'
-- only ever finished a ringing call, so the call stayed 'accepted': the person who answered was left on a call
-- with nobody, and anyone else calling either of them was told they were busy until one of them started a new
-- call (start_call clears it) or four hours passed. Apps from Release A and Release B send
-- 'cancel' that way, so the server now treats the caller's 'cancel' on an answered call as hanging up ('ended').
-- Apps from this release send 'end', which already does the right thing in every state on every database, so
-- they hang up correctly even on a database without this change.
--
-- Same as 20261009154200_reels_calls_and_access_rules.sql otherwise: 'missed' (the caller's app giving up after
-- ringing) and 'decline' (the person called saying no on a phone still ringing) still change only a ringing
-- call, because the call may have been answered on purpose (on another device, or just in time) and must go on.
create or replace function public.update_call(p_call uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  k public.calls;
  answered_here boolean := false;
begin
  select * into k from public.calls where id = p_call and (caller_id = me or callee_id = me) for update;
  if not found then
    raise exception 'Call not found' using errcode = '42501';
  end if;

  if p_action = 'accept' then
    if k.callee_id = me and k.status = 'ringing' then
      if k.created_at < now() - interval '60 seconds' then
        k := public.finish_call(k.id, 'missed');
      else
        update public.calls set status = 'accepted', answered_at = now() where id = k.id returning * into k;
        answered_here := true;
        perform public.announce_call(k);
      end if;
    end if;
    return public.call_payload(k) || jsonb_build_object('answered_here', answered_here);
  elsif p_action = 'decline' then
    if k.callee_id = me and k.status = 'ringing' then
      k := public.finish_call(k.id, 'declined');
    end if;
  elsif p_action in ('cancel', 'missed') then
    if k.caller_id = me and k.status = 'ringing' then
      k := public.finish_call(k.id, case when p_action = 'missed' then 'missed' else 'cancelled' end);
    -- The caller hung up just as the call was answered: that ends it for both people.
    elsif p_action = 'cancel' and k.caller_id = me and k.status = 'accepted' then
      k := public.finish_call(k.id, 'ended');
    end if;
  elsif p_action = 'end' then
    if k.status = 'accepted' then
      k := public.finish_call(k.id, 'ended');
    elsif k.status = 'ringing' then
      k := public.finish_call(k.id, case when k.caller_id = me then 'cancelled' else 'declined' end);
    end if;
  else
    raise exception 'Unknown call action %', p_action using errcode = '22023';
  end if;
  return public.call_payload(k);
end;
$$;

revoke execute on function public.update_call(uuid, text) from public, anon;
grant execute on function public.update_call(uuid, text) to authenticated;
