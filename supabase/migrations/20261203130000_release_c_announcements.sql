-- Release C, file 4 of 4: announcements in more than one language (docs/worldwide/DESIGN.md 7.6, 15.1; decision 20:
-- "English, with optional translations").
--
--   * private.announcements gains translations: { "<locale>": { "title": "...", "body": "..." } }, the owner's own
--     words in other languages, with the English row's limits (a title of 1 to 60 characters, a message of 1 to 280).
--     Nothing else about an announcement changes: the English title and body stay what everyone sees unless their
--     account's language has a translation, and every existing row keeps its words, with no translations.
--   * owner_save_announcement_translations() is the owner's only way to write them (owner only, with the checks of
--     owner_save_announcement(), 20261015090000_owner_centre.sql:3262). Called with p_translations null it changes
--     nothing and answers what is stored, so the Owner centre's form can show the translations it is about to edit
--     without a second function.
--   * current_announcements_v2() answers as current_announcements() does (owner_centre.sql:1548-1565): the same rows,
--     in the same order, with each row's title and body in the caller's language (profiles.locale) when the owner
--     wrote a translation for exactly that language, else the English; plus locale, the language of the words it
--     answers ('en' for the English). No near language stands in for another (DESIGN 1.11: no pt-PT for pt-BR).
--     current_announcements() stays as it is for the builds before Release C.
--
-- Builds on Release C's first file (20261203100000_release_c_language.sql), which adds profiles.locale. Additive: one
-- column with a default, three new functions, nothing re-created and no row changed (DESIGN 15.2). The refusals here
-- are the owner's only, so they stay English and carry no vt: hint (DESIGN 7.10; i18n/tools/raises.mjs treats a
-- function that calls private.assert_owner() as owner only).

-- ---------- 1. The guard ----------

-- One statement, so a stop leaves nothing behind however the file is applied. It stops, with nothing changed:
--   * when current_announcements() is not what this file was written against (md5 of pg_proc.prosrc), since
--     current_announcements_v2() repeats its rules (start from its current body, make section 4 match it, and put
--     the new checksum here);
--   * when profiles.locale is missing (Release C's first file comes first);
--   * when private.announcements.translations exists already (this file was applied).
do $$
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.current_announcements(text)')))
     is distinct from 'b01d792a8ca584b9524fee24cbe11309' then
    raise exception 'Release C announcements: public.current_announcements(text) is not what this migration was written against. Start from its current body, make current_announcements_v2() in this file follow it, and update the checksum.';
  end if;
  if not exists (select 1 from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'profiles' and c.column_name = 'locale') then
    raise exception 'Release C announcements: public.profiles.locale is missing. Apply 20261203100000_release_c_language.sql first.';
  end if;
  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'private' and c.table_name = 'announcements' and c.column_name = 'translations') then
    raise exception 'Release C announcements: private.announcements.translations exists already. This file was applied.';
  end if;
end $$;

-- ---------- 2. The translations ----------

-- Whether a value is a well-formed set of translations: an object whose keys are language tags as profiles.locale
-- holds them (at most 16 characters, 20261203100000_release_c_language.sql), never English (the English is the
-- announcement itself), and whose values are objects with exactly a title of 1 to 60 characters and a body of 1 to
-- 280, neither with spaces at its ends. owner_save_announcement_translations() writes only such values; the check
-- below holds the column to it whatever writes it.
create function private.announcement_translations_ok(p_translations jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_translations) = 'object'
     and not exists (
       select 1
         from jsonb_each(p_translations) e(locale, words)
        where char_length(e.locale) > 16
           or e.locale !~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$'
           or e.locale = 'en' or e.locale like 'en-%'
           or jsonb_typeof(e.words) <> 'object'
           or (select array_agg(k order by k) from jsonb_object_keys(e.words) k) is distinct from array['body', 'title']
           or jsonb_typeof(e.words -> 'title') <> 'string'
           or jsonb_typeof(e.words -> 'body') <> 'string'
           or char_length(e.words ->> 'title') not between 1 and 60
           or char_length(e.words ->> 'body') not between 1 and 280
           or e.words ->> 'title' <> btrim(e.words ->> 'title')
           or e.words ->> 'body' <> btrim(e.words ->> 'body'));
$$;

alter table private.announcements
  add column translations jsonb not null default '{}'::jsonb
  constraint announcements_translations_check check (private.announcement_translations_ok(translations));

-- ---------- 3. Writing them: the owner only ----------

