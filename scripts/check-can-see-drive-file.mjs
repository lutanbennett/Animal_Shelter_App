// 0193 (can_see_drive_file) proved equivalent to the selects (seven, plus the four 0286 folded in) the photo route used to run, on dev, keeping nothing.
//
//   node scripts/check-can-see-drive-file.mjs
//
// For one live login of every role (the disposable dev_signin_cards_* roles that dev-signin --cards leaves behind are skipped:
// on 2026-10-29 they were 46 of 54 keys, and the run went from seconds to over the 100 s statement budget; the function reads cards, not role keys, so they add no coverage), plus anon and service_role, and for every Drive id the seven sources hold (plus ids
// that do not exist), the function must answer exactly what "any of the seven selects returns a row" answers under the
// same session. Each login is sent with a shelter header (its role's shelter, else DEV_SHELTER_ID): with none, the
// per-shelter policies (0392) show every login nothing, both sides agree on nothing and the run proves nothing. That
// happened, so a run in which no login sees any file now fails.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { exitWith } from "./lib/exit.mjs";
const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const env = loadEnv("test");
const ref = projectRef(env);
const { scriptShelterId } = await import(pathToFileURL(join(root, "scripts/lib/shelter-env.mjs")).href);
const shelter = scriptShelterId(env);
if (!shelter) {
  console.log("DEV_SHELTER_ID is not set: without a shelter every login reads nothing, so there is nothing to compare");
  await exitWith(1);
}
// The route's seven selects: a branch the session has no privilege on returns an error and no rows (supabase-js
// gives { data: null, error }), which the route counts as "no" for that branch while the others still count.
const BRANCHES = [
  ["attachments", "drive_file_id"], ["project_photos", "drive_file_id"], ["maintenance_photos", "drive_file_id"],
  ["community_outing_photos", "drive_file_id"], ["shelter_friends", "logo_drive_file_id"],
  ["medication", "label_drive_file_id"], ["stock_medications", "label_drive_file_id"],
  // 0286 folded these in; the routes used to ask each as a separate select (memes, receipts, the two deceased-resident files)
  ["memes", "drive_file_id"], ["reels", "drive_file_id"], ["donation_receipts", "drive_file_id"],
  ["residents", "deceased_summary_drive_file_id"], ["residents", "deceased_index_drive_file_id"],
  ["adoption_update_submission_files", "drive_file_id"], // 0498
];
const oldBody = BRANCHES.map(([t, c]) => `begin if exists (select 1 from ${t} where ${c} = p_id) then return true; end if; exception when insufficient_privilege then null; end;`).join(" ");
const sql = `
begin;
create temp table ids (id text);
insert into ids select distinct drive_file_id from (
  select drive_file_id from attachments union all select drive_file_id from project_photos
  union all select drive_file_id from maintenance_photos union all select drive_file_id from community_outing_photos
  union all select logo_drive_file_id from shelter_friends union all select label_drive_file_id from medication
  union all select label_drive_file_id from stock_medications
  union all select drive_file_id from memes union all select drive_file_id from reels union all select drive_file_id from donation_receipts
  union all select deceased_summary_drive_file_id from residents union all select deceased_index_drive_file_id from residents
  union all select drive_file_id from adoption_update_submission_files) s where drive_file_id is not null;
insert into ids values ('no-such-file-id-0000'), ('');
grant all on ids to anon, authenticated, service_role;
create temp table r (n serial, who text, total int, old_yes int, new_yes int, mismatches int);
grant all on r to anon, authenticated, service_role;
create function pg_temp.old_see(p_id text) returns boolean language plpgsql as $f$
begin
  ${oldBody}
  return false;
end $f$;
grant execute on function pg_temp.old_see(text) to anon, authenticated, service_role;
create function pg_temp.new_see(p_id text) returns text language plpgsql as $f$
begin return can_see_drive_file(p_id)::text; exception when others then return 'ERR:' || sqlstate; end $f$;
grant execute on function pg_temp.new_see(text) to anon, authenticated, service_role;
create function pg_temp.cmp(p_label text, p_uid uuid, p_pgrole text, p_shelter uuid) returns void language plpgsql as $f$
declare t int; o int; nw int; mm int;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then json_build_object('role', p_pgrole)::text
    else json_build_object('sub', p_uid, 'role', p_pgrole, 'aal', 'aal1')::text end, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter)::text, true);
  execute format('set local role %I', p_pgrole);
  -- each function once per id: the three counts below used to re-run new_see (and old_see) per aggregate
  select count(*), count(*) filter (where q.old_r), count(*) filter (where q.new_r = 'true'),
    count(*) filter (where q.old_r::text is distinct from (case when p_pgrole = 'anon' and q.new_r = 'ERR:42501' then 'false' else q.new_r end)) into t, o, nw, mm
    from (select pg_temp.old_see(id) as old_r, pg_temp.new_see(id) as new_r from ids offset 0) q;
  reset role;
  insert into r (who, total, old_yes, new_yes, mismatches) values (p_label, t, o, nw, mm);
end $f$;
do $$
declare rec record;
begin
  perform pg_temp.cmp('anon', null, 'anon', '${shelter}');
  perform pg_temp.cmp('service_role', null, 'service_role', '${shelter}');
  for rec in select distinct on (x.key) x.key, ur.user_id, coalesce(x.shelter_id, '${shelter}') as shelter_id from user_roles ur join roles x on x.id = ur.role_id
             where ur.archived_at is null and left(x.key, 17) <> 'dev_signin_cards_' order by x.key, (x.shelter_id = '${shelter}') desc nulls last, ur.user_id loop
    perform pg_temp.cmp(rec.key, rec.user_id, 'authenticated', rec.shelter_id);
  end loop;
  perform pg_temp.cmp('authenticated, no role', gen_random_uuid(), 'authenticated', '${shelter}');
end $$;
do $$ begin raise exception 'RESULT%RESULT', (select json_agg(json_build_object('who', who, 'total', total, 'old', old_yes, 'new', new_yes, 'mm', mismatches) order by n) from r); end $$;
`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});
const body = await res.json().catch(() => null);
const msg = body?.message ?? JSON.stringify(body);
const m = msg.match(/RESULT(\[[\s\S]*\])RESULT/);
if (!m) {
  console.log(res.status, msg.slice(0, 2000));
  await exitWith(1);
} else {
  let bad = 0;
  const rows = JSON.parse(m[1]);
  if (!rows.some((x) => x.who !== "anon" && x.who !== "service_role" && x.old > 0)) {
    console.log("FAIL no login sees any file, so the comparison below proves nothing");
    bad++;
  }
  for (const x of rows) {
    if (x.mm || x.old !== x.new) bad++;
    console.log(`${x.mm ? "FAIL" : "ok  "} ${x.who.padEnd(24)} ids ${x.total}  old-path may see ${x.old}  rpc may see ${x.new}  disagreements ${x.mm}`);
  }
  console.log(bad ? `${bad} FAILED` : "old path and rpc agree for every role (rolled back, nothing kept)");
  await exitWith(bad ? 1 : 0);
}
