-- #prlnk t1 (0691): a project's origin. begin…rollback; nothing is kept.
-- Proves the TRIGGER's shelter comparison, which reads the two rows' shelter_id and no claims: a same-shelter link saves,
-- a cross-shelter link is refused, and deleting the origin leaves the project with origin_id null.
-- It sends no request.jwt.claims, so it runs as a trusted caller and proves NOTHING about RLS or anon.
begin;
do $$
declare
  s1 uuid; s2 uuid; o1 uuid; o2 uuid; p uuid; refused boolean := false;
begin
  select id into s1 from shelters order by created_at limit 1;
  select id into s2 from shelters where id <> s1 order by created_at limit 1;
  if s2 is null then raise exception 'harness needs two shelters'; end if;
  insert into group_origins (name, shelter_id) values ('harness origin A', s1) returning id into o1;
  insert into group_origins (name, shelter_id) values ('harness origin B', s2) returning id into o2;
  select id into p from project_folders where shelter_id = s1 and parent_folder_id is not null limit 1;
  if p is null then raise exception 'harness needs a project in shelter 1'; end if;

  update project_folders set origin_id = o1 where id = p;
  if (select origin_id from project_folders where id = p) <> o1 then raise exception 'same-shelter link did not save'; end if;

  update group_origins set name = 'harness origin A renamed' where id = o1;
  if (select origin_id from project_folders where id = p) <> o1 then raise exception 'rename broke the link'; end if;

  begin
    update project_folders set origin_id = o2 where id = p;
  exception when check_violation then refused := sqlerrm = 'project_origin_other_shelter';
  end;
  if not refused then raise exception 'cross-shelter link was NOT refused'; end if;

  update group_origins set archived_at = now() where id = o1;
  if (select origin_id from project_folders where id = p) <> o1 then raise exception 'archive removed the link'; end if;

  delete from group_origins where id = o1;
  if not exists (select 1 from project_folders where id = p and origin_id is null) then
    raise exception 'delete of origin did not leave the project with no origin';
  end if;
  raise exception 'HARNESS OK: same-shelter saves, rename keeps it, cross-shelter refused, archive keeps it, delete leaves the project with no origin';
end $$;
rollback;
