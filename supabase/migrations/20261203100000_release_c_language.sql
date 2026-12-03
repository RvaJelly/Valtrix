-- Release C, file 1 of 4: each person's language on the server (docs/worldwide/DESIGN.md 2.5, 8.3, 15.1).
--
--   * profiles gains locale (the app language the person chose last, a BCP 47 tag), locale_chosen_at (when)
--     and formats (their region formats: region, hour cycle, first day of the week, digits). They are not
--     put inside profiles.preferences: the apps write that whole object back with the keys they know
--     (apps/coach/src/lib/settings.tsx:164-170), so an older build on another phone would erase them.
--     No existing row changes: people who used Voltrix before keep nulls, and the apps keep today's look
--     for them (DESIGN 2.8).
--   * set_my_language() is the only way the apps write them. It keeps the newest choice, so two phones that
--     chose at different times end with the later one. It checks only the shape of the tag, never a list of
--     languages, so a newer build that adds a language, or a tester build, is never refused by a list
--     frozen in this file.
--   * At sign-up the apps put the chosen language in the sign-up metadata (options.data.locale). A trigger
--     on profiles copies it while handle_new_user() makes the profile, in the transaction that makes the
--     user, so the language is there before anything can read the profile (the email hook reads it,
--     DESIGN 7.3). handle_new_user() is not touched, no trigger is added to auth.users, and nothing here
--     writes auth.users.
--   * The Terms proof (terms_acceptances) keeps the app language the person accepted in and whether the
--     short legal texts were shown in English or as a translated summary (DESIGN 8.2, 8.3). record_terms()
--     is re-created to store both when an app sends them; everything else it does is unchanged, and an
--     older app, which sends neither, gets exactly today's answers.
--   * The health form keeps the language its questions were shown in. save_health_form_v2() saves the form
--     through save_health_form() and then the language. An older build re-signing with save_health_form()
--     clears it, so a form never keeps a language its questions were not shown in.
--   * Every refusal a function here makes carries hint 'vt:<key>' (DESIGN 7.9): the apps show the key's
--     words in the person's language, older apps the English sentence as before.
--
-- Builds on Release B (20261016230000_inbox_stamps_utc.sql and everything before it). Additive: new
-- columns are nullable, nothing is dropped or renamed, no data changes, and record_terms() keeps its
-- signature and grants.

-- ---------- 0. Nothing changed underneath ----------

-- record_terms() is re-created in section 4 and must still be what Release A's terms migration
-- (20261011130000_terms.sql) left. If anything changed it since, or this file was applied already, this
-- stops here, before anything else, instead of quietly undoing that change: start from its current body,
-- add locale and shown, and put the new checksum (md5 of pg_proc.prosrc) here. save_health_form_v2()
-- (section 5) calls save_health_form(), which must exist.
do $$
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.record_terms(uuid,jsonb,text)')))
     is distinct from 'bb55d5242397c07e7aaaf228a683c7f2' then
    raise exception 'Release C language: public.record_terms(uuid,jsonb,text) is not what this migration was written against. Start from its current body, add locale and shown, and update the checksum.';
  end if;
  if to_regprocedure('public.save_health_form(jsonb,text,text,text,text)') is null then
    raise exception 'Release C language: public.save_health_form(jsonb,text,text,text,text) is missing; this migration builds on round 3 (20261011120000_round3.sql).';
  end if;
end $$;

-- ---------- 1. The language and formats on the account ----------

