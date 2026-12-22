-- consumer: none
-- #lrnnm t2. SCHEMA half of the remembered names (docs/decisions/2026-12-20-learned-names-design.md, section 8); nothing in src/ reads it yet.
-- Two tables that copy supplier_payees (0573): resident_names and stock_item_names, plus learned_name_key() (the tidy rule) and the remembered_names list view.
-- A stock item is a medication or a diet_type (stock_receipts, 0096, uses the same item_kind + two real keys), so the stock table does the same.
-- Unique per shelter on the tidied name plus the record. Learning inserts and never updates. Policies resolve through has_permission(); per-shelter as 0392 / 0573.
-- Re-runnable. To undo, in a new file: drop view remembered_names; drop table resident_names, stock_item_names; drop function learned_name_key(text).

-- The tidy rule: NFC, drop zero-width characters, trim, strip surrounding punctuation, collapse whitespace, case-fold. Thai and English are tidied alike, never folded together.
create or replace function public.learned_name_key(p text) returns text
language sql immutable parallel safe set search_path = public, pg_catalog as $$
  select lower(
    btrim(
      regexp_replace(
        regexp_replace(normalize(coalesce(p, ''), NFC), '[\u200B\u200C\u200D\u2060\uFEFF]', '', 'g'),
        '\s+', ' ', 'g'),
      E' \t\r\n.,;:!?''"`()[]{}<>-_/\\*#|')
  )
$$;
comment on function public.learned_name_key(text) is 'The tidy rule for a remembered printed name (0602): NFC, zero-width removed, whitespace collapsed, surrounding punctuation stripped, case-folded. Exact match on this key is the only automatic match.';
revoke all on function public.learned_name_key(text) from public, anon;
grant execute on function public.learned_name_key(text) to authenticated, service_role;