-- Replaces the announcement's translations with p_translations, { "<locale>": { "title", "body" } }: a language left
-- out is removed, and {} removes them all. Each title and message is trimmed and checked as owner_save_announcement()
-- checks the English. p_translations null changes nothing. Answers { id, translations } as stored. A stopped message
-- is refused as owner_save_announcement() refuses it; one that has ended but was never stopped can still change, as
-- there. The change goes into the activity log as a change to the message, with the languages it now has.
create function public.owner_save_announcement_translations(p_id uuid, p_translations jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_title text;
  v_stopped timestamptz;
  v_stored jsonb;
  v_next jsonb := '{}'::jsonb;
  v_locale text;
  v_words jsonb;
  v_t text;
  v_b text;
begin
  select a.title, a.stopped_at, a.translations into v_title, v_stopped, v_stored
    from private.announcements a where a.id = p_id
     for update;
  if not found then
    raise exception 'That message isn''t there any more.' using errcode = 'P0002';
  end if;
  if p_translations is null then
    return jsonb_build_object('id', p_id, 'translations', v_stored);
  end if;
  if v_stopped is not null then
    raise exception 'That message has been stopped. Make a new one.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_translations) <> 'object' then
    raise exception 'Send the translations as languages, each with a title and a message.' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_translations)) > 120 then
    raise exception 'Add 120 translations at most.' using errcode = '22023';
  end if;
  for v_locale, v_words in select e.key, e.value from jsonb_each(p_translations) e order by e.key loop
    if char_length(v_locale) > 16 or v_locale !~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$' then
      raise exception 'Choose a language for each translation.' using errcode = '22023';
    end if;
    if v_locale = 'en' or v_locale like 'en-%' then
      raise exception 'The English is the message itself. Add other languages only.' using errcode = '22023';
    end if;
    v_t := case when jsonb_typeof(v_words -> 'title') = 'string' then nullif(btrim(v_words ->> 'title'), '') end;
    v_b := case when jsonb_typeof(v_words -> 'body') = 'string' then nullif(btrim(v_words ->> 'body'), '') end;
    if v_t is null or char_length(v_t) > 60 then
      raise exception 'Give each translation a title of up to 60 characters.' using errcode = '22023';
    end if;
    if v_b is null or char_length(v_b) > 280 then
      raise exception 'Write each translation, up to 280 characters.' using errcode = '22023';
    end if;
    v_next := v_next || jsonb_build_object(v_locale, jsonb_build_object('title', v_t, 'body', v_b));
  end loop;
  update private.announcements a set translations = v_next, updated_at = now() where a.id = p_id;
  perform private.audit('announce_changed', 'announcement', p_id, v_title, null,
                        jsonb_build_object('translations',
                                           (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(v_next) k)));
  return jsonb_build_object('id', p_id, 'translations', v_next);
end;
$$;

-- ---------- 4. Reading them: the banner of Release C's builds ----------

-- current_announcements() (owner_centre.sql:1548-1565), with each row in the caller's language: the translation
-- whose tag is exactly the caller's profiles.locale when the owner wrote one, else the English. locale is the
-- language of the title and body it answers.
create function public.current_announcements_v2(p_app text)
returns table (id uuid, title text, body text, starts_at timestamptz, ends_at timestamptz, locale text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id,
         coalesce(t.words ->> 'title', a.title),
         coalesce(t.words ->> 'body', a.body),
         a.starts_at,
         a.ends_at,
         case when t.words is null then 'en' else t.locale end
    from private.announcements a
    left join lateral (
      select p.locale, a.translations -> p.locale as words
        from public.profiles p
       where p.id = auth.uid() and p.locale is not null
    ) t on true
   where auth.uid() is not null
     and a.audience in (p_app, 'everyone')
     and a.stopped_at is null
     and a.starts_at <= now() and a.ends_at > now()
   order by a.starts_at desc
   limit 3;
$$;

-- ---------- 5. Who may run what ----------

-- As current_announcements() and the owner functions (owner_centre.sql, section 15): signed-in people only; the owner
-- function checks the owner itself (private.assert_owner); the check is never called directly.
revoke execute on function private.announcement_translations_ok(jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.owner_save_announcement_translations(uuid, jsonb), public.current_announcements_v2(text)
  from public, anon, authenticated, service_role;
grant execute on function public.owner_save_announcement_translations(uuid, jsonb), public.current_announcements_v2(text)
  to authenticated;
