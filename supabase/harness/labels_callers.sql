-- 0509 harness: begin ... rollback, proves label callers' data paths read back in both shapes. Proves nothing about anon/scoping.
begin;
do $$
declare c clinics%rowtype; r text; d label_drafts%rowtype;
begin
  select * into c from clinics where name is not null limit 1;
  if c.id is null then raise exception 'SKIP no clinic row'; end if;
  -- 1. labels-only write (what set_label_th/approve now do) lands in _th, and record_label_sources sees it
  update clinics set labels = private.labels_with(labels, 'name', 'th', 'ทดสอบ') where id = c.id;
  select name_th into r from clinics where id = c.id;
  if r is distinct from 'ทดสอบ' then raise exception 'FAIL labels->_th: %', r; end if;
  if not exists (select 1 from label_sources where table_name='clinics' and row_id=c.id::text and column_name='name') then
    raise exception 'FAIL label_sources not recorded'; end if;
  -- 2. _th-only write (old callers) lands in labels
  update clinics set name_th = 'สอง' where id = c.id;
  select labels->'name'->>'th' into r from clinics where id = c.id;
  if r is distinct from 'สอง' then raise exception 'FAIL _th->labels: %', r; end if;
  -- 3. draft written as labels only fills text_th; text_th-only fills labels
  insert into label_drafts (table_name,row_id,column_name,labels,source_text,shelter_id)
    values ('clinics', c.id::text, 'name', '{"th":"ร่าง"}', c.name, c.shelter_id);
  select * into d from label_drafts where table_name='clinics' and row_id=c.id::text;
  if d.text_th is distinct from 'ร่าง' then raise exception 'FAIL draft labels->text_th: %', d.text_th; end if;
  update label_drafts set text_th = 'ร่างสอง' where table_name='clinics' and row_id=c.id::text;
  select * into d from label_drafts where table_name='clinics' and row_id=c.id::text;
  if d.labels->>'th' is distinct from 'ร่างสอง' then raise exception 'FAIL draft text_th->labels'; end if;
  -- 4. publishing the same text spends the draft
  update clinics set labels = private.labels_with(labels, 'name', 'th', 'ร่างสอง') where id = c.id;
  if exists (select 1 from label_drafts where table_name='clinics' and row_id=c.id::text) then raise exception 'FAIL spent draft kept'; end if;
  -- 5. clearing removes the key and the source
  update clinics set labels = private.labels_with(labels, 'name', 'th', null) where id = c.id;
  select name_th into r from clinics where id = c.id;
  if r is not null then raise exception 'FAIL clear: %', r; end if;
  raise exception 'HARNESS OK: all 5 paths';
end $$;
rollback;
