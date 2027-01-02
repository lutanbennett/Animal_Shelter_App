-- consumer: src/app/review/unplaced/page.tsx, src/app/review/unplaced/actions.ts, src/lib/unplaced/load.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts, src/lib/review/queues.ts
--
-- #ntmch t1 (second half): a place to wait for documents nobody could place. Design: docs/design/unplaced-documents.md;
-- built: docs/decisions/2027-01-02-unplaced-documents-built.md.
--   unplaced_documents        the ORIGINAL (a charge list, a statement, anything of no known kind). Never replaced or deleted.
--   unplaced_document_lines   what it says, one row per line, each placed on its own.
--   unplaced_document_lines_status   known and missing, worked out (never stored), so it cannot go stale (the reasoning of 0577).
--   documents.unplaced + the card unplaced_documents ("Unplaced documents"). Given to NO role; Admin is outside the card system.
-- Bank slips stay in bills_inbox (0574: a slip never becomes a bill). Nothing here writes a bill or a visit: placing only stamps the line,
-- and the placing function asks the target's own card as well (bills.all for a bill line, medical.visits for a visit), so the card alone
-- never opens the money screens by a side door (the open question is Lutan's; built as recommended, NO).
-- Every function is security INVOKER, so the policies below decide what it reads and writes. Re-runnable.
-- To undo, in a new file: drop the view, the functions and both tables; delete the role_cards, card_features and card_grants rows for
-- unplaced_documents, then the activity.

create table if not exists public.unplaced_documents (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  received_at timestamptz not null default now(),
  added_by uuid references auth.users (id) default auth.uid(),
  source text not null default 'app' check (source in ('app', 'email', 'loaded')),
  drive_file_id text not null check (length(drive_file_id) <= 200),
  file_name text check (file_name is null or length(file_name) <= 500),
  mime_type text check (mime_type is null or length(mime_type) <= 200),
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$'),
  email_message_id text check (email_message_id is null or length(email_message_id) <= 1000),
  doc_type text check (doc_type is null or doc_type in ('charge_list', 'statement', 'other')),
  clinic_id uuid references public.suppliers (id) on delete set null,
  supplier_id uuid references public.suppliers (id) on delete set null,
  document_date date,
  total_amount numeric(12, 2),
  note text check (note is null or length(note) <= 2000),
  field_origin jsonb not null default '{}'::jsonb check (jsonb_typeof(field_origin) = 'object'),
  extracted_by text check (extracted_by is null or length(extracted_by) <= 200),
  extracted_at timestamptz,
  set_aside_at timestamptz,
  set_aside_by uuid references auth.users (id),
  set_aside_note text check (set_aside_note is null or length(set_aside_note) <= 1000),
  constraint unplaced_documents_set_aside_says_why check ((set_aside_at is null) = (set_aside_note is null))
);
create unique index if not exists unplaced_documents_sha_idx on public.unplaced_documents (shelter_id, content_sha256) where content_sha256 is not null;
create unique index if not exists unplaced_documents_message_idx on public.unplaced_documents (shelter_id, email_message_id) where email_message_id is not null;
create index if not exists unplaced_documents_waiting_idx on public.unplaced_documents (shelter_id, received_at) where set_aside_at is null;

create table if not exists public.unplaced_document_lines (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  document_id uuid not null references public.unplaced_documents (id) on delete cascade,
  position integer not null check (position >= 0),
  animal_as_written text check (animal_as_written is null or length(animal_as_written) <= 300),
  resident_id uuid references public.residents (id) on delete set null,
  clinic_animal_number text check (clinic_animal_number is null or length(clinic_animal_number) <= 100),
  line_date date,
  description text check (description is null or length(description) <= 1000),
  amount numeric(12, 2),
  field_origin jsonb not null default '{}'::jsonb check (jsonb_typeof(field_origin) = 'object'),
  placed_to_type text check (placed_to_type is null or placed_to_type in ('bill_line', 'clinic_visit')),
  placed_to_id uuid,
  placed_at timestamptz,
  placed_by uuid references auth.users (id),
  constraint unplaced_lines_placed_says_where check ((placed_at is null) = (placed_to_type is null) and (placed_at is null) = (placed_to_id is null)),
  unique (document_id, position)
);
create index if not exists unplaced_document_lines_shelter_idx on public.unplaced_document_lines (shelter_id);
create index if not exists unplaced_document_lines_resident_idx on public.unplaced_document_lines (resident_id) where resident_id is not null;

-- A line belongs to its document's shelter.
create or replace function public.unplaced_line_same_shelter()
  returns trigger language plpgsql set search_path = public
as $fn$
begin
  if not exists (select 1 from public.unplaced_documents d where d.id = new.document_id and d.shelter_id = new.shelter_id) then
    raise exception 'unplaced_line_wrong_shelter' using errcode = '23514';
  end if;
  return new;
end $fn$;
drop trigger if exists unplaced_line_same_shelter on public.unplaced_document_lines;
create trigger unplaced_line_same_shelter before insert or update of document_id, shelter_id on public.unplaced_document_lines
  for each row execute function public.unplaced_line_same_shelter();

alter table public.unplaced_documents enable row level security;
alter table public.unplaced_document_lines enable row level security;
revoke all on public.unplaced_documents, public.unplaced_document_lines from anon, authenticated, service_role;
grant select, insert, update on public.unplaced_documents, public.unplaced_document_lines to authenticated;
grant all on public.unplaced_documents, public.unplaced_document_lines to service_role;

drop policy if exists unplaced_documents_read on public.unplaced_documents;
create policy unplaced_documents_read on public.unplaced_documents for select to authenticated
  using ((select has_permission('documents.unplaced', 'read')));
drop policy if exists unplaced_documents_write on public.unplaced_documents;
create policy unplaced_documents_write on public.unplaced_documents for insert to authenticated
  with check ((select has_permission('documents.unplaced', 'edit')));
drop policy if exists unplaced_documents_update on public.unplaced_documents;
create policy unplaced_documents_update on public.unplaced_documents for update to authenticated
  using ((select has_permission('documents.unplaced', 'edit'))) with check ((select has_permission('documents.unplaced', 'edit')));

drop policy if exists unplaced_lines_read on public.unplaced_document_lines;
create policy unplaced_lines_read on public.unplaced_document_lines for select to authenticated
  using ((select has_permission('documents.unplaced', 'read')));
drop policy if exists unplaced_lines_write on public.unplaced_document_lines;
create policy unplaced_lines_write on public.unplaced_document_lines for insert to authenticated
  with check ((select has_permission('documents.unplaced', 'edit')));
drop policy if exists unplaced_lines_update on public.unplaced_document_lines;
create policy unplaced_lines_update on public.unplaced_document_lines for update to authenticated
  using ((select has_permission('documents.unplaced', 'edit'))) with check ((select has_permission('documents.unplaced', 'edit')));

do $$
declare t text; cmd text;
begin
  foreach t in array array['unplaced_documents', 'unplaced_document_lines'] loop
    foreach cmd in array array['select', 'update', 'delete'] loop
      execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
      execute format(
        'create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
        'shelter_scope_' || cmd, t, cmd);
    end loop;
    execute format('drop policy if exists shelter_scope_insert on public.%I', t);
    execute format(
      'create policy shelter_scope_insert on public.%I as restrictive for insert to anon, authenticated with check (public.is_trusted_caller() or shelter_id = public.current_shelter_id())', t);
    execute format('drop trigger if exists %I on public.%I', 'audit_' || t, t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function record_audit()', 'audit_' || t, t);
  end loop;
end $$;

-- The policy for the rls_definer owner role every RLS table carries (0375), written out so check-tenancy-migrations can read it.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.unplaced_documents;
    create policy definer_all on public.unplaced_documents for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.unplaced_document_lines;
    create policy definer_all on public.unplaced_document_lines for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- Known and missing, per line. Invoker, so it shows only what the caller's card reads.
create or replace view public.unplaced_document_lines_status with (security_invoker = true) as
  select l.id, l.shelter_id, l.document_id, l.position, l.animal_as_written, l.resident_id, l.clinic_animal_number, l.line_date,
         l.description, l.amount, l.field_origin, l.placed_to_type, l.placed_to_id, l.placed_at,
         array_remove(array[
           case when l.resident_id is null then 'animal' end,
           case when l.line_date is null and d.document_date is null then 'date' end,
           case when d.clinic_id is null then 'clinic' end,
           case when l.amount is null then 'amount' end,
           case when l.placed_at is null then 'placed' end
         ], null) as missing
    from public.unplaced_document_lines l
    join public.unplaced_documents d on d.id = l.document_id;
revoke all on public.unplaced_document_lines_status from anon, public;
revoke insert, update, delete, truncate, references, trigger on unplaced_document_lines_status from authenticated, anon;
grant select on public.unplaced_document_lines_status to authenticated, service_role;

-- The one door in. The same file twice (by hash or message id) returns the row already made and changes nothing.
create or replace function public.add_unplaced_document(
  p_drive_file_id text, p_file_name text default null, p_mime_type text default null, p_size_bytes bigint default null,
  p_content_sha256 text default null, p_email_message_id text default null, p_source text default 'app',
  p_doc_type text default null, p_document_date date default null, p_total_amount numeric default null,
  p_note text default null, p_origin text default 'typed'
) returns uuid
  language plpgsql security invoker set search_path = public
as $fn$
declare v uuid; v_origin jsonb := '{}'::jsonb;
begin
  if not has_permission('documents.unplaced', 'edit') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_origin not in ('typed', 'extracted', 'loaded') then raise exception 'bad_origin'; end if;
  select id into v from unplaced_documents
   where shelter_id = current_shelter_id()
     and ((p_content_sha256 is not null and content_sha256 = p_content_sha256)
       or (p_email_message_id is not null and email_message_id = p_email_message_id))
   limit 1;
  if v is not null then return v; end if;
  if p_doc_type is not null then v_origin := v_origin || jsonb_build_object('doc_type', p_origin); end if;
  if p_document_date is not null then v_origin := v_origin || jsonb_build_object('document_date', p_origin); end if;
  if p_total_amount is not null then v_origin := v_origin || jsonb_build_object('total_amount', p_origin); end if;
  insert into unplaced_documents (drive_file_id, file_name, mime_type, size_bytes, content_sha256, email_message_id, source,
                                  doc_type, document_date, total_amount, note, field_origin)
  values (p_drive_file_id, p_file_name, p_mime_type, p_size_bytes, p_content_sha256, p_email_message_id, p_source,
          p_doc_type, p_document_date, p_total_amount, p_note, v_origin)
  returning id into v;
  return v;
end $fn$;
revoke all on function public.add_unplaced_document(text, text, text, bigint, text, text, text, text, date, numeric, text, text) from public, anon;
grant execute on function public.add_unplaced_document(text, text, text, bigint, text, text, text, text, date, numeric, text, text) to authenticated, service_role;

-- Fill a line's fields. Typed wins: a reader ('extracted'/'loaded') fills only empty fields and never one a person typed.
create or replace function public.fill_unplaced_line(
  p_document uuid, p_position integer, p_animal_as_written text default null, p_resident uuid default null,
  p_line_date date default null, p_description text default null, p_amount numeric default null, p_origin text default 'typed'
) returns uuid
  language plpgsql security invoker set search_path = public
as $fn$
declare l unplaced_document_lines; o jsonb; typed boolean := p_origin = 'typed';
begin
  if not has_permission('documents.unplaced', 'edit') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_origin not in ('typed', 'extracted', 'loaded') then raise exception 'bad_origin'; end if;
  insert into unplaced_document_lines (document_id, position) values (p_document, p_position)
  on conflict (document_id, position) do nothing;
  select * into l from unplaced_document_lines where document_id = p_document and position = p_position for update;
  if l.id is null then raise exception 'no_such_document'; end if;
  if l.placed_at is not null then raise exception 'already_placed' using errcode = '23514'; end if;
  o := l.field_origin;
  if p_animal_as_written is not null and (typed or (l.animal_as_written is null and o->>'animal_as_written' is distinct from 'typed')) then
    l.animal_as_written := p_animal_as_written; o := o || jsonb_build_object('animal_as_written', p_origin); end if;
  if p_resident is not null and (typed or (l.resident_id is null and o->>'resident_id' is distinct from 'typed')) then
    l.resident_id := p_resident; o := o || jsonb_build_object('resident_id', p_origin); end if;
  if p_line_date is not null and (typed or (l.line_date is null and o->>'line_date' is distinct from 'typed')) then
    l.line_date := p_line_date; o := o || jsonb_build_object('line_date', p_origin); end if;
  if p_description is not null and (typed or (l.description is null and o->>'description' is distinct from 'typed')) then
    l.description := p_description; o := o || jsonb_build_object('description', p_origin); end if;
  if p_amount is not null and (typed or (l.amount is null and o->>'amount' is distinct from 'typed')) then
    l.amount := p_amount; o := o || jsonb_build_object('amount', p_origin); end if;
  update unplaced_document_lines set animal_as_written = l.animal_as_written, resident_id = l.resident_id, line_date = l.line_date,
         description = l.description, amount = l.amount, field_origin = o
   where id = l.id;
  return l.id;
end $fn$;
revoke all on function public.fill_unplaced_line(uuid, integer, text, uuid, date, text, numeric, text) from public, anon;
grant execute on function public.fill_unplaced_line(uuid, integer, text, uuid, date, text, numeric, text) to authenticated, service_role;

-- Place a line on a bill line or a visit already recorded. Asks the target's own card too, and the target must be one the caller
-- reads. A second press finds the line stamped and is refused.
create or replace function public.place_unplaced_line(p_line uuid, p_type text, p_target uuid)
  returns void
  language plpgsql security invoker set search_path = public
as $fn$
begin
  if not has_permission('documents.unplaced', 'edit') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_type = 'bill_line' then
    if not has_permission('bills.all') then raise exception 'not_allowed' using errcode = '42501'; end if;
    if not exists (select 1 from bill_lines where id = p_target) then raise exception 'no_such_target'; end if;
  elsif p_type = 'clinic_visit' then
    if not has_permission('medical.visits', 'edit') then raise exception 'not_allowed' using errcode = '42501'; end if;
    if not exists (select 1 from clinic_visits where id = p_target) then raise exception 'no_such_target'; end if;
  else
    raise exception 'bad_type';
  end if;
  update unplaced_document_lines
     set placed_to_type = p_type, placed_to_id = p_target, placed_at = now(), placed_by = auth.uid()
   where id = p_line and placed_at is null;
  if not found then raise exception 'already_placed' using errcode = '23514'; end if;
end $fn$;
revoke all on function public.place_unplaced_line(uuid, text, uuid) from public, anon;
grant execute on function public.place_unplaced_line(uuid, text, uuid) to authenticated, service_role;

-- "This is not ours to place", with the reason. A second press is refused.
create or replace function public.set_aside_unplaced_document(p_document uuid, p_note text)
  returns void
  language plpgsql security invoker set search_path = public
as $fn$
begin
  if not has_permission('documents.unplaced', 'edit') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'reason_needed'; end if;
  update unplaced_documents set set_aside_at = now(), set_aside_by = auth.uid(), set_aside_note = btrim(p_note)
   where id = p_document and set_aside_at is null;
  if not found then raise exception 'already_set_aside' using errcode = '23514'; end if;
end $fn$;
revoke all on function public.set_aside_unplaced_document(uuid, text) from public, anon;
grant execute on function public.set_aside_unplaced_document(uuid, text) to authenticated, service_role;

-- The activity and the card. Given to no role: who holds it is assigned in Who does what.
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('documents.unplaced', 'level', 'operations', 114)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values ('unplaced_documents', 'documents.unplaced', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'unplaced_documents', cf.feature_id from card_features cf where cf.card = 'bills'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

notify pgrst, 'reload schema';
