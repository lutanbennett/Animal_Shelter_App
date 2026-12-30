// Go-live check for the public (anonymous) tier of the Supabase project.
//
// The public pages read the public_* views and three site_* tables with
// the anon key. Those must be readable by anon and nothing more:
// Supabase's default privileges grant INSERT/UPDATE/DELETE on new objects
// to anon, and public_resident_profiles is auto-updatable, so before 0025
// an anonymous PATCH through it was accepted (docs/decisions.md, "Adopted
// residents leave the public pages"). Everything else must refuse anon
// outright: until 0081, four internal views that run as their owner
// answered anon with resident names, placements and death dates
// (docs/decisions.md, "Anon loses the internal views"). The same goes for
// functions: until 0082 anon could call every one through /rest/v1/rpc/,
// including security-definer helpers that answered for any row id and role
// guards that let a NULL role through (docs/decisions.md, "Anon loses the
// functions"). Run this against
// the production project after applying the migrations and before
// announcing the site.
//
//   node scripts/check-public-views.mjs
//
// Reads NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY from the
// environment or the env files for the chosen environment (scripts/lib/env.mjs;
// `--env production` for the live database), and SUPABASE_SERVICE_ROLE_KEY
// to list every table, view and function the Data API exposes, so an object
// added later is checked without anyone adding it here. Exits non-zero if a
// public object is unreadable or writable, anon can read anything else, a
// function the public site calls refuses anon, or anon can execute any
// other function. A view or anon function that only another unmerged
// branch's migration opens is warned about and skipped (#pvfnc). Exits 3,
// never 0, when a request got no answer and nothing else failed.
//
// With an access token for the project (CATALOGUE_TOKEN or SUPABASE_ACCESS_TOKEN) a refusal the database's own
// grants already guarantee is not also tried over HTTP, except the first of each kind (see refuse() below). Without
// one, every refusal is tried, as before (#sblog).

import { loadEnv, parseEnvArg } from "./lib/env.mjs";
import { classifyUnlistedFunction, classifyUnlistedView, probableCause } from "./lib/public-view-owner.mjs";
import { exitWith } from "./lib/exit.mjs";
import { makeAsk, NoAnswer } from "./lib/no-answer.mjs";
import { anonGrants, readAnonGrants } from "./lib/anon-privileges.mjs";
import { scriptShelterHeaders, requireShelter } from "./lib/shelter-env.mjs";

const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || !serviceKey) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are required.",
  );
  process.exit(2);
}

await requireShelter(env, envName);

// The shelter header the Worker would send, from DEV_SHELTER_ID (CI: repository variable TEST_SHELTER_ID); scripts/lib/shelter-env.mjs.
const shelterHeader = scriptShelterHeaders(env, envName);
if (!Object.keys(shelterHeader).length) console.log("note: no shelter id in the environment, so no x-shelter-id is sent (fine until per-shelter policies are on).");
const headers = { apikey: key, Authorization: `Bearer ${key}`, ...shelterHeader };
// A filter that can never match, so a permitted write still changes nothing.
const noRow = "id=eq.00000000-0000-0000-0000-000000000000";
// Every FAIL line, repeated at the end: one failure among ~200 ok lines is
// easy to miss in a CI log whose tail shows only passes. On 2026-10-07 two
// runs were recorded as "nothing explains" with the cause mid-log
// (docs/decisions/2026-10-07-public-views-overnight.md).
const failures = [];
let assertions = 0;

function report(ok, label, detail) {
  assertions += 1;
  // A failure about a named object says whose change it probably is (#ckdev).
  const cause = ok ? "" : probableCause(label.match(/^[a-z0-9_]+/)?.[0] ?? "");
  const line = `${ok ? "ok  " : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}${cause ? ` — ${cause}` : ""}`;
  console.log(line);
  if (!ok) failures.push(line);
}

const ask = makeAsk();
// Checks a request got no answer for: neither ok nor FAIL (#pvfnc). After a few the database is away, so stop.
const unanswered = [];
const GIVE_UP_AFTER = 5;
async function step(label, run) {
  try {
    await run();
  } catch (e) {
    if (!(e instanceof NoAnswer)) throw e;
    const line = `??    ${label}: inconclusive, no answer (${e.message})`;
    console.log(line);
    unanswered.push(line);
    if (unanswered.length >= GIVE_UP_AFTER) await finish(`stopped after ${unanswered.length} unanswered checks`);
  }
}

