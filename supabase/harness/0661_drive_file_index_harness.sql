-- Harness for 0661_drive_file_check_speed.sql (#phorg t7): the picture permission check must find an attachment by an index, not by reading
-- the whole table. Fails without 0661. Run: node scripts/run-harness.mjs supabase/harness/0661_drive_file_index_harness.sql
begin;
do $$
begin
  if not exists (
    select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
     where i.indrelid = 'public.attachments'::regclass and a.attname = 'drive_file_id' and i.indisvalid and i.indpred is null
  ) then
    raise exception 'attachments has no index led by drive_file_id: every picture check reads the whole table';
  end if;
end $$;
rollback;
