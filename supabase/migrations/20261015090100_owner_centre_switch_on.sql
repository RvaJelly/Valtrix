-- Owner centre, step 2: switch on the per-request check (bans, ended sessions, maintenance, minimum app
-- version) for the Data API. Kept apart from 20261015090000_owner_centre.sql so the functions can be smoke-
-- tested on live first (select public.check_request() as a normal user must return without error).
-- Undo (one line, no deploy needed): alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticator') then
    execute 'alter role authenticator set pgrst.db_pre_request = ''public.check_request''';
  end if;
end $$;
notify pgrst, 'reload config';
