// 0592 (drive_file_access) proved equal to asking is_public_drive_file and then can_see_drive_file, which is what the photo and
// video routes did before, and a coverage check so a new table holding a Drive file id cannot be forgotten.  node scripts/check-drive-file-access.mjs
// Part 1: for every Drive id the private tables and the public views hold (plus ids that do not exist), for signed out, service_role, one login
// of every real role (disposable dev_signin_cards_* roles skipped, as in check-can-see-drive-file) and a login with no role, the one call must
// answer exactly what the two old calls answered under the same session; an error in either is an error in both. Rolled back, nothing kept.
// Part 1 also asks drive_file_access_many (0662) for all the ids at once: it must say the same for each.
// Part 2: every public table or view column named like *drive_file_id must be named in is_public_drive_file or can_see_drive_file, or be on
// LEFT_OUT below with a reason.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { exitWith } from "./lib/exit.mjs";
const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const env = loadEnv("test");
const ref = projectRef(env);
const { scriptShelterId } = await import(pathToFileURL(join(root, "scripts/lib/shelter-env.mjs")).href);
const shelter = scriptShelterId(env);
if (!shelter) { console.log("DEV_SHELTER_ID is not set: every login would read nothing"); await exitWith(1); }

// Left out of both functions on purpose. Each: table.column -> why.
const LEFT_OUT = {
  "site_content.hero_drive_file_id": "a base table whose public view IS asked",
  "site_content.about_photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "site_content.donate_photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "site_content.foster_photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "site_content.logo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "site_content.volunteer_photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "site_content_photos.drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "donation_channels.qr_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "shop_links.photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "platform_content.drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing)",
  "residents.profile_photo_drive_file_id": "a base table whose public view IS asked (the view is the public rows; anon reads the base table through nothing) (public_resident_profiles, _cards and _recent_adoptions) and the photo is also an attachment",
  "resident_photo_list.drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "medication_list_medications.label_drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "medication_list_residents.profile_photo_drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "special_diet_list.profile_photo_drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "resident_who_and_where.profile_photo_drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "project_folder_summary.thumbnail_drive_file_id": "a list or summary view over tables that are asked or hold a file id for another purpose; read 2026-12-21, not a route's file lookup",
  "drive_file_sizes.drive_file_id": "a size cache keyed by file id; no picture is read from it",
  "file_index.drive_file_id": "the Drive mirror's own index; it is not a place a picture is shown from",
  "document_uploads.drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "lab_report_reads.attached_drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "medical_inbox.drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "diet_types.label_drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "public_appeals.cover_drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "public_fundraising_events.cover_drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at",
  "public_shop_links.logo_drive_file_id": "NOT ESTABLISHED at 0592: neither function asks it and nobody has shown a route serves it through another table. Recorded so it cannot grow unseen; for the planner to look at"
};
const run = async (query) => {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }),
  });
  const body = await res.json().catch(() => null);
  return { res, body, msg: body?.message ?? JSON.stringify(body) };
};
let bad = 0;

// Part 2, first: columns and the two function bodies.
const cols = await run(`select c.table_name || '.' || c.column_name as k from information_schema.columns c where c.table_schema = 'public' and c.column_name ilike '%drive_file_id%' order by 1`);
const fns = await run(`select string_agg(pg_get_functiondef(p.oid), E'\\n') as d from pg_proc p where p.proname in ('is_public_drive_file','can_see_drive_file','public_drive_files','can_see_drive_files') and p.pronamespace = 'public'::regnamespace`);
if (!Array.isArray(cols.body) || !Array.isArray(fns.body)) { console.log("coverage query failed", cols.msg.slice(0, 500)); await exitWith(1); }
const defs = fns.body[0].d;
const named = (t, c) => new RegExp(`from\\s+(public\\.)?${t}\\b[^;]*?\\b${c}\\b`, "is").test(defs) || new RegExp(`\\b${t}\\b[\\s\\S]{0,200}\\b${c}\\b`, "i").test(defs);
const unlisted = [];
for (const { k } of cols.body) {
  const [t, c] = k.split(".");
  if (named(t, c) || LEFT_OUT[k]) continue;
  unlisted.push(k);
}
if (unlisted.length) {
  bad++;
  console.log(`FAIL ${unlisted.length} Drive file id column(s) are in neither function and not on LEFT_OUT:\n  ${unlisted.join("\n  ")}\n  Add the table to is_public_drive_file / can_see_drive_file, or to LEFT_OUT here with a reason.`);
} else console.log(`ok   coverage: all ${cols.body.length} Drive file id columns are asked by a function or left out with a reason`);

