-- consumer: src/app/management/expenses/page.tsx, src/app/management/expenses/export/route.ts
-- #kmove t3: the expense report subtotals by group at any depth, so it needs the kind tree. The expenses card cannot read
-- bill_kinds (its policy does not ask reports.expenses, 0305), so this returns only id, label and parent, to that card.
-- Owned by rls_definer, so the shelter policies still apply. Additive and re-runnable.

create or replace function public.expense_kinds()
  returns table (id uuid, label text, parent_id uuid)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query select k.id, k.label, k.parent_id from bill_kinds k order by k.sort, k.id;
end;
$$;

revoke all on function public.expense_kinds() from public, anon;
grant execute on function public.expense_kinds() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_kinds() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
