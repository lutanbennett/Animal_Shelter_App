// Copies this environment's own values into the per-shelter settings (shelters.drive_root_folder_id, 0398), for the Lanna
// shelter (key lanna). It reads GOOGLE_DRIVE_ROOT_FOLDER_ID on purpose (#drtre t3): copying it in is its job, so it only
// does so for a shelter the app still serves from the environment's account. Re-runnable; writes only when the column is empty, so it never overwrites a shelter's own value.
//   node scripts/populate-shelter-settings.mjs [--env test|uat|production] [--apply]
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { subjectLines } from "./lib/release-subject.mjs";
import { unknownArgs, unknownArgsMessage } from "./lib/args.mjs";

const args = process.argv.slice(2);
const { name } = parseEnvArg(args);
async function main() {
// Before anything is read or written: a mistyped flag must not run as if it were the safe default (#sflag).
const unknown = unknownArgs(args, { flags: ["--apply"], valued: ["--env"] });
if (unknown.length) { console.error(unknownArgsMessage("populate-shelter-settings", unknown)); return 2; }
const env = loadEnv(name);
const root = env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
if (!root || !/^[A-Za-z0-9_-]+$/.test(root)) { console.error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not set or not an id here."); return 2; }
async function q(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }),
  });
  const body = await res.json();
  if (!res.ok) { console.error(`query failed (HTTP ${res.status})`); throw Object.assign(new Error("query failed"), { exitCode: 2 }); }
  return body;
}
const shelters = await q("select id, key, drive_root_folder_id, short_name, uses_environment_google from shelters where key = 'lanna'");
if (shelters.length !== 1) { console.error("No shelter keyed lanna here."); return 2; }
const [s] = shelters;
// Said before any write, every run: this script writes ONE column (drive_root_folder_id) and touches no name, so it cannot move a release-mail subject.
console.log(`${s.key}: this script writes drive_root_folder_id only; names are not touched. Release mail, for the record:`);
subjectLines(s.short_name ?? "").forEach((l) => console.log(l));
if (s.drive_root_folder_id) { console.log(`${s.key}: already set (${s.drive_root_folder_id === root ? "matches the environment" : "DIFFERS from the environment"}); nothing to do.`); return 0; }
if (!s.uses_environment_google) { console.log(`${s.key}: does not use the environment's Google account, so its folder is not this setting; nothing to do.`); return 0; }
if (!args.includes("--apply")) { console.log(`${s.key}: empty; would set it to this environment's folder id. Re-run with --apply.`); return 0; }
await q(`update shelters set drive_root_folder_id = '${root}' where id = '${s.id}' and drive_root_folder_id is null`);
console.log(`${s.key}: set.`);
return 0;
}

await exitWith(await main().catch((e) => {
  if (e.exitCode === undefined) console.error(e);
  return e.exitCode ?? 1;
}));