// Part 1.
const colsq = cols.body.map(({ k }) => k.split(".")).filter(([t]) => !t.startsWith("pg_"));
const idSelects = colsq.map(([t, c]) => `begin insert into ids select distinct ${c}::text from ${t} where ${c} is not null limit 40; exception when others then null; end;`).join("\n");
const mk = (persona) => `
begin;
create temp table ids (id text);
do $$ begin ${idSelects} end $$;
insert into ids values ('no-such-file-id-0000'), ('');
create temp table ids2 as select distinct id from ids;
grant all on ids2 to anon, authenticated, service_role;
create temp table r (n serial, who text, total int, pub int, internal int, errs int, mismatches int);
grant all on r to anon, authenticated, service_role;
create function pg_temp.old_a(p_id text) returns text language plpgsql as $f$
begin
  if is_public_drive_file(p_id) then return 'public'; end if;
  if can_see_drive_file(p_id) then return 'internal'; end if;
  return 'none';
exception when others then return 'none'; -- an error was always a "no"
end $f$;
grant execute on function pg_temp.old_a(text) to anon, authenticated, service_role;
create function pg_temp.new_a(p_id text) returns text language plpgsql as $f$
begin return drive_file_access(p_id); exception when others then return 'ERR'; end $f$;
grant execute on function pg_temp.new_a(text) to anon, authenticated, service_role;
create function pg_temp.cmp(p_label text, p_uid uuid, p_pgrole text, p_shelter uuid) returns void language plpgsql as $f$
declare t int; pb int; i int; e int; mm int;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then json_build_object('role', p_pgrole)::text
    else json_build_object('sub', p_uid, 'role', p_pgrole, 'aal', 'aal1')::text end, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter)::text, true);
  execute format('set local role %I', p_pgrole);
  select count(*), count(*) filter (where q.o = 'public'), count(*) filter (where q.o = 'internal'), count(*) filter (where q.o = 'ERR'),
         count(*) filter (where q.o is distinct from q.n) into t, pb, i, e, mm
    from (select pg_temp.old_a(id) as o, pg_temp.new_a(id) as n from ids2 offset 0) q;
  -- 0662: the one ask for a whole page must answer each file as the single ask does.
  select mm + count(*) into mm from (
    select m.file_id from (select array_agg(id) as ids from (select id, (row_number() over ()) / 150 as part from ids2) z group by part) c,
      lateral drive_file_access_many(c.ids) m where m.access is distinct from pg_temp.new_a(m.file_id)) d;
  if (select count(*) from (select array_agg(id) as ids from (select id, (row_number() over ()) / 150 as part from ids2) z group by part) c,
      lateral drive_file_access_many(c.ids) m) <> t then mm := mm + 1; end if;
  reset role;
  insert into r (who, total, pub, internal, errs, mismatches) values (p_label, t, pb, i, e, mm);
end $f$;
PERSONA
do $$ begin raise exception 'RESULT%RESULT', (select json_agg(json_build_object('who', who, 'total', total, 'pub', pub, 'int', internal, 'err', errs, 'mm', mismatches) order by n) from r); end $$;
`.replace("PERSONA", () => persona);
const personas = [
  `perform pg_temp.cmp('anon', null, 'anon', '${shelter}');`,
  `perform pg_temp.cmp('service_role', null, 'service_role', '${shelter}');`,
  `perform pg_temp.cmp('authenticated, no role', gen_random_uuid(), 'authenticated', '${shelter}');`,
  `perform pg_temp.cmp('authenticated, other shelter', gen_random_uuid(), 'authenticated', gen_random_uuid());`,
];
const keys = await run(`select distinct on (x.key) x.key, ur.user_id, coalesce(x.shelter_id, '${shelter}') as shelter_id from user_roles ur join roles x on x.id = ur.role_id where ur.archived_at is null and left(x.key, 17) <> 'dev_signin_cards_' order by x.key, (x.shelter_id = '${shelter}') desc nulls last, ur.user_id`);
for (const k of keys.body) personas.push(`perform pg_temp.cmp('${k.key}', '${k.user_id}', 'authenticated', '${k.shelter_id}');`);
const rows = [];
for (const p of personas) {
  const { res, msg } = await run(mk("do $" + "$ begin " + p + " end $" + "$;"));
  const m = msg.match(/RESULT(\[[\s\S]*\])RESULT/);
  if (!m) { console.log(res.status, msg.slice(0, 600)); bad++; continue; }
  rows.push(...JSON.parse(m[1]));
}
if (!rows.some((x) => x.who !== "anon" && x.who !== "service_role" && x.int > 0)) { console.log("FAIL no login sees any internal file, so the comparison proves nothing"); bad++; }
for (const x of rows) {
  if (x.mm) bad++;
  console.log(`${x.mm ? "FAIL" : "ok  "} ${x.who.padEnd(28)} ids ${x.total}  public ${x.pub}  internal ${x.int}  errors ${x.err}  disagreements ${x.mm}`);
}
console.log(bad ? `${bad} FAILED` : "one call and the two old calls agree for every id and login (rolled back, nothing kept)");
await exitWith(bad ? 1 : 0);
