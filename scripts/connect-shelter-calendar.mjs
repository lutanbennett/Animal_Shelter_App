// THE NORMAL ROUTE IS THE APP: the shelter's own Admin presses Connect beside Calendar in Settings (src/app/admin/GoogleConnect.tsx,
// /admin/google/start and /callback). #drvcl: the Director used it on production on 2026-12-05.
// This script is the PERMANENT fallback, for where nobody can sign in as that shelter's Admin. Not a stopgap awaiting a press.
//
// Connects a shelter to ITS OWN Google Calendar (#calsh piece 1): checks the credentials against Google, refuses the fallback
// shelter's calendar, encrypts the secrets, and writes the shelter_calendar_credentials row in one statement.
//
//   node scripts/connect-shelter-calendar.mjs --shelter <key> --calendar <calendar id> [--env test|uat|production] [--apply]
//
// Without --apply it checks everything with Google and prints what it WOULD write; nothing is stored.
// The secrets come from the environment (never the command line, which ends up in history):
//   SHELTER_GOOGLE_CLIENT_ID, SHELTER_GOOGLE_CLIENT_SECRET, SHELTER_GOOGLE_REFRESH_TOKEN
// and, optionally, SHELTER_GOOGLE_ACCOUNT_EMAIL (shown to Admin so a wrong account is noticed; the token's scope cannot look it up).
// The refresh token needs the calendar.events scope; mint it as scripts/connect-shelter-drive.mjs describes.
// Needs DRIVE_CREDENTIALS_KEY in the environment's file; without it the script stops before storing anything.
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { validateInputs, refuseFallbackCalendar, verifyWithGoogle, buildConnectSql } from "./lib/connect-shelter-calendar.mjs";
import { exitWith } from "./lib/exit.mjs";
import { unknownArgs, unknownArgsMessage } from "./lib/args.mjs";
import { settleShelterRef, shelterRefKind } from "./lib/shelter-ref.mjs";

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const { name } = parseEnvArg(args);
async function main() {
// Before anything is read or written: a mistyped flag must not run as if it were the safe default (#sflag).
const unknown = unknownArgs(args, { flags: ["--apply"], valued: ["--env","--shelter","--confirm-shelter","--calendar"] });
if (unknown.length) { console.error(unknownArgsMessage("connect-shelter-calendar", unknown)); return 2; }
const env = loadEnv(name);
const input = {
  shelterKey: arg("--shelter"), calendarId: arg("--calendar"),
  clientId: process.env.SHELTER_GOOGLE_CLIENT_ID, clientSecret: process.env.SHELTER_GOOGLE_CLIENT_SECRET, refreshToken: process.env.SHELTER_GOOGLE_REFRESH_TOKEN,
  accountEmail: process.env.SHELTER_GOOGLE_ACCOUNT_EMAIL || undefined,
};
// #shnum: --shelter takes a key, a number or a uuid. A number or uuid is resolved here and PRINTED; a write through one needs --confirm-shelter <key>.
if (shelterRefKind(input.shelterKey) !== "key") {
  const qq = async (query) => { const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query, read_only: true }) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
  const s = await settleShelterRef({ q: qq, ref: input.shelterKey, apply: args.includes("--apply"), confirm: arg("--confirm-shelter") });
  if (s.error) { console.error(s.error); return s.code; }
  input.shelterKey = s.shelter.key;
}
const bad = validateInputs(input);
if (bad.length) { console.error(`Missing or malformed: ${bad.join(", ")}. See the usage at the top of this file.`); return 2; }
// Whether this shelter is the one using the environment's Google settings is a column (0467), not its key: ask the database.
// The key passed validateInputs (letters, digits, hyphen), so it is safe inside the quoted literal.
{
  const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `select uses_environment_google from shelters where key = '${input.shelterKey}'` }),
  });
  const rows = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(rows)) { console.error(`Could not read the shelter (HTTP ${r.status}); nothing was stored.`); return 1; }
  if (!rows.length) { console.error(`No shelter has the key "${input.shelterKey}"; nothing was stored.`); return 1; }
  input.usesEnvironment = rows[0].uses_environment_google === true;
}
const refusal = refuseFallbackCalendar(input, env.GOOGLE_CALENDAR_ID ?? process.env.GOOGLE_CALENDAR_ID);
if (refusal) { console.error(refusal); return 1; }
const key = env.DRIVE_CREDENTIALS_KEY ?? process.env.DRIVE_CREDENTIALS_KEY;
if (!key) { console.error("DRIVE_CREDENTIALS_KEY is not set for this environment; nothing was stored."); return 2; }

let verified;
try { verified = await verifyWithGoogle(input); } catch (e) { console.error(e.message); return 1; }
console.log(`Google accepts it: calendar "${verified.calendarName ?? input.calendarId}" can be read.`);
if (!args.includes("--apply")) { console.log(`Would connect shelter "${input.shelterKey}" on ${name}. Re-run with --apply.`); return 0; }

const sql = await buildConnectSql({ ...input, calendarName: verified.calendarName }, key);
const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }),
});
const body = await res.json().catch(() => null);
if (!res.ok) {
  const dup = JSON.stringify(body ?? "").includes("shelter_calendar_credentials_calendar_id_key");
  console.error(dup ? "Another shelter already uses that calendar; nothing was stored." : `Database refused it (HTTP ${res.status}); nothing was stored.`);
  return 1;
}
const r = body?.[0];
if (!r || r.shelters_matched !== 1) { console.error(`No shelter keyed "${input.shelterKey}" here; nothing was stored.`); return 1; }
console.log(`Connected "${input.shelterKey}": credentials written ${r.credentials_written}.`);
return 0;
}

await exitWith(await main());
