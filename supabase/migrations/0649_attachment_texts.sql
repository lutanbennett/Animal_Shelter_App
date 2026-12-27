-- consumer: scripts/load-receipt-texts.mjs
-- #rcsim t1. What each loaded receipt SAYS: its text, phone numbers and shop names, one row per bill attachment, so it can be searched later.
-- SCHEMA + the loader; nothing in src/ reads it yet.
--   * Each of the three values says whether a model READ it ('extracted') or a person TYPED it ('typed'). A typed value is kept: an update that
--     says 'extracted' can never replace it (trigger below), whoever writes (docs/decisions/2026-12-14-document-first.md).
--     read_by_model / read_at say which model and when for the extracted values.
--   * Only a bill's own receipt (attachments owner_type 'bill', purpose 'bill'). Payment slips are refused here.
--   * READ asks bills.all, the activity that reads a bill (0526). No login writes: only the loader (service role / migration connection).
--   * supplier_receipt_clues gathers, per supplier, the phones and shop names its receipts print. Derived from the rows above, so it can
--     never go stale or overwrite what a person typed on suppliers, supplier_locations or supplier_payees.
-- Re-runnable. To undo, in a new file: drop view public.supplier_receipt_clues; drop table public.attachment_texts.

create table if not exists public.attachment_texts (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  attachment_id uuid not null references public.attachments (id) on delete cascade,
  receipt_text text,
  text_source text not null default 'extracted' check (text_source in ('extracted', 'typed')),
  phones text[] not null default '{}',
  phones_source text not null default 'extracted' check (phones_source in ('extracted', 'typed')),
  shop_names text[] not null default '{}',
  shop_names_source text not null default 'extracted' check (shop_names_source in ('extracted', 'typed')),
  read_by_model text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint attachment_texts_one_per_attachment unique (attachment_id)
);
comment on table public.attachment_texts is
  'What a bill''s receipt says (0649): text, phones, shop names. Each value is extracted (read by a model) or typed; an extraction never replaces a typed value.';
comment on column public.attachment_texts.read_by_model is 'The model that read the extracted values.';
comment on column public.attachment_texts.read_at is 'When it read them.';

create index if not exists attachment_texts_shelter_idx on public.attachment_texts (shelter_id);

create or replace function public.attachment_texts_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.attachment_id is distinct from old.attachment_id or new.shelter_id is distinct from old.shelter_id then
    if not exists (
      select 1 from public.attachments a
       where a.id = new.attachment_id and a.shelter_id = new.shelter_id and a.owner_type::text = 'bill' and a.purpose = 'bill'
    ) then
      raise exception 'receipt_text_not_a_bill_receipt' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    if old.text_source = 'typed' and new.text_source = 'extracted' then
      new.receipt_text := old.receipt_text; new.text_source := 'typed';
    end if;
    if old.phones_source = 'typed' and new.phones_source = 'extracted' then
      new.phones := old.phones; new.phones_source := 'typed';
    end if;
    if old.shop_names_source = 'typed' and new.shop_names_source = 'extracted' then
      new.shop_names := old.shop_names; new.shop_names_source := 'typed';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists attachment_texts_guard on public.attachment_texts;
create trigger attachment_texts_guard before insert or update on public.attachment_texts
  for each row execute function public.attachment_texts_guard();

alter table public.attachment_texts enable row level security;

drop policy if exists attachment_texts_select_perm on public.attachment_texts;
create policy attachment_texts_select_perm on public.attachment_texts for select to authenticated
  using ((select has_permission('bills.all')));

revoke all on public.attachment_texts from anon, authenticated;
grant select on public.attachment_texts to authenticated;
grant all on public.attachment_texts to service_role;

drop trigger if exists audit_attachment_texts on public.attachment_texts;
create trigger audit_attachment_texts after insert or update or delete on public.attachment_texts
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.attachment_texts', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.attachment_texts as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.attachment_texts;
    create policy definer_all on public.attachment_texts for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- security_invoker: the reader's own row rules apply (bills and attachment_texts both ask bills.all). Voided bills are left out.
create or replace view public.supplier_receipt_clues with (security_invoker = true) as
  select b.shelter_id, b.supplier_id, c.kind, c.value, count(distinct b.id)::int as bills
    from public.attachment_texts t
    join public.attachments a on a.id = t.attachment_id and a.owner_type::text = 'bill' and a.purpose = 'bill'
    join public.bills b on b.id = a.owner_id and b.shelter_id = t.shelter_id
    cross join lateral (
      select 'phone'::text as kind, unnest(t.phones) as value
      union all
      select 'shop_name', unnest(t.shop_names)
    ) c
   where b.supplier_id is not null and b.voided_at is null
   group by b.shelter_id, b.supplier_id, c.kind, c.value;
comment on view public.supplier_receipt_clues is
  'The phones and shop names a supplier''s receipts print, with how many bills carry each (0649). Clues for matching a new receipt.';
revoke all on public.supplier_receipt_clues from anon, authenticated;
grant select on public.supplier_receipt_clues to authenticated, service_role;

notify pgrst, 'reload schema';