create table if not exists public.resident_names (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  printed_name text not null check (length(btrim(printed_name)) > 0),
  resident_id uuid not null references public.residents (id) on delete cascade,
  source text not null default 'typed' check (source in ('typed', 'learned')),
  note text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table public.resident_names is 'A name printed on a document that points at one resident (0602). typed = a person wrote it; learned = recorded when a person confirmed a correction. Learning inserts and never updates.';

create table if not exists public.stock_item_names (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  printed_name text not null check (length(btrim(printed_name)) > 0),
  item_kind text not null check (item_kind in ('medication', 'diet_type')),
  medication_id uuid references public.medication (id) on delete cascade,
  diet_type_id uuid references public.diet_types (id) on delete cascade,
  source text not null default 'typed' check (source in ('typed', 'learned')),
  note text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint stock_item_names_one_item check (
    (item_kind = 'medication' and medication_id is not null and diet_type_id is null)
    or (item_kind = 'diet_type' and diet_type_id is not null and medication_id is null)
  )
);
comment on table public.stock_item_names is 'A name printed on a delivery line that points at one stock item, a medication or a diet type (0602). source as resident_names.';

create unique index if not exists resident_names_key on public.resident_names (shelter_id, public.learned_name_key(printed_name), resident_id);
create unique index if not exists stock_item_names_med_key on public.stock_item_names (shelter_id, public.learned_name_key(printed_name), medication_id) where medication_id is not null;
create unique index if not exists stock_item_names_diet_key on public.stock_item_names (shelter_id, public.learned_name_key(printed_name), diet_type_id) where diet_type_id is not null;
create index if not exists resident_names_resident_idx on public.resident_names (resident_id);
create index if not exists resident_names_shelter_idx on public.resident_names (shelter_id);
create index if not exists stock_item_names_med_idx on public.stock_item_names (medication_id) where medication_id is not null;
create index if not exists stock_item_names_diet_idx on public.stock_item_names (diet_type_id) where diet_type_id is not null;
create index if not exists stock_item_names_shelter_idx on public.stock_item_names (shelter_id);

alter table public.resident_names enable row level security;
alter table public.stock_item_names enable row level security;

-- residents: read = resident.record (read), write = resident.record (edit), the activity the resident record's own save asks (src/app/residents/[id]/edit/page.tsx, can(perms, "resident.record")).
drop policy if exists resident_names_select_perm on public.resident_names;
create policy resident_names_select_perm on public.resident_names for select to authenticated
  using ((select has_permission('resident.record', 'read')));
drop policy if exists resident_names_insert_perm on public.resident_names;
create policy resident_names_insert_perm on public.resident_names for insert to authenticated
  with check ((select has_permission('resident.record')));
drop policy if exists resident_names_update_perm on public.resident_names;
create policy resident_names_update_perm on public.resident_names for update to authenticated
  using ((select has_permission('resident.record'))) with check ((select has_permission('resident.record')));
drop policy if exists resident_names_delete_perm on public.resident_names;
create policy resident_names_delete_perm on public.resident_names for delete to authenticated
  using ((select has_permission('resident.record')));

-- stock items: read and write = stock.delivery or stock.purchasing (the cards that record and buy what a delivery line names).
drop policy if exists stock_item_names_select_perm on public.stock_item_names;
create policy stock_item_names_select_perm on public.stock_item_names for select to authenticated
  using ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')));
drop policy if exists stock_item_names_insert_perm on public.stock_item_names;
create policy stock_item_names_insert_perm on public.stock_item_names for insert to authenticated
  with check ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')));
drop policy if exists stock_item_names_update_perm on public.stock_item_names;
create policy stock_item_names_update_perm on public.stock_item_names for update to authenticated
  using ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')))
  with check ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')));
drop policy if exists stock_item_names_delete_perm on public.stock_item_names;
create policy stock_item_names_delete_perm on public.stock_item_names for delete to authenticated
  using ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')));

revoke all on public.resident_names, public.stock_item_names from anon;
grant select, insert, update, delete on public.resident_names, public.stock_item_names to authenticated;
grant all on public.resident_names, public.stock_item_names to service_role;

drop trigger if exists audit_resident_names on public.resident_names;
create trigger audit_resident_names after insert or update or delete on public.resident_names for each row execute function record_audit();
drop trigger if exists audit_stock_item_names on public.stock_item_names;
create trigger audit_stock_item_names after insert or update or delete on public.stock_item_names for each row execute function record_audit();

do $$
declare cmd text; t text;
begin
  foreach t in array array['resident_names', 'stock_item_names'] loop
    foreach cmd in array array['select','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
      execute format(
        'create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
        'shelter_scope_' || cmd, t, cmd);
    end loop;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.resident_names;
    create policy definer_all on public.resident_names for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.stock_item_names;
    create policy definer_all on public.stock_item_names for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- The list view for the Remembered names page. security_invoker: each branch is filtered by its own table's policies, so a login sees only the kinds it may read.
-- writing_activity says which activity writes (and so deletes) that kind; the page draws Delete only when the login holds it.
create or replace view public.remembered_names with (security_invoker = on) as
  select 'supplier'::text as kind, p.id, p.shelter_id, p.name as printed_name, p.supplier_id as record_id,
         s.name as record_label, p.source, p.created_at, 'suppliers.directory'::text as writing_activity,
         (public.learned_name_key(p.name) <> public.learned_name_key(s.name)) as differs_from_record
    from public.supplier_payees p join public.suppliers s on s.id = p.supplier_id where not p.is_processor
  union all
  select 'resident', n.id, n.shelter_id, n.printed_name, n.resident_id, r.name, n.source, n.created_at, 'resident.record',
         (public.learned_name_key(n.printed_name) <> public.learned_name_key(r.name))
    from public.resident_names n join public.residents r on r.id = n.resident_id
  union all
  select 'stock_item', n.id, n.shelter_id, n.printed_name, coalesce(n.medication_id, n.diet_type_id),
         coalesce(m.name, d.name), n.source, n.created_at, 'stock.delivery',
         (public.learned_name_key(n.printed_name) <> public.learned_name_key(coalesce(m.name, d.name)))
    from public.stock_item_names n
    left join public.medication m on m.id = n.medication_id
    left join public.diet_types d on d.id = n.diet_type_id;
revoke all on public.remembered_names from public, anon, authenticated;
grant select on public.remembered_names to authenticated;
grant all on public.remembered_names to service_role;

notify pgrst, 'reload schema';
