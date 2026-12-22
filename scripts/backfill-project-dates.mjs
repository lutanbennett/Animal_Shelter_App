// #pjdat t5: sets project_date (and drops the date from the name) on the existing project folders, from an explicit
// table decided by eye. No parsing. Dry-run by default; --apply writes. --env is required, as backfill-file-sizes.mjs.
//
//   node scripts/backfill-project-dates.mjs --env uat
//   node scripts/backfill-project-dates.mjs --env uat --apply
//
// A row is refused (nothing is written at all) when the folder's current name is neither the expected old name nor the
// new one, or its date is neither empty nor the target. So it is re-runnable and cannot overwrite someone's edit.
// A row with a cached drive_folder_id is reported: the Drive folder is renamed by Edit details (syncProjectFolderRename),
// not by this script, so it needs that step done by hand. Folders with no cached id are named at the next upload.
import { createClient } from "@supabase/supabase-js";
import { checkEnvironment } from "./lib/drive-move-guards.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { projectFolderDriveName } from "../src/lib/google/drive-names.ts";

// Decided by eye, 2026-12-22 (docs/decisions/2026-12-22-project-dates-backfill.md).
export const TABLE = [
  { id: "761e5cc1-d0f7-5f30-ab25-f7a09c5722e9", oldName: "Temple Puppies 10th Aug 2026", newName: "Temple Puppies", date: "2026-08-10" },
  // Month only: no day is invented, the date stays empty and the month stays in the name. Checked, never written.
  { id: "747d9288-990e-5f51-a1ad-2a5202670e08", oldName: "Doi Suthep Puppies October 2022", newName: "Doi Suthep Puppies October 2022", date: null },
];

const argv = process.argv.slice(2);
const apply = argv.includes("--apply");
if (!argv.includes("--env")) throw new Error("--env <test|uat|production> is required; this script writes.");
const { name: envName } = parseEnvArg(argv);
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const wrong = checkEnvironment(envName, appEnvForSupabaseUrl(url), projectRef(env));
if (wrong) throw new Error(wrong);
console.log(`Environment: ${envName}, project ${projectRef(env)}. ${apply ? "WRITING (--apply)." : "Dry run; nothing is written."}`);
const db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: rows, error } = await db.from("project_folders").select("id, name, project_date, parent_folder_id, drive_folder_id").in("id", TABLE.map((t) => t.id));
if (error) throw new Error(error.message);
const plan = [];
for (const t of TABLE) {
  const r = rows.find((x) => x.id === t.id);
  if (!r) throw new Error(`REFUSED: ${t.id} (${t.oldName}) not found in ${envName}.`);
  if (r.name !== t.oldName && r.name !== t.newName) throw new Error(`REFUSED: ${t.id} is named "${r.name}", expected "${t.oldName}".`);
  if (!r.parent_folder_id) throw new Error(`REFUSED: ${t.id} is a category; categories keep no date.`);
  if (r.project_date && r.project_date !== t.date) throw new Error(`REFUSED: ${t.id} already has date ${r.project_date}, table says ${t.date}.`);
  plan.push({ t, r });
}
for (const { t, r } of plan) {
  const change = r.name !== t.newName || (r.project_date ?? null) !== t.date;
  console.log(`${change ? "SET " : "OK  "} "${r.name}" [${r.project_date ?? "no date"}] -> "${t.newName}" [${t.date ?? "no date"}]; Drive name "${projectFolderDriveName(t.newName, t.date)}"` +
    (change && r.drive_folder_id ? `  NOTE: Drive folder ${r.drive_folder_id} is cached; rename it via Edit details` : ""));
}
if (apply) {
  for (const { t, r } of plan) {
    if (r.name === t.newName && (r.project_date ?? null) === t.date) continue;
    const { error: e } = await db.from("project_folders").update({ name: t.newName, project_date: t.date }).eq("id", t.id);
    if (e) throw new Error(`Write failed for ${t.id}: ${e.message}`);
  }
  const { data: back } = await db.from("project_folders").select("id, name, project_date").in("id", TABLE.map((t) => t.id));
  for (const b of back) console.log(`READBACK "${b.name}" [${b.project_date ?? "no date"}] -> Drive "${projectFolderDriveName(b.name, b.project_date)}"`);
}