-- A tag is well formed when it is at most 16 characters of language (2 or 3 lower-case letters), an
-- optional script (an upper-case letter and three lower-case ones) and an optional region (two upper-case
-- letters or three digits): 'zu', 'pt-BR', 'sr-Latn', 'es-419', 'zh-Hant-TW'. The same check is written in
-- each column and function below. Formats hold only the keys of DESIGN 2.4 (region, hourCycle, firstDay,
-- digits, and kept: today's look kept for someone who used Voltrix before Release C); what each holds is
-- for the apps and the server's format rule to read (i18n/core/format/server.ts), which ignore a value they
-- don't know.
alter table public.profiles
  add column locale text
    constraint profiles_locale_check check (
      locale is null
      or (char_length(locale) <= 16 and locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$')),
  add column locale_chosen_at timestamptz,
  add column formats jsonb
    constraint profiles_formats_check check (
      formats is null
      or (jsonb_typeof(formats) = 'object'
          and octet_length(formats::text) <= 512
          and formats - array['region', 'hourCycle', 'firstDay', 'digits', 'kept'] = '{}'::jsonb));

comment on column public.profiles.locale is
  'The app language the person chose last (a BCP 47 tag such as zu or pt-BR). Null: never chosen in a Release C build. '
  'Written only by set_my_language() and, at sign-up, from the sign-up metadata (profiles_signup_locale).';
comment on column public.profiles.locale_chosen_at is
  'When locale was chosen (never later than the database clock). set_my_language() keeps the newest choice.';
comment on column public.profiles.formats is
  'The person''s region formats, chosen with the language: {region, hourCycle, firstDay, digits, kept}, each null '
  'for automatic. Null: never chosen. Written only by set_my_language().';

-- The person reads these with the rest of their row (the table's select grant and profiles_select_own). No
-- update grant: they change only through set_my_language().

-- ---------- 2. Choosing a language ----------

-- The signed-in person's language, formats and when they chose them. Keeps the newest choice: nothing
-- changes when p_chosen_at is not after the stored locale_chosen_at. p_chosen_at is when the person chose
-- on their phone; a phone whose clock runs ahead cannot claim the future, so it is taken as now() at the
-- latest (and as now() when null). A null p_formats leaves the stored formats as they are; keys DESIGN 2.4
-- doesn't name are left out (a newer build's), and formats that would still not fit are left as stored, so
-- a choice is never refused for its formats. Refuses only a tag that isn't well formed: any well-formed tag
-- is taken, including one no list names. Answers what is stored after the call: {locale, locale_chosen_at,
-- formats}.
create function public.set_my_language(p_locale text, p_formats jsonb, p_chosen_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_at timestamptz := least(coalesce(p_chosen_at, now()), now());
  v_formats jsonb;
  answer jsonb;
begin
  -- An account deleted while its sign-in is still valid has no profile: refused like signed out.
  if me is null or not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';
  end if;
  if p_locale is null
     or char_length(p_locale) > 16
     or p_locale !~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$' then
    raise exception 'That language code isn''t valid.'
      using errcode = '22023', hint = 'vt:errors.server.language.invalid', detail = '{}';
  end if;
  if jsonb_typeof(p_formats) = 'object' then
    select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
      into v_formats
      from jsonb_each(p_formats) e
     where e.key in ('region', 'hourCycle', 'firstDay', 'digits', 'kept');
    if octet_length(v_formats::text) > 512 then
      v_formats := null;
    end if;
  end if;
  -- One statement, so of two calls at once the later choice wins whichever runs first.
  update public.profiles p
     set locale = p_locale,
         locale_chosen_at = v_at,
         formats = coalesce(v_formats, p.formats)
   where p.id = me
     and (p.locale_chosen_at is null or p.locale_chosen_at < v_at);
  select jsonb_build_object('locale', p.locale, 'locale_chosen_at', p.locale_chosen_at, 'formats', p.formats)
    into answer
    from public.profiles p
   where p.id = me;
  return answer;
end;
$$;

revoke execute on function public.set_my_language(text, jsonb, timestamp with time zone) from public, anon, service_role;
grant execute on function public.set_my_language(text, jsonb, timestamp with time zone) to authenticated;

-- ---------- 3. The language chosen before signing up ----------

-- While handle_new_user() makes the profile (on_auth_user_created, after insert on auth.users), this copies
-- the language the app sent with the sign-up (raw_user_meta_data ->> 'locale') when it is well formed, as
-- the person's choice made now. A missing or malformed one leaves the profile exactly as before, and a
-- fault here is only a warning in the logs: it never stops an account from being made.
create function private.profiles_signup_locale()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locale text;
begin
  begin
    select u.raw_user_meta_data ->> 'locale' into v_locale from auth.users u where u.id = new.id;
    if v_locale is not null
       and char_length(v_locale) <= 16
       and v_locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$' then
      new.locale := v_locale;
      new.locale_chosen_at := now();
    end if;
  exception when others then
    raise warning 'profiles_signup_locale: the sign-up language of % was not copied (%: %)', new.id, sqlstate, sqlerrm;
  end;
  return new;
end;
$$;

-- The trigger function is never called directly.
revoke execute on function private.profiles_signup_locale() from public, anon, authenticated, service_role;

create trigger profiles_signup_locale before insert on public.profiles
  for each row when (new.locale is null)
  execute function private.profiles_signup_locale();

-- ---------- 4. The language of a Terms acceptance ----------

-- locale: the app language when the person accepted (a well-formed tag, as on profiles). shown: how the
-- short legal texts were shown, 'english' (in English, under a translated note) or 'summary' (a translation
-- marked as a summary, the English being the agreement). Both stay empty for older apps, which send
-- neither, and for every record made before this release.
alter table public.terms_acceptances
  add column locale text
    constraint terms_acceptances_locale_check check (
      locale is null
      or (char_length(locale) <= 16 and locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$')),
  add column shown text
    constraint terms_acceptances_shown_check check (shown is null or shown in ('english', 'summary'));

comment on column public.terms_acceptances.locale is
  'The app language when the person accepted (a BCP 47 tag). Null when the app did not send one (before Release C).';
comment on column public.terms_acceptances.shown is
  'How the short legal texts were shown: english (in English, with a translated note) or summary (a translation '
  'marked as a summary). Null when the app did not send it (before Release C).';

-- The person reads their own records, these two columns too (terms_acceptances_select_own).
grant select (locale, shown) on public.terms_acceptances to authenticated;

-- Re-created with the same signature, the same body (20261011130000_terms.sql) and the same grants, plus:
-- p_terms ->> 'locale' is stored when it is a well-formed tag and p_terms ->> 'shown' when it is 'english'
-- or 'summary'; anything else in them is stored as null, never refused, so a bad payload still never stops
-- an account from being made. A payload without them records and answers exactly as before.
create or replace function public.record_terms(p_user uuid, p_terms jsonb, p_via text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version text;
  v_app text;
  v_platform text;
  v_device timestamptz;
  v_locale text;
  v_shown text;
begin
  if p_user is null or p_terms is null or jsonb_typeof(p_terms) <> 'object' then
    return false;
  end if;
  v_version := p_terms ->> 'version';
  v_app := p_terms ->> 'app';
  if v_version is null or v_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$' or v_app is null or v_app not in ('coach', 'client') then
    return false;
  end if;
  -- Only a published version (20261011130000_terms.sql, section 3). A made-up '9999-12-31' would otherwise
  -- sit above every real version on the profile for good, and made-up older ones would fill the table.
  if not public.terms_published(v_version) then
    return false;
  end if;
  -- All three boxes, each exactly true.
  if jsonb_typeof(p_terms -> 'checks') is distinct from 'object'
     or p_terms -> 'checks' -> 'age' is distinct from 'true'::jsonb
     or p_terms -> 'checks' -> 'terms' is distinct from 'true'::jsonb
     or p_terms -> 'checks' -> 'health' is distinct from 'true'::jsonb then
    return false;
  end if;
  v_platform := case when p_terms ->> 'platform' in ('ios', 'android', 'web') then p_terms ->> 'platform' else 'other' end;
  -- The phone's clock, when it reads as a time within the year before now.
  begin
    v_device := (p_terms ->> 'accepted_at')::timestamptz;
  exception when others then
    v_device := null;
  end;
  if v_device is not null and (v_device > now() + interval '5 minutes' or v_device < now() - interval '1 year') then
    v_device := null;
  end if;
  -- Release C: the app language and how the short legal texts were shown, when the app sent them.
  v_locale := p_terms ->> 'locale';
  if v_locale is not null
     and (char_length(v_locale) > 16 or v_locale !~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$') then
    v_locale := null;
  end if;
  v_shown := case when p_terms ->> 'shown' in ('english', 'summary') then p_terms ->> 'shown' end;

  insert into public.terms_acceptances (user_id, version, app, checks, platform, via, device_time, locale, shown)
  values (p_user, v_version, v_app, '{"age": true, "terms": true, "health": true}'::jsonb, v_platform, p_via, v_device,
          v_locale, v_shown)
  on conflict (user_id, version, app, platform) do nothing;

  -- The profile keeps the newest version accepted (an older app sending an older version later
  -- doesn't take it back) and when that version was first accepted.
  update public.profiles p
     set terms_version = v_version,
         terms_accepted_at = now()
   where p.id = p_user
     and (p.terms_version is null or p.terms_version collate "C" < v_version collate "C");
  return true;
end;
$$;

revoke execute on function public.record_terms(uuid, jsonb, text) from public, anon, authenticated;

-- ---------- 5. The language of the health questions ----------

-- The language the questions were shown in when the person signed the form: 'en' while that language's
-- health texts are still shown in English (DESIGN 7.7). Null for forms signed before Release C or by an
-- older build.
alter table public.health_forms
  add column locale text
    constraint health_forms_locale_check check (
      locale is null
      or (char_length(locale) <= 16 and locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$'));

comment on column public.health_forms.locale is
  'The language the questions were shown in when the form was signed (a BCP 47 tag; en while shown in English). '
  'Written by save_health_form_v2(); cleared when the form is signed again without it (an older build).';

-- There is one form per person, and save_health_form() signs it again with an upsert that leaves the other
-- columns alone (20261011120000_round3.sql:2864-2868). So a form signed in isiZulu by a new build and signed
-- again by an old one, whose questions were in English, would keep zu. Whenever signed_at changes and the
-- same statement leaves locale as it was, locale is cleared. save_health_form_v2() writes it in a second
-- statement, after the signature.
create function private.health_forms_clear_locale()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.locale := null;
  return new;
end;
$$;

-- The trigger function is never called directly.
revoke execute on function private.health_forms_clear_locale() from public, anon, authenticated, service_role;

create trigger health_forms_clear_locale before update on public.health_forms
  for each row when (new.signed_at is distinct from old.signed_at and new.locale is not distinct from old.locale)
  execute function private.health_forms_clear_locale();

-- Saves the signed-in person's health form as save_health_form() does (its checks, its refusals, its
-- signature and the trainers' news), then the language its questions were shown in, in one transaction.
-- A new name rather than an overload: PostgREST can't choose between two functions that take the same
-- named arguments. Answers as save_health_form() does: the form as my_health_form() gives it, now with
-- its locale. A null p_locale stores no language; a malformed one is refused and nothing is saved.
create function public.save_health_form_v2(
  p_answers jsonb,
  p_details text,
  p_emergency_name text,
  p_emergency_phone text,
  p_signed_name text,
  p_locale text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.save_health_form(p_answers, p_details, p_emergency_name, p_emergency_phone, p_signed_name);
  if p_locale is not null
     and (char_length(p_locale) > 16 or p_locale !~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$') then
    raise exception 'That language code isn''t valid.'
      using errcode = '22023', hint = 'vt:errors.server.language.invalid', detail = '{}';
  end if;
  update public.health_forms h
     set locale = p_locale
   where h.user_id = auth.uid();
  return public.my_health_form();
end;
$$;

-- The same grants as save_health_form() (20261011120000_round3.sql:2877-2878).
revoke execute on function public.save_health_form_v2(jsonb, text, text, text, text, text) from public, anon;
grant execute on function public.save_health_form_v2(jsonb, text, text, text, text, text) to authenticated;