// A thing anon must be refused. `granted` is the catalogue's answer: false means Postgres refuses it, so it is
// reported without a request. Anything else makes the real request (`probe`). The first refusal of each kind is
// requested anyway: it proves the anon key really is role anon, which the catalogue cannot.
const grants = anonGrants(await readAnonGrants(url, env.CATALOGUE_TOKEN || env.SUPABASE_ACCESS_TOKEN));
const triedKinds = new Set();
async function refuse(kind, label, granted, probe) {
  if (granted === false && triedKinds.has(kind)) return report(true, label, "no anon grant");
  await step(label, async () => {
    await probe();
    triedKinds.add(kind); // only once answered: the first of a kind must really be tried
  });
}

// `path` is the query string. A GET that names columns is judged by the whole table's grant, which covers them.
async function refuseMethod(table, method, path, body) {
  const label = `${table}: anon ${method} is refused`;
  await refuse(method === "GET" ? "read" : "write", label, grants.method(table, method), async () => {
    const call = await ask(`${url}/rest/v1/${table}${path}`, {
      method,
      headers: { ...headers, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    report(!call.ok, label, `HTTP ${call.status}`);
  });
}

async function refuseColumns(source, columns, label) {
  const granted = columns.map((c) => grants.column(source, c));
  await refuse("column", label, granted.every((g) => g === false) ? false : undefined, async () => {
    const res = await ask(`${url}/rest/v1/${source}?select=${columns.join(",")}&limit=1`, { headers });
    report(!res.ok, label, `HTTP ${res.status}`);
  });
}

// What anon may read. Each is granted SELECT to anon by a migration, and
// 0081 revokes everything else.
const PUBLIC_VIEWS = [
  "public_resident_profiles",
  "public_resident_photos",
  "public_projects",
  "public_project_photos",
  "public_site_pages",
  "public_recent_adoptions",
  "public_resident_cards",
  "public_shelter_friends",
  "public_enclosures",
  "public_shelter_stats",
  "public_site_content",
  "public_site_content_photos",
  // 0156. The lifetime impact figures the home page prints: label, baseline,
  // live count and total. Owner-run like public_shelter_stats, and it selects
  // no `set_by`, so anon reads the numbers without reaching impact_baselines
  // or who last edited a figure. Granted at 0156:148.
  "public_impact_figures",
  // 0191. The ways to give that /donate shows (bank and PromptPay details
  // included). Owner-run with `where shown`, so a hidden row is never
  // readable; the donation_channels table itself refuses anon.
  "public_donation_channels",
  "public_shop_links",
  "public_platform_content", // installation-level: the product site's own pages, no shelter (0441)
  "public_platform_costs", // installation-level: the project's own published costs, no shelter (0503)
  // 0369. Shown, unarchived merchandise products and their sizes/colours: no supplier, no stock count, no creator.
  "public_merch_products",
  "public_merch_variants",
  // 0210. Published sponsorship appeals: the raised figure is a SUM over gifts designated to the appeal, so no
  // donor name reaches anon; drafts and non-public residents are filtered in the view (owner-run, no RLS to fall back
  // on). The photos view leaves out Medical-folder files.
  "public_appeals",
  // 0214. Opted-in adoption updates (success stories): animal, photo, agreed words, first name. share_publicly
  // defaults false and is never backfilled; note, contact, channel and dates are not selected.
  "public_adoption_updates",
  "public_appeal_photos",
  // 0233. Upcoming open or cancelled desexing drives and a count of places left. Owner-run with a WHERE on status and
  // date, so a draft is never readable. It selects no sign-up column.
  "public_desexing_drives",
  // 0314. Published, not cancelled fundraising events, and their gallery: a photo only once attachments.approved_at is set.
  // appeal_id / project_folder_id are shown only when that appeal / project is public itself. No creator, note or money figure.
  "public_fundraising_events",
  "public_fundraising_event_photos",
  // 0659. An origin's approved public story, one row per listed resident: no origin name, date or private story.
  "public_origin_stories",
  // 0674. Approved origin photos and videos for listed residents: a file id, its kind and upload time.
  "public_origin_media",
];
// No base tables: site_content, site_content_photos and site_pages were
// readable by anon with select * until 0122, so a new column was public the
// moment it existed. They now refuse anon like every other table, and the
// home page and footer read the fixed-column views above.
const PUBLIC_TABLES = [];
const PUBLIC = new Set([...PUBLIC_VIEWS, ...PUBLIC_TABLES]);

// Functions anon may execute, each granted back by 0082, with arguments
// for a harmless call. The public views call the shelter_* ones (EXECUTE is
// checked as the caller even inside a view), the site_* policies call
// current_user_role, and the photo proxy calls is_public_drive_file (0084).
// is_known_drive_file was on this list until 0089 took it back; it answers
// yes for internal files too, so it must now be refused like the rest.
const PUBLIC_FUNCTIONS = {
  is_public_drive_file: { p_drive_file_id: "check-public-views-no-such-file" },
  public_drive_files: { p_drive_file_ids: ["check-public-views-no-such-file"] }, // 0662
  drive_file_access_many: { p_drive_file_ids: ["check-public-views-no-such-file"] }, // 0662
  drive_file_access: { p_drive_file_id: "check-public-views-no-such-file" }, // 0592
  shelter_date: { p_at: new Date().toISOString() },
  shelter_time_zone: {},
  shelter_today: {},
  current_shelter_id: {},
  is_trusted_caller: {},
};

for (const name of PUBLIC) {
  await step(`${name}: anon can SELECT`, async () => {
    const read = await ask(`${url}/rest/v1/${name}?limit=1`, { headers });
    report(read.ok, `${name}: anon can SELECT`, `HTTP ${read.status}`);
  });

  for (const [method, body] of [
    ["PATCH", JSON.stringify({ id: "00000000-0000-0000-0000-000000000000" })],
    ["DELETE", undefined],
  ]) {
    const label = `${name}: anon ${method} is refused`;
    await refuse("write", label, grants.method(name, method), async () => {
      const write = await ask(`${url}/rest/v1/${name}?${noRow}`, {
        method,
        headers: { ...headers, "Content-Type": "application/json" },
        body,
      });
      // 401/403 with 42501 is what we want; 2xx means the write was allowed.
      report(!write.ok, label, `HTTP ${write.status}`);
    });
  }
}

// A column is public only when the view names it. clinic_visit_estimate (0071) is
// an internal figure on site_content; it must not reach anon through the view
// or the base table (0122).
for (const [source, column] of [
  ["public_site_content", "clinic_visit_estimate"],
  ["site_content", "clinic_visit_estimate"],
  ["site_content", "id"],
]) {
  await refuseColumns(source, [column], `${source}.${column}: anon cannot read it`);
}

// Every other table and view the Data API exposes must refuse anon, not
// just return an empty list: an owner-rights view skips RLS entirely, so
// only the grant stands between it and a signed-out visitor. The schema
// root lists them all, but only for the service role.
await step("list the Data API's tables and views, and check them", async () => {
const root = await ask(`${url}/rest/v1/`, {
  headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
});
if (!root.ok) {
  report(false, "list the Data API's tables and views", `HTTP ${root.status}`);
} else {
  const paths = (await root.json()).paths ?? {};
  const exposed = Object.keys(paths)
    .filter((path) => path !== "/" && !path.startsWith("/rpc/"))
    .map((path) => path.slice(1))
    .sort();
  for (const name of PUBLIC) {
    if (!exposed.includes(name)) report(false, `${name}: listed as public but not exposed`);
  }
  for (const name of exposed.filter((n) => !PUBLIC.has(n))) {
    await refuse("read", `${name}: anon SELECT is refused`, grants.method(name, "GET"), async () => {
      const read = await ask(`${url}/rest/v1/${name}?limit=1`, { headers });
      if (read.ok && name.startsWith("public_")) {
        // Live in the shared database but unlisted here. If another unmerged
        // branch's migration created it, it is that branch's to list: say so
        // loudly and do not fail this one. Anything else stays a FAIL.
        const owner = classifyUnlistedView(name);
        if (owner.kind === "foreign") {
          console.log(
            `WARN  ${name}: anon can SELECT but is not in PUBLIC_VIEWS. Created by an unmerged foreign branch (${owner.branches.join(", ")}); skipped here, that branch's own check must list it before it merges`,
          );
          return;
        }
      }
      report(
        !read.ok,
        `${name}: anon SELECT is refused`,
        `HTTP ${read.status}${read.ok && name.startsWith("public_") ? " (a new public view? add it to PUBLIC_VIEWS)" : ""}`,
      );
    });
  }

  // #pvws4: NO HEADER, NO ROWS. Every public_* view the Data API exposes (listed here or not, so a view nobody
  // added to PUBLIC_VIEWS is still tested) must answer an anon request that carries no x-shelter-id with nothing.
  // An owner-run view skips the 0392 policies unless its owner obeys row-level security (rls_definer, 0375) or the
  // view scopes itself (0391, 0430), so a view created or recreated as `postgres` answers EVERY shelter's rows to
  // anyone. Every call above sends the header, which is why this was invisible: public_site_content leaked 6 rows
  // with and without it (#1788) and nothing here went red. A view over installation-level tables (the register,
  // docs/tenancy-shared-tables-registry.json) is listed in INSTALLATION_LEVEL_VIEWS, each with the migration that made it.
  // public_shelter_stats is an aggregate: it always answers one row, so its counts must all be zero.
  // A view that is also empty WITH the header proves nothing (no rows to leak): it is noted, never passed silently.
  const INSTALLATION_LEVEL_VIEWS = new Set(["public_platform_content", "public_platform_costs"]); // product pages (0441) and project costs (0503): public by intent, no shelter
  const bare = { apikey: key, Authorization: `Bearer ${key}` };
  for (const name of exposed.filter((n) => n.startsWith("public_") && !INSTALLATION_LEVEL_VIEWS.has(n))) {
    await step(`${name}: anon with NO x-shelter-id reads nothing`, async () => {
    const read = await ask(`${url}/rest/v1/${name}?select=*&limit=1000`, { headers: bare });
    if (!read.ok) return; // refused: reported by the loops above
    const rows = await read.json();
    const aggregate = name === "public_shelter_stats";
    const leaked = aggregate ? rows.filter((row) => Object.values(row).some((v) => v)) : rows;
    report(leaked.length === 0, `${name}: anon with NO x-shelter-id reads nothing`, `${leaked.length} row(s)`);
    if (!leaked.length && Object.keys(shelterHeader).length) {
      const withHeader = await ask(`${url}/rest/v1/${name}?select=*&limit=1`, { headers });
      const n = withHeader.ok ? (await withHeader.json()).length : 0;
      if (!n) console.log(`note  ${name}: also empty WITH the header, so this proves nothing for it (no rows to leak)`);
    }
    });
  }

  // Every function the Data API exposes. The allow-listed ones must answer
  // anon; every other one must be refused *as a function* (42501 naming the
  // function), not merely fail further in — before 0082 most write RPCs
  // "refused" anon only because a table inside them did, and the
  // security-definer ones did not refuse at all. Arguments are all null:
  // enough for PostgREST to find the function, and the privilege check
  // comes before the body runs.
  const rpcs = Object.entries(paths)
    .filter(([path]) => path.startsWith("/rpc/"))
    .map(([path, def]) => [path.slice(5), def])
    .sort(([a], [b]) => a.localeCompare(b));
  for (const name of Object.keys(PUBLIC_FUNCTIONS)) {
    if (!rpcs.some(([n]) => n === name)) report(false, `${name}(): listed as public but not exposed`);
  }
  for (const [name, def] of rpcs) {
    const allowed = Object.hasOwn(PUBLIC_FUNCTIONS, name);
    const params = def.post?.parameters?.find((p) => p.in === "body")?.schema?.properties ?? {};
    const args = allowed
      ? PUBLIC_FUNCTIONS[name]
      : Object.fromEntries(Object.keys(params).map((p) => [p, null]));
    await refuse(allowed ? name : "function", `${name}(): anon EXECUTE is refused`, allowed ? undefined : grants.fn(name), async () => {
      const call = await ask(`${url}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
      const body = await call.text();
      if (allowed) {
        report(call.ok, `${name}(): anon can EXECUTE`, `HTTP ${call.status}`);
        return;
      }
      let message = body;
      try {
        message = JSON.parse(body).message ?? body;
      } catch {
        // not JSON — keep the raw body
      }
      const refused = !call.ok && message === `permission denied for function ${name}`;
      if (!refused) {
        // Only another unmerged branch's migration grants it: that branch's to list. Anything else stays a FAIL.
        const owner = classifyUnlistedFunction(name);
        if (owner.kind === "foreign") {
          console.log(
            `WARN  ${name}(): anon can EXECUTE but is not in PUBLIC_FUNCTIONS. Granted by an unmerged foreign branch (${owner.branches.join(", ")}); skipped here, that branch's own check must list it before it merges`,
          );
          return;
        }
      }
      report(refused, `${name}(): anon EXECUTE is refused`, `HTTP ${call.status}${refused ? "" : `: ${message.slice(0, 120)}`}`);
    });
  }
}

});

// The microchip number (0113) is staff-only. Refused twice over: the base
// table refuses anon outright, and no public object may even have the column
// (PostgREST answers 400 for a column that does not exist, and 401/403 for a
// grant that is missing; either way anon gets nothing, a 2xx is the leak).
for (const name of ["residents", ...PUBLIC]) {
  for (const column of ["microchip_number", "microchip_implanted_on"]) {
    await refuseColumns(name, [column], `${name}.${column}: anon SELECT is refused`);
  }
}
// What the public may know is that a chip exists (0117): a boolean on the
// profile view, for "Microchipped: yes" on /adopt/[id]. It must be a boolean,
// so a later view change cannot slip the number in under that name.
{
await step("public_resident_profiles.is_microchipped", async () => {
    const read = await ask(`${url}/rest/v1/public_resident_profiles?select=is_microchipped&limit=20`, { headers });
    const rows = read.ok ? await read.json() : [];
    report(
      read.ok && rows.every((row) => typeof row.is_microchipped === "boolean"),
      "public_resident_profiles.is_microchipped: anon reads a boolean",
      `HTTP ${read.status}, ${rows.length} row(s)`,
    );
});

}

// Fixed outgoings (0114) are admin/management only. They are their own table
// precisely because site_content is world-readable. Anon must be refused the
// table outright, for a read and for a write.
for (const [method, body] of [["GET"], ["POST", {}], ["PATCH", {}]]) {
  await refuseMethod("fixed_outgoings", method, method === "GET" ? "?select=label,monthly_amount&limit=1" : "", body);
}
for (const name of PUBLIC) {
  await refuseColumns(name, ["monthly_amount"], `${name}.monthly_amount: no public object carries an amount column`);
}

// The audit log (0121) holds whole before/after copies of resident, medical
// and contact rows, so it is admin-read only and nobody writes it through the
// API. Anon must be refused every method; staff, volunteer and doctor logins are
// asserted in scripts/check-audit-log.mjs.
for (const [method, body] of [["GET"], ["POST", {}], ["PATCH", {}], ["DELETE"]]) {
  await refuseMethod("audit_log", method, method === "GET" ? "?select=old_row,new_row&limit=1" : "", body);
}

// The social media library (0223). A meme can be made from a medical or sad photo, with a joke that needs context,
// and a share records where it was posted. None of it is ever public, so anon is refused every method on all three
// tables, and no public view may carry a meme or a share column (a 2xx on a missing column would be the leak).
for (const table of ["memes", "meme_residents", "social_shares", "reels", "reel_residents"]) {
  for (const [method, body] of [["GET"], ["POST", {}], ["PATCH", {}], ["DELETE"]]) {
    await refuseMethod(table, method, method === "GET" ? "?select=id&limit=1" : `?${noRow}`, body);
  }
}
for (const name of PUBLIC) {
  for (const column of ["caption_en", "post_url"]) {
    await refuseColumns(name, [column], `${name}.${column}: no public object carries a meme or share column`);
  }
}

// Desexing drive sign-ups (0233) hold the public's own name and contact. anon may INSERT and nothing else: no read,
// no update, no delete, not even a column. The insert is proven to reach the database gate (a P0001 refusal from the
// trigger, for a drive that does not exist) and not a permission wall, so the public write path is known to be open
// and known to be checked. No row is created.
{
  const table = "desexing_drive_signups";
  for (const [method, path, body] of [
    ["GET", "?select=id&limit=1"],
    ["GET", "?select=owner_name,owner_phone,owner_email&limit=1"],
    ["PATCH", `?${noRow}`, {}],
    ["DELETE", `?${noRow}`],
  ]) {
    await refuseMethod(table, method, path, body);
  }
await step("desexing_drive_signups: anon INSERT", async () => {
    const insert = await ask(`${url}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        drive_id: "00000000-0000-0000-0000-000000000000",
        owner_name: "check-public-views",
        owner_email: "check@example.invalid",
        pet_name: "check",
        pet_species: "dog",
      }),
    });
    const insertBody = await insert.text();
    report(
      !insert.ok && insertBody.includes("desexing_drive_not_open"),
      `${table}: anon INSERT reaches the gate and is refused for a drive that is not open`,
      `HTTP ${insert.status}: ${insertBody.slice(0, 100)}`,
    );
    // anon may not choose the fields staff own.
    const forged = await ask(`${url}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        drive_id: "00000000-0000-0000-0000-000000000000",
        owner_name: "x", owner_email: "x@example.invalid", pet_name: "x", pet_species: "dog",
        status: "confirmed",
      }),
    });
    report(!forged.ok && !(await forged.text()).includes("desexing_drive_not_open"), `${table}: anon cannot set status`, `HTTP ${forged.status}`);
});

}
for (const name of PUBLIC) {
  await refuseColumns(name, ["owner_name", "owner_phone", "owner_email"], `${name}.owner_*: no public object carries a sign-up person column`);
}

