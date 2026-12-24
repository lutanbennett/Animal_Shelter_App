-- consumer: src/lib/bills/form-options.ts, src/lib/bills/kinds.ts, src/app/management/translations/
-- #thpol t2: a bill category's name (bill_kinds.label) joins the label path, so Food and Other can carry a Thai name on the Translations page.
-- Same shape as 0506/0564: a `labels jsonb` column, a translatable_labels row, and the record_label_sources() trigger (0293/0509).
-- th_column is nominal now that the _th columns are gone (0600); nothing reads a column of that name.
-- Re-runnable. Undo, in a new file: drop the trigger, delete the registry row, drop column labels.

alter table public.bill_kinds add column if not exists labels jsonb not null default '{}';

insert into public.translatable_labels (table_name, column_name, th_column, label_group, optional)
values ('bill_kinds', 'label', 'label_th', 'money', false)
on conflict (table_name, column_name) do update set optional = excluded.optional, label_group = excluded.label_group;

drop trigger if exists bill_kinds_label_sources on public.bill_kinds;
create trigger bill_kinds_label_sources after insert or update or delete on public.bill_kinds
  for each row execute function public.record_label_sources();

notify pgrst, 'reload schema';

-- expense_kinds() (0536) also returns the labels, so the Expenses report can show a category in the reader's language.
drop function if exists public.expense_kinds();
create function public.expense_kinds()
  returns table (id uuid, label text, parent_id uuid, labels jsonb)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query select k.id, k.label, k.parent_id, k.labels from bill_kinds k order by k.sort, k.id;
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
