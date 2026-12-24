-- consumer: src/lib/bills/form-options.ts, src/lib/bills/kinds.ts, src/app/management/translations/
-- #thpol t2: a bill category's name (bill_kinds.label) joins the label path, so Food and Other can carry a Thai name on the Translations page.
-- Same shape as 0506/0564: a `labels jsonb` column, a translatable_labels row, and the record_label_sources() trigger (0293/0509).
-- th_column is nominal now that the _th columns are gone (0600); nothing reads a column of that name.
-- Re-runnable. Undo, in a new file: drop the trigger, delete the registry row, drop column labels.

alter table public.bill_kinds add column if not exists labels jsonb not null default '{}';

insert into public.translatable_labels (table_name, column_name, th_column, label_group, optional)
values ('bill_kinds', 'label', 'label_th', 'money', true)
on conflict do nothing;

drop trigger if exists bill_kinds_label_sources on public.bill_kinds;
create trigger bill_kinds_label_sources after insert or update or delete on public.bill_kinds
  for each row execute function public.record_label_sources();

notify pgrst, 'reload schema';
