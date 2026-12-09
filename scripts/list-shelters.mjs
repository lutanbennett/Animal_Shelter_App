// READ-ONLY list of the shelters in one environment: which exist, which are trials, which have a web address, and how
// many sample records each holds (#sndpt; docs/decisions/2026-12-09-no-access-wording-and-shelter-lister.md).
//
//   node scripts/list-shelters.mjs --env production
//   node scripts/list-shelters.mjs --env test          (dev; also the default)
//   node scripts/list-shelters.mjs --env uat
//
// No x-shelter-id header: this is the Management API, not a Data API call, and it lists every shelter on purpose.
//
// There is no write path: one fixed SELECT, sent with the Management API's read_only flag, and no argument other than
// --env is accepted. It exists apart from remove-shelter.mjs so that asking "what is there?" never runs a script whose
// job is removing.
//
// "platform storage" is shelters.uses_platform_storage (0497): whose Drive the storage figure counts. "counted" is
// shelters.storage_counted_at: when backfill-file-sizes.mjs last finished a full walk for it ("never" = no full count,
// and the storage tile says so). "sized files" is how many drive_file_sizes rows it holds (#stgpr).
//
// "address" is what the database records (shelter_hosts). It does not say the address answers on the internet.
//
// Exit 0 = listed; 2 = could not run.
import { unknownArgs, unknownArgsMessage } from "./lib/args.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";

const SQL = `
  select s.key, s.is_trial, (s.archived_at is not null) as archived,
         coalesce((select string_agg(h.host, ', ' order by h.host) from public.shelter_hosts h where h.shelter_id = s.id), '') as hosts,
         (select count(*) from public.trial_sample_rows r where r.shelter_id = s.id)::int as sample_rows,
         s.uses_platform_storage, s.storage_counted_at,
         (select count(*) from public.drive_file_sizes d where d.shelter_id = s.id)::int as sized_files
    from public.shelters s
   order by s.key`;

async function main() {
  const { name, rest } = parseEnvArg(process.argv.slice(2));
  const bad = unknownArgs(rest);
  if (bad.length) {
    console.error(unknownArgsMessage("list-shelters", bad));
    return 2;
  }
  const env = loadEnv(name);
  const ref = projectRef(env);
  if (!env.SUPABASE_ACCESS_TOKEN) {
    console.error("SUPABASE_ACCESS_TOKEN is not set.");
    return 2;
  }
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: SQL, read_only: true }),
  });
  if (!res.ok) {
    console.error(`Could not read ${name}: ${res.status} ${(await res.text()).slice(0, 400)}`);
    return 2;
  }
  const rows = await res.json();
  console.log(`Shelters on ${name} (${ref}). Read-only.\n`);
  const head = ["key", "trial", "closed", "sample rows", "platform storage", "counted", "sized files", "address"];
  const table = rows.map((r) => [r.key, r.is_trial ? "yes" : "no", r.archived ? "yes" : "no", String(r.sample_rows), r.uses_platform_storage ? "yes" : "no", r.storage_counted_at ? String(r.storage_counted_at).slice(0, 16).replace("T", " ") + "Z" : "never", String(r.sized_files), r.hosts || "(none)"]);
  const width = head.map((h, i) => Math.max(h.length, ...table.map((row) => row[i].length)));
  for (const row of [head, ...table]) console.log(row.map((c, i) => c.padEnd(width[i])).join("  ").trimEnd());
  console.log(`\n${rows.length} shelter(s), ${rows.filter((r) => r.is_trial).length} flagged as a trial.`);
  return 0;
}

let code = 2;
try {
  code = await main();
} catch (e) {
  console.error(`Could not run: ${e.message}`);
}
await exitWith(code);
