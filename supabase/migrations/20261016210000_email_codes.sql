-- Email codes and early access (release B+1, design-reach §4 and §2.7).
--
--   * Email mode (private.app_controls.email_mode): which screen the apps show after an email goes out.
--       'link' (the default): today's "Check your email" screens; the email carries a link. Nothing changes
--              until the owner moves the switch.
--       'both': the apps with the code screen ask for the 8-digit code; the email carries the code and, for
--              older builds, the link.
--       'code': the code only.
--     The email itself comes from Supabase's templates, which Ryan pastes when he moves the switch
--     (supabase/EMAIL-CODES.md: link, then both, then code). Older builds never read the mode; they follow
--     the link in the email, so they keep working in 'link' and 'both'.
--   * Early access (private.app_controls.early_access, off by default): while it is on, every new trainer
--     gets free access when their account is made, so a trainer who installs from an app store is never
--     stuck at a paywall with no way to pay. Turning it off later takes nobody's free access away; the
--     owner does that per trainer. The activity log notes each one.
--   * service_status() answers both, before and after sign-in, as it answers everything else on the
--     switches. A database without this migration answers neither, and the apps then behave as 'link'.
--   * The owner changes them with owner_set_email_mode() and owner_set_early_access(), owner only, each change
--     in the activity log. owner_app_controls() shows them with no change (it answers every column).
--     owner_set_app_controls() is not changed: it still refuses keys it doesn't know.
--
-- Builds on the owner centre (20261015090000_owner_centre.sql). service_status() is re-created with the same
-- signature and grants, after a checksum guard. Additive: no drops, truncates or deletes.

-- ---------- 0. Nothing changed underneath ----------

-- service_status() must still be what the owner centre left: if anything changed it since, this stops here,
-- before anything else, instead of quietly undoing that change. Then start from its current body, add the
-- two answers, and put the new checksum (md5 of pg_proc.prosrc) here.
do $$
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p
           where p.oid = to_regprocedure('public.service_status(text, text, integer)')))
     is distinct from 'c57ec19cd67fb8dd31fd97cfb08f71c9' then
    raise exception 'Email codes: public.service_status(text, text, integer) is not what this migration was written against. Start from its current body, add email_mode and early_access, and update the checksum.';
  end if;
end;
$$;

-- ---------- 1. The two switches ----------

alter table private.app_controls
  add column email_mode text not null default 'link'
    constraint app_controls_email_mode_check check (email_mode in ('link', 'both', 'code')),
  add column early_access boolean not null default false;

-- ---------- 2. service_status() answers both ----------

-- Before and after sign-in: maintenance, the oldest build allowed for this app and phone system, the appeal
-- contact, how emails confirm (email_mode) and whether Voltrix Coach is free during early access. Nothing
-- personal. p_build is the app's build number (null on the web). The same body as the owner centre's, plus
-- the last two answers; create or replace keeps its grants (anon and authenticated).
create or replace function public.service_status(p_app text default null, p_platform text default null, p_build integer default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'maintenance', c.maintenance,
           'message', c.maintenance_message,
           'back_by', c.maintenance_until,
           'min_build', m.min_build,
           'update_required', m.min_build > 0 and p_build is not null and p_build < m.min_build,
           'update_url', case p_app when 'coach' then c.update_url_coach when 'client' then c.update_url_client end,
           'contact', c.appeal_contact,
           'email_mode', c.email_mode,
           'early_access', c.early_access)
    from private.app_controls c
   cross join lateral (
     select case coalesce(p_app, '') || '_' || coalesce(p_platform, '')
              when 'coach_android' then c.min_coach_android
              when 'client_android' then c.min_client_android
              when 'coach_ios' then c.min_coach_ios
              when 'client_ios' then c.min_client_ios
              else 0 end as min_build) m
   where c.id;
$$;

-- ---------- 3. The owner's two switches ----------

-- Email mode: 'link', 'both' or 'code'. Paste the matching Supabase templates first (supabase/EMAIL-CODES.md).
-- Answers everything on Controls, as owner_set_app_controls() does. A change goes into the activity log.
create function public.owner_set_email_mode(p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_old text;
begin
  if p_mode is null or p_mode not in ('link', 'both', 'code') then
    raise exception 'Choose Link, Both or Code.' using errcode = '22023';
  end if;
  select c.email_mode into v_old from private.app_controls c where c.id for update;
  if v_old is distinct from p_mode then
    update private.app_controls c set email_mode = p_mode, updated_at = now(), updated_by = me where c.id;
    perform private.audit('app_settings', 'settings', null, 'Email mode', null,
                          jsonb_build_object('before', jsonb_build_object('email_mode', v_old),
                                             'after', jsonb_build_object('email_mode', p_mode)));
  end if;
  return public.owner_app_controls();
end;
$$;

-- Early access on or off. Off again takes nobody's free access away.
create function public.owner_set_early_access(p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_old boolean;
begin
  if p_on is null then
    raise exception 'Choose on or off.' using errcode = '22023';
  end if;
  select c.early_access into v_old from private.app_controls c where c.id for update;
  if v_old is distinct from p_on then
    update private.app_controls c set early_access = p_on, updated_at = now(), updated_by = me where c.id;
    perform private.audit('app_settings', 'settings', null, 'Early access', null,
                          jsonb_build_object('before', jsonb_build_object('early_access', v_old),
                                             'after', jsonb_build_object('early_access', p_on)));
  end if;
  return public.owner_app_controls();
end;
$$;

-- ---------- 4. Early access for new trainers ----------

-- While early access is on, a new trainer's profile is made with free access, and the activity log notes it
-- ("Database turned on free access for ..."). A problem with the log never stops the sign-up: the free access
-- still shows on the trainer in the Owner centre.
create function public.profiles_early_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text;
begin
  if not coalesce((select c.early_access from private.app_controls c where c.id), false) then
    return new;
  end if;
  new.free_access := true;
  begin
    select coalesce(nullif(btrim(new.full_name), ''), new.business_name, 'No name')
           || coalesce(' · ' || private.mask_email(u.email::text), '')
      into v_label
      from auth.users u where u.id = new.id;
    perform private.audit('free_access_on', 'person', new.id, coalesce(v_label, 'No name'),
                          'Early access was on when they signed up.', jsonb_build_object('early_access', true));
  exception when others then
    raise warning 'profiles_early_access: the free access of % was not logged (%: %)', new.id, sqlstate, sqlerrm;
  end;
  return new;
end;
$$;

create trigger profiles_early_access before insert on public.profiles
  for each row when (new.role = 'trainer' and not new.free_access and not new.is_admin)
  execute function public.profiles_early_access();

-- ---------- 5. Grants ----------

-- The owner's switches: signed-in only, and the functions themselves check for the owner.
revoke execute on function public.owner_set_email_mode(text), public.owner_set_early_access(boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.owner_set_email_mode(text), public.owner_set_early_access(boolean) to authenticated;

-- The trigger function is never called directly.
revoke execute on function public.profiles_early_access() from public, anon, authenticated, service_role;
