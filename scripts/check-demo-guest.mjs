// Proves, on DEV, what the demo guest can do in the database (#trial). Run after scripts/demo-shelter.mjs; nothing commits.
//   node scripts/check-demo-guest.mjs
// Acting as the guest through its own claims as the `authenticated` database role:
//   1. READ: it sees the demo shelter's residents.
//   2. ANOTHER SHELTER: sending another shelter's header, no table returns a row (apart from what a login with no role there reads).
//   3. WRITE: on the demo shelter, every base table is tried for update, delete and insert. Anything that is not refused is printed.
// Not covered: security-definer functions a client can call directly, and Supabase Auth's own endpoints (see the decision file).
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";

const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);

const sql = `
begin;
create temp table _found (kind text, what text) on commit drop;
grant all on _found to authenticated;
do $h$
declare uid uuid; demo uuid; other uuid; t record; n bigint; col text; seen int := 0;
begin
  select id into uid from auth.users where email = 'demo-guest@example.invalid';
  select id into demo from public.shelters where key = 'demo';
  select s.id into other from public.shelters s where s.id <> demo
    order by (select count(*) from public.residents r where r.shelter_id = s.id) desc limit 1;
  if uid is null or demo is null then raise exception 'run scripts/demo-shelter.mjs --env test --apply first'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'email', 'demo-guest@example.invalid', 'aal', 'aal1')::text, true);

  set local role authenticated;
  perform set_config('request.headers', json_build_object('x-shelter-id', demo)::text, true);
  select count(*) into n from public.residents;
  insert into _found values ('demo residents seen', n::text);

  perform set_config('request.headers', json_build_object('x-shelter-id', other)::text, true);
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v')
             and has_table_privilege('authenticated', c.oid, 'select') order by 1 loop
    begin
      execute format('select count(*) from public.%I', t.relname) into n;
      if n > 0 then insert into _found values ('other shelter read', t.relname || ' (' || n || ')'); end if;
    exception when others then null; end;
  end loop;

  perform set_config('request.headers', json_build_object('x-shelter-id', demo)::text, true);
  for t in select c.oid, c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') order by 1 loop
    seen := seen + 1;
    select a.attname into col from pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
      and a.attgenerated = '' and a.attidentity = '' and has_column_privilege('authenticated', t.oid, a.attnum, 'update') order by a.attnum limit 1;
    if col is not null then
      begin
        execute format('update public.%I set %I = %I', t.relname, col, col);
        get diagnostics n = row_count;
        raise exception using errcode = 'ZZ001', message = n::text;
      exception when sqlstate 'ZZ001' then
        if sqlerrm::bigint > 0 then insert into _found values ('can update', t.relname || ' (' || sqlerrm || ')'); end if;
      when insufficient_privilege then null;
      when others then insert into _found values ('update raised', t.relname || ': ' || sqlerrm); end;
    end if;
    begin
      execute format('delete from public.%I', t.relname);
      get diagnostics n = row_count;
      raise exception using errcode = 'ZZ001', message = n::text;
    exception when sqlstate 'ZZ001' then
      if sqlerrm::bigint > 0 then insert into _found values ('can delete', t.relname || ' (' || sqlerrm || ')'); end if;
    when insufficient_privilege then null;
    when others then insert into _found values ('delete raised', t.relname || ': ' || sqlerrm); end;
    begin
      execute format('insert into public.%I default values', t.relname);
      raise exception using errcode = 'ZZ001', message = 'inserted';
    exception when sqlstate 'ZZ001' then insert into _found values ('can insert', t.relname);
    when insufficient_privilege then null;
    when others then insert into _found values ('insert not refused by policy', t.relname || ': ' || left(sqlerrm, 90)); end;
  end loop;
  insert into _found values ('tables tried', seen::text);
  reset role;
end $h$;
select kind, what from _found order by 1, 2;
`;

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});
const text = await res.text();
if (!res.ok) {
  console.error(text);
  await exitWith(1);
} else {
  for (const r of JSON.parse(text)) console.log(`${r.kind.padEnd(30)} ${r.what}`);
  await exitWith(0);
}