// Animal reports (0372) hold a reporter's own contact. anon may INSERT named columns and nothing else. The insert is proven
// to reach the table's own checks (a 23514 refusal for a kind that does not exist), so the public write path is known
// to be open and known to be checked. No row is created.
{
  const table = "animal_reports";
  for (const [method, path, body] of [
    ["GET", "?select=id&limit=1"],
    ["GET", "?select=reporter_name,reporter_phone,reporter_email&limit=1"],
    ["PATCH", `?${noRow}`, {}],
    ["DELETE", `?${noRow}`],
  ]) {
    await refuseMethod(table, method, path, body);
  }
await step("animal_reports: anon INSERT", async () => {
    const insert = await ask(`${url}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ kind: "check-public-views-not-a-kind", description: "x", location: "x", reporter_email: "check@example.invalid" }),
    });
    const insertBody = await insert.text();
    report(
      !insert.ok && insertBody.includes("animal_reports_kind_check"),
      `${table}: anon INSERT reaches the table's checks and is refused for a kind that does not exist`,
      `HTTP ${insert.status}: ${insertBody.slice(0, 100)}`,
    );
    const forged = await ask(`${url}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ kind: "stray", description: "x", location: "x", reporter_email: "x@example.invalid", status: "resolved" }),
    });
    report(!forged.ok && !(await forged.text()).includes("animal_reports_kind_check"), `${table}: anon cannot set status`, `HTTP ${forged.status}`);
});

}

// is_public_drive_file must tell the two kinds of file apart when anon asks:
// yes for a photo the public site shows, no for an internal attachment the
// photo proxy also knows (a blood-test or procedure file). Skipped, not
// failed, when the database has no such file to ask about.
async function anonIsPublic(fileId) {
  const call = await ask(`${url}/rest/v1/rpc/is_public_drive_file`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ p_drive_file_id: fileId }),
  });
  return call.ok ? call.json() : `HTTP ${call.status}`;
}
await step("is_public_drive_file(): yes for a public resident photo", async () => {
  const publicPhoto = await ask(`${url}/rest/v1/public_resident_photos?select=drive_file_id&limit=1`, { headers })
    .then((r) => (r.ok ? r.json() : []))
    .then((rows) => rows[0]?.drive_file_id);
  if (publicPhoto) {
    const answer = await anonIsPublic(publicPhoto);
    report(answer === true, "is_public_drive_file(): yes for a public resident photo", String(answer));
  } else {
    console.log("skip  is_public_drive_file(): no public resident photo to ask about");
  }
});

await step("is_public_drive_file(): no for a blood-test/procedure file", async () => {
  const internalFile = await ask(
    `${url}/rest/v1/attachments?select=drive_file_id&owner_type=in.(blood_test,procedure)&limit=1`,
    { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
  )
    .then((r) => (r.ok ? r.json() : []))
    .then((rows) => rows[0]?.drive_file_id);
  if (internalFile) {
    const answer = await anonIsPublic(internalFile);
    report(answer === false, "is_public_drive_file(): no for a blood-test/procedure file", String(answer));
  } else {
    console.log("skip  is_public_drive_file(): no blood-test or procedure file to ask about");
  }
});

// A PDF (or any non-image) filed in a public project folder (0109): neither
// the gallery view nor the proxy should show it, only the images beside it.
// attachments.owner_id is polymorphic (no FK PostgREST can embed through),
// so the public folder ids are fetched first.
const serviceHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
await step("is_public_drive_file(): no for a non-image project attachment", async () => {
  const publicFolderIds = await ask(
    `${url}/rest/v1/project_folders?select=id&is_public=eq.true&parent_folder_id=not.is.null&limit=1000`,
    { headers: serviceHeaders },
  ).then((r) => (r.ok ? r.json() : []));
  const publicNonImage = publicFolderIds.length
    ? await ask(
        `${url}/rest/v1/attachments?select=drive_file_id&owner_type=eq.project` +
          `&owner_id=in.(${publicFolderIds.map((f) => f.id).join(",")})` +
          `&file_name=not.imatch.*\\.(jpe?g|png|webp|heic|heif|gif)$&limit=1`,
        { headers: serviceHeaders },
      )
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => rows[0]?.drive_file_id)
    : undefined;
  if (publicNonImage) {
    const answer = await anonIsPublic(publicNonImage);
    report(answer === false, "is_public_drive_file(): no for a non-image attachment in a public project folder", String(answer));
  } else {
    console.log("skip  is_public_drive_file(): no non-image attachment in a public project folder to ask about");
  }
});

// A Medical-folder photo is public only through a medical_ok row on a PUBLISHED appeal (0216). So every Medical
// file the proxy would serve to anon must be backed by exactly that, and every other Medical file must be refused.
// A photo that is public for any other reason (the "is it known?" shortcut, a view that forgot the Medical test)
// shows up here as a Medical file anon is told yes to with no published appeal behind it.
await step("Medical photos: none public off a published appeal", async () => {
  {
    const medical = await ask(
      `${url}/rest/v1/attachments?select=id,drive_file_id&owner_type=eq.resident&sub_folder=ilike.*medical*&limit=1000`,
      { headers: serviceHeaders },
    ).then((r) => (r.ok ? r.json() : null));
    const ok = await ask(
      `${url}/rest/v1/appeal_photos?select=attachment_id,appeals!inner(published,status)&medical_ok=eq.true&appeals.published=eq.true&limit=1000`,
      { headers: serviceHeaders },
    ).then((r) => (r.ok ? r.json() : null));
    if (medical === null || ok === null) {
      report(false, "Medical photos: list them to check none is public off an appeal", "service read failed");
    } else {
      const backed = new Set(ok.filter((p) => p.appeals?.status !== "draft").map((p) => p.attachment_id));
      const leaks = [];
      for (const m of medical) {
        if (backed.has(m.id)) continue;
        await step(`Medical photo ${m.drive_file_id}`, async () => {
          const answer = await anonIsPublic(m.drive_file_id);
          if (answer !== false) leaks.push(m.drive_file_id);
        });
      }
      // Not "none public" if any check above went unanswered.
      if (leaks.length || !unanswered.length) report(
        leaks.length === 0,
        `Medical photos: ${medical.length} checked, none public unless on a published appeal with medical_ok`,
        leaks.length ? `LEAK: ${leaks.join(", ")}` : "",
      );
    }
  }
});

// A photo waiting for approval (0217: attachments.approved_at null) is public nowhere: not in any view, and not by
// its direct file URL. Every such file must be refused by the proxy's own question, and none may be in the gallery.
await step("Waiting photos: none public", async () => {
  {
    const waiting = await ask(
      `${url}/rest/v1/attachments?select=id,drive_file_id&approved_at=is.null&limit=1000`,
      { headers: serviceHeaders },
    ).then((r) => (r.ok ? r.json() : null));
    if (waiting === null) {
      report(false, "Waiting photos: list them to check none is public", "service read failed");
    } else {
      const leaks = [];
      for (const w of waiting) {
        await step(`photo ${w.drive_file_id}`, async () => {
          const inGallery = await ask(
            `${url}/rest/v1/public_resident_photos?select=id&drive_file_id=eq.${encodeURIComponent(w.drive_file_id)}`,
            { headers },
          ).then((r) => (r.ok ? r.json() : []));
          const answer = await anonIsPublic(w.drive_file_id);
          if (answer !== false || inGallery.length) leaks.push(w.drive_file_id);
        });
      }
      // Not "none public" if any check above went unanswered.
      if (leaks.length || !unanswered.length) report(
        leaks.length === 0,
        `Waiting photos: ${waiting.length} checked, none public by view or by direct file URL`,
        leaks.length ? `LEAK: ${leaks.join(", ")}` : "",
      );
    }
  }
});

// An unassigned photo (0218: pending_photos, filed against an enclosure, no resident) is public nowhere: anon cannot
// read the table, and every such file is refused by the proxy's own question and is on no public photo view.
await step("Unassigned photos: none public", async () => {
  {
    const anonRead = await ask(`${url}/rest/v1/pending_photos?select=id&limit=1`, { headers });
    report(
      !anonRead.ok,
      "Unassigned photos: anon cannot read pending_photos",
      anonRead.ok ? `anon read returned ${anonRead.status}` : "",
    );
    const pending = await ask(
      `${url}/rest/v1/pending_photos?select=id,drive_file_id&limit=1000`,
      { headers: serviceHeaders },
    ).then((r) => (r.ok ? r.json() : null));
    if (pending === null) {
      report(false, "Unassigned photos: list them to check none is public", "service read failed");
    } else {
      const leaks = [];
      for (const w of pending) {
        await step(`photo ${w.drive_file_id}`, async () => {
          const inGallery = await ask(
            `${url}/rest/v1/public_resident_photos?select=id&drive_file_id=eq.${encodeURIComponent(w.drive_file_id)}`,
            { headers },
          ).then((r) => (r.ok ? r.json() : []));
          const answer = await anonIsPublic(w.drive_file_id);
          if (answer !== false || inGallery.length) leaks.push(w.drive_file_id);
        });
      }
      // Not "none public" if any check above went unanswered.
      if (leaks.length || !unanswered.length) report(
        leaks.length === 0,
        `Unassigned photos: ${pending.length} checked, none public by view or by direct file URL`,
        leaks.length ? `LEAK: ${leaks.join(", ")}` : "",
      );
    }
  }
});

await finish();

async function finish(stopped) {
  console.log(`\nProject: ${new URL(url).hostname}`);
  if (failures.length) {
    console.log(`\n${failures.length} failure(s):`);
    for (const line of failures) console.log(line);
    // The one thing a reader of somebody else's red needs to know (#ckdev).
    console.log("This check reads the LIVE SHARED DEV DATABASE, not only this pull request. If your PR did not create or change the object named above, " +
      "another stream's migration is the likely cause: find its owner rather than editing your branch, and do not weaken the assertion.");
  }
  if (unanswered.length) {
    console.log(`\n${unanswered.length} check(s) INCONCLUSIVE (not a leak, not a pass; run it again):`);
    for (const line of unanswered) console.log(line);
  }
  // The last line of a run that reached the end. A job cancelled by its timeout never prints it, so its absence
  // (not a red tick alone) is what says the run was cut short rather than that an assertion failed (#pvtmo).
  const verdict = [failures.length && `${failures.length} FAILED`, unanswered.length && `${unanswered.length} INCONCLUSIVE`, stopped].filter(Boolean);
  console.log(`public-views: ${assertions} assertions, ${verdict.join(", ") || "all ok"}`);
  await exitWith(failures.length ? 1 : unanswered.length ? 3 : 0);
}
