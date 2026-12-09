-- consumer: none
--
-- #mulng, migration 1 of the specification in docs/decisions/2026-12-08-two-language-assumptions.md ("Specification for the schema stream").
-- A third language needs somewhere to put its words that is not another `_th` column. This adds one `labels jsonb` column to every table
-- that holds a Thai twin of an English label, shaped {"name": {"th": "...", "vi": "..."}} (the shape the public views already emit), and
-- keeps `labels -> <english column> ->> 'th'` and the `_th` column equal in BOTH directions until the code has moved.
--
-- Nothing reads `labels` yet: the readers come with migration 2 and the code streams. Additive and re-runnable.
-- Tables: every row of translatable_labels (read from dev on 2026-12-09), plus `rounds` (an inventory pair with no registry row).
-- Left out on purpose, as the specification says: label_drafts.text_th and platform_content.th (migration 2 / the last migration).
-- Grants: none to add. These tables are granted at TABLE level, so the new column is covered by the grant the `_th` column already has.
--
-- BOTH WRITTEN IN ONE STATEMENT: the `_th` column wins. The app writes `_th` today, so its write must be the one a reader of `labels` sees.
-- When only one side changed, it is copied to the other. A null `_th` removes labels.<col>.th. Other languages' keys are never touched.
--
-- To undo, in a new file: drop trigger aa_labels_sync on each table; drop function private.sync_labels_th(); drop column labels.

create or replace function private.sync_labels_th()
returns trigger
language plpgsql
as $$
declare
  i int := 0;
  en text; th text;
  n jsonb := to_jsonb(new);
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  labs jsonb := coalesce(new.labels, '{}'::jsonb);
  patch jsonb := '{}'::jsonb;
  th_new text; lab_new text; th_old text; lab_old text; v text;
begin
  while i < tg_nargs loop
    en := tg_argv[i]; th := tg_argv[i + 1]; i := i + 2;
    th_new := n ->> th;
    lab_new := labs -> en ->> 'th';
    th_old := o ->> th;
    lab_old := coalesce(o -> 'labels', '{}'::jsonb) -> en ->> 'th';
    if th_new is distinct from th_old then
      v := th_new;                       -- `_th` changed: it wins, even if labels changed too
    elsif lab_new is distinct from lab_old then
      v := lab_new;                      -- only labels changed: copy it down to `_th`
    else
      continue;
    end if;
    if v is null then
      if jsonb_typeof(labs -> en) = 'object' then labs := labs #- array[en, 'th']; end if;
    else
      labs := jsonb_set(labs, array[en],
        (case when jsonb_typeof(labs -> en) = 'object' then labs -> en else '{}'::jsonb end) || jsonb_build_object('th', v));
    end if;
    patch := patch || jsonb_build_object(th, v);
  end loop;
  new := jsonb_populate_record(new, patch || jsonb_build_object('labels', labs));
  return new;
end $$;

do $$
declare
  t record;
  trg record;
  args text;
  off text[];
begin
  for t in
    select tbl, array_agg(en order by en) ens, array_agg(th order by en) ths from (values
      ('blood_test_types','name','name_th'), ('clinics','name','name_th'), ('diet_types','name','name_th'), ('diets','name','name_th'),
      ('enclosures','name','name_th'), ('features','name','name_th'), ('fixed_outgoings','label','label_th'), ('frequency','label','label_th'),
      ('immunization_types','name','name_th'), ('impact_baselines','label','label_th'), ('item_unit_conversions','unit','unit_th'),
      ('map_rooms','name','name_th'), ('medication','name','name_th'), ('memes','caption_en','caption_th'), ('procedure_types','name','name_th'),
      ('project_folders','name','name_th'), ('residents','breed','breed_th'), ('residents','colour','colour_th'), ('role_groups','name','name_th'),
      ('roles','name','name_th'), ('rounds','name','name_th'),
      ('site_content','about_photo_alt','about_photo_alt_th'), ('site_content','contact_address','contact_address_th'),
      ('site_content','donate_photo_alt','donate_photo_alt_th'), ('site_content','footer_name','footer_name_th'),
      ('site_content','foster_photo_alt','foster_photo_alt_th'), ('site_content','hero_alt','hero_alt_th'),
      ('site_content','hero_eyebrow','hero_eyebrow_th'), ('site_content','hero_heading','hero_heading_th'),
      ('site_content','hero_place','hero_place_th'), ('site_content','meta_title','meta_title_th'),
      ('site_content','registration_text','registration_text_th'), ('site_content','share_description','share_description_th'),
      ('site_content','tagline','tagline_th'), ('site_content','visiting_hours','visiting_hours_th'),
      ('site_content','volunteer_photo_alt','volunteer_photo_alt_th'), ('site_content_photos','alt','alt_th'),
      ('units','name','name_th'), ('zones','name','name_th')
    ) as p(tbl, en, th) group by tbl order by tbl
  loop
    execute format('alter table public.%I add column if not exists labels jsonb not null default %L', t.tbl, '{}');

    -- Backfill. The table's own triggers (audit, translation queueing, the deceased lock, approval stamps) are switched off for this
    -- one statement, and only the ones that were on are switched back, so a backfill is not an edit by anyone.
    off := array(select tgname::text from pg_trigger
                 where tgrelid = format('public.%I', t.tbl)::regclass and not tgisinternal and tgenabled = 'O' and tgname <> 'aa_labels_sync');
    foreach args in array off loop
      execute format('alter table public.%I disable trigger %I', t.tbl, args);
    end loop;
    for i in 1 .. array_length(t.ens, 1) loop
      -- never overwrites a `labels` value that is already there
      execute format(
        'update public.%1$I set labels = jsonb_set(labels, array[%2$L], '
        || '(case when jsonb_typeof(labels -> %2$L) = ''object'' then labels -> %2$L else ''{}''::jsonb end) || jsonb_build_object(''th'', %3$I)) '
        || 'where %3$I is not null and (labels -> %2$L ->> ''th'') is null',
        t.tbl, t.ens[i], t.ths[i]);
    end loop;
    foreach args in array off loop
      execute format('alter table public.%I enable trigger %I', t.tbl, args);
    end loop;

    args := (select string_agg(format('%L, %L', e, h), ', ') from unnest(t.ens, t.ths) as u(e, h));
    execute format('drop trigger if exists aa_labels_sync on public.%I', t.tbl);
    -- Named aa_ so it runs first among the BEFORE triggers: the stamps that compare `_th` to its old value then see the final value.
    execute format('create trigger aa_labels_sync before insert or update on public.%I for each row execute function private.sync_labels_th(%s)', t.tbl, args);
  end loop;
end $$;
